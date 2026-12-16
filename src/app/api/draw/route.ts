import { RetryError } from "ai";
import { drawObject } from "@/lib/draw-object";
import { releaseDrawing, reserveDrawing, type Reservation } from "@/lib/drawing-limit";
import { saveDrawing } from "@/lib/drawing-store";
import {
  MAX_IDEA_LENGTH,
  MAX_PHOTO_BYTES,
  MODELS,
  PHOTO_TYPE,
  VISITOR_DAILY_LIMIT,
  type ModelKey,
} from "@/lib/drawing-config";
import { DRAWING_ID_HEADER } from "@/lib/saved-drawing";
import { ensureVisitor } from "@/lib/visitor";

export const maxDuration = 300;
const TIME_LIMIT_MS = 280_000;

/**
 * Takes a form with a model and an idea, a photo, or both. Draws it, keeps the
 * picture and answers with it, or { error } saying why not. The photo is only
 * passed on to the model, never kept.
 */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const ideaField = form?.get("idea");
  const idea = typeof ideaField === "string" ? ideaField.trim() : "";
  const model = form?.get("model");
  const photo = form?.get("photo") ?? null;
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
  let reservation: Reservation;
  try {
    reservation = await reserveDrawing(visitor);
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
    // A picture that couldn't be kept is still worth showing.
    const id = await saveDrawing(visitor, idea, model, picture).catch((error) => {
      console.error("Saving the drawing failed", error);
      return null;
    });
    return new Response(picture.data, {
      headers: {
        "Content-Type": picture.mediaType,
        "Cache-Control": "no-store",
        ...(id && { [DRAWING_ID_HEADER]: id }),
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (request.signal.aborted) return new Response(null, { status: 499 });
    console.error("Drawing failed", error);
    if (wasTurnedDown(error)) {
      await releaseDrawing(reservation.id).catch((cause) =>
        console.error("Giving a drawing back failed", cause),
      );
    }
    return explain(error, MODELS[model].name);
  }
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
      ? `You’ve reached the limit of ${VISITOR_DAILY_LIMIT} pictures a day. You can draw again ${wait}.`
      : `The snow globe has reached its limit for today. You can draw again ${wait}.`,
  );
}

function statusOf(error: unknown) {
  const cause = RetryError.isInstance(error) ? error.lastError : error;
  return cause && typeof cause === "object" && "statusCode" in cause ? cause.statusCode : undefined;
}

/** True when the drawing was refused before it began. Timeouts may still be billed, so they count. */
function wasTurnedDown(error: unknown) {
  const status = statusOf(error);
  return typeof status === "number" && status !== 408 && (status < 500 || status === 503);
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
