import { neon } from "@neondatabase/serverless";
import { del, put } from "@vercel/blob";
import type { ModelKey } from "./drawing-config";
import type { SavedDrawing } from "./saved-drawing";

/** How many pictures the menu of previous ones goes back. */
const LIST_LIMIT = 100;

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

function database() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is missing. Connect Neon to the project.");
  return neon(url);
}

/** Keeps a picture in Blob and its details in Neon, and returns its id. Server only. */
export async function saveDrawing(
  idea: string,
  model: ModelKey,
  picture: { data: Uint8Array<ArrayBuffer>; mediaType: string },
) {
  const sql = database();
  const id = crypto.randomUUID();
  const extension = EXTENSIONS[picture.mediaType] ?? "img";
  const { url } = await put(`drawings/${id}.${extension}`, Buffer.from(picture.data), {
    access: "public",
    contentType: picture.mediaType,
  });
  try {
    await sql`
      insert into drawings (id, idea, model, image_url, media_type)
      values (${id}, ${idea}, ${model}, ${url}, ${picture.mediaType})`;
  } catch (error) {
    // Without its row the picture could never be found again.
    await del(url).catch((cause) => console.error("Couldn't remove an unlisted picture", cause));
    throw error;
  }
  return id;
}

/** The latest pictures, newest first. Server only. */
export async function listDrawings() {
  const rows = await database()`
    select id, idea, model, image_url as "imageUrl", media_type as "mediaType",
           created_at as "createdAt"
    from drawings
    order by created_at desc
    limit ${LIST_LIMIT}`;
  return rows as (Omit<SavedDrawing, "createdAt"> & { createdAt: Date })[];
}
