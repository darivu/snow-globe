import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SnowGlobe } from "@/components/snow-globe/SnowGlobe";
import { findSharedDrawing } from "@/lib/drawing-store";
import { getVisitor } from "@/lib/visitor";

// What a link shows in a chat. Search engines are asked to stay away.
const title = "A snow globe for you";
const description = "Someone made this snow globe. Shake it, or blow the snow around.";
export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description },
  twitter: { card: "summary_large_image" },
  robots: { index: false },
};

/** One saved snow globe, for anyone who has its link. */
export default function SharedGlobe({ params }: PageProps<"/g/[shareId]">) {
  return (
    <main>
      <Suspense fallback={<div className="h-dvh" />}>
        {params.then(({ shareId }) => (
          <Globe shareId={shareId} />
        ))}
      </Suspense>
    </main>
  );
}

async function Globe({ shareId }: { shareId: string }) {
  const drawing = await findSharedDrawing(shareId, await getVisitor());
  if (!drawing) notFound();
  return <SnowGlobe shared={drawing} />;
}
