import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { redirectTarget, workerRoute } from "../src/lib/worker-route.ts";

const moves: Array<[string, string, string]> = [
  ["/servers/midplaneai/gateway", "/servers/llmrelevance/gateway/", "servers/llmrelevance/gateway.json"],
  ["/servers/aetherbytes/rokha", "/servers/rokha-ai/rokha/", "servers/rokha-ai/rokha.json"],
  ["/servers/otter-workspace-team/memolyn", "/servers/memolyn/memolyn/", "servers/memolyn/memolyn.json"],
  ["/servers/velvee-ai/percia", "/servers/percia-ai/percia/", "servers/percia-ai/percia.json"],
  ["/servers/reloru/weather", "/servers/rel0ru/weather/", "servers/rel0ru/weather.json"],
  ["/servers/tokdar2410621/mcp-server", "/servers/darius-tokam/mcp-server/", "servers/darius-tokam/mcp-server.json"],
  ["/servers/ajhous44/unipost", "/servers/intuico/unipost/", "servers/intuico/unipost.json"],
  ["/servers/sentrisend", "/servers/sentrisend/sentrisend/", "servers/sentrisend/sentrisend.json"],
  ["/mcp/tekliner/improvado-mcp", "/servers/tekliner/improvado-mcp/", "servers/tekliner/improvado-mcp.json"],
  ["/server/tekliner/improvado-mcp", "/servers/tekliner/improvado-mcp/", "servers/tekliner/improvado-mcp.json"],
  ["/mcp/carsxe/carsxe-mcp-server", "/servers/carsxe/carsxe-mcp-server/", "servers/carsxe/carsxe-mcp-server.json"],
  ["/skills/iannuttall/seoskill", "/skills/seoskill/", "src/data/skills.json"],
];

test("moved listings redirect both slash forms to a page that exists", () => {
  for (const [from, to, file] of moves) {
    assert.equal(redirectTarget(from), to, from);
    assert.equal(redirectTarget(`${from}/`), to, `${from}/`);
    assert.equal(workerRoute(from), "redirect", from);
    assert.equal(workerRoute(`${from}/`), "redirect", `${from}/`);
    assert.equal(fs.existsSync(file), true, file);
  }
  const skills = fs.readFileSync("src/data/skills.json", "utf8");
  assert.match(skills, /"slug": "seoskill"/);
});

test("Chinese server URLs redirect only when that listing has no Chinese page", () => {
  const noZh = JSON.parse(fs.readFileSync("worker/no-zh-servers.json", "utf8")) as string[];
  const sample = noZh.find((id) => id === "brave/brave-search-mcp-server");
  assert.ok(sample);
  assert.equal(redirectTarget(`/zh/servers/${sample}`), `/servers/${sample}/`);
  assert.equal(redirectTarget(`/zh/servers/${sample}/`), `/servers/${sample}/`);
  assert.equal(workerRoute(`/zh/servers/${sample}/`), "redirect");
  assert.equal(redirectTarget("/zh/servers/siopenany/competitor-seo-research-mcp/"), null);
  assert.equal(workerRoute("/zh/servers/siopenany/competitor-seo-research-mcp/"), "asset");
  assert.equal(redirectTarget("/zh/servers/not-a-real/owner/"), null);
  assert.equal(noZh.includes("siopenany/competitor-seo-research-mcp"), false);
});

test("redirects do not swallow live pages or the MCP endpoint", () => {
  assert.equal(redirectTarget("/sitemap-pages.xml"), "/sitemap.xml");
  assert.equal(workerRoute("/mcp"), "mcp");
  assert.equal(workerRoute("/mcp/"), "mcp");
  assert.equal(workerRoute("/mcp/stripe/"), "asset");
  assert.equal(workerRoute("/mcp/stripe"), "asset");
  assert.equal(workerRoute("/servers/sentrisend/sentrisend/"), "asset");
  assert.equal(workerRoute("/servers/sentrisend/sentrisend"), "asset");
  assert.equal(workerRoute("/skills/seoskill/"), "asset");
  const wrangler = JSON.parse(fs.readFileSync("wrangler.jsonc", "utf8")) as {
    assets: { run_worker_first: string[] };
  };
  const routes = wrangler.assets.run_worker_first;
  assert.ok(routes.length <= 100);
  assert.ok(routes.includes("/zh/servers/*"));
  assert.ok(routes.includes("/servers/sentrisend"));
  assert.ok(routes.includes("/servers/sentrisend/"));
  assert.equal(routes.some((route) => route === "/mcp/*"), false);
  assert.ok(routes.includes("/mcp/tekliner/improvado-mcp"));
  assert.ok(routes.includes("/mcp/tekliner/improvado-mcp/"));
});
