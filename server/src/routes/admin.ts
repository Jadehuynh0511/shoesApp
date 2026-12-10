import { Router, text, type RequestHandler } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { config } from "../config.js";
import { findAdminByEmail, findAdminById, type AdminAccount } from "../admin-account.js";
import { consumeAdminHandoff } from "../admin-handoff.js";
import { db } from "../db.js";
import managementRoutes from "./admin-management.js";

const router = Router();
const cookieName = "shoesapp_admin";
const sessionSeconds = 8 * 60 * 60;
const loginBody = z.object({
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(1).refine((value) => Buffer.byteLength(value, "utf8") <= 72)
});
const bootstrapBody = z.object({
  email: z.email().max(255).transform((value) => value.toLowerCase()),
  password: z.string().min(12).refine((value) => Buffer.byteLength(value, "utf8") <= 72)
});

function setAdminSession(response: Parameters<RequestHandler>[1], admin: Pick<AdminAccount, "id" | "session_version">): void {
  const session = jwt.sign({ scope: "admin", version: admin.session_version }, config.adminJwtSecret, {
    algorithm: "HS256", subject: String(admin.id),
    audience: "shoesapp-admin", issuer: "shoesapp-api", expiresIn: sessionSeconds
  });
  response.cookie(cookieName, session, {
    httpOnly: true, sameSite: "strict", secure: config.env === "production",
    maxAge: sessionSeconds * 1000, path: "/admin"
  });
}

function sessionFromCookie(header: string | undefined): string | null {
  const cookie = header?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`));
  return cookie ? cookie.slice(cookieName.length + 1) : null;
}

const requireAdmin: RequestHandler = async (request, response, next) => {
  const session = sessionFromCookie(request.headers.cookie);
  if (!session) {
    response.status(401).json({ message: "Admin sign-in required" });
    return;
  }
  let adminId: number;
  let sessionVersion: number;
  try {
    const decoded = jwt.verify(session, config.adminJwtSecret, {
      algorithms: ["HS256"], audience: "shoesapp-admin", issuer: "shoesapp-api"
    });
    if (typeof decoded === "string" || decoded.scope !== "admin" ||
        !/^[1-9]\d*$/.test(decoded.sub || "") ||
        !Number.isSafeInteger(Number(decoded.sub)) ||
        !Number.isSafeInteger(decoded.version) || decoded.version < 1) {
      throw new Error("Invalid admin session");
    }
    adminId = Number(decoded.sub);
    sessionVersion = decoded.version;
  } catch {
    response.status(401).json({ message: "Admin session expired or invalid" });
    return;
  }
  const admin = await findAdminById(adminId);
  if (!admin || !admin.is_active || admin.session_version !== sessionVersion) {
    response.status(401).json({ message: "Admin session expired or invalid" });
    return;
  }
  response.locals.admin = admin;
  next();
};

function localSetupRequest(request: Parameters<RequestHandler>[0]): boolean {
  const remote = request.socket.remoteAddress?.replace(/^::ffff:/, "");
  const host = request.get("host") || "";
  return (remote === "127.0.0.1" || remote === "::1") &&
    /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host) &&
    !request.get("forwarded") && !request.get("x-forwarded-for") &&
    !request.get("x-forwarded-host") && !request.get("x-forwarded-proto") &&
    !request.get("x-real-ip");
}

router.get("/api/bootstrap-status", async (request, response) => {
  response.setHeader("Cache-Control", "no-store");
  if (!localSetupRequest(request)) {
    response.json({ available: false });
    return;
  }
  const [rows] = await db.query<RowDataPacket[]>("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'");
  response.json({ available: Number(rows[0]?.count || 0) === 0 });
});

router.post("/api/bootstrap", async (request, response) => {
  response.setHeader("Cache-Control", "no-store");
  if (!localSetupRequest(request) || request.get("x-admin-request") !== "1" ||
      (request.get("origin") && request.get("origin") !== `${request.protocol}://${request.get("host")}`)) {
    response.status(403).json({ message: "First admin setup is available only on this computer" });
    return;
  }
  const parsed = bootstrapBody.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ message: "Enter a valid email and a password of 12 to 72 bytes" });
    return;
  }
  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const connection = await db.getConnection();
  let locked = false;
  try {
    const [lockRows] = await connection.query<RowDataPacket[]>(
      "SELECT GET_LOCK('shoesapp_first_admin', 5) AS acquired"
    );
    locked = Number(lockRows[0]?.acquired) === 1;
    if (!locked) {
      response.status(503).json({ message: "Setup is busy. Please retry." });
      return;
    }
    const [admins] = await connection.query<RowDataPacket[]>(
      "SELECT COUNT(*) AS count FROM users WHERE role = 'admin'"
    );
    if (Number(admins[0]?.count || 0) > 0) {
      response.status(409).json({ message: "An admin account already exists" });
      return;
    }
    const [existing] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE email = ? LIMIT 1", [parsed.data.email]
    );
    if (existing.length) {
      response.status(409).json({ message: "This email already belongs to an account" });
      return;
    }
    const [result] = await connection.execute<ResultSetHeader>(
      "INSERT INTO users (email, password, role) VALUES (?, ?, 'admin')",
      [parsed.data.email, passwordHash]
    );
    setAdminSession(response, { id: result.insertId, session_version: 1 });
    response.status(201).json({ email: parsed.data.email });
  } finally {
    try {
      if (locked) await connection.query("SELECT RELEASE_LOCK('shoesapp_first_admin')");
    } finally {
      connection.release();
    }
  }
});

