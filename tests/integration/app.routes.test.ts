import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { jwtVerify } from "jose";
import app from "../../src/app.ts";
import { createUserClient, supabase } from "../../src/services/supabase.ts";

vi.mock("jose", async (importOriginal) => ({
  ...(await importOriginal<typeof import("jose")>()),
  jwtVerify: vi.fn(),
}));
vi.mock("../../src/services/jwtVerify.ts", () => ({ getJWKKey: vi.fn() }));
vi.mock("../../src/services/supabase.ts", () => ({
  supabase: {
    auth: {
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      verifyOtp: vi.fn(),
    },
    from: vi.fn(),
  },
  createUserClient: vi.fn(),
  refreshSession: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "log").mockImplementation(() => { });
});

describe("POST /signup", () => {
  it("rejects invalid bodies before reaching the controller", async () => {
    const res = await request(app).post("/signup").send({ email: "a@b.com" });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Missing required fields" });
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });

  it("signs up a valid user", async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValue({
      data: { user: { id: "u1", email: "a@b.com" }, session: null },
      error: null,
    } as never);
    vi.mocked(supabase.from).mockReturnValue({ insert: vi.fn().mockResolvedValue({ error: null }) } as never);

    const res = await request(app)
      .post("/signup")
      .send({ email: "a@b.com", password: "Secret@123", name: "Tester", role: "owner" });

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ id: "u1", email: "a@b.com" });
  });
});

describe("POST /login", () => {
  it("rejects invalid bodies before reaching the controller", async () => {
    const res = await request(app).post("/login").send({ email: "not-an-email", password: "x" });

    expect(res.status).toBe(400);
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("logs in a valid user", async () => {
    vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
      data: { user: { id: "u1", email: "a@b.com" }, session: { access_token: "a", refresh_token: "r" } },
      error: null,
    } as never);
    const single = vi.fn().mockResolvedValue({ data: { role: "owner", name: "Tester" }, error: null });
    vi.mocked(supabase.from).mockReturnValue({
      select: () => ({ eq: () => ({ single }) }),
    } as never);

    const res = await request(app).post("/login").send({ email: "a@b.com", password: "Secret@123" });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: "u1", email: "a@b.com", role: "owner", name: "Tester" });
  });
});

describe("/forgotPassword routes", () => {
  it("POST /forgotPassword/sendOtp validates the email", async () => {
    const res = await request(app).post("/forgotPassword/sendOtp").send({});

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Email is required" });
  });

  it("POST /forgotPassword/verifyOtp validates the body", async () => {
    const res = await request(app).post("/forgotPassword/verifyOtp").send({ email: "a@b.com" });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Email and OTP are required" });
  });

  it("POST /forgotPassword/resetPassword requires the recovery cookie", async () => {
    const res = await request(app).post("/forgotPassword/resetPassword").send({ newPassword: "New@1234" });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Recovery token is required" });
  });
});

describe("POST /changePassword", () => {
  const body = { password: "Old@1234", newPassword: "New@1234" };

  it("rejects requests without a valid session", async () => {
    vi.mocked(jwtVerify).mockRejectedValue(new Error("no token"));
    vi.spyOn(console, "error").mockImplementation(() => { });

    const res = await request(app).post("/changePassword").send(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, error: "Unauthorised, Please login!" });
  });

  it("changes the password for an authenticated user", async () => {
    vi.mocked(jwtVerify).mockResolvedValue({} as never);
    const updateUser = vi.fn().mockResolvedValue({ data: {}, error: null });
    vi.mocked(createUserClient).mockResolvedValue({ client: { auth: { updateUser } } } as never);

    const res = await request(app)
      .post("/changePassword")
      .set("Cookie", ["access_token=a", "refresh_token=r"])
      .send(body);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "Password changed successfully" });
    expect(updateUser).toHaveBeenCalledWith({ password: "New@1234", current_password: "Old@1234" });
  });

  it("applies password validation after authentication", async () => {
    vi.mocked(jwtVerify).mockResolvedValue({} as never);
    vi.mocked(createUserClient).mockResolvedValue({ client: { auth: { updateUser: vi.fn() } } } as never);

    const res = await request(app)
      .post("/changePassword")
      .set("Cookie", ["access_token=a", "refresh_token=r"])
      .send({ password: "Same@1234", newPassword: "Same@1234" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Old password and new Password cannot be same.");
  });
});
