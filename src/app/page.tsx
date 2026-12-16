import type { Metadata } from "next";
import Image from "next/image";
import { connection } from "next/server";
import { Suspense } from "react";
import { Bookcase, EmptyShelf, GlobeShelf, LoadingShelf, ShelfProblem } from "@/components/shelf/Shelf";
import { listPublicDrawings } from "@/lib/drawing-store";

export const metadata: Metadata = {
  title: "Snow Globe Collection",
  description: "A shelf of snow globes anyone can add to. Describe anything, and see it in the snow.",
};

/** Everyone's snow globes, in a bookcase in the room where each one is shown. */
export default function Home() {
  return (
    <main className="relative isolate min-h-dvh px-3 pb-14 sm:px-6">
      {/* The winter window and desk from the globe's own page. It stays put as the bookcase scrolls. */}
      <div aria-hidden="true" className="fixed inset-x-0 top-0 -z-10 h-lvh">
        <Image
          src="/scene/room.webp"
          alt=""
          fill
          preload
          sizes="(max-aspect-ratio: 8/5) 160vh, 100vw"
          className="object-cover object-[66%_50%] sm:object-center"
        />
      </div>
      <header className="flex flex-col items-center gap-5 px-3 pt-10 pb-9 text-center sm:pt-12">
        <h1 className="globe-title text-[clamp(2.2rem,5.7vw,3.65rem)] leading-none text-shadow-[0_3px_16px_#07182e]">
          Snow Globe Collection
        </h1>
        {/* A full page load: the globe page changes its own address, which the router can't follow back. */}
        <a
          href="/make"
          className="flex min-h-11 items-center gap-2 rounded-md bg-[#ffc061] px-5 text-sm font-bold text-[#07182e] shadow-[0_3px_0_#050f1e] outline-none transition-colors hover:bg-[#ffd48f] focus-visible:ring-2 focus-visible:ring-[#ffc061] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07182e]"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="h-[18px] w-[18px] fill-none stroke-current"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19 4 20Z" />
            <path d="M14 6.5l3.5 3.5" />
          </svg>
          Make your own
        </a>
      </header>
      <Bookcase>
        <Suspense fallback={<LoadingShelf />}>
          <PublicShelf />
        </Suspense>
      </Bookcase>
    </main>
  );
}

async function PublicShelf() {
  await connection();
  const drawings = await listPublicDrawings().catch((error) => {
    console.error("Loading the shelf failed", error);
    return null;
  });
  if (!drawings) return <ShelfProblem />;
  return drawings.length > 0 ? <GlobeShelf drawings={drawings} /> : <EmptyShelf />;
}