router.post("/api/login", async (request, response) => {
  const parsed = loginBody.safeParse(request.body);
  if (!parsed.success) {
    response.status(401).json({ message: "Invalid email or password" });
    return;
  }
  const admin = await findAdminByEmail(parsed.data.email);
  const validPassword = admin?.is_active &&
    await bcrypt.compare(parsed.data.password, admin.password_hash);
  if (!admin || !validPassword) {
    response.status(401).json({ message: "Invalid email or password" });
    return;
  }
  setAdminSession(response, admin);
  response.setHeader("Cache-Control", "no-store");
  response.json({ email: admin.email });
});

router.post("/mobile-handoff", text({ type: () => true, limit: "1kb" }), async (request, response) => {
  const rawCode = typeof request.body === "string"
    ? new URLSearchParams(request.body).get("code")
    : request.body?.code;
  const parsed = z.string().regex(/^[A-Za-z0-9_-]{43}$/).safeParse(rawCode);
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Referrer-Policy", "no-referrer");
  const handoff = parsed.success ? consumeAdminHandoff(parsed.data) : null;
  const admin = handoff ? await findAdminById(handoff.adminId) : null;
  if (!admin || !admin.is_active || admin.session_version !== handoff?.sessionVersion) {
    response.status(401).type("text/plain").send("Admin sign-in expired. Return to the app and sign in again.");
    return;
  }
  setAdminSession(response, admin);
  // Load /admin from this same-site document so the Strict cookie survives a cross-site form POST.
  response.type("html").send(`<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta http-equiv="refresh" content="0; url=/admin"><title>Opening admin</title></head>
    <body><p>Opening admin dashboard. <a href="/admin">Continue</a></p></body></html>`);
});

router.post("/api/logout", (_request, response) => {
  response.clearCookie(cookieName, {
    httpOnly: true, sameSite: "strict", secure: config.env === "production", path: "/admin"
  });
  response.sendStatus(204);
});

router.get("/api/me", requireAdmin, (_request, response) => {
  response.setHeader("Cache-Control", "no-store");
  response.json({ email: (response.locals.admin as AdminAccount).email });
});

router.get("/api/overview", requireAdmin, async (_request, response) => {
  const [[products], [orders], [customers]] = await Promise.all([
    db.query<RowDataPacket[]>("SELECT COUNT(*) AS count FROM product"),
    db.query<RowDataPacket[]>("SELECT COUNT(*) AS count, SUM(status IN (0, 1)) AS active FROM bill"),
    db.query<RowDataPacket[]>("SELECT COUNT(*) AS count FROM users WHERE role = 'customer'")
  ]);
  response.setHeader("Cache-Control", "no-store");
  response.json({
    products: Number(products[0]?.count || 0),
    orders: Number(orders[0]?.count || 0),
    activeOrders: Number(orders[0]?.active || 0),
    customers: Number(customers[0]?.count || 0)
  });
});

router.use("/api", requireAdmin, managementRoutes);

export default router;
