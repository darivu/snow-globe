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
export const MAX_IDEA_LENGTH = 200;

/** The browser shrinks photos to this type before sending, to well under this many bytes. */
export const PHOTO_TYPE = "image/jpeg";
export const MAX_PHOTO_BYTES = 2_000_000;

/**
 * How many pictures can be drawn in any 24 hours: by one visitor, and by
 * everyone together. Clearing cookies makes a new visitor, so the second one
 * is what protects the AI credit.
 */
export const VISITOR_DAILY_LIMIT = 10;
export const SITE_DAILY_LIMIT = 100;
