import type { Server } from "node:http";
import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ query: vi.fn(), execute: vi.fn(), getConnection: vi.fn(),
  bootstrapExecute: vi.fn(), adminExists: true,
  admin: { id: 1, email: "admin@example.com", password_hash: "", role: "admin", session_version: 1, is_active: 1 },
  customer: { id: 7, email: "customer@example.com", password: "", role: "customer", is_active: 1 }
}));
vi.mock("../db.js", () => ({ db: { query: mocks.query, execute: mocks.execute,
  getConnection: mocks.getConnection } }));
vi.mock("../admin-account.js", () => ({
  findAdminByEmail: async (email: string) => email === mocks.admin.email && mocks.admin.role === "admin" ? mocks.admin : null,
  findAdminById: async (id: number) => id === mocks.admin.id && mocks.admin.role === "admin" ? mocks.admin : null
}));

describe("admin account", () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    vi.stubEnv("DB_USER", "admin-test");
    vi.stubEnv("JWT_SECRET", "customer-test-secret-at-least-32-characters");
    mocks.admin.password_hash = await bcrypt.hash("correct-horse-battery-staple", 12);
    mocks.customer.password = await bcrypt.hash("customer-password", 12);
    const { app } = await import("../app.js");
    server = app.listen(0);
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Test server did not start");
    baseUrl = `http://127.0.0.1:${address.port}`;
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql.includes("COUNT(*) AS count FROM users WHERE role = 'admin'")) {
        return [[{ count: mocks.adminExists ? 1 : 0 }]];
      }
      if (sql.includes("SELECT email, role, is_active FROM users")) return [[mocks.customer]];
      if (sql.includes("FROM product")) return [[{ count: 12 }]];
      if (sql.includes("FROM bill")) return [[{ count: 4, active: 2 }]];
      return [[{ count: 7 }]];
    });
    mocks.execute.mockImplementation(async (sql: string, values: string[]) => {
      if (sql.includes("FROM users WHERE email")) {
        if (values[0] === mocks.admin.email) return [[{ ...mocks.admin,
          password: mocks.admin.password_hash, role: "admin" }]];
        if (values[0] === mocks.customer.email) return [[mocks.customer]];
      }
      return [[]];
    });
    mocks.getConnection.mockImplementation(async () => ({
      query: async (sql: string) => {
        if (sql.includes("GET_LOCK")) return [[{ acquired: 1 }]];
        if (sql.includes("COUNT(*) AS count FROM users WHERE role = 'admin'")) {
          return [[{ count: mocks.adminExists ? 1 : 0 }]];
        }
        return [[]];
      },
      execute: async (sql: string, values: unknown[]) => {
        mocks.bootstrapExecute(sql, values);
        if (sql.includes("SELECT id FROM users WHERE email")) return [[]];
        if (sql.includes("INSERT INTO users")) { mocks.adminExists = true; return [{ insertId: 9 }]; }
        return [[]];
      },
      release: () => undefined
    }));
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    vi.unstubAllEnvs();
  });

  it("serves an admin page but protects its data", async () => {
    const page = await fetch(`${baseUrl}/admin`);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain("Admin sign in");
    expect(page.headers.get("content-security-policy")).not.toContain("upgrade-insecure-requests");
    expect((await fetch(`${baseUrl}/admin/assets/admin.js`)).status).toBe(200);
    const overview = await fetch(`${baseUrl}/admin/api/overview`);
    expect(overview.status).toBe(401);
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it("allows first admin setup only once from localhost", async () => {
    mocks.adminExists = false;
    const status = await fetch(`${baseUrl}/admin/api/bootstrap-status`);
    expect(await status.json()).toEqual({ available: true });
    const remoteHost = await fetch(`${baseUrl}/admin/api/bootstrap`, {
      method: "POST", headers: { "X-Forwarded-For": "203.0.113.1", "X-Admin-Request": "1", "Content-Type": "application/json" },
      body: JSON.stringify({ email: "first@example.com", password: "first-admin-password" })
    });
    expect(remoteHost.status).toBe(403);
    const created = await fetch(`${baseUrl}/admin/api/bootstrap`, {
      method: "POST", headers: { "X-Admin-Request": "1", "Content-Type": "application/json" },
      body: JSON.stringify({ email: "first@example.com", password: "first-admin-password" })
    });
    expect(created.status).toBe(201);
    expect(created.headers.get("set-cookie")).toContain("HttpOnly");
    const insert = mocks.bootstrapExecute.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO users"));
    expect(insert?.[0]).toContain("'admin'");
    expect(insert?.[1]?.[1]).toMatch(/^\$2/);
    const repeated = await fetch(`${baseUrl}/admin/api/bootstrap`, {
      method: "POST", headers: { "X-Admin-Request": "1", "Content-Type": "application/json" },
      body: JSON.stringify({ email: "another@example.com", password: "another-admin-password" })
    });
    expect(repeated.status).toBe(409);
    mocks.adminExists = true;
  });

  it("rejects wrong credentials and accepts the provisioned account", async () => {
    const wrong = await fetch(`${baseUrl}/admin/api/login`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@example.com", password: "wrong" })
    });
    expect(wrong.status).toBe(401);

    const login = await fetch(`${baseUrl}/admin/api/login`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@example.com", password: "correct-horse-battery-staple" })
    });
    expect(login.status).toBe(200);
    const cookie = login.headers.get("set-cookie")?.split(";")[0];
    expect(cookie).toMatch(/^shoesapp_admin=/);
    expect(login.headers.get("set-cookie")).toContain("HttpOnly");
    expect(login.headers.get("set-cookie")).toContain("SameSite=Strict");

    const overview = await fetch(`${baseUrl}/admin/api/overview`, { headers: { Cookie: cookie! } });
    expect(overview.status).toBe(200);
    expect(await overview.json()).toEqual({ products: 12, orders: 4, activeOrders: 2, customers: 7 });

    const asAdminInCustomerArea = await fetch(`${baseUrl}/get_cart.php?user_id=7`, {
      headers: { Authorization: `Bearer ${cookie!.split("=")[1]}` }
    });
    expect(asAdminInCustomerArea.status).toBe(401);

    const { createAccessToken } = await import("../security/token.js");
    const customerToken = createAccessToken({ id: 7, email: "customer@example.com" });
    const asCustomer = await fetch(`${baseUrl}/admin/api/overview`, {
      headers: { Cookie: `shoesapp_admin=${customerToken}` }
    });
    expect(asCustomer.status).toBe(401);
  });

  it("uses the shared app sign-in to route an admin with a one-time portal session", async () => {
    const oldClient = await fetch(`${baseUrl}/login.php`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@example.com", password: "correct-horse-battery-staple" })
    });
    expect(await oldClient.text()).toBe("SAI_THONG_TIN_DANG_NHAP");

    const wrong = await fetch(`${baseUrl}/login.php`, {
      method: "POST", headers: { "Content-Type": "application/json", "X-ShoesApp-Admin-Login": "1" },
      body: JSON.stringify({ email: "admin@example.com", password: "wrong" })
    });
    expect(await wrong.text()).toBe("SAI_THONG_TIN_DANG_NHAP");

    const login = await fetch(`${baseUrl}/login.php`, {
      method: "POST", headers: { "Content-Type": "application/json", "X-ShoesApp-Admin-Login": "1" },
      body: JSON.stringify({ email: "admin@example.com", password: "correct-horse-battery-staple" })
    });
    expect(login.status).toBe(200);
    const account = await login.json() as { role: string; email: string; handoff: string };
    expect(account.role).toBe("admin");
    expect(account.email).toBe("admin@example.com");
    expect(account.handoff).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const handoff = await fetch(`${baseUrl}/admin/mobile-handoff`, {
      method: "POST", body: new URLSearchParams({ code: account.handoff }).toString()
    });
    expect(handoff.status).toBe(200);
    expect(handoff.headers.get("content-type")).toContain("text/html");
    expect(await handoff.text()).toContain("url=/admin");
    const cookie = handoff.headers.get("set-cookie")?.split(";")[0];
    expect(cookie).toMatch(/^shoesapp_admin=/);
    expect(handoff.headers.get("set-cookie")).toContain("HttpOnly");
    const overview = await fetch(`${baseUrl}/admin/api/overview`, { headers: { Cookie: cookie! } });
    expect(overview.status).toBe(200);

    const reused = await fetch(`${baseUrl}/admin/mobile-handoff`, {
      method: "POST", body: new URLSearchParams({ code: account.handoff }).toString()
    });
    expect(reused.status).toBe(401);
  });

  it("revokes cookies and pending handoffs when an admin is changed", async () => {
    const login = await fetch(`${baseUrl}/admin/api/login`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@example.com", password: "correct-horse-battery-staple" })
    });
    const cookie = login.headers.get("set-cookie")?.split(";")[0];
    const mobile = await fetch(`${baseUrl}/login.php`, {
      method: "POST", headers: { "Content-Type": "application/json", "X-ShoesApp-Admin-Login": "1" },
      body: JSON.stringify({ email: "admin@example.com", password: "correct-horse-battery-staple" })
    });
    const { handoff } = await mobile.json() as { handoff: string };
    mocks.admin.session_version++;
    expect((await fetch(`${baseUrl}/admin/api/me`, { headers: { Cookie: cookie! } })).status).toBe(401);
    expect((await fetch(`${baseUrl}/admin/mobile-handoff`, {
      method: "POST", body: new URLSearchParams({ code: handoff }).toString()
    })).status).toBe(401);
    mocks.admin.is_active = 0;
    expect((await fetch(`${baseUrl}/admin/api/login`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@example.com", password: "correct-horse-battery-staple" })
    })).status).toBe(401);
    mocks.admin.is_active = 1;
  });

  it("applies the current database role to customer and admin sessions", async () => {
    const { createAccessToken } = await import("../security/token.js");
    const customerToken = createAccessToken(mocks.customer);
    mocks.customer.role = "admin";
    expect((await fetch(`${baseUrl}/avatar`, {
      headers: { Authorization: `Bearer ${customerToken}` }
    })).status).toBe(403);
    mocks.customer.role = "customer";

    const login = await fetch(`${baseUrl}/admin/api/login`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@example.com", password: "correct-horse-battery-staple" })
    });
    const cookie = login.headers.get("set-cookie")?.split(";")[0];
    mocks.admin.role = "customer";
    expect((await fetch(`${baseUrl}/admin/api/me`, { headers: { Cookie: cookie! } })).status).toBe(401);
    mocks.admin.role = "admin";
  });

  it("preserves customer sign-in and reserves the admin email", async () => {
    const reserved = await fetch(`${baseUrl}/register.php`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@example.com", password: "new-password-123",
        name: "Admin", phone: "123456789", address: "Test address" })
    });
    expect(await reserved.text()).toBe("KHONG_THANH_CONG");

    const login = await fetch(`${baseUrl}/login.php`, {
      method: "POST", headers: { "Content-Type": "application/json", "X-ShoesApp-Admin-Login": "1" },
      body: JSON.stringify({ email: "customer@example.com", password: "customer-password" })
    });
    expect(login.status).toBe(200);
    const account = await login.json() as { token: string; user: { id: number }; role: string };
    expect(account.role).toBe("customer");
    expect(account.token).toBeTruthy();
    expect(account.user.id).toBe(7);
  });

});
