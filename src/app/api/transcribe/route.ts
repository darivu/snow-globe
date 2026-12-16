import { gateway, NoTranscriptGeneratedError, transcribe } from "ai";
import { DAILY_LIMITS, MAX_RECORDING_BYTES, SPEECH_MODEL } from "@/lib/drawing-config";
import { logFailure, statusOf, wasTurnedDown } from "@/lib/gateway-error";
import { releaseUse, reserveUse, type Reservation } from "@/lib/usage-limit";
import { ensureVisitor } from "@/lib/visitor";

export const maxDuration = 40;
const TIME_LIMIT_MS = 30_000;

/**
 * Takes a form with a recording and answers with { text }, or { error } saying
 * why not. The recording is only passed on to the model, never kept.
 */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const recording = form?.get("recording");
  if (!recording || typeof recording === "string" || !recording.type.startsWith("audio/")) {
    return failure(400, "That recording couldn’t be read.");
  }
  if (recording.size === 0) return Response.json({ text: "" });
  if (recording.size > MAX_RECORDING_BYTES) return failure(413, "That recording is too long.");

  const visitor = await ensureVisitor();
  let reservation: Reservation;
  try {
    reservation = await reserveUse("speech", visitor);
  } catch (error) {
    // Without the count, nothing would stop the AI credit being spent.
    console.error("Checking the speech limit failed", error);
    return failure(503, "Speaking is unavailable right now. You can still type.");
  }
  if (!reservation.ok) {
    return failure(
      429,
      reservation.reached === "visitor"
        ? `You’ve reached the limit of ${DAILY_LIMITS.speech.visitor} recordings a day. You can still type.`
        : "The snow globe has listened to all it can today. You can still type.",
    );
  }

  try {
    const { text } = await transcribe({
      model: gateway.transcription(SPEECH_MODEL),
      audio: new Uint8Array(await recording.arrayBuffer()),
      maxRetries: 1,
      abortSignal: AbortSignal.any([request.signal, AbortSignal.timeout(TIME_LIMIT_MS)]),
      providerOptions: { gateway: { disallowPromptTraining: true } },
    });
    return Response.json({ text: text.trim() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (request.signal.aborted) return new Response(null, { status: 499 });
    // Silence.
    if (NoTranscriptGeneratedError.isInstance(error)) return Response.json({ text: "" });
    logFailure("Transcribing failed", error);
    if (wasTurnedDown(error)) {
      await releaseUse(reservation.id).catch((cause) =>
        console.error("Giving a recording back failed", cause),
      );
    }
    return explain(error);
  }
}

function failure(status: number, error: string) {
  return Response.json({ error }, { status });
}

function explain(error: unknown) {
  if (error instanceof Error && error.name === "TimeoutError") {
    return failure(504, "Writing that down took too long. Try again, or type instead.");
  }
  switch (statusOf(error)) {
    case 401:
      return failure(502, "AI Gateway didn’t accept the app’s key. Check AI_GATEWAY_API_KEY.");
    case 402:
      return failure(502, "The AI Gateway credit has run out.");
    case 429:
      return failure(429, "Too many recordings at once. Wait a little, or type instead.");
    default:
      return failure(502, "Your recording couldn’t be turned into text. Try again, or type instead.");
  }
}
