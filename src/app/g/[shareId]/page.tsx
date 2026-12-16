import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SnowGlobe } from "@/components/snow-globe/SnowGlobe";
import { findSharedDrawing } from "@/lib/drawing-store";

/** What a link shows in a chat, and to search engines, which are asked to stay away. */
export async function generateMetadata({ params }: PageProps<"/g/[shareId]">): Promise<Metadata> {
  const { shareId } = await params;
  const title = "A snow globe for you";
  const description = "Someone made this snow globe. Shake it, or blow the snow around.";
  return {
    title,
    description,
    openGraph: { title, description, url: `/g/${shareId}` },
    twitter: { card: "summary_large_image" },
    robots: { index: false },
  };
}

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
  const drawing = await findSharedDrawing(shareId);
  if (!drawing) notFound();
  return <SnowGlobe shared={drawing} />;
}
