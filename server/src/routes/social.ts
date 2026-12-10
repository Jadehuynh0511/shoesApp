import { randomBytes } from "node:crypto";
import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { z } from "zod";
import { db, inTransaction } from "../db.js";
import { HttpError } from "../errors.js";
import { hashPassword } from "../security/password.js";
import { verifySocialToken } from "../security/social-auth.js";
import { createAccessToken, requireAuth } from "../security/token.js";

const router = Router();
const bodySchema = z.object({
  provider: z.enum(["google", "facebook"]),
  token: z.string().min(20).max(8192),
  kind: z.enum(["access", "limited"]).optional(),
  nonce: z.string().optional()
});
type Account = RowDataPacket & {
  id: number; email: string; name: string | null; phone: string | null;
  address: string | null; role: string; is_active: number;
};
const accountColumns = "u.id, u.email, u.name, u.phone, u.address, u.role, u.is_active";
function publicUser(user: Account) {
  return { id: user.id, email: user.email, name: user.name, phone: user.phone, address: user.address };
}
function assertCustomer(user: Account | undefined): asserts user is Account {
  if (!user || user.role !== "customer" || !user.is_active) {
    throw new HttpError(403, "Account is unavailable", "ACCOUNT_UNAVAILABLE");
  }
}

router.post("/social-login.php", async (request, response) => {
  const { provider, token, kind, nonce } = bodySchema.parse(request.body);
  const identity = await verifySocialToken(provider, token, { kind, nonce });
  const [linked] = await db.execute<Account[]>(
    `SELECT ${accountColumns} FROM social_identities s JOIN users u ON u.id = s.user_id
     WHERE s.provider = ? AND s.provider_user_id = ? LIMIT 1`,
    [provider, identity.subject]
  );
  let account = linked[0];
  if (!account) {
    // A matching email is not proof of account ownership. Linking requires a logged-in session.
    account = await inTransaction(async (connection) => {
      const [existing] = await connection.execute<Account[]>(
        `SELECT ${accountColumns} FROM users u WHERE u.email = ? LIMIT 1 FOR UPDATE`, [identity.email]
      );
      if (existing.length) {
        throw new HttpError(409, "Sign in to your existing account, then link this provider in your profile", "ACCOUNT_LINK_REQUIRED");
      }
      const password = await hashPassword(randomBytes(48).toString("base64url"));
      const [inserted] = await connection.execute<ResultSetHeader>(
        "INSERT INTO users (email, password, name, role) VALUES (?, ?, ?, 'customer')",
        [identity.email, password, identity.name]
      );
      await connection.execute(
        "INSERT INTO social_identities (provider, provider_user_id, user_id) VALUES (?, ?, ?)",
        [provider, identity.subject, inserted.insertId]
      );
      const [created] = await connection.execute<Account[]>(
        `SELECT ${accountColumns} FROM users u WHERE u.id = ? LIMIT 1`, [inserted.insertId]
      );
      return created[0];
    });
  }
  assertCustomer(account);
  response.setHeader("Cache-Control", "no-store");
  response.json({ role: "customer", token: createAccessToken(account), user: publicUser(account),
    socialPhoto: identity.photo ?? null });
});

router.post("/social-link.php", requireAuth, async (request, response) => {
  const { provider, token, kind, nonce } = bodySchema.parse(request.body);
  const identity = await verifySocialToken(provider, token, { kind, nonce });
  const userId = request.auth!.userId;
  await inTransaction(async (connection) => {
    const [accounts] = await connection.execute<Account[]>(
      `SELECT ${accountColumns} FROM users u WHERE u.id = ? LIMIT 1 FOR UPDATE`, [userId]
    );
    const account = accounts[0];
    assertCustomer(account);
    if (account.email.toLowerCase() !== identity.email) {
      throw new HttpError(409, "Provider email must match your account email", "SOCIAL_EMAIL_MISMATCH");
    }
    const [linked] = await connection.execute<(RowDataPacket & { user_id: number })[]>(
      "SELECT user_id FROM social_identities WHERE provider = ? AND provider_user_id = ? LIMIT 1 FOR UPDATE",
      [provider, identity.subject]
    );
    const linkedAccount = linked[0];
    if (linkedAccount) {
      if (linkedAccount.user_id !== userId) throw new HttpError(409, "Provider account is already linked", "SOCIAL_ACCOUNT_LINKED");
      return;
    }
    await connection.execute(
      "INSERT INTO social_identities (provider, provider_user_id, user_id) VALUES (?, ?, ?)",
      [provider, identity.subject, userId]
    );
  });
  response.setHeader("Cache-Control", "no-store");
  response.json({ linked: true, provider });
});

export default router;
