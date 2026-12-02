import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import express from "express";
import { signup } from "../../../../src/modules/auth/signup.controller.ts";
import { supabase } from "../../../../src/services/supabase.ts";

vi.mock("../../../../src/services/supabase.ts", () => ({
  supabase: {
    auth: { signUp: vi.fn() },
    from: vi.fn(),
  },
}));

const app = express();
app.use(express.json());
app.post("/signup", signup);

const body = {
  email: "test@example.com",
  password: "Secret@123",
  name: "Tester",
  role: "owner",
};

const user = { id: "user-1", email: body.email };
const session = { access_token: "access", refresh_token: "refresh" };

function mockSignUp(result: unknown) {
  vi.mocked(supabase.auth.signUp).mockResolvedValue(result as never);
}

function mockInsert(result: { error: { message: string } | null }) {
  const insert = vi.fn().mockResolvedValue(result);
  vi.mocked(supabase.from).mockReturnValue({ insert } as never);
  return insert;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("signup controller", () => {
  it("creates the user, sets cookies and returns 201", async () => {
    mockSignUp({ data: { user, session }, error: null });
    const insert = mockInsert({ error: null });

    const res = await request(app).post("/signup").send(body);

    expect(supabase.auth.signUp).toHaveBeenCalledWith({
      email: body.email,
      password: body.password,
    });
    expect(supabase.from).toHaveBeenCalledWith("users");
    expect(insert).toHaveBeenCalledWith({
      id: user.id,
      name: body.name,
      role: body.role,
    });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      success: true,
      message: "User signup successfully",
      data: { id: user.id, email: user.email },
    });
    const cookies = (res.headers["set-cookie"] as unknown as string[]).join(";");
    expect(cookies).toContain("access_token=access");
    expect(cookies).toContain("refresh_token=refresh");
    expect(cookies).toContain("HttpOnly");
  });

  it("returns 201 without cookies when there is no session", async () => {
    mockSignUp({ data: { user, session: null }, error: null });
    mockInsert({ error: null });

    const res = await request(app).post("/signup").send(body);

    expect(res.status).toBe(201);
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("returns 400 when supabase auth returns an error", async () => {
    mockSignUp({ data: { user: null, session: null }, error: { message: "User already registered" } });

    const res = await request(app).post("/signup").send(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, error: "User already registered" });
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("returns 400 when no user is returned", async () => {
    mockSignUp({ data: { user: null, session: null }, error: null });

    const res = await request(app).post("/signup").send(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, error: "User Not found!" });
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("returns 400 and no cookies when inserting the user row fails", async () => {
    mockSignUp({ data: { user, session }, error: null });
    mockInsert({ error: { message: "insert failed" } });

    const res = await request(app).post("/signup").send(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, error: "insert failed" });
    expect(res.headers["set-cookie"]).toBeUndefined();
  });
});