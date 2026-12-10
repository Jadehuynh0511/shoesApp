import { mkdtemp, rm } from "node:fs/promises";
import type { Server } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("../db.js", () => ({ db: {
  query: async (_sql: string, values: number[]) => [[{
    email: values[0] === 101 ? "one@example.com" : "two@example.com",
    role: "customer", is_active: 1
  }]]
} }));

describe("account avatar API", () => {
  let server: Server;
  let baseUrl: string;
  let avatarDirectory: string;
  let userOneToken: string;
  let userTwoToken: string;

  beforeAll(async () => {
    avatarDirectory = await mkdtemp(path.join(tmpdir(), "shoesapp-avatar-test-"));
    vi.stubEnv("DB_USER", "avatar-test");
    vi.stubEnv("JWT_SECRET", "avatar-integration-test-secret-at-least-32-characters");
    vi.stubEnv("AVATAR_DIRECTORY", avatarDirectory);
    const [{ app }, { createAccessToken }] = await Promise.all([
      import("../app.js"),
      import("../security/token.js")
    ]);
    userOneToken = createAccessToken({ id: 101, email: "one@example.com" });
    userTwoToken = createAccessToken({ id: 202, email: "two@example.com" });
    server = app.listen(0);
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Test server did not start");
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    await rm(avatarDirectory, { recursive: true, force: true });
    vi.unstubAllEnvs();
  });

  it("requires a valid token and isolates avatars by account", async () => {
    const jpeg = (await sharp({
      create: { width: 8, height: 8, channels: 3, background: "#ffffff" }
    }).jpeg().toBuffer()).toString("base64");
    const withoutToken = await fetch(`${baseUrl}/avatar`);
    expect(withoutToken.status).toBe(401);

    const saved = await fetch(`${baseUrl}/avatar`, {
      method: "POST",
      headers: { Authorization: `Bearer ${userOneToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ image: jpeg })
    });
    expect(saved.status).toBe(200);
    const savedImage = (await saved.json()).image;
    expect(savedImage).toMatch(/^data:image\/jpeg;base64,/);

    const readOne = await fetch(`${baseUrl}/avatar`, {
      headers: { Authorization: `Bearer ${userOneToken}` }
    });
    expect((await readOne.json()).image).toBe(savedImage);

    const readTwo = await fetch(`${baseUrl}/avatar`, {
      headers: { Authorization: `Bearer ${userTwoToken}` }
    });
    expect((await readTwo.json()).image).toBeNull();

    const removed = await fetch(`${baseUrl}/avatar`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${userOneToken}` }
    });
    expect(removed.status).toBe(200);
    const afterRemoval = await fetch(`${baseUrl}/avatar`, {
      headers: { Authorization: `Bearer ${userOneToken}` }
    });
    expect((await afterRemoval.json()).image).toBeNull();
  });
});
