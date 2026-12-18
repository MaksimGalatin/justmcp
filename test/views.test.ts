import assert from "node:assert/strict";
import test from "node:test";
import { compareRecent, type RecentItem } from "../src/lib/recent.ts";
import {
  formatCount,
  handleViews,
  isBot,
  isListingId,
  relativeTime,
  resetSchemaCache,
  type ViewsDb,
} from "../src/lib/views.ts";

const allow = new Set(["siopenany/example-mcp", "microsoft/playwright-mcp"]);

test("listing ids accept owner/slug and reject anything else", () => {
  assert.equal(isListingId("siopenany/example-mcp"), true);
  assert.equal(isListingId("Microsoft/Playwright"), false);
  assert.equal(isListingId("../etc/passwd"), false);
  assert.equal(isListingId("owner"), false);
  assert.equal(isListingId("owner/slug/extra"), false);
});

function recent(partial: Partial<RecentItem> & Pick<RecentItem, "owner" | "slug">): RecentItem {
  return { added: "2026-12-10", ...partial };
}

test("same-day recent order prefers complete listings, then siopenany", () => {
  const items = [
    recent({ owner: "adspirer", slug: "ads", thin: true }),
    recent({ owner: "brave", slug: "search", thin: false, added: "2026-12-10" }),
    recent({ owner: "siopenany", slug: "seo", thin: false }),
    recent({ owner: "adspirer", slug: "older", thin: true, added: "2026-12-09" }),
  ];
  const order = [...items].sort(compareRecent).map((item) => `${item.owner}/${item.slug}`);
  assert.deepEqual(order, [
    "siopenany/seo",
    "brave/search",
    "adspirer/ads",
    "adspirer/older",
  ]);
});

test("formatCount uses compact thousands and never invents a value", () => {
  assert.equal(formatCount(0), "0");
  assert.equal(formatCount(12), "12");
  assert.equal(formatCount(1200), "1.2K");
  assert.equal(formatCount(1000), "1K");
  assert.equal(formatCount(20400), "20K");
  assert.equal(formatCount(Number.NaN), "0");
});

test("relative time uses the listing date", () => {
  const now = Date.parse("2026-12-10T00:00:00Z");
  assert.equal(relativeTime("2026-12-07", now, false), "3 days ago");
  assert.equal(relativeTime("2026-12-07", now, true), "3 天前");
  assert.equal(relativeTime("2026-12-10", now, false), "today");
  assert.equal(relativeTime("2026-12-09", now, false), "1 day ago");
});

test("empty and crawler user agents are not counted", () => {
  assert.equal(isBot(""), true);
  assert.equal(isBot(null), true);
  assert.equal(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)"), true);
  assert.equal(isBot("Mozilla/5.0 (Macintosh) Chrome/120.0.0.0"), false);
});

function memoryDb(seed: Record<string, number> = {}): { db: ViewsDb; rows: Map<string, number>; sql: string[] } {
  const rows = new Map(Object.entries(seed));
  const sql: string[] = [];
  const db: ViewsDb = {
    prepare(statement) {
      sql.push(statement);
      const exec = {
        bind(...args: unknown[]) {
          return {
            bind() {
              return this;
            },
            async run() {
              if (statement.startsWith("INSERT")) {
                const id = String(args[0]);
                rows.set(id, (rows.get(id) || 0) + 1);
              }
            },
            async all() {
              const wanted = args.map(String);
              return {
                results: wanted
                  .filter((id) => rows.has(id))
                  .map((id) => ({ id, count: rows.get(id) || 0 })),
              };
            },
          };
        },
        async run() {
          return undefined;
        },
        async all() {
          return { results: [] };
        },
      };
      return exec;
    },
  };
  return { db, rows, sql };
}

