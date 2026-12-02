import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import request from "supertest";
import express from "express";
import cookieParser from "cookie-parser";
import type { NextFunction, Request, Response } from "express";
import {
  changePassword,
  resetPassword,
  sendOtp,
  verifyOtp,
} from "../../../../src/modules/password/password.controller.ts";
import { supabase } from "../../../../src/services/supabase.ts";

vi.mock("../../../../src/services/supabase.ts", () => ({
  supabase: {
    auth: { resetPasswordForEmail: vi.fn(), verifyOtp: vi.fn() },
  },
}));

function createApp(supabaseClient?: unknown) {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.post("/changePassword", (req: Request, _res: Response, next: NextFunction) => {
    (req as Request & { supabase?: unknown }).supabase = supabaseClient;
    next();
  }, changePassword);
  app.post("/sendOtp", sendOtp);
  app.post("/verifyOtp", verifyOtp);
  app.post("/resetPassword", resetPassword);
  return app;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "log").mockImplementation(() => { });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("changePassword", () => {
  const body = { password: "Old@1234", newPassword: "New@1234" };

  it("updates the password and returns 200", async () => {
    const updateUser = vi.fn().mockResolvedValue({ data: {}, error: null });

    const res = await request(createApp({ auth: { updateUser } })).post("/changePassword").send(body);

    expect(updateUser).toHaveBeenCalledWith({ password: "New@1234", current_password: "Old@1234" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "Password changed successfully" });
  });

  it("returns 500 when the supabase client is missing", async () => {
    const res = await request(createApp()).post("/changePassword").send(body);

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ success: false, error: "Supabase client not found" });
  });

  it("returns 400 when supabase rejects the update", async () => {
    const updateUser = vi.fn().mockResolvedValue({ data: null, error: { message: "wrong password" } });

    const res = await request(createApp({ auth: { updateUser } })).post("/changePassword").send(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, error: "wrong password" });
  });
});

describe("sendOtp", () => {
  it("returns 400 when email is missing", async () => {
    const res = await request(createApp()).post("/sendOtp").send({});

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Email is required" });
    expect(supabase.auth.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("sends the OTP and returns 200", async () => {
    vi.mocked(supabase.auth.resetPasswordForEmail).mockResolvedValue({ data: {}, error: null } as never);

    const res = await request(createApp()).post("/sendOtp").send({ email: "a@b.com" });

    expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith("a@b.com");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "OTP sent successfully" });
  });

  it("returns 500 when supabase fails", async () => {
    vi.mocked(supabase.auth.resetPasswordForEmail).mockResolvedValue({ data: null, error: { message: "smtp down" } } as never);

    const res = await request(createApp()).post("/sendOtp").send({ email: "a@b.com" });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "smtp down" });
  });
});

describe("verifyOtp", () => {
  it.each([
    ["email", { otp: "123456" }],
    ["otp", { email: "a@b.com" }],
  ])("returns 400 when %s is missing", async (_field, body) => {
    const res = await request(createApp()).post("/verifyOtp").send(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Email and OTP are required" });
    expect(supabase.auth.verifyOtp).not.toHaveBeenCalled();
  });

  it("sets the recovery cookie and returns 200 for a valid OTP", async () => {
    vi.mocked(supabase.auth.verifyOtp).mockResolvedValue({
      data: { session: { access_token: "recovery", expires_in: 3600 } },
      error: null,
    } as never);

    const res = await request(createApp()).post("/verifyOtp").send({ email: "a@b.com", otp: "123456" });

    expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({ email: "a@b.com", token: "123456", type: "recovery" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "OTP verified successfully" });
    const cookie = (res.headers["set-cookie"] as unknown as string[]).join(";");
    expect(cookie).toContain("recovery_token=recovery");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Max-Age=3600");
  });

  it("returns 400 when supabase returns an error", async () => {
    vi.mocked(supabase.auth.verifyOtp).mockResolvedValue({ data: null, error: { message: "expired" } } as never);

    const res = await request(createApp()).post("/verifyOtp").send({ email: "a@b.com", otp: "1" });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "expired" });
  });

  it("returns 400 when no session is returned", async () => {
    vi.mocked(supabase.auth.verifyOtp).mockResolvedValue({ data: { session: null }, error: null } as never);

    const res = await request(createApp()).post("/verifyOtp").send({ email: "a@b.com", otp: "1" });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Invalid OTP" });
    expect(res.headers["set-cookie"]).toBeUndefined();
  });
});

describe("resetPassword", () => {
  const recoveryCookie = "recovery_token=token123";

  it("returns 400 when the recovery token cookie is missing", async () => {
    const res = await request(createApp()).post("/resetPassword").send({ newPassword: "New@1234" });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Recovery token is required" });
  });

  it("returns 400 when newPassword is missing", async () => {
    const res = await request(createApp()).post("/resetPassword").set("Cookie", recoveryCookie).send({});

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "New password is required" });
  });

  it("returns 400 when newPassword is too weak", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const res = await request(createApp()).post("/resetPassword").set("Cookie", recoveryCookie).send({ newPassword: "weak" });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Password does not meet complexity requirements" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("calls supabase with the recovery token and returns 200", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    const res = await request(createApp()).post("/resetPassword").set("Cookie", recoveryCookie).send({ newPassword: "New@1234" });

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain("/auth/v1/user");
    expect(init.method).toBe("PUT");
    expect(init.headers.Authorization).toBe("Bearer token123");
    expect(JSON.parse(init.body)).toEqual({ password: "New@1234" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "Password reset successfully" });
  });

  it.each([
    ["the upstream error", { error: "token expired" }, "token expired"],
    ["a default message", {}, "Failed to reset password"],
  ])("returns 400 with %s when supabase rejects", async (_label, upstream, expected) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => upstream }));

    const res = await request(createApp()).post("/resetPassword").set("Cookie", recoveryCookie).send({ newPassword: "New@1234" });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: expected });
  });
});
