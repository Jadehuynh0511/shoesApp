import { OAuth2Client } from "google-auth-library";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";
import { config } from "../config.js";
import { HttpError } from "../errors.js";

export type SocialProvider = "google" | "facebook";
export type SocialIdentity = { provider: SocialProvider; subject: string; email: string; name: string | null; photo?: string };
const googleClient = new OAuth2Client();
const facebookKeys = createRemoteJWKSet(new URL("https://www.facebook.com/.well-known/oauth/openid/jwks/"));

function socialPhotoUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function verifySocialToken(
  provider: SocialProvider, token: string,
  options: { kind?: "access" | "limited"; nonce?: string } = {}
): Promise<SocialIdentity> {
  if (provider === "google") {
    if (!config.googleClientIds.length) throw new HttpError(503, "Google login is not configured", "SOCIAL_LOGIN_NOT_CONFIGURED");
    try {
      const ticket = await googleClient.verifyIdToken({ idToken: token, audience: [...config.googleClientIds] });
      const payload = ticket.getPayload();
      const email = z.email().max(255).safeParse(payload?.email?.toLowerCase());
      if (!payload?.sub || !payload.email_verified || !email.success) throw new Error("Missing verified Google identity");
      return { provider, subject: payload.sub, email: email.data, name: payload.name?.slice(0, 100) ?? null };
    } catch {
      throw new HttpError(401, "Google identity token is invalid", "INVALID_SOCIAL_TOKEN");
    }
  }

  if (!config.facebookAppId || !config.facebookAppSecret) {
    throw new HttpError(503, "Facebook login is not configured", "SOCIAL_LOGIN_NOT_CONFIGURED");
  }
  if (options.kind === "limited") {
    if (!options.nonce || !/^[a-f0-9]{64}$/.test(options.nonce)) {
      throw new HttpError(400, "Facebook login nonce is missing", "INVALID_SOCIAL_NONCE");
    }
    try {
      const { payload } = await jwtVerify(token, facebookKeys, {
        issuer: "https://www.facebook.com", audience: config.facebookAppId, algorithms: ["RS256"]
      });
      if (!payload.sub || !payload.exp || !payload.iat || payload.nonce !== options.nonce) {
        throw new Error("Facebook Limited Login claims are incomplete");
      }
      const email = z.email().max(255).safeParse(
        typeof payload.email === "string" ? payload.email.toLowerCase() : undefined
      );
      if (!email.success) throw new HttpError(422, "Facebook did not provide an email address", "SOCIAL_EMAIL_REQUIRED");
      const photo = socialPhotoUrl(payload.picture);
      return { provider, subject: payload.sub, email: email.data,
        name: typeof payload.name === "string" ? payload.name.slice(0, 100) : null,
        ...(photo ? { photo } : {}) };
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(401, "Facebook identity token is invalid", "INVALID_SOCIAL_TOKEN");
    }
  }
  try {
    const appToken = `${config.facebookAppId}|${config.facebookAppSecret}`;
    const debugUrl = new URL("https://graph.facebook.com/debug_token");
    debugUrl.searchParams.set("input_token", token);
    const debugResponse = await fetch(debugUrl, {
      headers: { Authorization: `Bearer ${appToken}` }, signal: AbortSignal.timeout(8000)
    });
    if (!debugResponse.ok) throw new Error("Facebook debug failed");
    const debug = await debugResponse.json() as { data?: { is_valid?: boolean; app_id?: string; user_id?: string; type?: string; expires_at?: number } };
    const claims = debug.data;
    if (!claims?.is_valid || claims.app_id !== config.facebookAppId || !claims.user_id ||
      (claims.type && claims.type !== "USER") || (claims.expires_at && claims.expires_at <= Date.now() / 1000)) {
      throw new Error("Facebook token claims do not match");
    }
    const profileResponse = await fetch("https://graph.facebook.com/me?fields=id,name,email,picture.type(large)", {
      headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000)
    });
    if (!profileResponse.ok) throw new Error("Facebook profile failed");
    const profile = await profileResponse.json() as {
      id?: string; name?: string; email?: string;
      picture?: { data?: { url?: string } };
    };
    if (profile.id !== claims.user_id) throw new Error("Facebook account mismatch");
    const email = z.email().max(255).safeParse(profile.email?.toLowerCase());
    if (!email.success) throw new HttpError(422, "Facebook did not provide an email address", "SOCIAL_EMAIL_REQUIRED");
    const photo = socialPhotoUrl(profile.picture?.data?.url);
    return { provider, subject: claims.user_id, email: email.data,
      name: profile.name?.slice(0, 100) ?? null, ...(photo ? { photo } : {}) };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(401, "Facebook access token is invalid", "INVALID_SOCIAL_TOKEN");
  }
}
