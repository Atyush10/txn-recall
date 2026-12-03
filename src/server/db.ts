import { PrismaClient } from "@prisma/client";

const g = globalThis as unknown as { prisma?: PrismaClient; sqliteTuned?: boolean };
export const prisma = g.prisma ?? new PrismaClient({ log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"] });
if (process.env.NODE_ENV !== "production") g.prisma = prisma;

// SQLite only (local/dev, single-node): WAL lets reads run during writes; busy_timeout makes writers queue instead of failing.
if ((process.env.DATABASE_URL ?? "").startsWith("file:") && !g.sqliteTuned) {
  g.sqliteTuned = true;
  void prisma.$queryRawUnsafe("PRAGMA journal_mode=WAL;").then(() => prisma.$queryRawUnsafe("PRAGMA busy_timeout=10000;")).catch(() => {});
}
