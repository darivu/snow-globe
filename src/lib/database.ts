import "server-only";
import { neon } from "@neondatabase/serverless";

/** The project's Neon database. Server only. */
export function database() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is missing. Connect Neon to the project.");
  return neon(url);
}
