import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { checkInternalLinks } from "./check-internal-links.mjs";
import { writeMcpCatalog } from "./lib/mcp-catalog.mjs";
import { ROOT, walkListings } from "./lib/rules.mjs";

const dist = path.join(ROOT, "dist");
const noindex = process.env.SITE_NOINDEX === "true";

execSync("npx pagefind --site dist", { cwd: ROOT, stdio: "inherit" });

const headers = [
  "/feeds/new.xml",
  "  Content-Type: application/atom+xml; charset=utf-8",
  "  X-Content-Type-Options: nosniff",
  "",
  "/submit.md",
  "  X-Robots-Tag: noindex",
  "",
  "/search",
  "  X-Robots-Tag: noindex",
  "",
  "/search/",
  "  X-Robots-Tag: noindex",
  "",
  "/zh/search",
  "  X-Robots-Tag: noindex",
  "",
  "/zh/search/",
  "  X-Robots-Tag: noindex",
  "",
];
if (noindex) {
  headers.push("/*", "  X-Robots-Tag: noindex, nofollow", "");
}
fs.writeFileSync(path.join(dist, "_headers"), `${headers.join("\n")}\n`);

function walk(dir) {
  let count = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) count += walk(full);
    else count += 1;
  }
  return count;
}

const files = walk(dist);
const sample = fs.readFileSync(path.join(dist, "servers/siopenany/competitor-seo-research-mcp/index.html"), "utf8");
const thirdDirs = fs
  .readdirSync(path.join(dist, "servers"))
  .filter((name) => name !== "siopenany");
if (thirdDirs.length === 0) throw new Error("Expected a registry-imported sample in dist/servers");
const thirdOwner = thirdDirs[0];
const thirdSlug = fs.readdirSync(path.join(dist, "servers", thirdOwner))[0];
const thirdHtml = fs.readFileSync(path.join(dist, "servers", thirdOwner, thirdSlug, "index.html"), "utf8");
const main = (html) => html.split("<main")[1]?.split("</main>")[0] ?? "";
const thirdMain = main(thirdHtml)
  .replaceAll("https://justmcp.openany.si/badges/", "")
  .replaceAll("https://justmcp.openany.si/servers/", "");
