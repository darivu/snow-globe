import Image from "next/image";
import type { PublicDrawing } from "@/lib/saved-drawing";

/** How many globes stand in for the real ones while they load. */
const PLACEHOLDERS = 8;

/** The saved globes, in the order given. Each opens its own page. */
export function GlobeShelf({
  drawings,
}: {
  drawings: PublicDrawing[];
}) {
  return (
    <Shelves>
      {drawings.map(({ id, shareId, number, idea, imageUrl, mediaType }) => (
        <li key={id}>
          <a
            href={`/g/${shareId}`}
            className="group block outline-none focus-visible:ring-2 focus-visible:ring-[#ffc061] focus-visible:ring-inset"
          >
            <Place
              globe={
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
              }
              label={
                <>
                  <h2 className="globe-title text-xl leading-tight group-hover:text-[#ffc061]">
                    Globe #{number}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-sm leading-snug wrap-anywhere text-balance text-[#d5e6f2] group-hover:text-[#ffc061]">
                    {idea || "From a photo"}
                  </p>
                </>
              }
            />
          </a>
        </li>
      ))}
    </Shelves>
  );
}

/** The shelf before its globes arrive. */
export function LoadingShelf() {
  return (
    <>
      <p role="status" className="sr-only">
        Getting the snow globes…
      </p>
      <Shelves hidden>
        {Array.from({ length: PLACEHOLDERS }, (_, index) => (
          <li
            key={index}
            className={index >= 6 ? "max-lg:hidden" : index >= 4 ? "max-sm:hidden" : ""}
          >
            <Place
              globe={
                <MiniGlobe
                  style={{ animationDelay: `${index * 120}ms` }}
                  className="animate-pulse opacity-60 motion-reduce:animate-none"
                />
              }
              label={
                <>
                  <div className="mx-auto mt-1.5 h-4 w-2/5 rounded-full bg-[#39769f]" />
                  <div className="mx-auto mt-3 h-3 w-3/5 rounded-full bg-[#39769f]/70" />
                </>
              }
            />
          </li>
        ))}
      </Shelves>
    </>
  );
}

/** The shelf before anything has been made. */
export function EmptyShelf() {
  return (
    <ShelfNote title="The shelf is empty">
      Make the first snow globe from a few words or a photo, and it will stand here.
    </ShelfNote>
  );
}

/** The shelf when the globes can't be fetched. */
export function ShelfProblem() {
  return (
    <ShelfNote title="The snow globes couldn’t be loaded">
      They’re still saved. Try refreshing the page.
    </ShelfNote>
  );
}

function ShelfNote({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <div className="flex justify-center px-4 pt-8 sm:pt-10">
        {/* Where a globe would stand. */}
        <div
          aria-hidden="true"
          className="size-36 rounded-full border-2 border-dashed border-[#a9d7ee]/60 sm:size-44"
        />
      </div>
      <Board className="px-5 py-5 text-center">
        <h2 className="globe-title text-2xl">{title}</h2>
        <p className="mx-auto max-w-sm pt-1.5 text-[#c0d9ea]">{children}</p>
      </Board>
      <div aria-hidden="true" className="h-40 sm:h-52" />
    </>
  );
}

