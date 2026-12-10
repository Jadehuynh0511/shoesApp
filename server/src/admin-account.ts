import type { RowDataPacket } from "mysql2";
import { db } from "./db.js";

export type AdminAccount = RowDataPacket & {
  id: number;
  email: string;
  password_hash: string;
  session_version: number;
  is_active: number;
};

export async function findAdminByEmail(email: string): Promise<AdminAccount | null> {
  const [rows] = await db.execute<AdminAccount[]>(
    "SELECT id, email, password AS password_hash, session_version, is_active FROM users WHERE email = ? AND role = 'admin' LIMIT 1",
    [email]
  );
  return rows[0] || null;
}

export async function findAdminById(id: number): Promise<AdminAccount | null> {
  const [rows] = await db.execute<AdminAccount[]>(
    "SELECT id, email, password AS password_hash, session_version, is_active FROM users WHERE id = ? AND role = 'admin' LIMIT 1",
    [id]
  );
  return rows[0] || null;
}
