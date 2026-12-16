import { del, put } from "@vercel/blob";
import { database } from "./database";
import type { ModelKey } from "./drawing-config";
import type { PublicDrawing, SavedDrawing, SharedDrawing } from "./saved-drawing";

/** How many pictures the shelf and the menu of previous ones go back. */
const LIST_LIMIT = 100;

const SHARE_ID = /^[0-9a-f]{12}$/;

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

/** Keeps a visitor's picture in Blob and its details in Neon, and returns its id and share code. Server only. */
export async function saveDrawing(
  visitor: string,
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
    const [{ shareId }] = await sql`
      insert into drawings (id, visitor_id, idea, model, image_url, media_type)
      values (${id}, ${visitor}, ${idea}, ${model}, ${url}, ${picture.mediaType})
      returning share_id as "shareId"`;
    return { id, shareId: shareId as string };
  } catch (error) {
    // Without its row the picture could never be found again.
    await del(url).catch((cause) => console.error("Couldn't remove an unlisted picture", cause));
    throw error;
  }
}

/** The globe behind a link, or null when there isn't one. Server only. */
export async function findSharedDrawing(shareId: string) {
  if (!SHARE_ID.test(shareId)) return null;
  const rows = await database()`
    select id, share_id as "shareId", idea, model, image_url as "imageUrl"
    from drawings
    where share_id = ${shareId}`;
  return (rows[0] as SharedDrawing | undefined) ?? null;
}

/** Everyone's latest pictures, newest first. Server only. */
export async function listPublicDrawings() {
  const rows = await database()`
    select id, share_id as "shareId", idea, image_url as "imageUrl", media_type as "mediaType"
    from drawings
    order by created_at desc
    limit ${LIST_LIMIT}`;
  return rows as PublicDrawing[];
}

/** One visitor's latest pictures, newest first. Server only. */
export async function listDrawings(visitor: string) {
  const rows = await database()`
    select id, share_id as "shareId", idea, model, image_url as "imageUrl", media_type as "mediaType",
           created_at as "createdAt"
    from drawings
    where visitor_id = ${visitor}
    order by created_at desc
    limit ${LIST_LIMIT}`;
  return rows as (Omit<SavedDrawing, "createdAt"> & { createdAt: Date })[];
}