if (thirdMain.includes("openany.si")) {
  throw new Error("Third-party page main content links to openany.si");
}
if (!sample.includes('id="about-openany"')) throw new Error("First-party page is missing the OpenAny note");
if (noindex && !sample.includes("noindex")) {
  throw new Error("Expected noindex while the launch flag is on");
}
if (!noindex && sample.includes("noindex, nofollow")) {
  throw new Error("Site-wide noindex is still on a real listing page");
}
if (!fs.existsSync(path.join(dist, "zh/servers/siopenany/competitor-seo-research-mcp/index.html"))) {
  throw new Error("Missing Chinese page for a first-party server");
}
if (fs.existsSync(path.join(dist, "zh/servers", thirdOwner, thirdSlug, "index.html"))) {
  throw new Error("Community listing without Chinese copy should not have a Chinese page");
}
const thinFile = path.join(ROOT, "servers/buildonce-ai/ai-pages.json");
const thinData = JSON.parse(fs.readFileSync(thinFile, "utf8"));
if (thinData.thin !== true) throw new Error("Expected buildonce-ai/ai-pages to stay a thin fixture");
const thinHtml = fs.readFileSync(path.join(dist, "servers/buildonce-ai/ai-pages/index.html"), "utf8");
if (!thinHtml.includes("noindex")) throw new Error("Thin listing should stay noindex");
if (fs.existsSync(path.join(dist, "zh/servers/buildonce-ai/ai-pages/index.html"))) {
  throw new Error("Thin listing should not have a Chinese page");
}
const robots = fs.readFileSync(path.join(dist, "robots.txt"), "utf8");
if (robots.includes("Disallow:")) throw new Error("robots.txt must allow crawlers");
if (!robots.includes("Allow: /")) throw new Error("robots.txt is missing Allow");
if (!robots.includes("Sitemap: https://justmcp.openany.si/sitemap.xml")) {
  throw new Error("robots.txt is missing sitemap.xml");
}
for (const file of ["llms.txt", "llms-full.txt", "listings.json", "sitemap.xml", "collections/index.html"]) {
  if (!fs.existsSync(path.join(dist, file))) throw new Error(`Missing ${file}`);
}
const llms = fs.readFileSync(path.join(dist, "llms.txt"), "utf8");
if (!llms.startsWith("# JustMCP")) throw new Error("llms.txt missing title");
if (/marketplace/i.test(llms)) throw new Error("llms.txt must not say marketplace");
if (!llms.includes("https://justmcp.openany.si/mcp")) throw new Error("llms.txt must point agents at /mcp");
for (const file of ["sitemap.xml", "sitemap-core.xml", "sitemap-servers.xml", "sitemap-skills.xml", "sitemap-guides.xml"]) {
  const sitemap = fs.readFileSync(path.join(dist, file), "utf8");
  if (!sitemap.includes("<lastmod>")) throw new Error(`${file} is missing lastmod`);
  if (sitemap.includes("/feeds/new.xml")) throw new Error(`${file} includes the Atom feed`);
  if (
    sitemap.includes("https://justmcp.openany.si/new/") ||
    sitemap.includes("https://justmcp.openany.si/zh/new/") ||
    sitemap.includes("https://justmcp.openany.si/weekly/") ||
    sitemap.includes("https://justmcp.openany.si/zh/weekly/")
  ) {
    throw new Error(`${file} includes a digest URL while DIGEST_FORCE_NOINDEX is on`);
  }
}
const feedPath = path.join(dist, "feeds/new.xml");
if (!fs.existsSync(feedPath)) throw new Error("Missing feeds/new.xml");
const feed = fs.readFileSync(feedPath, "utf8");
if (!feed.includes("<feed xmlns=\"http://www.w3.org/2005/Atom\">")) throw new Error("feeds/new.xml is not an Atom feed");
if (feed.includes("<html")) throw new Error("feeds/new.xml must not be an HTML page");
if (/marketplace/i.test(feed)) throw new Error("feeds/new.xml must not say marketplace");
const builtHeaders = fs.readFileSync(path.join(dist, "_headers"), "utf8");
if (!builtHeaders.includes("/feeds/new.xml") || !builtHeaders.includes("application/atom+xml")) {
  throw new Error("_headers is missing the Atom content type");
}
const newPage = fs.readFileSync(path.join(dist, "new/index.html"), "utf8");
if (!newPage.includes('rel="alternate" type="application/atom+xml"')) throw new Error("/new/ is missing the Atom link");
if (!newPage.includes('content="noindex, follow"')) throw new Error("/new/ should be noindex while DIGEST_FORCE_NOINDEX is on");
for (const page of ["weekly/index.html", "weekly/2026-W50/index.html", "weekly/2026-W51/index.html", "zh/new/index.html", "zh/weekly/index.html", "zh/weekly/2026-W50/index.html", "zh/weekly/2026-W51/index.html"]) {
  const html = fs.readFileSync(path.join(dist, page), "utf8");
  if (!html.includes('content="noindex, follow"')) throw new Error(`${page} should be noindex while DIGEST_FORCE_NOINDEX is on`);
}
const home = fs.readFileSync(path.join(dist, "index.html"), "utf8");
if (!home.includes('rel="alternate" type="application/atom+xml"')) throw new Error("Home is missing the Atom link");
const robotsSitemap = fs.readFileSync(path.join(dist, "robots.txt"), "utf8");
if (robotsSitemap.includes("sitemap-index.xml")) throw new Error("robots.txt should list sitemap.xml only");
const stripeHub = fs.readFileSync(path.join(dist, "mcp/stripe/index.html"), "utf8");
if (!stripeHub.includes("noindex")) throw new Error("Service hub should be noindex");
if (!stripeHub.includes("https://mcp.stripe.com")) throw new Error("Stripe hub is missing the hosted URL");
const zhStripeHub = fs.readFileSync(path.join(dist, "zh/mcp/stripe/index.html"), "utf8");
if (!zhStripeHub.includes("noindex")) throw new Error("Chinese service hub should be noindex");
const labsHub = fs.readFileSync(path.join(dist, "authors/vercel-labs/index.html"), "utf8");
if (!labsHub.includes("noindex")) throw new Error("Author hub should be noindex");
if (!labsHub.includes("/skills/react-best-practices/")) throw new Error("vercel-labs hub is missing react-best-practices");
for (const file of ["sitemap.xml", "sitemap-core.xml", "sitemap-servers.xml", "sitemap-skills.xml", "sitemap-guides.xml"]) {
  const body = fs.readFileSync(path.join(dist, file), "utf8");
  if (
    body.includes("https://justmcp.openany.si/mcp/") ||
    body.includes("https://justmcp.openany.si/zh/mcp/") ||
    body.includes("https://justmcp.openany.si/authors/") ||
    body.includes("https://justmcp.openany.si/zh/authors/")
  ) {
    throw new Error(`${file} includes a hub URL`);
  }
}
const catalogInfo = writeMcpCatalog();
if (catalogInfo.servers < 1) throw new Error("MCP catalog is empty");
execSync("node --experimental-strip-types scripts/write-registry-catalog.ts", { cwd: ROOT, stdio: "inherit" });
if (!fs.existsSync(path.join(dist, "submit.md"))) throw new Error("submit.md missing from the build");
if (!fs.existsSync(path.join(dist, "schema/server.v1.json"))) throw new Error("schema missing from the build");

