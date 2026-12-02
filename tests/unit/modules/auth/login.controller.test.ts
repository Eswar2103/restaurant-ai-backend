import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import express from "express";
import { login } from "../../../../src/modules/auth/login.controller.ts";
import { supabase } from "../../../../src/services/supabase.ts";

vi.mock("../../../../src/services/supabase.ts", () => ({
  supabase: {
    auth: { signInWithPassword: vi.fn() },
    from: vi.fn(),
  },
}));

const app = express();
app.use(express.json());
app.post("/login", login);

const body = { email: "test@example.com", password: "Secret@123" };
const user = { id: "user-1", email: body.email };
const session = { access_token: "access", refresh_token: "refresh" };

function mockSignIn(result: unknown) {
  vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue(result as never);
}

function mockUserQuery(result: { data: unknown; error: { message: string } | null }) {
  const single = vi.fn().mockResolvedValue(result);
  const eq = vi.fn().mockReturnValue({ single });
  const select = vi.fn().mockReturnValue({ eq });
  vi.mocked(supabase.from).mockReturnValue({ select } as never);
  return { select, eq, single };
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("login controller", () => {
  it("returns the user profile and sets cookies on success", async () => {
    mockSignIn({ data: { user, session }, error: null });
    const query = mockUserQuery({ data: { role: "owner", name: "Tester" }, error: null });

    const res = await request(app).post("/login").send(body);

    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith(body);
    expect(supabase.from).toHaveBeenCalledWith("users");
    expect(query.select).toHaveBeenCalledWith("*");
    expect(query.eq).toHaveBeenCalledWith("id", user.id);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: user.id, email: user.email, role: "owner", name: "Tester" });
    const cookies = (res.headers["set-cookie"] as unknown as string[]).join(";");
    expect(cookies).toContain("access_token=access");
    expect(cookies).toContain("refresh_token=refresh");
    expect(cookies).toContain("HttpOnly");
  });

  it("does not set cookies when there is no session", async () => {
    mockSignIn({ data: { user, session: null }, error: null });
    mockUserQuery({ data: { role: "owner", name: "Tester" }, error: null });

    const res = await request(app).post("/login").send(body);

    expect(res.status).toBe(201);
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("returns 400 when sign in fails", async () => {
    mockSignIn({ data: { user: null, session: null }, error: { message: "Invalid login credentials" } });

    const res = await request(app).post("/login").send(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, error: "Invalid login credentials" });
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("returns 400 when no user is returned", async () => {
    mockSignIn({ data: { user: null, session: null }, error: null });

    const res = await request(app).post("/login").send(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, error: "User Not found!" });
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("returns 400 and no cookies when fetching the user row fails", async () => {
    mockSignIn({ data: { user, session }, error: null });
    mockUserQuery({ data: null, error: { message: "row not found" } });

    const res = await request(app).post("/login").send(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, error: "row not found" });
    expect(res.headers["set-cookie"]).toBeUndefined();
  });
});
