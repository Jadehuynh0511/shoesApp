import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { normalizeProductImage } from "./product-image.js";

describe("admin product photos", () => {
  it("accepts JPEG, PNG, and WebP, preserves aspect ratio, and strips metadata", async () => {
    for (const format of ["jpeg", "png", "webp"] as const) {
      const source = await sharp({
        create: { width: 1600, height: 800, channels: 3, background: "#ffffff" }
      }).toFormat(format).toBuffer();
      const normalized = await normalizeProductImage(source.toString("base64"));
      const metadata = await sharp(normalized).metadata();
      expect(metadata).toMatchObject({ format: "jpeg", width: 1200, height: 600 });
      expect(metadata.exif).toBeUndefined();
    }
  });

  it("rejects invalid image bytes", async () => {
    await expect(normalizeProductImage("not-base64!")).rejects.toThrow();
    await expect(normalizeProductImage(Buffer.from("not an image").toString("base64"))).rejects.toThrow();
  });
});
