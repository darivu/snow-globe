// Looks after the public shelf, from this computer only.
//   npm run globes               lists every globe
//   npm run globes hide <link>   takes one down: off the shelf, and its link stops working
//   npm run globes show <link>   puts it back
// A globe's link or just the code at the end of it will do.
import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL);
const [command = "list", link = ""] = process.argv.slice(2);

if (command === "list") {
  const rows = await sql`
    select share_id, idea, created_at, hidden_at from drawings order by created_at desc`;
  for (const row of rows) {
    const day = row.created_at.toISOString().slice(0, 10);
    console.log(`${row.hidden_at ? "hidden" : "public"}  ${row.share_id}  ${day}  ${row.idea || "(from a photo)"}`);
  }
} else if (command === "hide" || command === "show") {
  const code = link.match(/[0-9a-f]{12}$/)?.[0];
  if (!code) fail(`Say which globe: npm run globes ${command} <link>`);
  const rows =
    command === "hide"
      ? await sql`
          update drawings set hidden_at = coalesce(hidden_at, now())
          where share_id = ${code} returning idea`
      : await sql`update drawings set hidden_at = null where share_id = ${code} returning idea`;
  if (rows.length === 0) fail(`There's no globe with the code ${code}.`);
  console.log(`${command === "hide" ? "Hidden" : "Public again"}: ${rows[0].idea || "(from a photo)"}`);
} else {
  fail("Use: npm run globes [hide <link> | show <link>]");
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