test("POST increments only a known listing and ignores bots", async () => {
  resetSchemaCache();
  const { db, rows } = memoryDb();
  const browser = new Request("https://justmcp.openany.si/api/views/siopenany/example-mcp", {
    method: "POST",
    headers: { "user-agent": "Mozilla/5.0 Chrome/120.0.0.0" },
  });
  const counted = await handleViews(browser, { VIEWS_DB: db }, allow);
  assert.equal(counted.status, 204);
  assert.equal(rows.get("siopenany/example-mcp"), 1);

  const bot = new Request("https://justmcp.openany.si/api/views/siopenany/example-mcp", {
    method: "POST",
    headers: { "user-agent": "curl/8.0" },
  });
  const skipped = await handleViews(bot, { VIEWS_DB: db }, allow);
  assert.equal(skipped.status, 204);
  assert.equal(rows.get("siopenany/example-mcp"), 1);

  const unknown = new Request("https://justmcp.openany.si/api/views/nope/missing", {
    method: "POST",
    headers: { "user-agent": "Mozilla/5.0 Chrome/120.0.0.0" },
  });
  const missing = await handleViews(unknown, { VIEWS_DB: db }, allow);
  assert.equal(missing.status, 404);
  assert.equal(rows.has("nope/missing"), false);
});

test("GET returns stored counts and zero for a known listing with no row", async () => {
  resetSchemaCache();
  const { db } = memoryDb({ "siopenany/example-mcp": 4 });
  const response = await handleViews(
    new Request(
      "https://justmcp.openany.si/api/views?ids=siopenany/example-mcp,microsoft/playwright-mcp,evil/../x",
    ),
    { VIEWS_DB: db },
    allow,
  );
  assert.equal(response.status, 200);
  const body = (await response.json()) as { counts: Record<string, number> };
  assert.deepEqual(body.counts, {
    "siopenany/example-mcp": 4,
    "microsoft/playwright-mcp": 0,
  });
});

function failingDb(mode: "schema" | "query"): ViewsDb {
  return {
    prepare(statement) {
      const exec = {
        bind() {
          return this;
        },
        async run() {
          if (mode === "schema" || statement.startsWith("INSERT")) throw new Error("d1 down");
        },
        async all() {
          throw new Error("d1 down");
        },
      };
      return exec;
    },
  };
}

test("D1 failures return zero counts or 204 instead of 500", async () => {
  resetSchemaCache();
  const get = await handleViews(
    new Request("https://justmcp.openany.si/api/views?ids=siopenany/example-mcp,microsoft/playwright-mcp"),
    { VIEWS_DB: failingDb("query") },
    allow,
  );
  assert.equal(get.status, 200);
  const body = (await get.json()) as { counts: Record<string, number> };
  assert.deepEqual(body.counts, { "siopenany/example-mcp": 0, "microsoft/playwright-mcp": 0 });

  resetSchemaCache();
  const post = await handleViews(
    new Request("https://justmcp.openany.si/api/views/siopenany/example-mcp", {
      method: "POST",
      headers: { "user-agent": "Mozilla/5.0 Chrome/120.0.0.0" },
    }),
    { VIEWS_DB: failingDb("schema") },
    allow,
  );
  assert.equal(post.status, 204);

  const unknown = await handleViews(
    new Request("https://justmcp.openany.si/api/views/nope/missing", {
      method: "POST",
      headers: { "user-agent": "Mozilla/5.0 Chrome/120.0.0.0" },
    }),
    { VIEWS_DB: failingDb("schema") },
    allow,
  );
  assert.equal(unknown.status, 404);
});

test("missing D1 binding does not invent counts", async () => {
  const response = await handleViews(
    new Request("https://justmcp.openany.si/api/views?ids=siopenany/example-mcp"),
    {},
    allow,
  );
  const body = (await response.json()) as { counts: Record<string, number> };
  assert.deepEqual(body.counts, { "siopenany/example-mcp": 0 });
  const post = await handleViews(
    new Request("https://justmcp.openany.si/api/views/siopenany/example-mcp", {
      method: "POST",
      headers: { "user-agent": "Mozilla/5.0 Chrome/120.0.0.0" },
    }),
    {},
    allow,
  );
  assert.equal(post.status, 503);
});
