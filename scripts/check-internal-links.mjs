import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const SITE_HOST = "justmcp.openany.si";

const PREFIXES = ["/servers/", "/zh/servers/", "/skills/", "/zh/skills/"];

function walkHtml(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, out);
    else if (entry.name.endsWith(".html")) out.push(full);
  }
  return out;
}

function pathnameOf(raw) {
  const value = raw.trim();
  if (!value || value.startsWith("#") || value.startsWith("mailto:") || value.startsWith("javascript:")) return null;
  let pathname = "";
  if (value.startsWith("http://") || value.startsWith("https://")) {
    let url;
    try {
      url = new URL(value);
    } catch {
      return null;
    }
    if (url.host !== SITE_HOST) return null;
    pathname = url.pathname;
  } else if (value.startsWith("/")) {
    pathname = value.split("#")[0].split("?")[0];
  } else {
    return null;
  }
  if (!pathname.startsWith("/")) pathname = `/${pathname}`;
  return pathname;
}

function checked(pathname) {
  if (pathname === "/servers" || pathname === "/zh/servers" || pathname === "/skills" || pathname === "/zh/skills") {
    return true;
  }
  return PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function pageFile(pathname) {
  const bare = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const relative = bare === "" ? "index.html" : path.join(bare.slice(1), "index.html");
  return path.join(DIST, relative);
}

function collectJsonLdUrls(html) {
  const urls = [];
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  let match;
  while ((match = re.exec(html))) {
    let data;
    try {
      data = JSON.parse(match[1]);
    } catch {
      continue;
    }
    const stack = [data];
    while (stack.length) {
      const current = stack.pop();
      if (!current || typeof current !== "object") continue;
      if (Array.isArray(current)) {
        for (const item of current) stack.push(item);
        continue;
      }
      for (const [key, value] of Object.entries(current)) {
        if ((key === "url" || key === "item") && typeof value === "string") urls.push(value);
        else if (value && typeof value === "object") stack.push(value);
      }
    }
  }
  return urls;
}

export function checkInternalLinks(dist = DIST) {
  const files = walkHtml(dist);
  const broken = [];
  for (const file of files) {
    const html = fs.readFileSync(file, "utf8");
    const refs = [];
    for (const match of html.matchAll(/href="([^"]*)"/g)) refs.push({ kind: "href", value: match[1] });
    for (const match of html.matchAll(/href='([^']*)'/g)) refs.push({ kind: "href", value: match[1] });
    for (const value of collectJsonLdUrls(html)) refs.push({ kind: "jsonld", value });
    for (const ref of refs) {
      const pathname = pathnameOf(ref.value);
      if (!pathname || !checked(pathname)) continue;
      if (fs.existsSync(pageFile(pathname))) continue;
      broken.push({
        file: path.relative(dist, file),
        kind: ref.kind,
        pathname,
        zhServer: pathname.startsWith("/zh/servers/"),
      });
    }
  }
  const unique = [...new Set(broken.map((item) => item.pathname))].sort();
  return {
    pages: files.length,
    broken: broken.length,
    unique: unique.length,
    zhServers: broken.filter((item) => item.zhServer).length,
    uniqueZhServers: unique.filter((item) => item.startsWith("/zh/servers/")).length,
    paths: unique,
    samples: broken.slice(0, 20),
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (!fs.existsSync(DIST)) {
    console.error("dist/ is missing. Run npm run build first.");
    process.exit(1);
  }
  const report = checkInternalLinks();
  console.log(JSON.stringify({
    pages: report.pages,
    broken: report.broken,
    unique: report.unique,
    zhServers: report.zhServers,
    uniqueZhServers: report.uniqueZhServers,
    samplePaths: report.paths.slice(0, 30),
  }, null, 2));
  if (report.broken > 0) process.exit(1);
}
