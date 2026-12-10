import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";

const BCRYPT_ROUNDS = 12;
const MD5_PATTERN = /^[a-f0-9]{32}$/i;

function legacyMd5(value: string): string {
  return createHash("md5").update(value).digest("hex");
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<{ valid: boolean; needsUpgrade: boolean }> {
  if (MD5_PATTERN.test(storedHash)) {
    return {
      valid: legacyMd5(password) === storedHash.toLowerCase(),
      needsUpgrade: true
    };
  }

  return {
    valid: await bcrypt.compare(password, storedHash),
    needsUpgrade: false
  };
}
