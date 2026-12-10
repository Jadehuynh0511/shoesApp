import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mysql from "mysql2/promise";

const serverDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envPath = path.resolve(serverDirectory, "../.env");
if (!existsSync(envPath)) {
  throw new Error("Create .env at the repository root from .env.example first.");
}
dotenv.config({ path: envPath, quiet: true });

const database = process.env.DB_NAME || "db_app";
if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(database)) {
  throw new Error("DB_NAME must contain only letters, numbers, and underscores.");
}
if (!process.env.DB_USER) throw new Error("DB_USER is missing from .env.");

const host = process.env.DB_HOST || "127.0.0.1";
const allowPublicKeyRetrieval = process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === "true";
if (allowPublicKeyRetrieval &&
    (process.env.NODE_ENV === "production" || !["127.0.0.1", "localhost", "::1"].includes(host))) {
  throw new Error("DB_ALLOW_PUBLIC_KEY_RETRIEVAL is only allowed for a local development database.");
}

const expectedTables = [
  "bill", "bill_detail", "cart", "favor", "images", "product", "product_type",
  "product_archive", "product_stock", "social_identities", "users"
];
const defaultSizes = Array.from({ length: 11 }, (_, index) => String(index + 35));
const defaultQuantity = 10;
const sql = readFileSync(path.join(serverDirectory, "database.sql"), "utf8");
const connection = await mysql.createConnection({
  host,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || "",
  charset: "utf8mb4",
  allowPublicKeyRetrieval,
  multipleStatements: true
});

try {
  const [schemas] = await connection.query(
    "SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?", [database]
  );
  if (schemas.length === 0) {
    await connection.query(`CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  }
  await connection.query(`USE \`${database}\``);

  const [tables] = await connection.query(
    "SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?", [database]
  );
  const present = new Set(tables.map((table) => table.name));
  if (present.size > 0) {
    const missing = expectedTables.filter((table) => !present.has(table) &&
      !["product_archive", "product_stock", "social_identities"].includes(table));
    if (missing.length) {
      throw new Error(`Database ${database} is already populated but missing tables: ${missing.join(", ")}. Back it up and finish its migration before retrying.`);
    }
    if (!present.has("product_archive")) {
      await connection.query(`
        CREATE TABLE product_archive (
          product_id INT NOT NULL PRIMARY KEY,
          archived_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT fk_product_archive_product FOREIGN KEY (product_id)
            REFERENCES product (id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);
    }
    if (!present.has("product_stock")) {
      await connection.query(`
        CREATE TABLE product_stock (
          product_id INT NOT NULL,
          size VARCHAR(20) NOT NULL,
          quantity INT UNSIGNED NOT NULL DEFAULT 0,
          PRIMARY KEY (product_id, size),
          CONSTRAINT fk_product_stock_product FOREIGN KEY (product_id)
            REFERENCES product (id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);
    }
    if (!present.has("social_identities")) {
      await connection.query(`
        CREATE TABLE social_identities (
          provider ENUM('google', 'facebook') NOT NULL,
          provider_user_id VARCHAR(255) NOT NULL,
          user_id INT NOT NULL,
          PRIMARY KEY (provider, provider_user_id),
          KEY idx_social_identities_user (user_id),
          CONSTRAINT fk_social_identities_user FOREIGN KEY (user_id)
            REFERENCES users (id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);
    }
    const [[catalog]] = await connection.query("SELECT COUNT(*) AS count FROM product");
    if (Number(catalog.count) === 0) {
      throw new Error(`Database ${database} has tables but no catalog data. Import the catalog seed before running the app.`);
    }
    const [columns] = await connection.query("SHOW COLUMNS FROM users");
    const columnNames = new Set(columns.map((column) => column.Field));
    const missingAccountColumns = [
      ["role", "ALTER TABLE users ADD COLUMN role ENUM('customer','admin') NOT NULL DEFAULT 'customer'"],
      ["session_version", "ALTER TABLE users ADD COLUMN session_version INT UNSIGNED NOT NULL DEFAULT 1"],
      ["is_active", "ALTER TABLE users ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1"]
    ].filter(([name]) => !columnNames.has(name));
    const nullableCredentials = columns.some((column) =>
      ["email", "password"].includes(column.Field) && column.Null === "YES");
    if (nullableCredentials) {
      const [[incomplete]] = await connection.query(
        "SELECT COUNT(*) AS count FROM users WHERE email IS NULL OR password IS NULL"
      );
      if (Number(incomplete.count) > 0) {
        throw new Error("Existing users have missing email or password values. Repair them before adding NOT NULL constraints.");
      }
    }
    for (const [, statement] of missingAccountColumns) await connection.query(statement);
    if (nullableCredentials) {
      await connection.query("ALTER TABLE users MODIFY COLUMN email VARCHAR(255) NOT NULL, MODIFY COLUMN password VARCHAR(255) NOT NULL");
    }
    console.log(missingAccountColumns.length || nullableCredentials ?
      `Updated account columns in ${database}; existing user rows were preserved.` :
      `Database ${database} is already set up.`);
    if (present.has("admin_users")) {
      console.warn("Legacy admin_users is present but no longer used. Migrate its accounts before removing that table.");
    }
    const [legacyColumns] = await connection.query(`
      SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ? AND DATA_TYPE IN ('float', 'double')
        AND ((TABLE_NAME = 'product' AND COLUMN_NAME = 'price')
          OR (TABLE_NAME = 'bill' AND COLUMN_NAME = 'total')
          OR (TABLE_NAME = 'bill_detail' AND COLUMN_NAME IN ('quantity', 'price')))
    `, [database]);
    if (legacyColumns.length) {
      console.warn("This existing database still has legacy FLOAT money/quantity columns. It was left unchanged; fresh imports use DECIMAL and integer types.");
    }
  } else {
    await connection.query(sql);
    const [[catalog]] = await connection.query("SELECT COUNT(*) AS count FROM product");
    const [created] = await connection.query(
      "SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?", [database]
    );
    const createdNames = new Set(created.map((table) => table.name));
    const missing = expectedTables.filter((table) => !createdNames.has(table));
    if (missing.length || Number(catalog.count) === 0) {
      throw new Error(`Database import is incomplete. Missing tables: ${missing.join(", ") || "none"}; catalog products: ${catalog.count}.`);
    }
    console.log(`Database ${database} is ready: ${catalog.count} catalog products and all ${expectedTables.length} tables.`);
  }
  const [untracked] = await connection.query(`
    SELECT p.id FROM product p
    LEFT JOIN product_stock ps ON ps.product_id = p.id
    WHERE ps.product_id IS NULL
  `);
  if (untracked.length) {
    await connection.beginTransaction();
    try {
      for (const product of untracked) {
        await connection.query(
          `INSERT INTO product_stock (product_id, size, quantity) VALUES ${defaultSizes.map(() => "(?, ?, ?)").join(", ")}`,
          defaultSizes.flatMap((size) => [product.id, size, defaultQuantity])
        );
      }
      await connection.commit();
      console.log(`Initialized ${untracked.length} products with ${defaultQuantity} pairs per size (35-45).`);
    } catch (error) {
      await connection.rollback();
      throw error;
    }
  }
} finally {
  await connection.end();
}
