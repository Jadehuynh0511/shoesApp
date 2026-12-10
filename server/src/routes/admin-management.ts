import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { z } from "zod";
import { adminSchemaStatus } from "../admin-schema.js";
import { config } from "../config.js";
import { db, inTransaction } from "../db.js";
import { HttpError } from "../errors.js";
import { normalizeProductImage } from "../security/product-image.js";
import adminAccounts from "./admin-accounts.js";

const router = Router();
const uploadDirectory = config.productUploadDirectory;
const positiveId = z.coerce.number().int().positive();
const pageNumber = z.coerce.number().int().positive().default(1);
const defaultSizes = Array.from({ length: 11 }, (_, index) => String(index + 35));
const defaultQuantity = 10;
const productBody = z.object({
  name: z.string().trim().min(2).max(100),
  categoryId: positiveId,
  price: z.coerce.number().finite().nonnegative().max(1_000_000_000),
  color: z.string().trim().max(255).default(""),
  material: z.string().trim().max(255).default(""),
  description: z.string().trim().min(1).max(30_000),
  isNew: z.boolean().default(false),
  inCollection: z.boolean().default(false)
});

function idFrom(value: unknown): number { return positiveId.parse(value); }
function noStore(response: { setHeader(name: string, value: string): unknown }) {
  response.setHeader("Cache-Control", "no-store");
}
function imageEntries(rows: RowDataPacket[]) {
  return rows.flatMap((row) => String(row.link).split("|").map((part, index) => ({
    id: Number(row.id), index, link: part.trim()
  })).filter((item) => item.link));
}
function uploadedImagePath(link: string): string | null {
  const match = /^admin\/([0-9a-f-]{36}\.jpg)$/.exec(link);
  return match ? path.join(uploadDirectory, match[1]!) : null;
}
async function requireProduct(id: number) {
  const [rows] = await db.execute<RowDataPacket[]>("SELECT id FROM product WHERE id = ? LIMIT 1", [id]);
  if (!rows.length) throw new HttpError(404, "Product not found", "PRODUCT_NOT_FOUND");
}

// A cookie is sent automatically by browsers, so mutations also require a custom header.
router.use((request, response, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return next();
  if (request.get("x-admin-request") !== "1") {
    response.status(403).json({ message: "Admin request header required" });
    return;
  }
  const origin = request.get("origin");
  if (origin && origin !== `${request.protocol}://${request.get("host")}`) {
    response.status(403).json({ message: "Cross-origin admin request blocked" });
    return;
  }
  next();
});

router.use("/admins", adminAccounts);

router.get("/setup", async (_request, response) => {
  noStore(response);
  response.json(await adminSchemaStatus());
});

router.get("/categories", async (_request, response) => {
  const [rows] = await db.query<RowDataPacket[]>(`
    SELECT t.id, t.name, COUNT(p.id) AS productCount
    FROM product_type t LEFT JOIN product p ON p.id_type = t.id
    GROUP BY t.id, t.name ORDER BY t.id DESC
  `);
  noStore(response);
  response.json(rows.map((row) => ({ ...row, productCount: Number(row.productCount) })));
});

router.post("/categories", async (request, response) => {
  const { name } = z.object({ name: z.string().trim().min(2).max(100) }).parse(request.body);
  const [result] = await db.execute<ResultSetHeader>("INSERT INTO product_type (name) VALUES (?)", [name]);
  response.status(201).json({ id: result.insertId, name });
});

router.put("/categories/:id", async (request, response) => {
  const id = idFrom(request.params.id);
  const { name } = z.object({ name: z.string().trim().min(2).max(100) }).parse(request.body);
  const [existing] = await db.execute<RowDataPacket[]>("SELECT id FROM product_type WHERE id = ? LIMIT 1", [id]);
  if (!existing.length) throw new HttpError(404, "Category not found", "CATEGORY_NOT_FOUND");
  await db.execute("UPDATE product_type SET name = ? WHERE id = ?", [name, id]);
  response.json({ id, name });
});

