import type { ModelKey } from "./drawing-config";

/** A generated picture that was kept. */
type SavedDrawing = {
  id: string;
  /** The code in its link, which opens it for anyone. */
  shareId: string;
  /** Its place in the order globes were made, for its title. Never changes. */
  number: number;
  /** Empty when it was drawn from a photo without a note. */
  idea: string;
  model: ModelKey;
  imageUrl: string;
  mediaType: string;
};

/** What anyone with a globe's link receives, including what its maker wrote. */
export type SharedDrawing = Pick<
  SavedDrawing,
  "id" | "shareId" | "number" | "idea" | "model" | "imageUrl"
> & {
  /** This browser made it, so it may edit or delete it. */
  mine: boolean;
};

/** What everyone sees on the shelf. Never says which visitor made it. */
export type PublicDrawing = Pick<
  SavedDrawing,
  "id" | "shareId" | "number" | "idea" | "imageUrl" | "mediaType"
>;

/** On /api/draw answers: the id the picture was kept under. Missing when it couldn't be kept. */
export const DRAWING_ID_HEADER = "X-Drawing-Id";
/** Sent along with it: the code in the picture's link, and the globe's number. */
export const SHARE_ID_HEADER = "X-Share-Id";
export const NUMBER_HEADER = "X-Globe-Number";
