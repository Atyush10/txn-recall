import "server-only";
import { hash, verify } from "@node-rs/argon2";

// OWASP 2024 argon2id baseline: m=19 MiB, t=2, p=1
const OPTS = { memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 } as const;

export const hashPassword = (pw: string) => hash(pw, OPTS);
export async function verifyPassword(stored: string, pw: string): Promise<boolean> {
  try {
    return await verify(stored, pw);
  } catch {
    return false;
  }
}

/** A dummy hash so login timing is the same whether or not the email exists. */
let dummy: Promise<string> | null = null;
export const dummyHash = () => (dummy ??= hashPassword("not-a-real-password-placeholder"));

const COMMON = new Set([
  "password", "password1", "password12", "password123", "password1234", "123456789", "1234567890", "12345678910",
  "qwerty123", "qwertyuiop", "1q2w3e4r5t", "iloveyou12", "welcome123", "admin12345", "letmein123", "abc1234567",
  "qwerty12345", "football12", "princess12", "sunshine12", "india12345", "india@1234", "password@123", "Password@123",
  "pass@12345", "test123456", "11111111111", "0000000000", "1111111111", "asdfghjkl1", "zaq12wsxcde", "changeme123",
]);

export function passwordProblem(pw: string, email?: string): string | null {
  if (pw.length < 10) return "Use at least 10 characters.";
  if (pw.length > 128) return "Use at most 128 characters.";
  if (COMMON.has(pw) || COMMON.has(pw.toLowerCase())) return "This password is too common.";
  if (/^(.)\1+$/.test(pw)) return "Avoid repeating a single character.";
  if (email && pw.toLowerCase().includes(email.split("@")[0].toLowerCase()) && email.split("@")[0].length >= 4)
    return "Don't include your email name in the password.";
  return null;
}