router.delete("/categories/:id", async (request, response) => {
  const id = idFrom(request.params.id);
  const [result] = await db.execute<ResultSetHeader>("DELETE FROM product_type WHERE id = ?", [id]);
  if (!result.affectedRows) throw new HttpError(404, "Category not found", "CATEGORY_NOT_FOUND");
  response.sendStatus(204);
});

router.get("/products", async (request, response) => {
  const { page, query, categoryId, visibility } = z.object({
    page: pageNumber,
    query: z.string().trim().max(100).default(""),
    categoryId: positiveId.optional(),
    visibility: z.enum(["all", "published", "draft"]).default("all")
  }).parse(request.query);
  const schema = await adminSchemaStatus();
  if (visibility === "draft" && !schema.archive) {
    response.json({ items: [], total: 0, page });
    return;
  }
  const conditions: string[] = ["1=1"];
  const values: (string | number)[] = [];
  if (query) { conditions.push("p.name LIKE ?"); values.push(`%${query}%`); }
  if (categoryId) { conditions.push("p.id_type = ?"); values.push(categoryId); }
  if (schema.archive && visibility !== "all") conditions.push(visibility === "draft" ? "a.product_id IS NOT NULL" : "a.product_id IS NULL");
  const archiveJoin = schema.archive ? "LEFT JOIN product_archive a ON a.product_id = p.id" : "";
  const archiveField = schema.archive ? "(a.product_id IS NOT NULL)" : "0";
  const stockJoin = schema.stock ? "LEFT JOIN (SELECT product_id, SUM(quantity) AS quantity FROM product_stock GROUP BY product_id) s ON s.product_id = p.id" : "";
  const stockFields = schema.stock ? "(s.product_id IS NOT NULL) AS stockTracked, COALESCE(s.quantity, 0) AS stockTotal" : "0 AS stockTracked, 0 AS stockTotal";
  const where = conditions.join(" AND ");
  const [countRows] = await db.execute<RowDataPacket[]>(`
    SELECT COUNT(*) AS total FROM product p ${archiveJoin} WHERE ${where}
  `, values);
  const [rows] = await db.execute<RowDataPacket[]>(`
    SELECT p.id, p.name, p.id_type AS categoryId, t.name AS categoryName, p.price,
      p.color, p.material, p.new AS isNew, p.inCollection,
      ${archiveField} AS archived, ${stockFields},
      (SELECT i.link FROM images i WHERE i.id_product = p.id ORDER BY i.id LIMIT 1) AS image
    FROM product p JOIN product_type t ON t.id = p.id_type
    ${archiveJoin} ${stockJoin}
    WHERE ${where} ORDER BY p.id DESC LIMIT ? OFFSET ?
  `, [...values, 20, (page - 1) * 20]);
  noStore(response);
  response.json({ items: rows, total: Number(countRows[0]?.total || 0), page });
});

router.get("/products/:id", async (request, response) => {
  const id = idFrom(request.params.id);
  const schema = await adminSchemaStatus();
  const archiveJoin = schema.archive ? "LEFT JOIN product_archive a ON a.product_id = p.id" : "";
  const archiveField = schema.archive ? "(a.product_id IS NOT NULL)" : "0";
  const [rows] = await db.execute<RowDataPacket[]>(`
    SELECT p.id, p.name, p.id_type AS categoryId, p.price, p.color, p.material,
      p.description, p.new AS isNew, p.inCollection, ${archiveField} AS archived
    FROM product p ${archiveJoin} WHERE p.id = ? LIMIT 1
  `, [id]);
  if (!rows.length) throw new HttpError(404, "Product not found", "PRODUCT_NOT_FOUND");
  const [images] = await db.execute<RowDataPacket[]>("SELECT id, link FROM images WHERE id_product = ? ORDER BY id", [id]);
  const [stock] = schema.stock ? await db.execute<RowDataPacket[]>(
    "SELECT size, quantity FROM product_stock WHERE product_id = ? ORDER BY size", [id]
  ) : [[] as RowDataPacket[]];
  noStore(response);
  response.json({ ...rows[0], images: imageEntries(images), stock, stockTracked: stock.length > 0 });
});

