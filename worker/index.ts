import listingIds from "./listing-ids.json";
import catalog from "./mcp-catalog.json";
import registryCatalog from "./registry-catalog.json";
import { handleMcp, type McpCatalog } from "../src/lib/mcp/server.ts";
import { handleRegistry } from "../src/lib/registry/http.ts";
import type { RegistryServer } from "../src/lib/registry/convert.ts";
import { handleViews, type ViewsEnv } from "../src/lib/views.ts";
import { redirectTarget, workerRoute } from "../src/lib/worker-route.ts";

const allow = new Set(listingIds);

export interface Env extends ViewsEnv {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const route = workerRoute(url.pathname);
    if (route === "redirect") {
      const target = redirectTarget(url.pathname);
      if (!target) return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
      return Response.redirect(new URL(target, url.origin), 301);
    }
    if (route === "mcp") {
      return handleMcp(request, catalog as McpCatalog);
    }
    if (route === "registry") {
      return handleRegistry(request, registryCatalog.servers as RegistryServer[]);
    }
    if (route === "views") {
      return handleViews(request, env, allow);
    }
    if (route === "api") {
      return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
    }
    return env.ASSETS.fetch(request);
  },
};
