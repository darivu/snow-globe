"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_IDEA_LENGTH, MODELS } from "@/lib/drawing-config";
import type { Photo } from "./photo";
import { useDictation, type Dictation } from "./use-dictation";
import type { Drawing } from "./use-drawing";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-[#ffc061] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c2038]";
const quietButton = `min-h-11 rounded px-3 text-sm font-bold transition-colors hover:bg-[#1b3c5d] ${focusRing}`;

type SubjectProps = {
  idea: string;
  onIdeaChange: (idea: string) => void;
  /** Told when the microphone opens and closes, so the music can make way. */
  onListening: (listening: boolean) => void;
  photo: Photo | null;
  photoFailure: string | null;
  onPhotoChoose: (file: File) => void;
  onPhotoRemove: () => void;
};

/** Where you describe, or photograph, what should stand in the globe, and follow the drawing. */
export function MakeYourOwnPanel({
  drawing,
  onDraw,
  onCancel,
  onClose,
  ...subject
}: SubjectProps & {
  drawing: Drawing;
  onDraw: () => void;
  onCancel: () => void;
  onClose: () => void;
}) {
  const busy = drawing.status === "drawing" || drawing.status === "placing";

  return (
    <section
      id="make-your-own"
      aria-labelledby="make-your-own-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className="absolute inset-x-3 bottom-[calc(max(1.5rem,env(safe-area-inset-bottom))+9rem)] mx-auto max-w-sm rounded-md border border-[#5b7d9c] bg-[#0c2038] p-4 shadow-[0_3px_0_#050f1e,0_12px_30px_#030d1c,inset_0_0_0_2px_#182f47] md:bottom-28 md:left-6 md:right-auto md:mx-0 md:w-72"
    >
      <h2 id="make-your-own-title" className="globe-title text-xl leading-tight">
        Make your own
      </h2>
      {busy ? (
        <Progress
          drawing={drawing}
          idea={subject.idea}
          photo={subject.photo}
          onCancel={onCancel}
          onClose={onClose}
        />
      ) : (
        <IdeaForm
          {...subject}
          failure={drawing.status === "failed" ? drawing.reason : null}
          onDraw={onDraw}
          onClose={onClose}
        />
      )}
    </section>
  );
}

function IdeaForm({
  idea,
  onIdeaChange,
  onListening,
  photo,
  photoFailure,
  onPhotoChoose,
  onPhotoRemove,
  failure,
  onDraw,
  onClose,
}: SubjectProps & {
  failure: string | null;
  onDraw: () => void;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const input = inputRef.current!;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }, []);

  // Adding or removing a photo swaps the control that had focus for another.
  const submitRef = useRef<HTMLButtonElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const hadPhotoRef = useRef(photo !== null);
  useEffect(() => {
    if (hadPhotoRef.current === (photo !== null)) return;
    hadPhotoRef.current = photo !== null;
    (photo ? submitRef : uploadRef).current?.focus();
  }, [photo]);

  const [cutShort, setCutShort] = useState(false);
  const { dictation, toggle: toggleDictation } = useDictation((spoken) => {
    const text = [idea.trim(), spoken].filter(Boolean).join(" ");
    const fitted = fitIdea(text);
    onIdeaChange(fitted);
    setCutShort(fitted !== text);
    inputRef.current?.focus();
  });
  const listening = dictation.status === "starting" || dictation.status === "recording";
  const dictating = listening || dictation.status === "writing";
  useEffect(() => {
    if (!listening) return;
    onListening(true);
    return () => onListening(false);
  }, [listening, onListening]);

  const ready = !dictating && (photo !== null || idea.trim() !== "");

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) onDraw();
      }}
    >
      {photo && (
        <div className="mt-2 flex items-center gap-3">
          <PhotoThumbnail photo={photo} />
          <button type="button" onClick={onPhotoRemove} className={quietButton}>
            Remove photo
          </button>
        </div>
      )}
      <label htmlFor="globe-idea" className="mt-1 block text-sm text-[#c0d9ea]">
        {photo ? "Anything to add? (optional)" : "What would you like in your globe?"}
      </label>
      <div className="mt-2 flex gap-2">
        <textarea
          ref={inputRef}
          id="globe-idea"
          rows={2}
          value={idea}
          maxLength={MAX_IDEA_LENGTH}
          placeholder={photo ? "Just the dog, not the sofa" : "My grandmother’s teapot"}
          aria-describedby={failure ? "globe-idea-failure" : undefined}
          onChange={(event) => {
            onIdeaChange(event.target.value);
            setCutShort(false);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }}
          className={`block max-h-36 min-h-16 min-w-0 flex-1 resize-none field-sizing-content rounded border border-[#5b7d9c] bg-[#07182e] px-3 py-2 text-base placeholder:text-[#8fa9bd] ${focusRing}`}
        />
        <MicrophoneButton dictation={dictation} onClick={toggleDictation} />
      </div>
      <DictationStatus dictation={dictation} cutShort={cutShort} />
      {!photo && (
        <div className="mt-2 flex gap-2">
          <PhotoInput ref={uploadRef} label="Upload a photo" onChoose={onPhotoChoose}>
            <path d="M4 5.5h16v13H4ZM4 16l4.5-4.5 3.5 3.5 2.5-2.5L20 18" />
            <circle cx="15" cy="9.5" r="1.25" />
          </PhotoInput>
          <PhotoInput label="Take a photo" useCamera onChoose={onPhotoChoose}>
            <path d="M3.5 8.5A1.5 1.5 0 0 1 5 7h2.2l1.3-2h7l1.3 2H19a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5Z" />
            <circle cx="12" cy="12.75" r="3.25" />
          </PhotoInput>
        </div>
      )}
      {photoFailure && (
        <p role="alert" className="mt-2 text-sm text-[#ffb59e]">
          {photoFailure}
        </p>
      )}
      {failure && (
        <p id="globe-idea-failure" role="alert" className="mt-2 text-sm wrap-anywhere text-[#ffb59e]">
          {failure}
        </p>
      )}
      <p id="globe-public" className="mt-3 text-xs text-[#c0d9ea]">
        {photo
          ? "The drawing and your note go on the public shelf. Your photo isn’t kept."
          : "The picture and your words go on the public shelf for anyone to see."}
      </p>
      <div className="mt-3 flex justify-end gap-1">
        <button type="button" onClick={onClose} className={quietButton}>
          Close
        </button>
        <button
          type="submit"
          ref={submitRef}
          aria-describedby="globe-public"
          disabled={!ready}
          className={`min-h-11 rounded bg-[#ffc061] px-4 text-sm font-bold text-[#07182e] transition-colors hover:bg-[#ffd48f] disabled:opacity-50 disabled:hover:bg-[#ffc061] ${focusRing}`}
        >
          {failure ? "Try again" : "Draw it"}
        </button>
      </div>
    </form>
  );
}

