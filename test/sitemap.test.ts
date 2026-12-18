import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { sitemapGroups } from "../src/lib/sitemap-build.ts";
import { clampDay, latestDay, urlEntry, urlsetXml } from "../src/lib/sitemap.ts";

test("lastmod keeps real catalog days and drops future dates", () => {
  const today = "2026-12-13";
  assert.equal(clampDay("2026-12-12", today), "2026-12-12");
  assert.equal(clampDay("2026-12-12T15:04:00Z", today), "2026-12-12");
  assert.equal(clampDay("2026-12-14", today), undefined);
  assert.equal(clampDay("not-a-date", today), undefined);
  assert.equal(latestDay(["2026-12-10", "2026-12-12T03:00:00Z", "2027-01-01"], today), "2026-12-12");
  assert.equal(latestDay(["2099-01-01"], today), undefined);
});

test("sitemap urls include the catalog day and not a future day", () => {
  const xml = urlsetXml([
    urlEntry("/servers/acme/seo/", true, "2026-12-10"),
    urlEntry("/servers/acme/future/", false, "2099-01-01"),
  ]);
  assert.match(xml, /<loc>https:\/\/justmcp\.openany\.si\/servers\/acme\/seo\/<\/loc>\n    <lastmod>2026-12-10<\/lastmod>/);
  assert.doesNotMatch(xml, /2099-01-01/);
  assert.equal(xml.includes("<lastmod>"), true);
});

test("the three Search Console unknown URLs are in the sitemaps IndexNow reads", () => {
  const groups = sitemapGroups("2026-12-18");
  const core = groups.core.join("\n");
  const guides = groups.guides.join("\n");
  for (const path of [
    "https://justmcp.openany.si/what-is-mcp/",
    "https://justmcp.openany.si/zh/what-is-mcp/",
    "https://justmcp.openany.si/tools/mcp-config-generator/",
    "https://justmcp.openany.si/zh/tools/mcp-config-generator/",
  ]) {
    assert.match(core, new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(guides, /https:\/\/justmcp\.openany\.si\/guides\/where-to-submit-mcp-server\//);
  assert.doesNotMatch(guides, /\/zh\/guides\/where-to-submit-mcp-server\//);
  const indexnow = readFileSync(new URL("../scripts/indexnow.mjs", import.meta.url), "utf8");
  assert.match(indexnow, /sitemap-core\.xml/);
  assert.match(indexnow, /sitemap-guides\.xml/);
  const home = readFileSync(new URL("../src/views/Home.astro", import.meta.url), "utf8");
  assert.match(home, /\/what-is-mcp\//);
  assert.match(home, /\/tools\/mcp-config-generator\//);
  assert.match(home, /submitDirectoriesPath\(\)/);
  const llms = readFileSync(new URL("../src/lib/llms.ts", import.meta.url), "utf8");
  assert.match(llms, /\/tools\/mcp-config-generator\//);
  assert.match(llms, /\/what-is-mcp\//);
  assert.match(llms, /submitDirectoriesPath\(\)/);
  const detail = readFileSync(new URL("../src/views/Detail.astro", import.meta.url), "utf8");
  assert.match(detail, /Does this page cover Clip Studio Paint\?/);
  assert.match(detail, /Which networks does the desktop extension set up\?/);
  assert.match(detail, /mcp\.agenticaffiliate\.ai\/mcp/);
});
