import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { normalizeAvatar } from "./avatar-image.js";

describe("avatar uploads", () => {
  it("normalizes real JPEG and PNG images to 512px JPEG", async () => {
    for (const format of ["jpeg", "png"] as const) {
      const source = await sharp({
        create: { width: 8, height: 4, channels: 3, background: "#ffffff" }
      }).toFormat(format).toBuffer();
      const normalized = await normalizeAvatar(source.toString("base64"));
      const metadata = await sharp(normalized).metadata();
      expect(metadata).toMatchObject({ format: "jpeg", width: 512, height: 512 });
      expect(metadata.exif).toBeUndefined();
    }
  });

  it("rejects malformed data and files above 5 MB", async () => {
    await expect(normalizeAvatar("not-base64!")).rejects.toThrow();
    await expect(normalizeAvatar(Buffer.from("not an image").toString("base64"))).rejects.toThrow();
    const oversized = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff]),
      Buffer.alloc(5 * 1024 * 1024),
      Buffer.from([0xff, 0xd9])
    ]);
    await expect(normalizeAvatar(oversized.toString("base64"))).rejects.toThrow();
  });
});
