import noZhServers from "../../worker/no-zh-servers.json" with { type: "json" };

export type WorkerRoute = "redirect" | "mcp" | "registry" | "views" | "api" | "asset";

const noZh = new Set(noZhServers);

/**
 * Old URLs that still receive traffic. Keys have no trailing slash.
 * Targets are pages that exist in the catalog.
 */
const MOVED: Record<string, string> = {
  "/servers/midplaneai/gateway": "/servers/llmrelevance/gateway/",
  "/servers/aetherbytes/rokha": "/servers/rokha-ai/rokha/",
  "/servers/otter-workspace-team/memolyn": "/servers/memolyn/memolyn/",
  "/servers/velvee-ai/percia": "/servers/percia-ai/percia/",
  "/servers/reloru/weather": "/servers/rel0ru/weather/",
  "/servers/tokdar2410621/mcp-server": "/servers/darius-tokam/mcp-server/",
  "/servers/ajhous44/unipost": "/servers/intuico/unipost/",
  "/servers/sentrisend": "/servers/sentrisend/sentrisend/",
  "/mcp/tekliner/improvado-mcp": "/servers/tekliner/improvado-mcp/",
  "/server/tekliner/improvado-mcp": "/servers/tekliner/improvado-mcp/",
  "/mcp/carsxe/carsxe-mcp-server": "/servers/carsxe/carsxe-mcp-server/",
  "/skills/iannuttall/seoskill": "/skills/seoskill/",
};

function bare(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

export function redirectTarget(pathname: string): string | null {
  if (pathname === "/sitemap-pages.xml") return "/sitemap.xml";
  const moved = MOVED[bare(pathname)];
  if (moved) return moved;
  const zh = /^\/zh\/servers\/([^/]+)\/([^/]+)\/?$/.exec(pathname);
  if (!zh) return null;
  const id = `${zh[1]}/${zh[2]}`;
  if (!noZh.has(id)) return null;
  return `/servers/${id}/`;
}

/**
 * /mcp and /mcp/ are the directory endpoint. /mcp/<service>/ is a static hub page.
 * /v0.1/ is the registry API. Neither is a prefix match for hub URLs.
 */
export function workerRoute(pathname: string): WorkerRoute {
  if (redirectTarget(pathname)) return "redirect";
  if (pathname === "/mcp" || pathname === "/mcp/") return "mcp";
  if (pathname === "/v0.1" || pathname.startsWith("/v0.1/")) return "registry";
  if (pathname === "/api/views" || pathname.startsWith("/api/views/")) return "views";
  if (pathname.startsWith("/api/")) return "api";
  return "asset";
}