router.post("/products", async (request, response) => {
  const schema = await adminSchemaStatus();
  if (!schema.archive || !schema.stock) throw new HttpError(503, "Run the admin database migration first", "MIGRATION_REQUIRED");
  const body = productBody.parse(request.body);
  const id = await inTransaction(async (connection) => {
    const [result] = await connection.execute<ResultSetHeader>(`
      INSERT INTO product (name, id_type, price, color, material, description, \`new\`, inCollection)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [body.name, body.categoryId, body.price, body.color, body.material,
      body.description, Number(body.isNew), Number(body.inCollection)]);
    await connection.execute("INSERT INTO product_archive (product_id) VALUES (?)", [result.insertId]);
    for (const size of defaultSizes) {
      await connection.execute("INSERT INTO product_stock (product_id, size, quantity) VALUES (?, ?, ?)",
        [result.insertId, size, defaultQuantity]);
    }
    return result.insertId;
  });
  response.status(201).json({ id, archived: true });
});

router.put("/products/:id", async (request, response) => {
  const id = idFrom(request.params.id);
  const body = productBody.parse(request.body);
  await requireProduct(id);
  await db.execute(`
    UPDATE product SET name = ?, id_type = ?, price = ?, color = ?, material = ?,
      description = ?, \`new\` = ?, inCollection = ? WHERE id = ?
  `, [body.name, body.categoryId, body.price, body.color, body.material,
    body.description, Number(body.isNew), Number(body.inCollection), id]);
  response.json({ id });
});

router.put("/products/:id/publish", async (request, response) => {
  const id = idFrom(request.params.id);
  const { published } = z.object({ published: z.boolean() }).parse(request.body);
  const schema = await adminSchemaStatus();
  if (!schema.archive) throw new HttpError(503, "Run the admin database migration first", "MIGRATION_REQUIRED");
  await inTransaction(async (connection) => {
    const [product] = await connection.execute<RowDataPacket[]>("SELECT id FROM product WHERE id = ? FOR UPDATE", [id]);
    if (!product.length) throw new HttpError(404, "Product not found", "PRODUCT_NOT_FOUND");
    if (published) {
      const [images] = await connection.execute<RowDataPacket[]>("SELECT id FROM images WHERE id_product = ? LIMIT 1", [id]);
      if (!images.length) throw new HttpError(409, "Add a product photo before publishing", "PHOTO_REQUIRED");
      if (schema.stock) {
        const [sizes] = await connection.execute<RowDataPacket[]>("SELECT size FROM product_stock WHERE product_id = ? LIMIT 1", [id]);
        if (!sizes.length) throw new HttpError(409, "Set stock by size before publishing", "STOCK_REQUIRED");
      }
      await connection.execute("DELETE FROM product_archive WHERE product_id = ?", [id]);
    } else {
      await connection.execute("INSERT IGNORE INTO product_archive (product_id) VALUES (?)", [id]);
    }
  });
  response.json({ id, archived: !published });
});

router.put("/products/:id/stock", async (request, response) => {
  const id = idFrom(request.params.id);
  if (!(await adminSchemaStatus()).stock) throw new HttpError(503, "Run the admin database migration first", "MIGRATION_REQUIRED");
  const { sizes } = z.object({ sizes: z.array(z.object({
    size: z.string().trim().min(1).max(20), quantity: z.number().int().min(0).max(1_000_000)
  })).min(1).max(50) }).parse(request.body);
  if (new Set(sizes.map((item) => item.size)).size !== sizes.length) {
    throw new HttpError(400, "Each size can appear only once", "DUPLICATE_SIZE");
  }
  await requireProduct(id);
  await inTransaction(async (connection) => {
    const [product] = await connection.execute<RowDataPacket[]>("SELECT id FROM product WHERE id = ? FOR UPDATE", [id]);
    if (!product.length) throw new HttpError(404, "Product not found", "PRODUCT_NOT_FOUND");
    await connection.execute("DELETE FROM product_stock WHERE product_id = ?", [id]);
    for (const item of sizes) {
      await connection.execute("INSERT INTO product_stock (product_id, size, quantity) VALUES (?, ?, ?)",
        [id, item.size, item.quantity]);
    }
  });
  response.json({ id, stockTracked: true, stock: sizes });
});

router.post("/products/:id/images", async (request, response) => {
  const id = idFrom(request.params.id);
  await requireProduct(id);
  const { image } = z.object({ image: z.string().min(1).max(7_000_000) }).parse(request.body);
  const [existing] = await db.execute<RowDataPacket[]>("SELECT id, link FROM images WHERE id_product = ?", [id]);
  if (imageEntries(existing).length >= 12) throw new HttpError(409, "Maximum 12 images per product", "IMAGE_LIMIT");
  const bytes = await normalizeProductImage(image);
  const filename = `${randomUUID()}.jpg`;
  const link = `admin/${filename}`;
  await mkdir(uploadDirectory, { recursive: true });
  const file = path.join(uploadDirectory, filename);
  await writeFile(file, bytes, { flag: "wx" });
  try {
    const [result] = await db.execute<ResultSetHeader>("INSERT INTO images (link, id_product) VALUES (?, ?)", [link, id]);
    response.status(201).json({ id: result.insertId, index: 0, link });
  } catch (error) {
    await unlink(file).catch(() => {});
    throw error;
  }
});

router.delete("/products/:id/images/:imageId/:index", async (request, response) => {
  const productId = idFrom(request.params.id);
  const imageId = idFrom(request.params.imageId);
  const index = z.coerce.number().int().nonnegative().parse(request.params.index);
  const schema = await adminSchemaStatus();
  const removed = await inTransaction(async (connection) => {
    const [products] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM product WHERE id = ? FOR UPDATE", [productId]
    );
    if (!products.length) throw new HttpError(404, "Product not found", "PRODUCT_NOT_FOUND");
    const [rows] = await connection.execute<RowDataPacket[]>(
      "SELECT id, link FROM images WHERE id_product = ? ORDER BY id FOR UPDATE", [productId]
    );
    const target = rows.find((row) => Number(row.id) === imageId);
    if (!target) throw new HttpError(404, "Image not found", "IMAGE_NOT_FOUND");
    const links = String(target.link).split("|").map((item) => item.trim()).filter(Boolean);
    if (index >= links.length) throw new HttpError(404, "Image not found", "IMAGE_NOT_FOUND");
    if (imageEntries(rows).length === 1) {
      const [drafts] = schema.archive ? await connection.execute<RowDataPacket[]>(
        "SELECT product_id FROM product_archive WHERE product_id = ?", [productId]
      ) : [[] as RowDataPacket[]];
      if (!drafts.length) throw new HttpError(409, "Move this product to drafts before removing its last photo", "PHOTO_REQUIRED");
    }
    const [link] = links.splice(index, 1);
    if (links.length) {
      await connection.execute("UPDATE images SET link = ? WHERE id = ?", [links.join(" | "), imageId]);
    } else {
      await connection.execute("DELETE FROM images WHERE id = ?", [imageId]);
    }
    return link!;
  });
  const file = uploadedImagePath(removed);
  if (file) await unlink(file).catch(() => {});
  response.sendStatus(204);
});

router.delete("/products/:id", async (request, response) => {
  const id = idFrom(request.params.id);
  await requireProduct(id);
  const schema = await adminSchemaStatus();
  const files = await inTransaction(async (connection) => {
    const [references] = await connection.execute<RowDataPacket[]>(`
      SELECT (SELECT COUNT(*) FROM bill_detail WHERE id_product = ?) AS orders,
        (SELECT COUNT(*) FROM cart WHERE product_id = ?) AS carts,
        (SELECT COUNT(*) FROM favor WHERE product_id = ?) AS favorites
    `, [id, id, id]);
    if (Number(references[0]?.orders) || Number(references[0]?.carts) || Number(references[0]?.favorites)) {
      throw new HttpError(409, "This product is in an order, bag, or favorites. Archive it instead.", "PRODUCT_IN_USE");
    }
    const [images] = await connection.execute<RowDataPacket[]>("SELECT link FROM images WHERE id_product = ?", [id]);
    await connection.execute("DELETE FROM images WHERE id_product = ?", [id]);
    if (schema.stock) await connection.execute("DELETE FROM product_stock WHERE product_id = ?", [id]);
    if (schema.archive) await connection.execute("DELETE FROM product_archive WHERE product_id = ?", [id]);
    await connection.execute("DELETE FROM product WHERE id = ?", [id]);
    return imageEntries(images).map((entry) => uploadedImagePath(entry.link)).filter((file): file is string => Boolean(file));
  });
  await Promise.all(files.map((file) => unlink(file).catch(() => {})));
  response.sendStatus(204);
});

function parsedOrderNote(value: unknown): Record<string, unknown> {
  if (typeof value !== "string") return {};
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch { return {}; }
}

router.get("/orders", async (request, response) => {
  const { page, query, status } = z.object({
    page: pageNumber,
    query: z.string().trim().max(100).default(""),
    status: z.coerce.number().int().min(0).max(3).optional()
  }).parse(request.query);
  const where = ["1=1"];
  const values: (string | number)[] = [];
  if (query) {
    where.push("(CAST(b.id AS CHAR) LIKE ? OR u.name LIKE ? OR u.email LIKE ?)");
    values.push(`%${query}%`, `%${query}%`, `%${query}%`);
  }
  if (status !== undefined) { where.push("b.status = ?"); values.push(status); }
  const condition = where.join(" AND ");
  const [countRows] = await db.execute<RowDataPacket[]>(`
    SELECT COUNT(*) AS total FROM bill b JOIN users u ON u.id = b.id_customer WHERE ${condition}
  `, values);
  const [rows] = await db.execute<RowDataPacket[]>(`
    SELECT b.id, b.date_order AS dateOrder, b.status, b.total, b.note,
      u.id AS customerId, u.name AS customerName, u.email AS customerEmail,
      (SELECT COUNT(*) FROM bill_detail bd WHERE bd.id_bill = b.id) AS itemCount
    FROM bill b JOIN users u ON u.id = b.id_customer
    WHERE ${condition}
    ORDER BY b.date_order DESC, b.id DESC LIMIT ? OFFSET ?
  `, [...values, 20, (page - 1) * 20]);
  noStore(response);
  response.json({ items: rows.map(({ note, ...row }) => ({
    ...row, itemCount: Number(row.itemCount || 0), delivery: parsedOrderNote(note).delivery || null
  })), total: Number(countRows[0]?.total || 0), page });
});

router.get("/orders/:id", async (request, response) => {
  const id = idFrom(request.params.id);
  const [orders] = await db.execute<RowDataPacket[]>(`
    SELECT b.id, b.date_order AS dateOrder, b.status, b.total, b.note,
      u.id AS customerId, u.name AS customerName, u.email AS customerEmail,
      u.phone AS customerPhone, u.address AS customerAddress
    FROM bill b JOIN users u ON u.id = b.id_customer WHERE b.id = ? LIMIT 1
  `, [id]);
  if (!orders.length) throw new HttpError(404, "Order not found", "ORDER_NOT_FOUND");
  const [items] = await db.execute<RowDataPacket[]>(`
    SELECT bd.id, bd.id_product AS productId, p.name, bd.size, bd.quantity,
      bd.price, (bd.quantity * bd.price) AS lineTotal,
      (SELECT i.link FROM images i WHERE i.id_product = bd.id_product ORDER BY i.id LIMIT 1) AS image
    FROM bill_detail bd LEFT JOIN product p ON p.id = bd.id_product
    WHERE bd.id_bill = ? ORDER BY bd.id
  `, [id]);
  const { note, ...order } = orders[0]!;
  noStore(response);
  response.json({ ...order, delivery: parsedOrderNote(note).delivery || null, items });
});

router.patch("/orders/:id/status", async (request, response) => {
  const id = idFrom(request.params.id);
  const { status: nextStatus } = z.object({ status: z.number().int().min(0).max(3) }).parse(request.body);
  const stockReady = (await adminSchemaStatus()).stock;
  const currentStatus = await inTransaction(async (connection) => {
    const [orders] = await connection.execute<RowDataPacket[]>(
      "SELECT id, status, note FROM bill WHERE id = ? FOR UPDATE", [id]
    );
    if (!orders.length) throw new HttpError(404, "Order not found", "ORDER_NOT_FOUND");
    const current = Number(orders[0]!.status);
    if (current === nextStatus) return current;
    const allowed: Record<number, number[]> = { 0: [1, 3], 1: [2, 3], 2: [], 3: [] };
    if (!allowed[current]?.includes(nextStatus)) {
      throw new HttpError(409, "This order status transition is not allowed", "INVALID_STATUS_TRANSITION");
    }
    const note = parsedOrderNote(orders[0]!.note);
    if (nextStatus === 3 && !note.inventoryRestored) {
      const reservations = z.array(z.object({
        id: positiveId, size: z.string().min(1).max(20), quantity: z.number().int().positive()
      })).safeParse(note.inventory);
      if (reservations.success && reservations.data.length) {
        if (!stockReady) throw new HttpError(503, "Inventory table is unavailable", "MIGRATION_REQUIRED");
        for (const item of reservations.data) {
          await connection.execute(`
            INSERT INTO product_stock (product_id, size, quantity) VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)
          `, [item.id, item.size, item.quantity]);
        }
        note.inventoryRestored = true;
      }
    }
    await connection.execute("UPDATE bill SET status = ?, note = ? WHERE id = ?",
      [nextStatus, Object.keys(note).length ? JSON.stringify(note) : null, id]);
    return current;
  });
  response.json({ id, previousStatus: currentStatus, status: nextStatus });
});

router.get("/customers", async (request, response) => {
  const { page, query } = z.object({
    page: pageNumber, query: z.string().trim().max(100).default("")
  }).parse(request.query);
  const condition = query ?
    "WHERE u.role = 'customer' AND (u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)" :
    "WHERE u.role = 'customer'";
  const values = query ? [`%${query}%`, `%${query}%`, `%${query}%`] : [];
  const [countRows] = await db.execute<RowDataPacket[]>(`
    SELECT COUNT(*) AS total FROM users u ${condition}
  `, values);
  const [rows] = await db.execute<RowDataPacket[]>(`
    SELECT u.id, u.name, u.email, u.phone, u.address,
      COUNT(b.id) AS orderCount, COALESCE(SUM(b.total), 0) AS amountSpent,
      MAX(b.date_order) AS lastOrderAt
    FROM users u LEFT JOIN bill b ON b.id_customer = u.id
    ${condition}
    GROUP BY u.id, u.name, u.email, u.phone, u.address
    ORDER BY u.id DESC LIMIT ? OFFSET ?
  `, [...values, 20, (page - 1) * 20]);
  noStore(response);
  response.json({ items: rows, total: Number(countRows[0]?.total || 0), page });
});

router.get("/customers/:id", async (request, response) => {
  const id = idFrom(request.params.id);
  const [users] = await db.execute<RowDataPacket[]>(
    "SELECT id, name, email, phone, address FROM users WHERE id = ? AND role = 'customer' LIMIT 1", [id]
  );
  if (!users.length) throw new HttpError(404, "Customer not found", "CUSTOMER_NOT_FOUND");
  const [orders] = await db.execute<RowDataPacket[]>(`
    SELECT id, date_order AS dateOrder, status, total FROM bill
    WHERE id_customer = ? ORDER BY date_order DESC, id DESC LIMIT 20
  `, [id]);
  noStore(response);
  response.json({ ...users[0], orders });
});

export default router;
