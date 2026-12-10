import type { Server } from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  query: vi.fn(),
  transactionExecute: vi.fn(),
}));

vi.mock("../db.js", () => ({
  db: { execute: mocks.execute, query: mocks.query },
  inTransaction: async (operation: (connection: object) => Promise<unknown>) =>
    operation({ execute: mocks.transactionExecute }),
}));

describe("checkout and order delivery", () => {
  let server: Server;
  let baseUrl: string;
  let token: string;
  let resetSchemaCache: () => void;

  beforeAll(async () => {
    vi.stubEnv("DB_USER", "checkout-test");
    vi.stubEnv("JWT_SECRET", "checkout-integration-test-secret-at-least-32-characters");
    const [{ app }, { createAccessToken }] = await Promise.all([
      import("../app.js"), import("../security/token.js"),
    ]);
    token = createAccessToken({ id: 101, email: "buyer@example.com" });
    ({ resetAdminSchemaCache: resetSchemaCache } = await import("../admin-schema.js"));
    server = app.listen(0);
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Test server did not start");
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  beforeEach(() => {
    resetSchemaCache();
    mocks.execute.mockReset();
    mocks.query.mockReset();
    mocks.query.mockImplementation(async (sql: string) => sql.includes("SELECT email, role, is_active FROM users") ?
      [[{ email: "buyer@example.com", role: "customer", is_active: 1 }]] :
      [[{ name: "product_archive" }, { name: "product_stock" }]]);
    mocks.transactionExecute.mockReset();
    mocks.transactionExecute.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT id, price FROM product")) return [[{ id: 7, price: 200000 }]];
      if (sql.includes("FROM product_archive")) return [[]];
      if (sql.includes("FROM product_stock")) return [[{ product_id: 7, size: "40", quantity: 10 }]];
      if (sql.includes("INSERT INTO bill (")) return [{ insertId: 55 }];
      return [{ affectedRows: 1 }];
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    vi.unstubAllEnvs();
  });

  it("stores a delivery snapshot and clears a purchased bag in the same transaction", async () => {
    const delivery = { name: "Nguyen An", phone: "0912345678", address: "12 Main Street, Hanoi" };
    const response = await fetch(`${baseUrl}/cart.php`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ arrayDetail: [{ id: 7, quantity: 2, size: "40" }], delivery, fromBag: true }),
    });
    expect(response.status).toBe(200);
    const insert = mocks.transactionExecute.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO bill ("));
    expect(insert?.[1]).toEqual([101, 400000, JSON.stringify({ delivery,
      inventory: [{ id: 7, size: "40", quantity: 2 }] })]);
    expect(mocks.transactionExecute.mock.calls.some(([sql]) => String(sql).includes("DELETE FROM cart"))).toBe(true);

    mocks.execute.mockResolvedValueOnce([[{ id: 55, status: 0, total: 400000, note: JSON.stringify({ delivery }) }]]);
    const history = await fetch(`${baseUrl}/order_history.php`, {
      method: "POST", headers: { Authorization: `Bearer ${token}` },
    });
    expect(history.status).toBe(200);
    expect((await history.json())[0].delivery).toEqual(delivery);
  });

  it("rejects missing delivery details before writing an order", async () => {
    const response = await fetch(`${baseUrl}/cart.php`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ arrayDetail: [{ id: 7, quantity: 1, size: "40" }], fromBag: true }),
    });
    expect(response.status).toBe(400);
    expect(mocks.transactionExecute).not.toHaveBeenCalled();
  });

  it("rejects checkout when tracked stock is insufficient", async () => {
    mocks.query.mockImplementation(async (sql: string) => sql.includes("SELECT email, role, is_active FROM users") ?
      [[{ email: "buyer@example.com", role: "customer", is_active: 1 }]] :
      [[{ name: "product_archive" }, { name: "product_stock" }]]);
    mocks.transactionExecute.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT id, price FROM product")) return [[{ id: 7, price: 200000 }]];
      if (sql.includes("FROM product_archive")) return [[]];
      if (sql.includes("FROM product_stock")) return [[{ product_id: 7, size: "40", quantity: 1 }]];
      return [{ affectedRows: 1 }];
    });
    const response = await fetch(`${baseUrl}/cart.php`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ arrayDetail: [{ id: 7, quantity: 2, size: "40" }],
        delivery: { name: "Nguyen An", phone: "0912345678", address: "12 Main Street, Hanoi" } })
    });
    expect(response.status).toBe(409);
    expect(mocks.transactionExecute.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO bill ("))).toBe(false);
  });

  it("reserves tracked stock with the order", async () => {
    const delivery = { name: "Nguyen An", phone: "0912345678", address: "12 Main Street, Hanoi" };
    mocks.query.mockImplementation(async (sql: string) => sql.includes("SELECT email, role, is_active FROM users") ?
      [[{ email: "buyer@example.com", role: "customer", is_active: 1 }]] :
      [[{ name: "product_archive" }, { name: "product_stock" }]]);
    mocks.transactionExecute.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT id, price FROM product")) return [[{ id: 7, price: 200000 }]];
      if (sql.includes("FROM product_archive")) return [[]];
      if (sql.includes("FROM product_stock")) return [[{ product_id: 7, size: "40", quantity: 3 }]];
      if (sql.includes("INSERT INTO bill (")) return [{ insertId: 56 }];
      return [{ affectedRows: 1 }];
    });
    const response = await fetch(`${baseUrl}/cart.php`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ arrayDetail: [{ id: 7, quantity: 2, size: "40" }], delivery })
    });
    expect(response.status).toBe(200);
    const insert = mocks.transactionExecute.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO bill ("));
    expect(insert?.[1]).toEqual([101, 400000, JSON.stringify({ delivery,
      inventory: [{ id: 7, size: "40", quantity: 2 }] })]);
    expect(mocks.transactionExecute.mock.calls.some(([sql]) => String(sql).includes("UPDATE product_stock SET quantity = quantity -"))).toBe(true);
  });

  it("exposes size availability to the product screen when stock is tracked", async () => {
    mocks.query.mockResolvedValue([[{ name: "product_archive" }, { name: "product_stock" }]]);
    mocks.execute.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT p.id FROM product")) return [[{ id: 7 }]];
      if (sql.includes("FROM product_stock")) return [[
        { size: "39", quantity: 2 }, { size: "40", quantity: 0 }
      ]];
      return [[]];
    });
    const response = await fetch(`${baseUrl}/product_stock.php?id=7`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ tracked: true, totalStock: 2, sizes: [
      { size: "39", quantity: 2 }, { size: "40", quantity: 0 }
    ] });
  });

  it("keeps a sold-out product visible in the catalog", async () => {
    mocks.execute.mockImplementation(async (sql: string) => sql.includes("FROM product p") ?
      [[{ id: 7, nameProduct: "Shoe", stockTotal: 0, images: null }]] : [[]]);
    const response = await fetch(`${baseUrl}/product_detail.php?id=7`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([expect.objectContaining({ id: 7, soldOut: true })]);
  });

  it("rejects increasing bag quantity beyond available stock", async () => {
    mocks.execute.mockImplementation(async (sql: string) => sql.includes("SELECT COALESCE(ps.quantity") ?
      [[{ quantity: 1 }]] : sql.includes("SELECT COUNT(*) AS lines") ? [[{ lines: 1 }]] : [[]]);
    const response = await fetch(`${baseUrl}/change_quantity_cart.php`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: 101, product_id: 7, size: "40", quantity: 2 })
    });
    expect(response.status).toBe(409);
    expect(mocks.execute.mock.calls.some(([sql]) => String(sql).startsWith("UPDATE cart"))).toBe(false);
  });
});
