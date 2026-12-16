"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const COPIED_MS = 2500;

/** Shares a globe's link: through the share sheet on phones, or by copying it. */
export function useShareLink() {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timerRef.current), []);

  const share = useCallback(async (shareId: string) => {
    const url = `${window.location.origin}/g/${shareId}`;
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      // Rejects when the sheet is closed without sharing, which needs no reply.
      await navigator.share({ title: "A snow globe for you", url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("Copy this link to share your snow globe:", url);
      return;
    }
    setCopied(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), COPIED_MS);
  }, []);

  return { copied, share };
}
