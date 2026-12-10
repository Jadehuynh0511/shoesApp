import type { Server } from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ execute: vi.fn(), query: vi.fn(), transactionExecute: vi.fn(), verify: vi.fn() }));
vi.mock("../db.js", () => ({
  db: { execute: mocks.execute, query: mocks.query },
  inTransaction: async (operation: (connection: object) => Promise<unknown>) =>
    operation({ execute: mocks.transactionExecute })
}));
vi.mock("../security/social-auth.js", () => ({ verifySocialToken: mocks.verify }));

describe("social account ownership", () => {
  let server: Server;
  let baseUrl: string;
  let userToken: string;
  const post = (path: string, bearer?: string) => fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
    body: JSON.stringify({ provider: "google", token: "valid-provider-token-123456" })
  });

  beforeAll(async () => {
    vi.stubEnv("DB_USER", "social-test");
    vi.stubEnv("JWT_SECRET", "social-integration-test-secret-at-least-32-characters");
    const [{ app }, { createAccessToken }] = await Promise.all([
      import("../app.js"), import("../security/token.js")
    ]);
    userToken = createAccessToken({ id: 9, email: "buyer@example.com" });
    server = app.listen(0);
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Test server did not start");
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  beforeEach(() => {
    mocks.execute.mockReset(); mocks.query.mockReset(); mocks.transactionExecute.mockReset(); mocks.verify.mockReset();
    mocks.verify.mockResolvedValue({ provider: "google", subject: "google-sub-7", email: "buyer@example.com", name: "Buyer" });
    mocks.query.mockResolvedValue([[{ email: "buyer@example.com", role: "customer", is_active: 1 }]]);
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    vi.unstubAllEnvs();
  });

  it("requires an explicit link when a social email matches an existing account", async () => {
    mocks.execute.mockResolvedValueOnce([[]]);
    mocks.transactionExecute.mockResolvedValueOnce([[{ id: 9, email: "buyer@example.com" }]]);
    const response = await post("/social-login.php");
    expect(response.status).toBe(409);
    expect((await response.json()).code).toBe("ACCOUNT_LINK_REQUIRED");
    expect(mocks.transactionExecute.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO users"))).toBe(false);
  });

  it("allows the account owner to link, then sign in with the provider", async () => {
    const account = { id: 9, email: "buyer@example.com", name: "Buyer", phone: null, address: null,
      role: "customer", is_active: 1 };
    mocks.transactionExecute.mockResolvedValueOnce([[account]]).mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);
    const linked = await post("/social-link.php", userToken);
    expect(linked.status).toBe(200);
    expect(mocks.transactionExecute.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO social_identities"))).toBe(true);
    mocks.execute.mockResolvedValueOnce([[account]]);
    const login = await post("/social-login.php");
    expect(login.status).toBe(200);
    const data = await login.json();
    expect(data.user.id).toBe(9);
    expect(typeof data.token).toBe("string");
  });

  it("rejects linking without an account session", async () => {
    const response = await post("/social-link.php");
    expect(response.status).toBe(401);
    expect(mocks.verify).not.toHaveBeenCalled();
  });
});
