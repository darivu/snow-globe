import { RetryError } from "ai";
import { drawObject } from "@/lib/draw-object";
import { mayEditDrawing, replaceDrawing, saveDrawing } from "@/lib/drawing-store";
import { logFailure, statusOf, wasTurnedDown } from "@/lib/gateway-error";
import {
  DAILY_LIMITS,
  MAX_IDEA_LENGTH,
  MAX_PHOTO_BYTES,
  MODELS,
  PHOTO_TYPE,
  type ModelKey,
} from "@/lib/drawing-config";
import { DRAWING_ID_HEADER, NUMBER_HEADER, SHARE_ID_HEADER } from "@/lib/saved-drawing";
import { releaseUse, reserveUse, type Reservation } from "@/lib/usage-limit";
import { ensureVisitor } from "@/lib/visitor";

export const maxDuration = 300;
const TIME_LIMIT_MS = 280_000;

/**
 * Takes a form with a model and an idea, a photo, or both. Draws it, keeps the
 * picture and answers with it, or { error } saying why not. With the share code
 * of one of the visitor's own globes, it updates that globe instead of making a
 * new one. The photo is only passed on to the model, never kept.
 */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const ideaField = form?.get("idea");
  const idea = typeof ideaField === "string" ? ideaField.trim() : "";
  const model = form?.get("model");
  const photo = form?.get("photo") ?? null;
  const editing = form?.get("globe") ?? null;
  if (!idea && !photo) return failure(400, "Describe something to draw, or add a photo, first.");
  if (idea.length > MAX_IDEA_LENGTH) {
    return failure(400, `Keep the description under ${MAX_IDEA_LENGTH} characters.`);
  }
  if (!isModelKey(model)) return failure(400, "Pick one of the listed models.");

  if (photo !== null) {
    if (typeof photo === "string" || photo.type !== PHOTO_TYPE || photo.size === 0) {
      return failure(400, "That photo couldn’t be read.");
    }
    if (photo.size > MAX_PHOTO_BYTES) return failure(413, "That photo is too large.");
  }

  const visitor = await ensureVisitor();
  if (editing !== null) {
    try {
      if (typeof editing !== "string" || !(await mayEditDrawing(visitor, editing))) {
        return failure(403, "Only the browser that made this globe can edit it.");
      }
    } catch (error) {
      console.error("Checking who made a globe failed", error);
      return failure(503, "Editing is unavailable right now. Try again shortly.");
    }
  }
  let reservation: Reservation;
  try {
    reservation = await reserveUse("drawing", visitor);
  } catch (error) {
    // Without the count, nothing would stop the AI credit being spent.
    console.error("Checking the drawing limit failed", error);
    return failure(503, "Drawing is unavailable right now. Try again shortly.");
  }
  if (!reservation.ok) return limitReached(reservation);

  try {
    const picture = await drawObject(
      model,
      { idea, photo: photo && new Uint8Array(await photo.arrayBuffer()) },
      AbortSignal.any([request.signal, AbortSignal.timeout(TIME_LIMIT_MS)]),
    );
    if (editing !== null) {
      try {
        return answer(picture, await replaceDrawing(visitor, editing as string, idea, model, picture));
      } catch (error) {
        console.error("Updating the globe failed", error);
        return failure(502, "The new picture couldn’t be saved, so your globe hasn’t changed. Try again.");
      }
    }
    // A picture that couldn't be kept is still worth showing.
    const saved = await saveDrawing(visitor, idea, model, picture).catch((error) => {
      console.error("Saving the drawing failed", error);
      return null;
    });
    return answer(picture, saved);
  } catch (error) {
    if (request.signal.aborted) return new Response(null, { status: 499 });
    logFailure("Drawing failed", error);
    if (wasTurnedDown(error)) {
      await releaseUse(reservation.id).catch((cause) =>
        console.error("Giving a drawing back failed", cause),
      );
    }
    return explain(error, MODELS[model].name);
  }
}

function answer(
  picture: Awaited<ReturnType<typeof drawObject>>,
  saved: { id: string; shareId: string; number: number } | null,
) {
  return new Response(picture.data, {
    headers: {
      "Content-Type": picture.mediaType,
      "Cache-Control": "no-store",
      ...(saved && {
        [DRAWING_ID_HEADER]: saved.id,
        [SHARE_ID_HEADER]: saved.shareId,
        [NUMBER_HEADER]: String(saved.number),
      }),
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function isModelKey(value: unknown): value is ModelKey {
  return typeof value === "string" && Object.hasOwn(MODELS, value);
}

function failure(status: number, error: string) {
  return Response.json({ error }, { status });
}

function limitReached({ reached, hours }: Extract<Reservation, { ok: false }>) {
  const wait = hours === 1 ? "within an hour" : `in about ${hours} hours`;
  return failure(
    429,
    reached === "visitor"
      ? `You’ve reached the limit of ${DAILY_LIMITS.drawing.visitor} pictures a day. You can draw again ${wait}.`
      : `The snow globe has reached its limit for today. You can draw again ${wait}.`,
  );
}

/** Turns a failed drawing into a reason a person can act on. */
function explain(error: unknown, modelName: string) {
  const cause = RetryError.isInstance(error) ? error.lastError : error;
  const status = statusOf(error);
  const detail = cause instanceof Error ? cause.message : "";

  if (cause instanceof Error && cause.name === "TimeoutError") {
    return failure(504, "The drawing took too long, so it was stopped.");
  }
  if (status === 401) {
    return failure(502, "AI Gateway didn’t accept the app’s key. Check AI_GATEWAY_API_KEY.");
  }
  if (status === 402) {
    return failure(502, "The AI Gateway credit has run out.");
  }
  if (status === 429) {
    return failure(429, "Too many drawings at once, or the free limit was reached. Wait a little before trying again.");
  }
  if (status === 503) {
    return failure(503, `${modelName} is unavailable right now. Try again shortly.`);
  }
  return failure(502, detail ? `${modelName} said: ${detail}` : `${modelName} didn’t return a picture.`);
}
