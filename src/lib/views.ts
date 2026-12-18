/** View counts and the labels shown on MCP cards. Counts are never invented here. */

export const LISTING_ID = /^[a-z0-9][a-z0-9-]{0,80}\/[a-z0-9][a-z0-9-]{0,80}$/;

const BOT =
  /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link preview|whatsapp|telegrambot|slackbot|discordbot|pinterest|wget|curl\/|python-requests|headless|preview/i;

export function isListingId(id: string): boolean {
  return LISTING_ID.test(id);
}

export function isBot(userAgent: string | null | undefined): boolean {
  if (!userAgent || !userAgent.trim()) return true;
  return BOT.test(userAgent);
}

export function formatCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  const n = Math.floor(value);
  if (n < 1000) return String(n);
  if (n < 10_000) {
    const scaled = n / 1000;
    return `${scaled.toFixed(1).replace(/\.0$/, "")}K`;
  }
  if (n < 1_000_000) return `${Math.round(n / 1000)}K`;
  const millions = n / 1_000_000;
  return `${millions.toFixed(1).replace(/\.0$/, "")}M`;
}

export function relativeTime(iso: string, now = Date.now(), zh = false): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "";
  const days = Math.max(0, Math.floor((now - then) / 86_400_000));
  if (zh) {
    if (days < 1) return "今天";
    if (days < 30) return `${days} 天前`;
    const months = Math.floor(days / 30);
    if (months < 12) return `${months} 个月前`;
    return `${Math.floor(days / 365)} 年前`;
  }
  if (days < 1) return "today";
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months === 1) return "1 month ago";
  if (months < 12) return `${months} months ago`;
  const years = Math.floor(days / 365);
  return years === 1 ? "1 year ago" : `${years} years ago`;
}

type Row = { id: string; count: number };

type Statement = {
  bind: (...args: unknown[]) => Statement;
  run: () => Promise<unknown>;
  all: () => Promise<{ results?: Row[] }>;
};

export type ViewsDb = {
  prepare: (sql: string) => Statement;
};

export type ViewsEnv = {
  VIEWS_DB?: ViewsDb;
};

let schema: Promise<void> | null = null;

export function resetSchemaCache(): void {
  schema = null;
}

function ensureSchema(db: ViewsDb): Promise<void> {
  if (!schema) {
    schema = db
      .prepare(
        `CREATE TABLE IF NOT EXISTS listing_views (
          id TEXT PRIMARY KEY,
          count INTEGER NOT NULL DEFAULT 0
        )`,
      )
      .run()
      .then(() => undefined)
      .catch((error: unknown) => {
        schema = null;
        throw error;
      });
  }
  return schema;
}

function json(body: unknown, status = 200, cache = "public, max-age=30"): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": cache,
    },
  });
}

function knownIds(raw: string[], allow: Set<string>, limit = 40): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const id = item.trim();
    if (!isListingId(id) || !allow.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= limit) break;
  }
  return out;
}

export async function handleViews(request: Request, env: ViewsEnv, allow: Set<string>): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === "GET" && url.pathname === "/api/views") {
    const requested = (url.searchParams.get("ids") || "").split(",");
    const ids = knownIds(requested.map((item) => decodeURIComponent(item)), allow);
    const counts: Record<string, number> = {};
    for (const id of ids) counts[id] = 0;
    if (!ids.length || !env.VIEWS_DB) return json({ counts });
    try {
      await ensureSchema(env.VIEWS_DB);
      const placeholders = ids.map((_, index) => `?${index + 1}`).join(", ");
      const rows = await env.VIEWS_DB.prepare(
        `SELECT id, count FROM listing_views WHERE id IN (${placeholders})`,
      )
        .bind(...ids)
        .all();
      for (const row of rows.results || []) {
        if (typeof row.count === "number" && ids.includes(row.id)) counts[row.id] = row.count;
      }
    } catch {
      return json({ counts });
    }
    return json({ counts });
  }

  if (request.method === "POST" && url.pathname.startsWith("/api/views/")) {
    const id = decodeURIComponent(url.pathname.slice("/api/views/".length));
    if (!isListingId(id) || !allow.has(id)) {
      return new Response("Unknown listing", { status: 404, headers: { "cache-control": "no-store" } });
    }
    if (isBot(request.headers.get("user-agent"))) {
      return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
    }
    if (!env.VIEWS_DB) {
      return new Response("View counts are not configured", {
        status: 503,
        headers: { "cache-control": "no-store" },
      });
    }
    try {
      await ensureSchema(env.VIEWS_DB);
      await env.VIEWS_DB.prepare(
        `INSERT INTO listing_views (id, count) VALUES (?1, 1)
         ON CONFLICT(id) DO UPDATE SET count = count + 1`,
      )
        .bind(id)
        .run();
    } catch {
      return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
    }
    return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  }

  return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
}
