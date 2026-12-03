// Generates prisma/postgres/schema.prisma from the canonical prisma/schema.prisma (SQLite for local dev).
// Keep ONE source of truth; production builds/migrations use the generated Postgres variant.
import { readFileSync, writeFileSync } from "node:fs";
const src = readFileSync("prisma/schema.prisma", "utf8");
if (!/provider = "sqlite"/.test(src)) throw new Error("expected sqlite provider in prisma/schema.prisma");
const out = src
  .replace("// Local dev uses SQLite. For production switch provider to \"postgresql\" and set DATABASE_URL.", "// GENERATED from prisma/schema.prisma by scripts/postgres-schema.mjs — do not edit by hand.")
  .replace('provider = "sqlite"', 'provider = "postgresql"');
writeFileSync("prisma/postgres/schema.prisma", out);
console.log("wrote prisma/postgres/schema.prisma");
