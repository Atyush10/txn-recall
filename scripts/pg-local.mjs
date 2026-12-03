// Local Postgres for tests without Docker: PGlite (Postgres compiled to WASM) over the PG wire protocol.
// Usage: node scripts/pg-local.mjs [port]   → postgres://postgres@localhost:<port>/postgres
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
const port = Number(process.argv[2] ?? 54329);
const db = await PGlite.create(process.argv[3] ?? "./tmp/pgdata");
const server = new PGLiteSocketServer({ db, port, host: "127.0.0.1", maxConnections: 10 });
await server.start();
console.log(`pglite listening on postgres://postgres@127.0.0.1:${port}/postgres`);
process.on("SIGINT", async () => { await server.stop(); await db.close(); process.exit(0); });
process.on("SIGTERM", async () => { await server.stop(); await db.close(); process.exit(0); });
