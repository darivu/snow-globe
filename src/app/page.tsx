import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyShelf, GlobeShelf, LoadingShelf, ShelfProblem } from "@/components/shelf/Shelf";
import { listDrawings } from "@/lib/drawing-store";
import { getVisitor } from "@/lib/visitor";

export const metadata: Metadata = {
  title: "Snow Globes",
  description: "A shelf for the snow globes you make. Describe anything, and see it in the snow.",
};

/** The snow globes made in this browser, on a shelf. */
export default function Home() {
  return (
    <main className="min-h-dvh bg-[radial-gradient(ellipse_at_50%_0%,#123c69_0%,#07182e_65%)] pb-16">
      <header className="flex flex-col items-center gap-5 px-6 pt-10 pb-10 text-center sm:pt-14">
        <h1 className="globe-title text-[clamp(2.2rem,5.7vw,3.65rem)] leading-none text-shadow-[0_3px_16px_#07182e]">
          Your Snow Globes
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
      <Suspense fallback={<LoadingShelf />}>
        <MyShelf />
      </Suspense>
    </main>
  );
}

async function MyShelf() {
  const visitor = await getVisitor();
  if (!visitor) return <EmptyShelf />;
  const drawings = await listDrawings(visitor).catch((error) => {
    console.error("Loading the shelf failed", error);
    return null;
  });
  if (!drawings) return <ShelfProblem />;
  return drawings.length > 0 ? <GlobeShelf drawings={drawings} /> : <EmptyShelf />;
}
