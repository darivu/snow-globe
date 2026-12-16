import { ImageResponse } from "next/og";
import { findSharedDrawing } from "@/lib/drawing-store";

export const alt = "The picture inside this snow globe, against a night sky";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The preview of a shared globe. The picture is see-through, so it needs a sky behind it. */
export default async function Image({ params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await params;
  const drawing = await findSharedDrawing(shareId);
  if (!drawing) return new Response(null, { status: 404 });
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        alignItems: "center",
        justifyContent: "center",
        backgroundImage: "linear-gradient(#07182e, #1b3c5d)",
      }}
    >
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <img src={drawing.imageUrl} width={560} height={560} style={{ objectFit: "contain" }} />
    </div>,
    size,
  );
}
