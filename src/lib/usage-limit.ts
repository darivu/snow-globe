import { database } from "./database";
import { DAILY_LIMITS, type LimitedUse } from "./drawing-config";

/** Any fixed number: it makes attempts queue, so two at once can't both take the last place. */
const LOCK = 7_264_101;

export type Reservation =
  | { ok: true; id: string }
  /** reached says whose limit it was; hours is how long until a place frees up. */
  | { ok: false; reached: "visitor" | "site"; hours: number };

/** Counts a new use against the last 24 hours, if there's room for it. Server only. */
export async function reserveUse(use: LimitedUse, visitor: string): Promise<Reservation> {
  const limit = DAILY_LIMITS[use];
  const sql = database();
  const id = crypto.randomUUID();
  const [, inserted, [usage]] = await sql.transaction(
    [
      sql`select pg_advisory_xact_lock(${LOCK})`,
      sql`
        insert into drawing_attempts (id, visitor_id, kind)
        select ${id}, ${visitor}, ${use}
        from (
          select count(*) as site, count(*) filter (where visitor_id = ${visitor}) as visitor
          from drawing_attempts
          where kind = ${use} and created_at > now() - interval '24 hours'
        ) as used
        where used.site < ${limit.site} and used.visitor < ${limit.visitor}
        returning id`,
      sql`
        select
          count(*) filter (where visitor_id = ${visitor})::int as visitor,
          extract(epoch from min(created_at) filter (where visitor_id = ${visitor})
            + interval '24 hours' - now())::float / 3600 as "visitorHours",
          extract(epoch from min(created_at) + interval '24 hours' - now())::float / 3600
            as "siteHours"
        from drawing_attempts
        where kind = ${use} and created_at > now() - interval '24 hours'`,
    ],
    { isolationLevel: "ReadCommitted" },
  );
  if (inserted.length > 0) return { ok: true, id };
  const reached = usage.visitor >= limit.visitor ? "visitor" : "site";
  const hours = reached === "visitor" ? usage.visitorHours : usage.siteHours;
  return { ok: false, reached, hours: Math.max(1, Math.ceil(hours)) };
}

/** Gives a place back when the model turned the request down, so it cost nothing. */
export async function releaseUse(id: string) {
  await database()`delete from drawing_attempts where id = ${id}`;
}
