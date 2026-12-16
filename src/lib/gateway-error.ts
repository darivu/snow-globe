import { RetryError } from "ai";

/** The HTTP status AI Gateway failed with, if it answered at all. */
export function statusOf(error: unknown) {
  const cause = RetryError.isInstance(error) ? error.lastError : error;
  return cause && typeof cause === "object" && "statusCode" in cause ? cause.statusCode : undefined;
}

/** True when the request was refused before it began. Timeouts may still be billed, so they count. */
export function wasTurnedDown(error: unknown) {
  const status = statusOf(error);
  return typeof status === "number" && status !== 408 && (status < 500 || status === 503);
}

/**
 * Logs what went wrong, but not the error itself: that carries the request,
 * and with it what someone said, wrote or photographed.
 */
export function logFailure(what: string, error: unknown) {
  const cause = RetryError.isInstance(error) ? error.lastError : error;
  console.error(what, {
    name: cause instanceof Error ? cause.name : typeof cause,
    message: cause instanceof Error ? cause.message : undefined,
    status: statusOf(error),
  });
}
