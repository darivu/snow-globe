// Runs every file in db/migrations, in order: npm run db:migrate
// There's no record of which have run, so each must be safe to run again
// ("if not exists"). Add a new numbered file for each change; don't edit old ones.
import { readdir, readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

const folder = new URL("../db/migrations/", import.meta.url);
const sql = neon(process.env.DATABASE_URL);

const files = (await readdir(folder)).filter((name) => name.endsWith(".sql")).sort();
for (const file of files) {
  // Neon runs one statement per request.
  const statements = (await readFile(new URL(file, folder), "utf8"))
    .split(";")
    .map((statement) => statement.trim())
    .filter(Boolean);
  await sql.transaction(statements.map((statement) => sql.query(statement)));
  console.log(`✓ ${file}`);
}
