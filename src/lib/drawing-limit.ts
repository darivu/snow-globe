import { database } from "./database";
import { SITE_DAILY_LIMIT, VISITOR_DAILY_LIMIT } from "./drawing-config";

/** Any fixed number: it makes attempts queue, so two at once can't both take the last place. */
const LOCK = 7_264_101;

export type Reservation =
  | { ok: true; id: string }
  /** reached says whose limit it was; hours is how long until a place frees up. */
  | { ok: false; reached: "visitor" | "site"; hours: number };

/** Counts a new drawing against the last 24 hours, if there's room for it. Server only. */
export async function reserveDrawing(visitor: string): Promise<Reservation> {
  const sql = database();
  const id = crypto.randomUUID();
  const [, inserted, [usage]] = await sql.transaction(
    [
      sql`select pg_advisory_xact_lock(${LOCK})`,
      sql`
        insert into drawing_attempts (id, visitor_id)
        select ${id}, ${visitor}
        from (
          select count(*) as site, count(*) filter (where visitor_id = ${visitor}) as visitor
          from drawing_attempts
          where created_at > now() - interval '24 hours'
        ) as used
        where used.site < ${SITE_DAILY_LIMIT} and used.visitor < ${VISITOR_DAILY_LIMIT}
        returning id`,
      sql`
        select
          count(*) filter (where visitor_id = ${visitor})::int as visitor,
          extract(epoch from min(created_at) filter (where visitor_id = ${visitor})
            + interval '24 hours' - now())::float / 3600 as "visitorHours",
          extract(epoch from min(created_at) + interval '24 hours' - now())::float / 3600
            as "siteHours"
        from drawing_attempts
        where created_at > now() - interval '24 hours'`,
    ],
    { isolationLevel: "ReadCommitted" },
  );
  if (inserted.length > 0) return { ok: true, id };
  const reached = usage.visitor >= VISITOR_DAILY_LIMIT ? "visitor" : "site";
  const hours = reached === "visitor" ? usage.visitorHours : usage.siteHours;
  return { ok: false, reached, hours: Math.max(1, Math.ceil(hours)) };
}

/** Gives a place back when the model turned the drawing down, so it cost nothing. */
export async function releaseDrawing(id: string) {
  await database()`delete from drawing_attempts where id = ${id}`;
}
