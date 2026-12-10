import { randomBytes } from "node:crypto";

const lifetimeMs = 60_000;
type Handoff = { adminId: number; sessionVersion: number };
const pending = new Map<string, Handoff & { expiresAt: number }>();

export function issueAdminHandoff(adminId: number, sessionVersion: number): string {
  const code = randomBytes(32).toString("base64url");
  pending.set(code, { adminId, sessionVersion, expiresAt: Date.now() + lifetimeMs });
  setTimeout(() => pending.delete(code), lifetimeMs).unref();
  return code;
}

export function consumeAdminHandoff(code: string): Handoff | null {
  const entry = pending.get(code);
  pending.delete(code);
  return entry && entry.expiresAt > Date.now() ?
    { adminId: entry.adminId, sessionVersion: entry.sessionVersion } : null;
}