/** A bookcase cut from the same blue paper as the room, with an open back. */
export function Bookcase({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-5xl drop-shadow-[0_18px_28px_#030d1c]">
      <div aria-hidden="true" className="relative">
        <div className="mx-3 h-4 rounded-t-md border-t border-[#74a0bd] bg-linear-to-b from-[#34678f] to-[#245380] sm:mx-5" />
        <div className="h-4 rounded-t-sm border-t-2 border-[#5b8fb3] bg-linear-to-b from-[#245380] to-[#173f66]" />
        <div className="mx-1.5 h-8 border-t border-[#39769f] bg-linear-to-b from-[#123558] to-[#19436a] sm:mx-2.5" />
        {/* The brass star from the globe's base. */}
        <svg viewBox="0 0 40 40" className="absolute bottom-1 left-1/2 size-12 -translate-x-1/2">
          <circle cx="20" cy="20" r="18" fill="#0c2038" stroke="#ba9466" strokeWidth="2" />
          <path
            d="M20 6l2.6 8.6L30 10l-4.6 7.4L34 20l-8.6 2.6L30 30l-7.4-4.6L20 34l-2.6-8.6L10 30l4.6-7.4L6 20l8.6-2.6L10 10l7.4 4.6Z"
            fill="#ba9466"
          />
        </svg>
      </div>
      <div className="mx-1.5 flex sm:mx-2.5">
        <Post />
        <div className="min-w-0 flex-1 bg-[#07182e]/30 shadow-[inset_0_18px_24px_-8px_#030d1c,inset_14px_0_18px_-10px_#030d1c,inset_-14px_0_18px_-10px_#030d1c]">
          {children}
        </div>
        <Post />
      </div>
      <div aria-hidden="true">
        <div className="mx-1.5 h-6 bg-linear-to-b from-[#19436a] to-[#123558] sm:mx-2.5" />
        <div className="h-5 rounded-b-sm border-t-2 border-[#39769f] bg-linear-to-b from-[#1f4c76] to-[#0e2948]" />
        <div className="flex justify-between px-2 sm:px-4">
          <span className="h-4 w-10 rounded-b-sm bg-linear-to-b from-[#0e2948] to-[#123558] sm:w-14" />
          <span className="h-4 w-10 rounded-b-sm bg-linear-to-b from-[#0e2948] to-[#123558] sm:w-14" />
        </div>
      </div>
    </div>
  );
}

function Post() {
  return (
    <div
      aria-hidden="true"
      className="w-3 shrink-0 border-x border-x-[#39769f] bg-linear-to-r from-[#245380] to-[#123558] sm:w-6"
    />
  );
}

function Shelves({ hidden, children }: { hidden?: boolean; children: React.ReactNode }) {
  return (
    <ul
      aria-hidden={hidden}
      className="grid grid-cols-2 overflow-x-clip sm:grid-cols-3 lg:grid-cols-4"
    >
      {children}
    </ul>
  );
}

/** One place on a shelf: a globe, and its number and words on the front of the board below. */
function Place({ globe, label }: { globe: React.ReactNode; label: React.ReactNode }) {
  return (
    <>
      <div className="flex justify-center px-3 pt-8 sm:px-6 sm:pt-10">{globe}</div>
      <div className="relative h-25 px-2.5 pt-3.5 text-center sm:px-4">
        {/* Runs on past the last globe, to the end of the shelf. */}
        <Board aria-hidden="true" className="absolute inset-y-0 left-0 w-[64rem]" />
        <div className="relative">{label}</div>
      </div>
    </>
  );
}

/** The thick front edge of a shelf, lit along its top. */
function Board({ className = "", ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={`border-t-4 border-b-2 border-t-[#5b8fb3] border-b-[#0a2039] bg-linear-to-b from-[#1f4c76] to-[#143a60] ${className}`}
      {...props}
    />
  );
}

/** A small paper version of the globe, with room for a picture on its snow. */
function MiniGlobe({ className = "", style, children }: React.ComponentProps<"span">) {
  return (
    <span style={style} className={`relative z-10 block w-full max-w-40 ${className}`}>
      <span className="relative block aspect-square overflow-hidden rounded-full border-2 border-[#a9d7ee]/45 bg-[radial-gradient(circle_at_35%_25%,#2b5f92_0%,#123c69_45%,#0c2038_100%)] shadow-[inset_0_0_22px_#a9d7ee40]">
        <span className="absolute -inset-x-2 -bottom-[8%] h-[28%] rounded-[50%] bg-linear-to-b from-[#f6ebd6] to-[#7698c5]" />
        {children}
        <span className="absolute top-[12%] left-[16%] h-[22%] w-[12%] rotate-[32deg] rounded-full bg-white/20" />
      </span>
      <span className="relative mx-auto -mt-[12%] block aspect-[5/1.15] w-[78%] bg-linear-to-b from-[#1769b0] to-[#0b3a69] [clip-path:polygon(9%_0,91%_0,100%_100%,0_100%)]" />
    </span>
  );
}
