"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ModelKey } from "@/lib/drawing-config";
import { DRAWING_ID_HEADER, NUMBER_HEADER, SHARE_ID_HEADER } from "@/lib/saved-drawing";
import { makeCutOut } from "./cut-out";

export type Drawing =
  | { status: "idle" }
  /** saved is false when the picture is in the globe but couldn't be kept. */
  | { status: "done"; saved: boolean }
  | { status: "drawing"; model: ModelKey; seconds: number }
  | { status: "placing" }
  | { status: "failed"; reason: string };

/** A picture's idea and model, and the id, share code and number it was kept under, if it could be. */
export type Drawn = {
  id: string | null;
  shareId: string | null;
  number: number | null;
  idea: string;
  model: ModelKey;
  /** This browser made it, so it may edit or delete it. */
  mine: boolean;
};

/** An idea in words, or a photo with an optional note. */
type Subject = {
  idea: string;
  photo: Blob | null;
  /** The share code of the globe it's for, or null for a new one. */
  editing: string | null;
};

async function requestPicture({ idea, photo, editing }: Subject, model: ModelKey, signal: AbortSignal) {
  const form = new FormData();
  form.set("idea", idea);
  form.set("model", model);
  if (photo) form.set("photo", photo);
  if (editing) form.set("globe", editing);
  let response: Response;
  try {
    response = await fetch("/api/draw", { method: "POST", body: form, signal });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error("Couldn’t reach the server. Check your connection.");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? `The server had a problem (${response.status}).`);
  }
  return {
    picture: await response.blob(),
    id: response.headers.get(DRAWING_ID_HEADER),
    shareId: response.headers.get(SHARE_ID_HEADER),
    number: Number(response.headers.get(NUMBER_HEADER)) || null,
  };
}

/**
 * Has an idea or photo drawn on the server by the chosen model, then hands the
 * finished cut-out to place. draw answers whether the picture got that far.
 */
export function useDrawing(place: (src: string, by: Drawn) => Promise<void>) {
  const [drawing, setDrawing] = useState<Drawing>({ status: "idle" });
  const controllerRef = useRef<AbortController | null>(null);

  const draw = useCallback(
    async (subject: Subject, model: ModelKey) => {
      if (controllerRef.current) return false;
      const controller = new AbortController();
      const { signal } = controller;
      controllerRef.current = controller;

      const startedAt = Date.now();
      setDrawing({ status: "drawing", model, seconds: 0 });
      const timer = setInterval(
        () =>
          setDrawing({
            status: "drawing",
            model,
            seconds: Math.floor((Date.now() - startedAt) / 1000),
          }),
        1000,
      );
      let src: string | undefined;
      try {
        const { picture, id, shareId, number } = await requestPicture(subject, model, signal);
        clearInterval(timer);
        signal.throwIfAborted();
        setDrawing({ status: "placing" });
        src = URL.createObjectURL(await makeCutOut(picture));
        signal.throwIfAborted();
        await place(src, { id, shareId, number, idea: subject.idea, model, mine: true });
        if (signal.aborted) return false;
        setDrawing({ status: "done", saved: id !== null });
        return true;
      } catch (error) {
        if (signal.aborted) return false;
        console.warn("Drawing failed", error);
        const reason = error instanceof Error ? error.message : "Something went wrong.";
        setDrawing({ status: "failed", reason });
        return false;
      } finally {
        clearInterval(timer);
        if (src) URL.revokeObjectURL(src);
        if (controllerRef.current === controller) controllerRef.current = null;
      }
    },
    [place],
  );

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setDrawing({ status: "idle" });
  }, []);

  useEffect(
    () => () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
    },
    [],
  );

  return { drawing, draw, cancel };
}
