// Generate Supabase TypeScript types from any Postgres connection, no docker needed.
// Usage: node gen-types.mjs "postgresql://user@host:port/db" > types/database.ts
import { PostgresMeta } from "@supabase/postgres-meta";
import { getGeneratorMetadata } from "@supabase/postgres-meta/dist/lib/generators.js";
import { apply } from "@supabase/postgres-meta/dist/server/templates/typescript.js";

const connectionString = process.argv[2];
if (!connectionString) {
  console.error("usage: gen-types.mjs <connection-string>");
  process.exit(1);
}
const pgMeta = new PostgresMeta({ connectionString, max: 1 });
const { data, error } = await getGeneratorMetadata(pgMeta, {
  includedSchemas: ["public"],
  excludedSchemas: [],
});
if (error) {
  console.error(error);
  process.exit(1);
}
const out = apply({
  ...data,
  detectOneToOneRelationships: true,
  postgrestVersion: "13",
});
process.stdout.write(typeof out === "string" ? out : await out);
await pgMeta.end();
