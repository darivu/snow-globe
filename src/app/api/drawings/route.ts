import { connection } from "next/server";
import { listDrawings } from "@/lib/drawing-store";

/** Answers with the pictures drawn so far, newest first, or { error }. */
export async function GET() {
  await connection();
  try {
    return Response.json(await listDrawings(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Listing drawings failed", error);
    return Response.json({ error: "Your previous pictures couldn’t be loaded." }, { status: 502 });
  }
}