/** Cuts text that's too long for the box after its last whole word. */
function fitIdea(text: string) {
  if (text.length <= MAX_IDEA_LENGTH) return text;
  return text.slice(0, MAX_IDEA_LENGTH + 1).replace(/\s+\S*$/, "").slice(0, MAX_IDEA_LENGTH);
}

/** Tap to describe it out loud, and tap again to finish. */
function MicrophoneButton({
  dictation,
  onClick,
}: {
  dictation: Dictation;
  onClick: () => void;
}) {
  const recording = dictation.status === "recording";
  const waiting = dictation.status === "starting" || dictation.status === "writing";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={recording ? "Stop recording" : "Describe it out loud"}
      title={recording ? "Stop recording" : "Describe it out loud"}
      aria-disabled={waiting || undefined}
      className={`grid w-11 shrink-0 place-items-center rounded border transition-colors ${focusRing} ${
        recording
          ? "border-[#ffc061] bg-[#ffc061] text-[#07182e] hover:bg-[#ffd48f]"
          : "border-[#5b7d9c] hover:bg-[#1b3c5d] aria-disabled:opacity-50 aria-disabled:hover:bg-transparent"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="h-5 w-5 fill-none stroke-current"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {recording ? (
          <rect x="7" y="7" width="10" height="10" rx="1.5" className="fill-current" />
        ) : (
          <>
            <rect x="9" y="3.5" width="6" height="10.5" rx="3" />
            <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5M9 20.5h6" />
          </>
        )}
      </svg>
    </button>
  );
}

function DictationStatus({ dictation, cutShort }: { dictation: Dictation; cutShort: boolean }) {
  if (dictation.status === "failed") {
    return (
      <p role="alert" className="mt-2 text-sm text-[#ffb59e]">
        {dictation.reason}
      </p>
    );
  }
  const message =
    dictation.status === "starting"
      ? "Waiting for the microphone…"
      : dictation.status === "recording"
        ? "Listening. Tap again when you’re done."
        : dictation.status === "writing"
          ? "Writing down what you said…"
          : cutShort
            ? "That was too long to fit, so the end was left off."
            : null;
  return (
    <div className="flex items-baseline justify-between gap-2 text-sm">
      <p role="status" className={message ? "mt-2" : undefined}>
        {message}
      </p>
      {dictation.status === "recording" && (
        <span className="tabular-nums text-[#c0d9ea]">{dictation.seconds}s</span>
      )}
    </div>
  );
}

/** Opens the photo library or, with useCamera, a phone's camera. Computers only get the first. */
function PhotoInput({
  ref,
  label,
  useCamera = false,
  onChoose,
  children,
}: {
  ref?: React.Ref<HTMLInputElement>;
  label: string;
  useCamera?: boolean;
  onChoose: (file: File) => void;
  children: React.ReactNode;
}) {
  return (
    <label
      className={`min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded border border-[#5b7d9c] px-2 text-xs font-bold transition-colors hover:bg-[#1b3c5d] has-focus-visible:ring-2 has-focus-visible:ring-[#ffc061] ${
        useCamera ? "hidden pointer-coarse:flex" : "flex"
      }`}
    >
      <input
        ref={ref}
        type="file"
        accept="image/*"
        capture={useCamera ? "environment" : undefined}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Forget the file, so choosing the same one again still counts.
          event.target.value = "";
          if (file) onChoose(file);
        }}
        className="sr-only"
      />
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="h-4 w-4 shrink-0 fill-none stroke-current"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </svg>
      {label}
    </label>
  );
}

function PhotoThumbnail({ photo }: { photo: Photo }) {
  return (
    // next/image can't load a picture that only exists in this browser.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photo.url}
      alt="Your photo"
      className="size-16 shrink-0 rounded-sm border border-[#5b7d9c] object-cover"
    />
  );
}

function Progress({
  drawing,
  idea,
  photo,
  onCancel,
  onClose,
}: {
  drawing: Drawing;
  idea: string;
  photo: Photo | null;
  onCancel: () => void;
  onClose: () => void;
}) {
  const hideRef = useRef<HTMLButtonElement>(null);
  useEffect(() => hideRef.current?.focus(), []);

  return (
    <div>
      <div className="mt-1 flex items-center gap-3">
        {photo && <PhotoThumbnail photo={photo} />}
        {idea.trim() && (
          <p className="line-clamp-2 text-sm wrap-anywhere text-[#c0d9ea]">“{idea.trim()}”</p>
        )}
      </div>
      <p role="status" className="mt-2 text-sm">
        {drawing.status !== "drawing"
          ? "Placing it in the globe…"
          : drawing.seconds < (photo ? 75 : 45)
            ? `Drawing your picture. ${MODELS[drawing.model][photo ? "photoWait" : "wait"]}`
            : "Still drawing. This one is taking longer than usual."}
      </p>
      <div className="mt-3 flex items-center justify-end gap-1">
        {drawing.status === "drawing" && (
          <span className="mr-auto text-sm tabular-nums text-[#c0d9ea]">{drawing.seconds}s</span>
        )}
        <button type="button" onClick={onCancel} className={quietButton}>
          Cancel
        </button>
        <button ref={hideRef} type="button" onClick={onClose} className={quietButton}>
          Hide
        </button>
      </div>
    </div>
  );
}
