import { Pool } from "pg";

/**
 * The only database this site has: one row per city per day, a count of the views
 * that day. Nothing about the reader is stored — no IP, no user agent, no cookie —
 * so a city's popularity is the whole of what the table can say.
 *
 * The table is created on first use (idempotent) so a fresh Neon branch, a preview
 * deployment or a local run never needs a migration step.
 */

declare global {
  // eslint-disable-next-line no-var
  var __wsViewsPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __wsViewsSchema: Promise<void> | undefined;
}

const CONNECTION = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.MAIN_DATABASE_URL;

export function viewsDbConfigured(): boolean {
  return Boolean(CONNECTION);
}

function getPool(): Pool | null {
  if (!CONNECTION) return null;
  if (!global.__wsViewsPool) {
    global.__wsViewsPool = new Pool({
      connectionString: CONNECTION,
      // Neon hands out a pooled endpoint; their certificate chain needs this
      ssl: /neon\.tech|sslmode=(require|verify)/.test(CONNECTION) ? { rejectUnauthorized: false } : undefined,
      // one short-lived connection per serverless instance is all a view counter needs
      max: 2,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
    });
    // a pool must never take the function down with it
    global.__wsViewsPool.on("error", () => undefined);
  }
  return global.__wsViewsPool;
}

export function ensureViewsSchema(): Promise<void> {
  const pool = getPool();
  if (!pool) return Promise.reject(new Error("DB_NOT_CONFIGURED"));
  if (!global.__wsViewsSchema) {
    global.__wsViewsSchema = pool
      .query(
        `CREATE TABLE IF NOT EXISTS wheresunny_city_views (
           slug TEXT NOT NULL,
           view_date DATE NOT NULL DEFAULT CURRENT_DATE,
           views INTEGER NOT NULL DEFAULT 0,
           PRIMARY KEY (slug, view_date)
         )`
      )
      .then(() => undefined)
      .catch((err) => {
        // let the next request try again rather than caching a failed boot
        global.__wsViewsSchema = undefined;
        throw err;
      });
  }
  return global.__wsViewsSchema;
}

/** one view of one city, counted against today */
export async function addCityView(slug: string): Promise<void> {
  await addCityViews(new Map([[slug, 1]]));
}

/**
 * A whole visit's looks in one statement: slug → how many times it was opened.
 * One upsert per request keeps a traffic spike to one round trip per reader
 * instead of one per screen. The rows are written as plain placeholders (the same
 * construct this table was born with) so no array encoding sits between the visit
 * and the count.
 */
export async function addCityViews(counts: Map<string, number>): Promise<void> {
  const pool = getPool();
  if (!pool) throw new Error("DB_NOT_CONFIGURED");
  if (counts.size === 0) return;
  await ensureViewsSchema();
  const rows = [...counts.entries()];
  const values: unknown[] = [];
  const tuples = rows.map(([slug, views], i) => {
    values.push(slug, views);
    return `($${i * 2 + 1}, CURRENT_DATE, $${i * 2 + 2})`;
  });
  await pool.query(
    `INSERT INTO wheresunny_city_views (slug, view_date, views)
     VALUES ${tuples.join(", ")}
     ON CONFLICT (slug, view_date) DO UPDATE SET views = wheresunny_city_views.views + EXCLUDED.views`,
    values
  );
}

export type CityViewTotal = { slug: string; views: number };

/**
 * The last `windowDays` days, summed per city. A view counts for the day it happened on,
 * so a 7-day window means today and the six days before it.
 */
export async function topCityViews(limit: number, windowDays = 7): Promise<CityViewTotal[]> {
  const pool = getPool();
  if (!pool) return [];
  await ensureViewsSchema();
  const { rows } = await pool.query<{ slug: string; views: number }>(
    `SELECT slug, SUM(views)::int AS views
       FROM wheresunny_city_views
      WHERE view_date >= CURRENT_DATE - ($2::int - 1)
      GROUP BY slug
      ORDER BY views DESC, slug ASC
      LIMIT $1`,
    [limit, windowDays]
  );
  return rows.map((r) => ({ slug: r.slug, views: Number(r.views) }));
}
