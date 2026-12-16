import { listDrawings } from "@/lib/drawing-store";
import { getVisitor } from "@/lib/visitor";

/** Answers with the pictures this browser has drawn, newest first, or { error }. */
export async function GET() {
  const visitor = await getVisitor();
  try {
    return Response.json(visitor ? await listDrawings(visitor) : [], { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Listing drawings failed", error);
    return Response.json({ error: "Your previous pictures couldn’t be loaded." }, { status: 502 });
  }
}
