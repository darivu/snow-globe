import { cookies } from "next/headers";

const COOKIE = "globe-visitor";
/** As long as browsers keep a cookie. */
const MAX_AGE = 60 * 60 * 24 * 400;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/**
 * The private id of the browser asking, or null before its first drawing.
 * Whoever holds it sees that browser's pictures, so never send it in a body.
 */
export async function getVisitor() {
  const id = (await cookies()).get(COOKIE)?.value;
  return id && UUID.test(id) ? id : null;
}

/** As getVisitor, but gives a new browser its id. Also keeps the cookie from expiring. */
export async function ensureVisitor() {
  const id = (await getVisitor()) ?? crypto.randomUUID();
  (await cookies()).set(COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: MAX_AGE,
    path: "/",
  });
  return id;
}
