"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { MODELS } from "@/lib/drawing-config";
import type { SavedDrawing } from "@/lib/saved-drawing";
import { makeCutOut } from "./cut-out";
import type { Drawn } from "./use-drawing";

const row =
  "flex w-full items-center gap-3 rounded p-2 text-left outline-none transition-colors hover:bg-[#1b3c5d] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#ffc061] disabled:opacity-50 aria-[current]:bg-[#1b3c5d]";

const dateFormat = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

async function fetchDrawings(signal: AbortSignal): Promise<SavedDrawing[]> {
  const response = await fetch("/api/drawings", { signal });
  const body = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(body)) {
    throw new Error(body?.error ?? "Your previous pictures couldn’t be loaded.");
  }
  return body;
}

async function fetchCutOut(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("That picture couldn’t be loaded.");
  return makeCutOut(await response.blob());
}

/** The menu of pictures drawn before. Choosing one stands it in the globe again. */
export function PreviousDrawingsPanel({
  buttonRef,
  standing,
  busy,
  onPlace,
  onPlaceCabin,
  onClose,
}: {
  /** The button that toggles this menu, so pressing it isn't a click outside. */
  buttonRef: React.RefObject<HTMLButtonElement | null>;
  /** The picture now in the globe; null for the cabin. */
  standing: Drawn | null;
  /** A new picture is being drawn, and will take the globe when it's done. */
  busy: boolean;
  onPlace: (src: string, by: Drawn) => Promise<void>;
  onPlaceCabin: () => Promise<void>;
  onClose: (returnFocus: boolean) => void;
}) {
  const panelRef = useRef<HTMLElement>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const [drawings, setDrawings] = useState<SavedDrawing[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);

  useEffect(() => {
    panelRef.current?.focus();
    const controller = new AbortController();
    controllerRef.current = controller;
    fetchDrawings(controller.signal).then(setDrawings, (error: Error) => {
      if (!controller.signal.aborted) setFailure(error.message);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const onPointerDown = ({ target }: PointerEvent) => {
      if (!(target instanceof Node)) return;
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      onClose(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [buttonRef, onClose]);

  async function choose(drawing: SavedDrawing | null) {
    const { signal } = controllerRef.current!;
    setChoosing(true);
    setFailure(null);
    let src: string | undefined;
    try {
      if (drawing) {
        src = URL.createObjectURL(await fetchCutOut(drawing.imageUrl, signal));
        signal.throwIfAborted();
        await onPlace(src, drawing);
      } else {
        await onPlaceCabin();
      }
      if (!signal.aborted) onClose(true);
    } catch (error) {
      if (signal.aborted) return;
      console.warn("Placing a previous picture failed", error);
      setFailure(error instanceof Error ? error.message : "That picture couldn’t be loaded.");
    } finally {
      if (src) URL.revokeObjectURL(src);
      setChoosing(false);
    }
  }

  const disabled = busy || choosing;

  return (
    <section
      ref={panelRef}
      id="previous-drawings"
      tabIndex={-1}
      aria-labelledby="previous-drawings-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose(true);
      }}
      className="absolute inset-x-3 bottom-[calc(max(1.5rem,env(safe-area-inset-bottom))+9rem)] mx-auto flex max-h-[min(26rem,calc(100dvh-13rem))] max-w-sm flex-col rounded-md border border-[#5b7d9c] bg-[#0c2038] p-2 shadow-[0_3px_0_#050f1e,0_12px_30px_#030d1c,inset_0_0_0_2px_#182f47] outline-none md:bottom-28 md:left-auto md:right-6 md:mx-0 md:w-80"
    >
      <h2 id="previous-drawings-title" className="globe-title px-2 pt-2 text-xl leading-tight">
        Previous pictures
      </h2>
      <p className="px-2 pt-1 text-sm text-[#c0d9ea]">Only listed in this browser.</p>
      {busy && (
        <p className="px-2 pt-1 text-sm text-[#c0d9ea]">
          You can pick one when the new picture is finished.
        </p>
      )}
      {failure && (
        <p role="alert" className="px-2 pt-1 text-sm wrap-anywhere text-[#ffb59e]">
          {failure}
        </p>
      )}
      <ul className="mt-2 min-h-0 space-y-0.5 overflow-y-auto overscroll-contain">
        {drawings?.map((drawing) => (
          <li key={drawing.id}>
            <button
              type="button"
              disabled={disabled}
              aria-current={drawing.id === standing?.id || undefined}
              title={drawing.idea || undefined}
              onClick={() => void choose(drawing)}
              className={row}
            >
              <Thumbnail src={drawing.imageUrl} isSvg={drawing.mediaType === "image/svg+xml"} />
              <span className="min-w-0">
                <span className="line-clamp-2 text-sm font-bold wrap-anywhere">
                  {drawing.idea || "From a photo"}
                </span>
                <span className="block text-xs text-[#c0d9ea]">
                  {MODELS[drawing.model]?.shortName ?? drawing.model} ·{" "}
                  {dateFormat.format(new Date(drawing.createdAt))}
                </span>
              </span>
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            disabled={disabled}
            aria-current={standing === null || undefined}
            onClick={() => void choose(null)}
            className={row}
          >
            <Thumbnail src="/scene/cabin.png" />
            <span>
              <span className="block text-sm font-bold">The cabin</span>
              <span className="block text-xs text-[#c0d9ea]">What the globe came with</span>
            </span>
          </button>
        </li>
      </ul>
      {!drawings && !failure && (
        <p role="status" className="p-2 text-sm text-[#c0d9ea]">
          Loading your pictures…
        </p>
      )}
      {drawings?.length === 0 && (
        <p className="p-2 text-sm text-[#c0d9ea]">
          Pictures you make with Make your own are kept here.
        </p>
      )}
    </section>
  );
}

function Thumbnail({ src, isSvg = false }: { src: string; isSvg?: boolean }) {
  return (
    <Image
      src={src}
      alt=""
      width={56}
      height={56}
      unoptimized={isSvg}
      className="size-14 shrink-0 rounded-sm bg-[#07182e] object-contain"
    />
  );
}
