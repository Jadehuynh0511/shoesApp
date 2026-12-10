import mysql, { type PoolConnection } from "mysql2/promise";
import { config } from "./config.js";

export const db = mysql.createPool({
  ...config.db,
  waitForConnections: true,
  queueLimit: 0,
  charset: "utf8mb4",
  decimalNumbers: true,
  enableKeepAlive: true
});

export async function inTransaction<T>(
  operation: (connection: PoolConnection) => Promise<T>
): Promise<T> {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();
    const result = await operation(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
