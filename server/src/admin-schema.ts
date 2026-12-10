import type { RowDataPacket } from "mysql2";
import { db } from "./db.js";

type SchemaStatus = { archive: boolean; stock: boolean };
let cached: { until: number; status: SchemaStatus } | null = null;

export async function adminSchemaStatus(): Promise<SchemaStatus> {
  if (cached && cached.until > Date.now()) return cached.status;
  const [rows] = await db.query<RowDataPacket[]>(`
    SELECT TABLE_NAME AS name FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('product_archive', 'product_stock')
  `);
  const names = new Set(rows.map((row) => String(row.name)));
  const status = { archive: names.has("product_archive"), stock: names.has("product_stock") };
  cached = { until: Date.now() + 15_000, status };
  return status;
}

export function resetAdminSchemaCache() {
  cached = null;
}
