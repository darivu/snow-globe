"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { IMAGE_MODEL, MODELS } from "@/lib/drawing-config";
import type { SharedDrawing } from "@/lib/saved-drawing";
import { startBlowDetector } from "./blow-detector";
import { fetchCutOut } from "./cut-out";
import { DeleteGlobe } from "./DeleteGlobe";
import { MakeYourOwnPanel } from "./MakeYourOwnPanel";
import { useMusic } from "./music";
import { usePhoto } from "./photo";
import { createSnowGlobe, type SnowGlobeHandle } from "./scene";
import { useShareLink } from "./share-link";
import { useDrawing, type Drawn } from "./use-drawing";

/** What stands inside the globe until you make your own. */
const SCENE = "/scene/cabin.webp";

/** Room for the panel beside the globe. Matches the "beside" variant in globals.css. */
const WIDE = "(min-width: 1024px) and (min-aspect-ratio: 6/5)";
const isWide = () => window.matchMedia(WIDE).matches;
function watchWide(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

type CameraState = "off" | "starting" | "on" | "error";

/** Shortcuts stay quiet while someone is typing or using a button. */
function ignoresShortcuts(event: KeyboardEvent) {
  return event.repeat || (event.target as HTMLElement).closest("a, button, textarea, input") !== null;
}

/**
 * The snow globe on the desk under the winter window, with a cabin inside.
 * Shake it, blow on it (with the button or into the camera), listen, and have
 * something of your own drawn to stand in the cabin's place. Opened from a
 * link, it starts with the shared picture instead, which only its maker can
 * edit. The panel for making or editing is open beside the globe; on small
 * screens, where it covers the globe, only with making.
 */
export function SnowGlobe({ shared, making = false }: { shared?: SharedDrawing; making?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<SnowGlobeHandle | null>(null);
  const [ready, setReady] = useState(false);
  const music = useMusic();
  const camera = useBlowCamera(() => handleRef.current?.blow());

  const makeButtonRef = useRef<HTMLButtonElement>(null);
  const wide = useSyncExternalStore(watchWide, isWide, () => false);
  /** Whether the panel was opened or closed by hand. Until then, it's open where it has room. */
  const [panelChoice, setPanelChoice] = useState<boolean | null>(null);
  const [idea, setIdea] = useState(shared?.mine ? shared.idea : "");
  const photo = usePhoto();
  /** The picture that stands in the globe; null for the cabin. */
  const [standing, setStanding] = useState<Drawn | null>(null);
  const globe = standing ?? shared;
  const mayDraw = !globe || globe.mine;
  /** The share code of the visitor's own globe, which drawing updates. Null when drawing makes a new one. */
  const editing = globe?.mine ? globe.shareId : null;
  const panelOpen = mayDraw && (panelChoice ?? (making || wide));
  const place = useCallback(async (src: string, by: Drawn) => {
    await handleRef.current?.setObject(src);
    setStanding(by);
    // On small screens the panel would cover what was just placed.
    if (!isWide()) setPanelChoice((choice) => ((choice ?? making) ? false : choice));
    // The address follows the globe, so refreshing brings the same one back.
    window.history.replaceState(null, "", by.shareId ? `/g/${by.shareId}` : "/make");
  }, [making]);
  const share = useShareLink();
  const [sharedFailed, setSharedFailed] = useState(false);
  const sharedControllerRef = useRef<AbortController | null>(null);
  const { drawing, draw, cancel } = useDrawing(place);
  const busy = drawing.status === "drawing" || drawing.status === "placing";

  useEffect(() => {
    handleRef.current?.setSnowing(busy);
  }, [busy]);

  function closePanel() {
    setPanelChoice(false);
    makeButtonRef.current?.focus();
  }

  async function drawSubject() {
    const placed = await draw(
      { idea: idea.trim(), photo: photo.photo?.blob ?? null, editing },
      IMAGE_MODEL,
    );
    // The words stay, ready to be edited.
    if (placed) photo.clear();
  }

  useEffect(() => {
    const handle = createSnowGlobe(canvasRef.current!, () => setReady(true));
    handleRef.current = handle;
    const placeCabin = () =>
      handle.setObject(SCENE).catch((error) => console.error("The cabin didn't load", error));

    const controller = new AbortController();
    sharedControllerRef.current = controller;
    async function placeShared({ imageUrl, ...by }: SharedDrawing) {
      let src: string | undefined;
      try {
        src = URL.createObjectURL(await fetchCutOut(imageUrl, controller.signal));
        controller.signal.throwIfAborted();
        await place(src, by);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.warn("The shared picture didn't load", error);
        setSharedFailed(true);
        void placeCabin();
      } finally {
        if (src) URL.revokeObjectURL(src);
      }
    }
    if (shared) void placeShared(shared);
    else void placeCabin();

    const onKey = (event: KeyboardEvent) => {
      if (ignoresShortcuts(event)) return;
      if (event.code === "Space") {
        event.preventDefault();
        handle.shake();
      } else if (event.code === "KeyB") {
        handle.blow();
      }
    };
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
      controller.abort();
      handleRef.current = null;
      handle.dispose();
    };
  }, [shared, place]);

  const toggleCamera = camera.toggle;
  const toggleMusic = music.toggle;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (ignoresShortcuts(event)) return;
      if (event.code === "KeyC") toggleCamera();
      else if (event.code === "KeyM") toggleMusic();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleCamera, toggleMusic]);

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-background text-foreground">
      <canvas
        ref={canvasRef}
        aria-label="A paper-relief snow globe in front of a moonlit winter window"
        className={`block h-full w-full cursor-grab touch-none transition-opacity duration-700 ease-out motion-reduce:transition-none active:cursor-grabbing ${
          ready ? "opacity-100" : "opacity-0"
        }`}
      />

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_48%,transparent_48%,rgba(3,13,28,0.54)_100%)]" />

      <header className="pointer-events-none absolute inset-x-0 top-8 text-center sm:top-10 [@media(max-height:680px)]:top-4">
        <h1 className="globe-title text-[min(7.2vw,3.65rem)] leading-none text-shadow-[0_3px_16px_#07182e]">
          {globe?.number ? `Globe #${globe.number}` : "Create your globe"}
        </h1>
        <p
          aria-live="polite"
          className="mt-3 text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-[#c0d9ea] sm:text-xs"
        >
          {share.copied
            ? "Link copied"
            : camera.state === "on"
              ? "Blow at the camera"
              : camera.state === "starting"
                ? "Starting the camera…"
                : camera.state === "error"
                  ? "Camera unavailable"
                  : !panelOpen && busy
                    ? "Drawing your picture…"
                    : !panelOpen && drawing.status === "failed"
                      ? "Your picture didn’t work out"
                      : drawing.status === "done"
                        ? drawing.saved
                          ? "Here’s your snow globe"
                          : "Here’s your snow globe, but it couldn’t be saved"
                        : sharedFailed && !standing
                          ? "That snow globe couldn’t be loaded. Try refreshing."
                          : "Drag to look around"}
        </p>
        {standing && <Caption key={standing.id} {...standing} />}
      </header>

      {/* A full page load, so the shelf includes what was just made. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a
        href="/"
        className="absolute top-3 left-3 flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-[#5b7d9c] bg-[#0c2038] px-2.5 text-sm font-bold outline-none transition-colors hover:bg-[#1b3c5d] focus-visible:ring-2 focus-visible:ring-[#ffc061] sm:top-6 sm:left-6 sm:px-4"
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="h-[18px] w-[18px] fill-none stroke-current"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 11h18M3 20.5h18M5 11v9.5M19 11v9.5" />
          <circle cx="9" cy="7" r="3" />
          <circle cx="15.5" cy="17" r="2.5" />
        </svg>
        <span className="max-sm:sr-only">Shelf</span>
      </a>

      <CameraPreview
        videoRef={camera.videoRef}
        meterRef={camera.meterRef}
        visible={camera.state === "on"}
      />

      <div
        className={`pointer-events-none absolute inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col items-center justify-center gap-2 px-3 md:flex-row transition-all duration-500 motion-reduce:transition-none sm:bottom-9 [@media(max-height:760px)]:bottom-[max(0.75rem,env(safe-area-inset-bottom))] ${
          ready ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        <div className={`${toolbar} md:order-last`}>
          {mayDraw && (
            <ControlButton
              ref={makeButtonRef}
              label={editing ? "Edit" : "Choose what’s inside"}
              primary={!panelOpen}
              expanded={panelOpen}
              controls="make-your-own"
              onClick={() => (panelOpen ? closePanel() : setPanelChoice(true))}
            >
              <path d="M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19 4 20Z" />
              <path d="M14 6.5l3.5 3.5" />
            </ControlButton>
          )}
          {globe?.shareId && (
            <ControlButton label="Share" onClick={() => void share.share(globe.shareId!)}>
              <path d="M12 15V4M8 7.5 12 3.5l4 4" />
              <path d="M8 11H5.5v9h13v-9H16" />
            </ControlButton>
          )}
        </div>
        <div className={toolbar}>
          <ControlButton
            label="Shake"
            hint="Space"
            primary={!mayDraw}
            onClick={() => handleRef.current?.shake()}
          >
            <path d="M12 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Z" />
            <path d="M7.5 19.5h9M3 8.5c-.8 1.6-.8 3.4 0 5M21 8.5c.8 1.6.8 3.4 0 5" />
          </ControlButton>
          <span className="hidden h-5 w-px shrink-0 bg-[#60809a]/35 sm:block" />
          <ControlButton
            label="Blow"
            hint="B"
            onClick={() => handleRef.current?.blow()}
          >
            <path d="M3 9h10.5a2.75 2.75 0 1 0-2.6-3.6M3 13h15a2.5 2.5 0 1 1-2.4 3.2M3 17h7.5" />
          </ControlButton>
          <ControlButton
            label="Camera"
            hint="C"
            pressed={camera.state === "on" || camera.state === "starting"}
            onClick={camera.toggle}
          >
            <path d="M3.5 8.5A1.5 1.5 0 0 1 5 7h2.2l1.3-2h7l1.3 2H19a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5Z" />
            <circle cx="12" cy="12.75" r="3.25" />
          </ControlButton>
          <span className="hidden h-5 w-px shrink-0 bg-[#60809a]/35 sm:block" />
          <ControlButton label="Music" hint="M" pressed={music.on} onClick={music.toggle}>
            <path d="M9 17.5V6l10-2v11.5" />
            <circle cx="6.5" cy="17.5" r="2.5" />
            <circle cx="16.5" cy="15.5" r="2.5" />
            {!music.on && <path d="M4 4l16 16" />}
          </ControlButton>
        </div>
      </div>

      {panelOpen && (
        <MakeYourOwnPanel
          editing={editing !== null}
          replacesHouse={!globe}
          takesFocus={making || panelChoice === true}
          idea={idea}
          onIdeaChange={setIdea}
          onListening={music.hold}
          photo={photo.photo}
          photoFailure={photo.failure}
          onPhotoChoose={photo.choose}
          onPhotoRemove={photo.clear}
          drawing={drawing}
          onDraw={() => void drawSubject()}
          onCancel={cancel}
          onClose={closePanel}
        />
      )}
    </div>
  );
}

/** Longer ideas may not fit the two lines they get, so they can be opened. */
const SHORT_IDEA = 70;

const captionButton =
  "pointer-events-auto -my-2 ml-1 rounded px-2 py-2 font-bold text-[#ffc061] outline-none focus-visible:ring-2 focus-visible:ring-[#ffc061]";

/** What the globe's maker wrote, if anything, who drew it, and a way for its maker to delete it. */
function Caption({ idea, model, shareId, mine }: Drawn) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mx-auto mt-1.5 max-w-md px-6 text-shadow-[0_1px_6px_#07182e]">
      {idea && (
        <p
          tabIndex={open ? 0 : undefined}
          className={`text-sm wrap-anywhere text-balance sm:text-base ${
            open
              ? "pointer-events-auto max-h-40 overflow-y-auto rounded-md bg-[#0c2038] px-3 py-2"
              : "line-clamp-2"
          }`}
        >
          “{idea}”
        </p>
      )}
      <div className="mt-1 text-xs text-[#c0d9ea]">
        Drawn by {MODELS[model].name}
        {idea.length > SHORT_IDEA && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className={captionButton}
          >
            {open ? "Show less" : "Show all"}
          </button>
        )}
        {mine && shareId && <DeleteGlobe shareId={shareId} className={captionButton} />}
      </div>
    </div>
  );
}

