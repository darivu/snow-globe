"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_IDEA_LENGTH, MODELS } from "@/lib/drawing-config";
import type { Photo } from "./photo";
import { useDictation, type Dictation } from "./use-dictation";
import type { Drawing } from "./use-drawing";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-[#1769b0] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f6ebd6]";
const quietButton = `min-h-11 rounded px-3 text-sm font-bold transition-colors hover:bg-[#e6d6b8] ${focusRing}`;
const alert = "mt-2 text-sm font-bold text-[#a02015]";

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

/**
 * Where you describe, or photograph, what should stand in the globe, and follow
 * the drawing. With editing, that replaces what's in a globe you made before.
 * Pale and glowing, as it's the one thing to do on a night-blue page.
 */
export function MakeYourOwnPanel({
  drawing,
  editing,
  replacesHouse,
  takesFocus,
  onDraw,
  onCancel,
  onClose,
  ...subject
}: SubjectProps & {
  drawing: Drawing;
  editing: boolean;
  /** Whether the cabin is what a drawing would take the place of. */
  replacesHouse: boolean;
  /** Whether typing can start as soon as it opens. Off when it opens by itself. */
  takesFocus: boolean;
  onDraw: () => void;
  onCancel: () => void;
  onClose: () => void;
}) {
  const busy = drawing.status === "drawing" || drawing.status === "placing";
  const done = drawing.status === "done";

  const titleRef = useRef<HTMLHeadingElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const wasBusyRef = useRef(false);
  useEffect(() => {
    if (busy) {
      wasBusyRef.current = true;
      return;
    }
    if (wasBusyRef.current && done) {
      // Not the text box, so the shortcuts work on the new globe.
      titleRef.current!.focus();
    } else if (wasBusyRef.current || takesFocus) {
      const input = inputRef.current!;
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
    wasBusyRef.current = false;
  }, [busy, done, takesFocus]);

  return (
    <section
      id="make-your-own"
      aria-labelledby="make-your-own-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className="absolute inset-x-3 bottom-[calc(max(1.5rem,env(safe-area-inset-bottom))+9rem)] mx-auto max-h-[calc(100dvh-max(1.5rem,env(safe-area-inset-bottom))-9.75rem)] max-w-sm overflow-y-auto rounded-lg bg-[#f6ebd6] p-5 text-[#07182e] shadow-[0_0_0_4px_#ffc061,0_0_70px_6px_#ffc06173,0_16px_36px_#030d1c] transition duration-500 ease-out starting:translate-y-6 starting:opacity-0 motion-reduce:transition-none md:bottom-28 md:max-h-[calc(100dvh-7.75rem)] beside:top-1/2 beside:max-h-[calc(100dvh-2rem)] beside:right-6 beside:bottom-auto beside:left-auto beside:mx-0 beside:w-72 beside:-translate-y-1/2 starting:beside:translate-x-10 starting:beside:-translate-y-1/2 xl:beside:w-84"
    >
      <h2
        ref={titleRef}
        id="make-your-own-title"
        tabIndex={-1}
        className="globe-title pr-10 text-[1.75rem] leading-tight beside:max-xl:text-[1.4rem] outline-none"
      >
        {editing ? "Edit" : "Customize your globe"}
      </h2>
      {!busy && (
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className={`absolute top-3 right-3 grid size-11 place-items-center rounded transition-colors hover:bg-[#e6d6b8] ${focusRing}`}
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="h-5 w-5 fill-none stroke-current"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      )}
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
          inputRef={inputRef}
          editing={editing}
          replacesHouse={replacesHouse}
          failure={drawing.status === "failed" ? drawing.reason : null}
          onDraw={onDraw}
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
  inputRef,
  editing,
  replacesHouse,
  failure,
  onDraw,
}: SubjectProps & {
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  editing: boolean;
  replacesHouse: boolean;
  failure: string | null;
  onDraw: () => void;
}) {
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

  const empty = photo === null && idea.trim() === "";
  /** Set by asking for a drawing of nothing, until there's something. */
  const [askedEmpty, setAskedEmpty] = useState(false);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (dictating) return;
        if (!empty) return onDraw();
        setAskedEmpty(true);
        inputRef.current?.focus();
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
      <label htmlFor="globe-idea" className="mt-1.5 block leading-snug font-bold">
        {photo
          ? "Anything to add? (optional)"
          : editing
            ? "Change what’s in your globe"
            : replacesHouse
              ? "Describe what you’d like in your globe, and we’ll replace the house with an image we’ve drawn for you."
              : "Describe what you’d like in your globe, and we’ll draw it for you."}
      </label>
      <div className="mt-2 flex gap-2">
        <textarea
          ref={inputRef}
          id="globe-idea"
          rows={3}
          value={idea}
          maxLength={MAX_IDEA_LENGTH}
          placeholder={photo ? "Just the dog, not the sofa" : "My grandmother’s teapot"}
          aria-describedby={failure || askedEmpty ? "globe-idea-failure" : undefined}
          onChange={(event) => {
            onIdeaChange(event.target.value);
            setCutShort(false);
            setAskedEmpty(false);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }}
          className={`block max-h-36 min-h-22 min-w-0 flex-1 resize-none field-sizing-content rounded border-2 border-[#4d6a85] bg-white px-3 py-2 text-base placeholder:text-[#5f7488] ${focusRing}`}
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
        <p role="alert" className={alert}>
          {photoFailure}
        </p>
      )}
      {(failure || (askedEmpty && empty)) && (
        <p id="globe-idea-failure" role="alert" className={`${alert} wrap-anywhere`}>
          {askedEmpty && empty ? "Describe something, or add a photo, first." : failure}
        </p>
      )}
      <button
        type="submit"
        ref={submitRef}
        aria-describedby="globe-public"
        disabled={dictating}
        className={`mt-4 min-h-13 w-full rounded-md bg-[#ffb53d] px-4 text-lg font-bold shadow-[0_4px_0_#a8640f] transition hover:bg-[#ffc461] active:translate-y-0.5 active:shadow-[0_2px_0_#a8640f] disabled:opacity-50 ${focusRing}`}
      >
        {failure ? "Try again" : editing ? "Redraw my globe" : "Create my globe"}
      </button>
      <p id="globe-public" className="mt-4 text-xs text-[#35506b]">
        {editing
          ? "This replaces the picture and words anyone can see on the public shelf."
          : photo
            ? "The drawing and your note go on the public shelf."
            : "The picture and your words go on the public shelf for anyone to see."}
        {photo && " Your photo isn’t kept."}
      </p>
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
      className={`grid w-11 shrink-0 place-items-center rounded border-2 transition-colors ${focusRing} ${
        recording
          ? "border-[#a02015] bg-[#a02015] text-white hover:bg-[#b92b1f]"
          : "border-[#4d6a85] hover:bg-[#e6d6b8] aria-disabled:opacity-50 aria-disabled:hover:bg-transparent"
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
      <p role="alert" className={alert}>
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
        <span className="tabular-nums text-[#35506b]">{dictation.seconds}s</span>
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
      className={`min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded border-2 border-[#4d6a85] px-2 text-sm font-bold transition-colors hover:bg-[#e6d6b8] has-focus-visible:ring-2 has-focus-visible:ring-[#1769b0] ${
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
      className="size-16 shrink-0 rounded-sm border-2 border-[#4d6a85] object-cover"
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
          <p className="line-clamp-2 text-sm wrap-anywhere text-[#35506b]">“{idea.trim()}”</p>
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
          <span className="mr-auto text-sm tabular-nums text-[#35506b]">{drawing.seconds}s</span>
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
