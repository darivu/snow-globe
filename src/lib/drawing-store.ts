import { del, put } from "@vercel/blob";
import { database } from "./database";
import type { ModelKey } from "./drawing-config";
import type { PublicDrawing, SharedDrawing } from "./saved-drawing";

/** How many pictures the shelf goes back. */
const LIST_LIMIT = 100;

const SHARE_ID = /^[0-9a-f]{12}$/;

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

type Picture = { data: Uint8Array<ArrayBuffer>; mediaType: string };

async function putPicture(picture: Picture) {
  const id = crypto.randomUUID();
  const extension = EXTENSIONS[picture.mediaType] ?? "img";
  const { url } = await put(`drawings/${id}.${extension}`, Buffer.from(picture.data), {
    access: "public",
    contentType: picture.mediaType,
  });
  return { id, url };
}

/** Removes a picture no globe uses. Only logs a failure, as nothing shows it any more. */
async function dropPicture(url: string) {
  await del(url).catch((cause) => console.error("Couldn't remove an unlisted picture", cause));
}

/** Keeps a visitor's picture in Blob and its details in Neon, and returns its id, share code and number. Server only. */
export async function saveDrawing(
  visitor: string,
  idea: string,
  model: ModelKey,
  picture: Picture,
) {
  const sql = database();
  const { id, url } = await putPicture(picture);
  try {
    const [{ shareId, number }] = await sql`
      insert into drawings (id, visitor_id, idea, model, image_url, media_type)
      values (${id}, ${visitor}, ${idea}, ${model}, ${url}, ${picture.mediaType})
      returning share_id as "shareId", number`;
    return { id, shareId: shareId as string, number: number as number };
  } catch (error) {
    // Without its row the picture could never be found again.
    await dropPicture(url);
    throw error;
  }
}

/** Whether a visitor may edit the globe behind a link: they made it, and it's public. Server only. */
export async function mayEditDrawing(visitor: string, shareId: string) {
  return (await findSharedDrawing(shareId, visitor))?.mine ?? false;
}

/**
 * Gives a visitor's own globe a new picture and description. It keeps its link,
 * number and place on the shelf; the old picture is deleted. Server only.
 */
export async function replaceDrawing(
  visitor: string,
  shareId: string,
  idea: string,
  model: ModelKey,
  picture: Picture,
) {
  const sql = database();
  const { url } = await putPicture(picture);
  let replaced: { id: string; number: number; oldUrl: string } | undefined;
  try {
    const rows = await sql`
      update drawings
      set idea = ${idea}, model = ${model}, image_url = ${url}, media_type = ${picture.mediaType}
      from (
        select id, image_url from drawings
        where share_id = ${shareId} and visitor_id = ${visitor} and hidden_at is null
        for update
      ) as old
      where drawings.id = old.id
      returning drawings.id, drawings.number, old.image_url as "oldUrl"`;
    replaced = rows[0] as typeof replaced;
    if (!replaced) throw new Error("The globe was deleted or hidden while it was being redrawn");
  } catch (error) {
    await dropPicture(url);
    throw error;
  }
  await dropPicture(replaced.oldUrl);
  return { id: replaced.id, shareId, number: replaced.number };
}

/** The globe behind a link, or null when there isn't a public one. Server only. */
export async function findSharedDrawing(shareId: string, visitor: string | null = null) {
  if (!SHARE_ID.test(shareId)) return null;
  const rows = await database()`
    select id, share_id as "shareId", number, idea, model, image_url as "imageUrl",
           coalesce(visitor_id = ${visitor}::uuid, false) as mine
    from drawings
    where share_id = ${shareId} and hidden_at is null`;
  return (rows[0] as SharedDrawing | undefined) ?? null;
}

/** Everyone's latest pictures, newest first. Server only. */
export async function listPublicDrawings() {
  const rows = await database()`
    select id, share_id as "shareId", number, idea, image_url as "imageUrl",
      media_type as "mediaType"
    from drawings
    where hidden_at is null
    order by created_at desc
    limit ${LIST_LIMIT}`;
  return rows as PublicDrawing[];
}

/** Deletes a visitor's own globe for good, picture and all. False when it isn't theirs. Server only. */
export async function deleteDrawing(visitor: string, shareId: string) {
  if (!SHARE_ID.test(shareId)) return false;
  const sql = database();
  const [drawing] = await sql`
    select id, image_url from drawings where share_id = ${shareId} and visitor_id = ${visitor}`;
  if (!drawing) return false;
  // The picture goes first: if that fails, the row is still there to try again.
  await del(drawing.image_url);
  await sql`delete from drawings where id = ${drawing.id}`;
  return true;
}
