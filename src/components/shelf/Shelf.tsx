import Image from "next/image";
import type { SavedDrawing } from "@/lib/saved-drawing";

/** How many globes stand in for the real ones while they load. */
const PLACEHOLDERS = 8;

/** The saved globes, in the order given. Each opens its own page. */
export function GlobeShelf({
  drawings,
}: {
  drawings: Pick<SavedDrawing, "id" | "shareId" | "idea" | "imageUrl" | "mediaType">[];
}) {
  return (
    <Planks>
      {drawings.map(({ id, shareId, idea, imageUrl, mediaType }) => (
        <li key={id}>
          <a
            href={`/g/${shareId}`}
            className="group block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[#ffc061]"
          >
            <OnPlank>
              <MiniGlobe className="transition-transform duration-300 ease-out group-hover:-translate-y-1.5 motion-reduce:transition-none">
                <Image
                  src={imageUrl}
                  alt=""
                  width={192}
                  height={192}
                  unoptimized={mediaType === "image/svg+xml"}
                  className="absolute inset-x-[16%] bottom-[13%] h-[68%] w-[68%] object-contain object-bottom"
                />
              </MiniGlobe>
            </OnPlank>
            <span className="line-clamp-3 px-3 pt-3 text-center text-sm wrap-anywhere text-balance group-hover:text-[#ffc061]">
              {idea || "From a photo"}
            </span>
          </a>
        </li>
      ))}
    </Planks>
  );
}

/** The shelf before its globes arrive. */
export function LoadingShelf() {
  return (
    <>
      <p role="status" className="sr-only">
        Getting your snow globes…
      </p>
      <Planks hidden>
        {Array.from({ length: PLACEHOLDERS }, (_, index) => (
          <li
            key={index}
            style={{ animationDelay: `${index * 120}ms` }}
            className={`animate-pulse motion-reduce:animate-none ${index >= 4 ? "max-sm:hidden" : ""}`}
          >
            <OnPlank>
              <MiniGlobe className="opacity-60" />
            </OnPlank>
            <span className="mx-auto mt-4 block h-3 w-3/5 rounded-full bg-[#1b3c5d]" />
          </li>
        ))}
      </Planks>
    </>
  );
}

/** The shelf before anything has been made. */
export function EmptyShelf() {
  return (
    <ShelfNote title="Your shelf is empty">
      Make your first snow globe from a few words or a photo, and it will stand here.
    </ShelfNote>
  );
}

/** The shelf when the globes can't be fetched. */
export function ShelfProblem() {
  return (
    <ShelfNote title="Your snow globes couldn’t be loaded">
      They’re still saved. Try refreshing the page.
    </ShelfNote>
  );
}

function ShelfNote({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-5xl px-4 text-center">
      <div className="relative mx-auto flex justify-center pb-3.5">
        {/* Where a globe would stand. */}
        <div
          aria-hidden="true"
          className="mb-px size-36 rounded-full border-2 border-dashed border-[#5b7d9c]/70 sm:size-44"
        />
        <Plank />
      </div>
      <h2 className="globe-title pt-8 text-2xl">{title}</h2>
      <p className="mx-auto max-w-sm pt-2 text-[#c0d9ea]">{children}</p>
    </div>
  );
}

function Planks({ hidden, children }: { hidden?: boolean; children: React.ReactNode }) {
  return (
    <ul
      aria-hidden={hidden}
      className="mx-auto grid max-w-5xl grid-cols-2 gap-y-10 overflow-x-clip px-4 sm:grid-cols-3 lg:grid-cols-4"
    >
      {children}
    </ul>
  );
}

/** Stands a globe on its row's plank. */
function OnPlank({ children }: { children: React.ReactNode }) {
  return (
    <span className="relative flex justify-center px-3 pb-3.5">
      {/* Runs on past the last globe, to the end of the shelf. */}
      <Plank className="w-[64rem]" />
      {children}
    </span>
  );
}

function Plank({ className = "w-full" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute bottom-0 left-0 h-3.5 border-b-4 border-[#4a230f] bg-linear-to-b from-[#b06a38] to-[#8a4a22] ${className}`}
    />
  );
}

/** A small paper version of the globe, with room for a picture on its snow. */
function MiniGlobe({ className = "", children }: { className?: string; children?: React.ReactNode }) {
  return (
    <span className={`relative z-10 block w-full max-w-44 ${className}`}>
      <span className="relative block aspect-square overflow-hidden rounded-full border-2 border-[#a9d7ee]/45 bg-[radial-gradient(circle_at_35%_25%,#2b5f92_0%,#123c69_45%,#0c2038_100%)] shadow-[inset_0_0_22px_#a9d7ee40]">
        <span className="absolute -inset-x-2 -bottom-[8%] h-[28%] rounded-[50%] bg-linear-to-b from-[#f6ebd6] to-[#7698c5]" />
        {children}
        <span className="absolute top-[12%] left-[16%] h-[22%] w-[12%] rotate-[32deg] rounded-full bg-white/20" />
      </span>
      <span className="relative mx-auto -mt-[12%] block aspect-[5/1.15] w-[78%] bg-linear-to-b from-[#1769b0] to-[#0b3a69] [clip-path:polygon(9%_0,91%_0,100%_100%,0_100%)]" />
    </span>
  );
}
