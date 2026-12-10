import { generateKeyPair, exportJWK, SignJWT } from "jose";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

describe("Facebook Limited Login verification", () => {
  let verifySocialToken: typeof import("./social-auth.js").verifySocialToken;
  let signedToken: string;
  const nonce = "a".repeat(64);

  beforeAll(async () => {
    vi.stubEnv("DB_USER", "social-verification-test");
    vi.stubEnv("JWT_SECRET", "social-verification-test-secret-at-least-32-characters");
    vi.stubEnv("FACEBOOK_APP_ID", "123456");
    vi.stubEnv("FACEBOOK_APP_SECRET", "test-secret");
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const jwk = await exportJWK(publicKey);
    jwk.kid = "test-key";
    jwk.alg = "RS256";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ keys: [jwk] }), {
      status: 200, headers: { "Content-Type": "application/json" }
    })));
    signedToken = await new SignJWT({ nonce, email: "buyer@example.com", name: "Buyer" })
      .setProtectedHeader({ alg: "RS256", kid: "test-key" })
      .setIssuer("https://www.facebook.com")
      .setAudience("123456")
      .setSubject("facebook-sub-1")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);
    ({ verifySocialToken } = await import("./social-auth.js"));
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("accepts a signed token with the expected app and nonce", async () => {
    await expect(verifySocialToken("facebook", signedToken, { kind: "limited", nonce }))
      .resolves.toEqual({ provider: "facebook", subject: "facebook-sub-1",
        email: "buyer@example.com", name: "Buyer" });
  });

  it("rejects a signed token with a different login nonce", async () => {
    await expect(verifySocialToken("facebook", signedToken, { kind: "limited", nonce: "b".repeat(64) }))
      .rejects.toMatchObject({ status: 401, code: "INVALID_SOCIAL_TOKEN" });
  });

  it("rejects a classic access token issued for another Meta app", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
      data: { is_valid: true, app_id: "another-app", user_id: "facebook-sub-1", type: "USER" }
    }), { status: 200 })));
    await expect(verifySocialToken("facebook", "opaque-access-token", { kind: "access" }))
      .rejects.toMatchObject({ status: 401, code: "INVALID_SOCIAL_TOKEN" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