const toolbar =
  "pointer-events-auto relative flex max-w-full items-center gap-1 rounded-md border border-[#5b7d9c] bg-[#0c2038] p-1.5 shadow-[0_3px_0_#050f1e,0_12px_30px_#030d1c,inset_0_0_0_2px_#182f47]";

/**
 * Camera-driven blowing: turns the camera on and off and feeds detected blows
 * to onBlow. The meter element's --level is set every frame, outside React.
 */
function useBlowCamera(onBlow: () => void) {
  const [state, setState] = useState<CameraState>("off");
  const videoRef = useRef<HTMLVideoElement>(null);
  const meterRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const onBlowRef = useRef(onBlow);
  useEffect(() => {
    onBlowRef.current = onBlow;
  }, [onBlow]);

  const toggle = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.abort();
      controllerRef.current = null;
      setState("off");
      return;
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    setState("starting");
    startBlowDetector({
      video: videoRef.current!,
      signal: controller.signal,
      onBlow: () => onBlowRef.current(),
      onLevel: (level) => {
        meterRef.current?.style.setProperty("--level", String(level ?? 0));
        meterRef.current?.toggleAttribute("data-no-face", level === null);
      },
    }).then(
      () => {
        if (!controller.signal.aborted) setState("on");
      },
      (error) => {
        if (controller.signal.aborted) return;
        console.warn("Camera blow detection failed", error);
        controllerRef.current = null;
        setState("error");
      },
    );
  }, []);

  useEffect(() => () => controllerRef.current?.abort(), []);

  return { state, toggle, videoRef, meterRef };
}