const listingIds = walkListings()
  .filter((item) => item.data)
  .map((item) => `${item.owner}/${item.slug}`)
  .sort();
fs.writeFileSync(path.join(ROOT, "worker/listing-ids.json"), `${JSON.stringify(listingIds)}\n`);

function builtServerIds(root) {
  const ids = [];
  if (!fs.existsSync(root)) return ids;
  for (const owner of fs.readdirSync(root)) {
    const ownerDir = path.join(root, owner);
    if (!fs.statSync(ownerDir).isDirectory()) continue;
    for (const slug of fs.readdirSync(ownerDir)) {
      if (fs.existsSync(path.join(ownerDir, slug, "index.html"))) ids.push(`${owner}/${slug}`);
    }
  }
  return ids;
}

const englishIds = new Set(builtServerIds(path.join(dist, "servers")));
const chineseIds = new Set(builtServerIds(path.join(dist, "zh", "servers")));
const noZhIds = [...englishIds].filter((id) => !chineseIds.has(id)).sort();
fs.writeFileSync(path.join(ROOT, "worker/no-zh-servers.json"), `${JSON.stringify(noZhIds)}\n`);

for (const file of ["favicon.ico", "favicon.svg", "apple-touch-icon.png"]) {
  if (!fs.existsSync(path.join(dist, file))) throw new Error(`Missing static icon ${file}`);
}

const links = checkInternalLinks(dist);
if (links.broken > 0) {
  const sample = links.paths.slice(0, 8).join(", ");
  throw new Error(
    `Broken internal links: ${links.broken} (${links.unique} paths, ${links.zhServers} on /zh/servers/). ${sample}`,
  );
}

const stats = {
  staticFiles: files,
  siteNoindex: noindex,
  thirdPartySample: `${thirdOwner}/${thirdSlug}`,
};
fs.writeFileSync(path.join(dist, "build-stats.json"), `${JSON.stringify(stats, null, 2)}\n`);
console.log(JSON.stringify(stats));
