import assert from "node:assert/strict";
import test from "node:test";
import { serverPath } from "../src/lib/paths.ts";

test("serverPath uses the Chinese page only when that listing has one", () => {
  const englishOnly = { owner: "brave", slug: "brave-search-mcp-server", hasZh: false as const };
  assert.equal(serverPath("zh", englishOnly), "/servers/brave/brave-search-mcp-server/");
  assert.equal(serverPath("en", englishOnly), "/servers/brave/brave-search-mcp-server/");

  const bilingual = { owner: "siopenany", slug: "competitor-seo-research-mcp", hasZh: true as const };
  assert.equal(serverPath("zh", bilingual), "/zh/servers/siopenany/competitor-seo-research-mcp/");
  assert.equal(serverPath("en", bilingual), "/servers/siopenany/competitor-seo-research-mcp/");
});
