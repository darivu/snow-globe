"use client";

import { useCallback, useRef, useState } from "react";
import { PHOTO_TYPE } from "@/lib/drawing-config";

/** Longest side, in pixels, of the photo that gets sent. */
const PHOTO_SIZE = 1024;
const PHOTO_QUALITY = 0.85;

/** A shrunken photo, ready to send, with an object URL to show it by. */
export type Photo = { blob: Blob; url: string };

/** Redraws a photo small. This also drops hidden details, such as where it was taken. */
async function shrinkPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("That file couldn’t be read as a photo. Try a JPEG or PNG.");
  });
  const scale = Math.min(1, PHOTO_SIZE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d")!;
  // JPEG has no transparency, and would turn see-through parts black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("That photo couldn’t be prepared."))),
      PHOTO_TYPE,
      PHOTO_QUALITY,
    ),
  );
}

/** Holds the photo to draw from, in memory only. */
export function usePhoto() {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const urlRef = useRef<string | null>(null);
  const requestRef = useRef(0);

  const show = useCallback((blob: Blob | null) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = blob && URL.createObjectURL(blob);
    setPhoto(blob && { blob, url: urlRef.current! });
  }, []);

  const clear = useCallback(() => {
    requestRef.current++;
    setFailure(null);
    show(null);
  }, [show]);

  const choose = useCallback(
    async (file: File) => {
      const request = ++requestRef.current;
      setFailure(null);
      try {
        const blob = await shrinkPhoto(file);
        // Ignore a photo that was ready only after another choice was made.
        if (request === requestRef.current) show(blob);
      } catch (error) {
        if (request !== requestRef.current) return;
        setFailure(error instanceof Error ? error.message : "That photo couldn’t be read.");
      }
    },
    [show],
  );

  return { photo, failure, choose, clear };
}
