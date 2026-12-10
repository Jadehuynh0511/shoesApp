import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import bcrypt from "bcryptjs";
import { z } from "zod";
import type { AdminAccount } from "../admin-account.js";
import { db, inTransaction } from "../db.js";
import { HttpError } from "../errors.js";

const router = Router();
const idSchema = z.coerce.number().int().positive();
const passwordSchema = z.string().min(12, "Use at least 12 characters")
  .refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Password must be at most 72 bytes");

router.get("/", async (_request, response) => {
  const [rows] = await db.query<RowDataPacket[]>(
    "SELECT id, email, is_active FROM users WHERE role = 'admin' ORDER BY id"
  );
  response.setHeader("Cache-Control", "no-store");
  response.json(rows.map((row) => ({ id: row.id, email: row.email, active: Boolean(row.is_active) })));
});

router.post("/", async (request, response) => {
  const { email, password } = z.object({
    email: z.email().max(255).transform((value) => value.toLowerCase()),
    password: passwordSchema
  }).parse(request.body);
  const hash = await bcrypt.hash(password, 12);
  const [result] = await db.execute<ResultSetHeader>(
    "INSERT INTO users (email, password, role) VALUES (?, ?, 'admin')", [email, hash]
  );
  response.status(201).json({ id: result.insertId, email, active: true });
});

router.patch("/:id/status", async (request, response) => {
  const id = idSchema.parse(request.params.id);
  const { active } = z.object({ active: z.boolean() }).parse(request.body);
  const current = response.locals.admin as AdminAccount;
  if (!active && id === current.id) {
    throw new HttpError(409, "You cannot deactivate your own account", "SELF_DEACTIVATION");
  }
  await inTransaction(async (connection) => {
    const [activeAdmins] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE role = 'admin' AND is_active = 1 ORDER BY id FOR UPDATE"
    );
    const [accounts] = await connection.execute<RowDataPacket[]>(
      "SELECT id, is_active FROM users WHERE id = ? AND role = 'admin' FOR UPDATE", [id]
    );
    const account = accounts[0];
    if (!account) throw new HttpError(404, "Admin not found", "ADMIN_NOT_FOUND");
    if (!active && account.is_active && activeAdmins.length <= 1) {
      throw new HttpError(409, "Keep at least one active admin", "LAST_ADMIN");
    }
    if (Boolean(account.is_active) !== active) {
      await connection.execute(
        "UPDATE users SET is_active = ?, session_version = session_version + 1 WHERE id = ? AND role = 'admin'",
        [active ? 1 : 0, id]
      );
    }
  });
  response.json({ id, active });
});

router.patch("/:id/password", async (request, response) => {
  const id = idSchema.parse(request.params.id);
  const { currentPassword, newPassword } = z.object({
    currentPassword: z.string().min(1), newPassword: passwordSchema
  }).parse(request.body);
  const current = response.locals.admin as AdminAccount;
  if (!await bcrypt.compare(currentPassword, current.password_hash)) {
    throw new HttpError(403, "Your current password is incorrect", "INVALID_CURRENT_PASSWORD");
  }
  const hash = await bcrypt.hash(newPassword, 12);
  const [result] = await db.execute<ResultSetHeader>(
    "UPDATE users SET password = ?, session_version = session_version + 1 WHERE id = ? AND role = 'admin'",
    [hash, id]
  );
  if (!result.affectedRows) throw new HttpError(404, "Admin not found", "ADMIN_NOT_FOUND");
  response.sendStatus(204);
});

export default router;
