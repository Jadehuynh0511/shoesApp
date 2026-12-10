import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password.js";

describe("password security", () => {
  it("accepts a legacy MD5 password and marks it for upgrade", async () => {
    const result = await verifyPassword("1", "c4ca4238a0b923820dcc509a6f75849b");
    expect(result).toEqual({ valid: true, needsUpgrade: true });
  });

  it("rejects an incorrect legacy password", async () => {
    const result = await verifyPassword("wrong", "c4ca4238a0b923820dcc509a6f75849b");
    expect(result.valid).toBe(false);
  });

  it("hashes new passwords with bcrypt", async () => {
    const hash = await hashPassword("correct horse battery staple");
    const result = await verifyPassword("correct horse battery staple", hash);
    expect(hash).not.toContain("correct horse battery staple");
    expect(result).toEqual({ valid: true, needsUpgrade: false });
  });
});
