import Link from "next/link";

export default function GlobeNotFound() {
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="globe-title text-4xl">This snow globe isn’t here</h1>
      <p className="text-[#c0d9ea]">Check that the whole link was copied, or make one of your own.</p>
      <Link
        href="/make"
        className="flex min-h-11 items-center rounded bg-[#ffc061] px-4 text-sm font-bold text-[#07182e] outline-none transition-colors hover:bg-[#ffd48f] focus-visible:ring-2 focus-visible:ring-[#ffc061] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07182e]"
      >
        Make a snow globe
      </Link>
    </div>
  );
}
