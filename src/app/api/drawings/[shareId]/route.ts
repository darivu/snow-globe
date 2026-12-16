import { deleteDrawing } from "@/lib/drawing-store";
import { getVisitor } from "@/lib/visitor";

/** Deletes a globe for good, if this browser made it. Answers with nothing, or { error }. */
export async function DELETE(_request: Request, { params }: RouteContext<"/api/drawings/[shareId]">) {
  const { shareId } = await params;
  const visitor = await getVisitor();
  try {
    if (visitor && (await deleteDrawing(visitor, shareId))) return new Response(null, { status: 204 });
  } catch (error) {
    console.error("Deleting a drawing failed", error);
    return Response.json({ error: "It couldn’t be deleted. Try again." }, { status: 502 });
  }
  return Response.json({ error: "Only the browser that made this globe can delete it." }, { status: 404 });
}
