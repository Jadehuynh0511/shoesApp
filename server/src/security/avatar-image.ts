import { HttpError } from "../errors.js";
import sharp from "sharp";

const maxImageBytes = 5 * 1024 * 1024;

export async function normalizeAvatar(image: string): Promise<Buffer> {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(image) || image.length % 4 !== 0) {
    throw new HttpError(400, "Invalid image data", "INVALID_AVATAR");
  }
  const bytes = Buffer.from(image, "base64");
  if (bytes.length === 0 || bytes.length > maxImageBytes || bytes.toString("base64") !== image) {
    throw new HttpError(400, "Photo must be smaller than 5 MB", "INVALID_AVATAR");
  }
  try {
    const processor = sharp(bytes, { limitInputPixels: 16_000_000, failOn: "error" });
    const metadata = await processor.metadata();
    if (!metadata.width || !metadata.height || !["jpeg", "png"].includes(metadata.format)) {
      throw new Error("Unsupported image");
    }
    return await processor
      .autoOrient()
      .resize(512, 512, { fit: "cover", position: "centre" })
      .jpeg({ quality: 80 })
      .toBuffer();
  } catch {
    throw new HttpError(400, "Choose a valid JPEG or PNG photo", "INVALID_AVATAR");
  }
}
