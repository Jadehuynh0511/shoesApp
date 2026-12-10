import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { Router, type Request } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { HttpError } from "../errors.js";
import { requireAuth } from "../security/token.js";
import { normalizeAvatar } from "../security/avatar-image.js";

const router = Router();
const directory = config.avatarDirectory;

function avatarPath(request: Request): string {
  if (!request.auth) {
    throw new HttpError(401, "Authentication required", "UNAUTHORIZED");
  }
  return path.join(directory, `${request.auth.userId}.avatar`);
}

function isMissingFile(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === "ENOENT";
}

router.get("/avatar", requireAuth, async (request, response) => {
  response.set("Cache-Control", "no-store");
  try {
    const bytes = await readFile(avatarPath(request));
    response.json({ image: `data:image/jpeg;base64,${bytes.toString("base64")}` });
  } catch (error) {
    if (!isMissingFile(error)) throw error;
    response.json({ image: null });
  }
});

router.post("/avatar", requireAuth, async (request, response) => {
  const { image } = z.object({ image: z.string().min(1).max(7_000_000) }).parse(request.body);
  const bytes = await normalizeAvatar(image);
  await mkdir(directory, { recursive: true });
  const target = avatarPath(request);
  const temporary = path.join(directory, `${request.auth!.userId}-${randomUUID()}.tmp`);

  try {
    await writeFile(temporary, bytes, { flag: "wx" });
    await rename(temporary, target);
  } catch (error) {
    await unlink(temporary).catch(() => {});
    throw error;
  }

  response.set("Cache-Control", "no-store");
  response.json({ image: `data:image/jpeg;base64,${bytes.toString("base64")}` });
});

router.delete("/avatar", requireAuth, async (request, response) => {
  try {
    await unlink(avatarPath(request));
  } catch (error) {
    if (!isMissingFile(error)) throw error;
  }
  response.set("Cache-Control", "no-store");
  response.json({ image: null });
});

export default router;
