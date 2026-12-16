import type { ModelKey } from "./drawing-config";

/** A generated picture that was kept, as the browser receives it. */
export type SavedDrawing = {
  id: string;
  /** Empty when it was drawn from a photo without a note. */
  idea: string;
  model: ModelKey;
  imageUrl: string;
  mediaType: string;
  /** ISO 8601. */
  createdAt: string;
};

/** On /api/draw answers: the id the picture was kept under. Missing when it couldn't be kept. */
export const DRAWING_ID_HEADER = "X-Drawing-Id";
