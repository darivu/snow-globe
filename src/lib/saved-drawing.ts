import type { ModelKey } from "./drawing-config";

/** A generated picture that was kept, as the browser receives it. */
export type SavedDrawing = {
  id: string;
  /** The code in its link, which opens it for anyone. */
  shareId: string;
  /** Empty when it was drawn from a photo without a note. */
  idea: string;
  model: ModelKey;
  imageUrl: string;
  mediaType: string;
  /** ISO 8601. */
  createdAt: string;
};

/** What anyone with a globe's link receives, including what its maker wrote. */
export type SharedDrawing = Pick<SavedDrawing, "id" | "shareId" | "idea" | "model" | "imageUrl"> & {
  /** This browser made it, so it may delete it. */
  mine: boolean;
};

/** What everyone sees on the shelf. Never says which visitor made it. */
export type PublicDrawing = Pick<SavedDrawing, "id" | "shareId" | "idea" | "imageUrl" | "mediaType">;

/** On /api/draw answers: the id the picture was kept under. Missing when it couldn't be kept. */
export const DRAWING_ID_HEADER = "X-Drawing-Id";
/** Sent along with it: the code in the picture's link. */
export const SHARE_ID_HEADER = "X-Share-Id";
