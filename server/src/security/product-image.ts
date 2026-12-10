import sharp from "sharp";
import { HttpError } from "../errors.js";

const maxImageBytes = 5 * 1024 * 1024;

export async function normalizeProductImage(image: string): Promise<Buffer> {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(image) || image.length % 4 !== 0) {
    throw new HttpError(400, "Invalid image data", "INVALID_IMAGE");
  }
  const bytes = Buffer.from(image, "base64");
  if (!bytes.length || bytes.length > maxImageBytes || bytes.toString("base64") !== image) {
    throw new HttpError(400, "Image must be smaller than 5 MB", "INVALID_IMAGE");
  }
  try {
    const source = sharp(bytes, { limitInputPixels: 20_000_000, failOn: "error" });
    const metadata = await source.metadata();
    if (!["jpeg", "png", "webp"].includes(metadata.format || "")) throw new Error("Unsupported image");
    return await source.autoOrient().resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  } catch {
    throw new HttpError(400, "Choose a valid JPEG, PNG, or WebP image", "INVALID_IMAGE");
  }
}
