"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SOUNDTRACK = "/music/soundtrack.mp3";
const VOLUME = 0.45;
/** Kept once someone turns the music off, so it stays off next time. */
const MUTED = "snow-globe:music-off";

function savedOff() {
  try {
    return localStorage.getItem(MUTED) !== null;
  } catch {
    return false;
  }
}

/**
 * The soundtrack, looping quietly. Browsers only let sound start after a
 * gesture, so it begins with the first tap or key press, unless it was
 * turned off. Answers whether it is on, a toggle, and a way to hold it quiet
 * for a while without changing that choice.
 */
export function useMusic() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [on, setOn] = useState(true);
  const onRef = useRef(on);
  const heldRef = useRef(false);

  useEffect(() => {
    const audio = new Audio(SOUNDTRACK);
    audio.loop = true;
    audio.volume = VOLUME;
    audio.preload = "auto";
    audioRef.current = audio;
    const off = savedOff();
    onRef.current = !off;
    // Read once on load, after the page is in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOn(!off);

    const start = () => {
      if (onRef.current && !heldRef.current && audio.paused) void audio.play().catch(() => {});
    };
    window.addEventListener("pointerdown", start, true);
    window.addEventListener("keydown", start, true);
    return () => {
      window.removeEventListener("pointerdown", start, true);
      window.removeEventListener("keydown", start, true);
      audio.pause();
      audioRef.current = null;
    };
  }, []);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    const next = !onRef.current;
    onRef.current = next;
    setOn(next);
    try {
      if (next) localStorage.removeItem(MUTED);
      else localStorage.setItem(MUTED, "1");
    } catch {
      // Private browsing may refuse storage; the choice lasts for this visit.
    }
    if (!audio) return;
    if (next && !heldRef.current) void audio.play().catch(() => {});
    else audio.pause();
  }, []);

  const hold = useCallback((held: boolean) => {
    if (heldRef.current === held) return;
    heldRef.current = held;
    const audio = audioRef.current;
    if (!audio) return;
    if (held) audio.pause();
    else if (onRef.current) void audio.play().catch(() => {});
  }, []);

  return { on, toggle, hold };
}
