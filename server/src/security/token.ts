import type { RequestHandler } from "express";
import jwt, { type SignOptions } from "jsonwebtoken";
import type { RowDataPacket } from "mysql2";
import { config } from "../config.js";
import { db } from "../db.js";

type TokenPayload = jwt.JwtPayload & {
  email: string;
};

export function createAccessToken(user: { id: number; email: string }): string {
  return jwt.sign(
    { email: user.email, scope: "customer" },
    config.jwtSecret,
    {
      algorithm: "HS256",
      subject: String(user.id),
      expiresIn: config.jwtExpiresIn as SignOptions["expiresIn"]
    }
  );
}

function tokenFromRequest(authorization: string | undefined, body: unknown): string | undefined {
  if (authorization?.startsWith("Bearer ")) {
    return authorization.slice(7).trim();
  }

  if (body && typeof body === "object" && "token" in body) {
    const token = (body as { token?: unknown }).token;
    return typeof token === "string" ? token : undefined;
  }

  return undefined;
}

export const requireAuth: RequestHandler = async (request, response, next) => {
  const token = tokenFromRequest(request.header("authorization"), request.body);

  if (!token) {
    response.status(401).json({ code: "UNAUTHORIZED", message: "Authentication required" });
    return;
  }

  let userId: number;
  let email: string;
  try {
    const decoded = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
    if (typeof decoded === "string" || !decoded.sub || typeof decoded.email !== "string" ||
        decoded.scope !== "customer") {
      throw new Error("Invalid token payload");
    }

    userId = Number(decoded.sub);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      throw new Error("Invalid token subject");
    }

    email = (decoded as TokenPayload).email;
  } catch {
    response.status(401).json({ code: "INVALID_TOKEN", message: "Token is invalid or expired" });
    return;
  }
  const [accounts] = await db.query<RowDataPacket[]>(
    "SELECT email, role, is_active FROM users WHERE id = ? LIMIT 1", [userId]
  );
  const account = accounts[0];
  if (!account || account.role !== "customer" || !account.is_active || account.email !== email) {
    response.status(403).json({ code: "FORBIDDEN", message: "Customer access denied" });
    return;
  }
  request.auth = { userId, email };
  next();
};

export function verifyAccessToken(token: string): { userId: number; email: string } {
  const decoded = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
  if (typeof decoded === "string" || !decoded.sub || typeof decoded.email !== "string" ||
      decoded.scope !== "customer") {
    throw new Error("Invalid token payload");
  }
  const userId = Number(decoded.sub);
  if (!Number.isSafeInteger(userId) || userId <= 0) throw new Error("Invalid token subject");
  return { userId, email: decoded.email };
}
