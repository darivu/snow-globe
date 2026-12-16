/**
 * The model for all image generation in this project, called through Vercel AI
 * Gateway. Saved pictures record its key, so keep the key if it's ever joined
 * by another.
 */
export const MODELS = {
  mai: {
    id: "microsoft/mai-image-2.7-flash",
    name: "MAI-Image-2.7-Flash",
    shortName: "MAI 2.7",
    wait: "This usually takes about half a minute.",
    photoWait: "Drawing from a photo can take up to a minute.",
  },
} as const;

export type ModelKey = keyof typeof MODELS;
export const IMAGE_MODEL: ModelKey = "mai";

/** The longest description someone can send. */
export const MAX_IDEA_LENGTH = 500;

/** The browser shrinks photos to this type before sending, to well under this many bytes. */
export const PHOTO_TYPE = "image/jpeg";
export const MAX_PHOTO_BYTES = 2_000_000;

/** Turns a spoken description into text, through AI Gateway. */
export const SPEECH_MODEL = "microsoft/mai-transcribe-2.5";
/** Recording stops by itself after this long, in case it's forgotten. */
export const MAX_RECORDING_SECONDS = 60;
/** Room for that long as a 16 kHz mono WAV. */
export const MAX_RECORDING_BYTES = 2_000_000;

/**
 * How much can be asked of the models in any 24 hours: by one visitor, and by
 * everyone together. Clearing cookies makes a new visitor, so the second
 * number is what protects the AI credit.
 */
export const DAILY_LIMITS = {
  drawing: { visitor: 10, site: 100 },
  speech: { visitor: 30, site: 200 },
} as const;

export type LimitedUse = keyof typeof DAILY_LIMITS;
