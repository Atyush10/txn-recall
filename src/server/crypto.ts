import "server-only";
import { decrypt, type Aad } from "./crypto-core";

export * from "./crypto-core";

/** Decrypt that never takes the whole account down because of one bad row. */
export function decryptSafe(payload: string, aad: Aad): string {
  try {
    return decrypt(payload, aad); // legacy unbound values are only readable by scripts/reencrypt.ts
  } catch (e) {
    console.error("[crypto] undecryptable value", aad.column, e instanceof Error ? e.message : e);
    return "[unreadable]";
  }
}