/** Small mirrored camera view with a ring that fills as you blow. */
function CameraPreview({
  videoRef,
  meterRef,
  visible,
}: {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  meterRef: React.RefObject<HTMLDivElement | null>;
  visible: boolean;
}) {
  return (
    <div
      ref={meterRef}
      aria-hidden="true"
      className={`group pointer-events-none absolute right-4 top-4 h-20 w-20 rounded-full p-[3px] transition-opacity duration-300 motion-reduce:transition-none sm:right-6 sm:top-6 sm:h-24 sm:w-24 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
      style={{
        background:
          "conic-gradient(#ffc061 calc(var(--level, 0) * 360deg), #5b7d9c55 0)",
      }}
    >
      <video
        ref={videoRef}
        muted
        playsInline
        className="h-full w-full -scale-x-100 rounded-full bg-[#0c2038] object-cover group-data-[no-face]:opacity-40"
      />
    </div>
  );
}

function ControlButton({
  ref,
  label,
  hint,
  onClick,
  primary = false,
  pressed,
  expanded,
  controls,
  children,
}: {
  ref?: React.Ref<HTMLButtonElement>;
  label: string;
  hint?: string;
  onClick: () => void;
  primary?: boolean;
  pressed?: boolean;
  /** Set on a button that opens a panel, with the panel's id as controls. */
  expanded?: boolean;
  controls?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      aria-expanded={expanded}
      aria-controls={expanded ? controls : undefined}
      className={`flex min-h-11 shrink-0 items-center gap-1 rounded px-2 text-sm font-bold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#ffc061] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07182e] sm:gap-2.5 sm:px-4 ${
        primary
          ? "bg-[#ffc061] text-[#07182e] hover:bg-[#ffd48f]"
          : pressed || expanded
            ? "bg-[#1b3c5d] text-[#ffc061] hover:bg-[#244a70]"
            : "hover:bg-[#1b3c5d]"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="h-[18px] w-[18px] fill-none stroke-current"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </svg>
      {label}
      {hint && (
        <kbd className="hidden rounded-sm border border-current px-1.5 py-px globe-shortcut text-[0.68rem] opacity-65 lg:inline">
          {hint}
        </kbd>
      )}
    </button>
  );
}
