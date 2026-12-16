"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_RECORDING_SECONDS } from "@/lib/drawing-config";
import { toWav } from "./wav";

export type Dictation =
  | { status: "idle" | "starting" | "writing" }
  | { status: "recording"; seconds: number }
  | { status: "failed"; reason: string };

async function openMicrophone() {
  if (!navigator.mediaDevices || typeof MediaRecorder === "undefined") {
    throw new Error("This browser can’t record here. You can still type.");
  }
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "NotAllowedError") {
      throw new Error(
        "The microphone is blocked. Allow it for this site in your browser’s settings, or type instead.",
      );
    }
    if (name === "NotFoundError") throw new Error("No microphone was found. You can still type.");
    throw new Error("The microphone couldn’t be started. Another app may be using it.");
  }
}

function closeMicrophone(stream: MediaStream) {
  for (const track of stream.getTracks()) track.stop();
}

/** Records until stopped or aborted, and closes the microphone again either way. */
function record(stream: MediaStream, signal: AbortSignal) {
  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  const recording = new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = ({ data }) => chunks.push(data);
    recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }));
    recorder.onerror = () => reject(new Error("The recording stopped unexpectedly. Try again."));
  }).finally(() => closeMicrophone(stream));
  const stop = () => {
    if (recorder.state !== "inactive") recorder.stop();
  };
  signal.addEventListener("abort", stop, { once: true });
  recorder.start();
  return { recording, stop };
}

async function requestText(recording: Blob, signal: AbortSignal): Promise<string> {
  const form = new FormData();
  form.set("recording", recording);
  let response: Response;
  try {
    response = await fetch("/api/transcribe", { method: "POST", body: form, signal });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error("Couldn’t reach the server. Check your connection.");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || typeof body?.text !== "string") {
    throw new Error(body?.error ?? `The server had a problem (${response.status}).`);
  }
  return body.text;
}

/**
 * Records speech between two taps and hands its text to onText. The microphone
 * is only asked for on the first tap, and the recording lives in memory until
 * it's been written down. Leaving discards it.
 */
export function useDictation(onText: (text: string) => void) {
  const [dictation, setDictation] = useState<Dictation>({ status: "idle" });
  const controllerRef = useRef<AbortController | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const onTextRef = useRef(onText);
  useEffect(() => {
    onTextRef.current = onText;
  }, [onText]);

  const start = useCallback(async () => {
    const controller = new AbortController();
    const { signal } = controller;
    controllerRef.current = controller;
    let timer: ReturnType<typeof setInterval> | undefined;
    setDictation({ status: "starting" });
    try {
      const stream = await openMicrophone();
      if (signal.aborted) return closeMicrophone(stream);
      let session: ReturnType<typeof record>;
      try {
        session = record(stream, signal);
      } catch {
        closeMicrophone(stream);
        throw new Error("This browser couldn’t start recording. You can still type.");
      }
      const { recording, stop } = session;
      stopRef.current = stop;
      const startedAt = Date.now();
      setDictation({ status: "recording", seconds: 0 });
      timer = setInterval(() => {
        const seconds = Math.floor((Date.now() - startedAt) / 1000);
        if (seconds >= MAX_RECORDING_SECONDS) stop();
        else setDictation({ status: "recording", seconds });
      }, 250);

      const audio = await recording;
      clearInterval(timer);
      stopRef.current = null;
      signal.throwIfAborted();
      setDictation({ status: "writing" });
      const wav = await toWav(audio, MAX_RECORDING_SECONDS).catch(() => {
        // A recording stopped right away has no sound in it to read.
        throw new Error("Nothing was recorded. Try again.");
      });
      const text = await requestText(wav, signal);
      signal.throwIfAborted();
      if (!text) throw new Error("Nothing was heard. Try again, a little closer to the microphone.");
      setDictation({ status: "idle" });
      onTextRef.current(text);
    } catch (error) {
      if (signal.aborted) return;
      const reason = error instanceof Error ? error.message : "Something went wrong.";
      setDictation({ status: "failed", reason });
    } finally {
      clearInterval(timer);
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        stopRef.current = null;
      }
    }
  }, []);

  /** Starts recording, or finishes it. Does nothing while the text is being written. */
  const toggle = useCallback(() => {
    if (stopRef.current) stopRef.current();
    else if (!controllerRef.current) void start();
  }, [start]);

  useEffect(
    () => () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
      stopRef.current = null;
    },
    [],
  );

  return { dictation, toggle };
}
