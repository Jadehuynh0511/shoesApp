import type { Server } from "node:http";
import bcrypt from "bcryptjs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ execute: vi.fn(), query: vi.fn(), transactionExecute: vi.fn(),
  admin: { id: 1, email: "admin@example.com", password_hash: "", session_version: 1, is_active: 1 }
}));
vi.mock("../admin-account.js", () => ({
  findAdminByEmail: async (email: string) => email === mocks.admin.email ? mocks.admin : null,
  findAdminById: async (id: number) => id === mocks.admin.id ? mocks.admin : null
}));
vi.mock("../admin-schema.js", () => ({ adminSchemaStatus: async () => ({ archive: true, stock: true }) }));
vi.mock("../db.js", () => ({
  db: { execute: mocks.execute, query: mocks.query },
  inTransaction: async (operation: (connection: object) => Promise<unknown>) =>
    operation({ execute: mocks.transactionExecute })
}));

describe("admin management", () => {
  let server: Server;
  let baseUrl: string;
  let cookie: string;

  beforeAll(async () => {
    vi.stubEnv("DB_USER", "admin-management-test");
    vi.stubEnv("JWT_SECRET", "customer-test-secret-at-least-32-characters");
    mocks.admin.password_hash = await bcrypt.hash("strong-admin-password", 12);
    const { app } = await import("../app.js");
    server = app.listen(0);
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Test server did not start");
    baseUrl = `http://127.0.0.1:${address.port}`;
    const response = await fetch(`${baseUrl}/admin/api/login`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@example.com", password: "strong-admin-password" })
    });
    cookie = response.headers.get("set-cookie")!.split(";")[0]!;
  });

  beforeEach(() => {
    mocks.execute.mockReset(); mocks.query.mockReset(); mocks.transactionExecute.mockReset();
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    vi.unstubAllEnvs();
  });

  it("requires the admin session and a write request header before creating a draft", async () => {
    const body = JSON.stringify({ name: "Run Star Blue", categoryId: 2, price: 2500000,
      color: "Blue", material: "High Top", description: "A platform sneaker" });
    const noSession = await fetch(`${baseUrl}/admin/api/products`, {
      method: "POST", headers: { "Content-Type": "application/json", "X-Admin-Request": "1" }, body
    });
    expect(noSession.status).toBe(401);
    const noHeader = await fetch(`${baseUrl}/admin/api/products`, {
      method: "POST", headers: { Cookie: cookie, "Content-Type": "application/json" }, body
    });
    expect(noHeader.status).toBe(403);
    mocks.transactionExecute.mockImplementation(async (sql: string) =>
      sql.includes("INSERT INTO product (") ? [{ insertId: 80 }] : [{ affectedRows: 1 }]);
    const created = await fetch(`${baseUrl}/admin/api/products`, {
      method: "POST", headers: { Cookie: cookie, "Content-Type": "application/json", "X-Admin-Request": "1" }, body
    });
    expect(created.status).toBe(201);
    expect(await created.json()).toEqual({ id: 80, archived: true });
    expect(mocks.transactionExecute.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO product_archive"))).toBe(true);
  });

  it("creates administrators in users and protects the last active admin", async () => {
    mocks.execute.mockImplementation(async (sql: string) =>
      sql.includes("INSERT INTO users") ? [{ insertId: 2 }] : [[]]);
    const created = await fetch(`${baseUrl}/admin/api/admins`, {
      method: "POST", headers: { Cookie: cookie, "Content-Type": "application/json", "X-Admin-Request": "1" },
      body: JSON.stringify({ email: "second@example.com", password: "strong-second-password" })
    });
    expect(created.status).toBe(201);
    expect(mocks.execute.mock.calls.some(([sql, values]) =>
      String(sql).includes("INSERT INTO users") && String(values[0]) === "second@example.com" &&
      String(values[1]).startsWith("$2"))).toBe(true);

    mocks.transactionExecute.mockImplementation(async (sql: string) => {
      if (sql.includes("is_active = 1 ORDER BY id FOR UPDATE")) return [[{ id: 1 }]];
      if (sql.includes("id = ? AND role = 'admin' FOR UPDATE")) return [[{ id: 2, is_active: 1 }]];
      return [{ affectedRows: 1 }];
    });
    const last = await fetch(`${baseUrl}/admin/api/admins/2/status`, {
      method: "PATCH", headers: { Cookie: cookie, "Content-Type": "application/json", "X-Admin-Request": "1" },
      body: JSON.stringify({ active: false })
    });
    expect(last.status).toBe(409);
    expect(mocks.transactionExecute.mock.calls.some(([sql]) => String(sql).startsWith("UPDATE users"))).toBe(false);

    const self = await fetch(`${baseUrl}/admin/api/admins/1/status`, {
      method: "PATCH", headers: { Cookie: cookie, "Content-Type": "application/json", "X-Admin-Request": "1" },
      body: JSON.stringify({ active: false })
    });
    expect(self.status).toBe(409);
  });

  it("requires the acting admin password to change another admin password", async () => {
    mocks.execute.mockResolvedValue([{ affectedRows: 1 }]);
    const request = (currentPassword: string) => fetch(`${baseUrl}/admin/api/admins/2/password`, {
      method: "PATCH", headers: { Cookie: cookie, "Content-Type": "application/json", "X-Admin-Request": "1" },
      body: JSON.stringify({ currentPassword, newPassword: "new-strong-password" })
    });
    expect((await request("wrong-password")).status).toBe(403);
    expect(mocks.execute).not.toHaveBeenCalled();
    expect((await request("strong-admin-password")).status).toBe(204);
    expect(mocks.execute.mock.calls.some(([sql, values]) =>
      String(sql).includes("session_version = session_version + 1") &&
      String(values[0]).startsWith("$2"))).toBe(true);
  });

  it("keeps draft products out of the customer catalog", async () => {
    mocks.query.mockResolvedValue([[]]);
    const catalog = await fetch(`${baseUrl}/`);
    expect(catalog.status).toBe(200);
    expect(String(mocks.query.mock.calls[0]?.[0])).toMatch(/NOT EXISTS\s*\(\s*SELECT 1\s+FROM product_archive/);
  });

  it("keeps admin accounts out of the customer list", async () => {
    mocks.execute.mockResolvedValue([[]]);
    const response = await fetch(`${baseUrl}/admin/api/customers?query=admin`, {
      headers: { Cookie: cookie }
    });
    expect(response.status).toBe(200);
    const sql = mocks.execute.mock.calls.map(([statement]) => String(statement));
    expect(sql.filter((statement) => statement.includes("FROM users u"))).toHaveLength(2);
    expect(sql.filter((statement) => statement.includes("FROM users u"))
      .every((statement) => statement.includes("u.role = 'customer'"))).toBe(true);
  });

  it("restores reserved stock once when cancelling an order", async () => {
    let status = 0;
    const note = JSON.stringify({ delivery: { name: "An", phone: "0912345678", address: "Hanoi" },
      inventory: [{ id: 7, size: "40", quantity: 2 }] });
    mocks.transactionExecute.mockImplementation(async (sql: string, values: unknown[]) => {
      if (sql.includes("SELECT id, status, note FROM bill")) return [[{ id: 55, status, note }]];
      if (sql.includes("UPDATE bill SET status")) { status = Number(values[0]); return [{ affectedRows: 1 }]; }
      return [{ affectedRows: 1 }];
    });
    const request = () => fetch(`${baseUrl}/admin/api/orders/55/status`, {
      method: "PATCH", headers: { Cookie: cookie, "Content-Type": "application/json", "X-Admin-Request": "1" },
      body: JSON.stringify({ status: 3 })
    });
    expect((await request()).status).toBe(200);
    expect((await request()).status).toBe(200);
    const restocks = mocks.transactionExecute.mock.calls.filter(([sql]) =>
      String(sql).includes("INSERT INTO product_stock"));
    expect(restocks).toHaveLength(1);
    expect(restocks[0]?.[1]).toEqual([7, "40", 2]);
  });

  it("keeps the last photo on a published product", async () => {
    mocks.transactionExecute.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT id FROM product WHERE")) return [[{ id: 12 }]];
      if (sql.includes("SELECT id, link FROM images")) return [[{ id: 3, link: "admin/test.jpg" }]];
      if (sql.includes("SELECT product_id FROM product_archive")) return [[]];
      return [{ affectedRows: 1 }];
    });
    const response = await fetch(`${baseUrl}/admin/api/products/12/images/3/0`, {
      method: "DELETE", headers: { Cookie: cookie, "X-Admin-Request": "1" }
    });
    expect(response.status).toBe(409);
    expect(mocks.transactionExecute.mock.calls.some(([sql]) => String(sql).startsWith("DELETE FROM images"))).toBe(false);
  });
});
