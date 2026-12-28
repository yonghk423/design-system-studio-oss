import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { strFromU8, unzipSync } from "fflate";
import { storyEndpoint, teamZip } from "../cli/marketplace/team.js";

execFileSync(process.execPath, ["cli/marketplace/build.js"]);
const page = readFileSync("dist/Studio-Setup.html", "utf8");
const base = Buffer.from(page.match(/id="package">([a-zA-Z0-9+/=]+)</)[1], "base64");
const read = (files, path) => JSON.parse(strFromU8(files[path]));
const root = "plugins/design-system-studio/";
const chromatic = {type: "streamable-http", url: "https://mcp.chromatic.com/mcp"};

function catalog(files, name) {
  const github = read(files, ".github/plugin/marketplace.json");
  const codex = read(files, ".agents/plugins/marketplace.json");
  const plugin = read(files, root + "plugin.json");
  assert.equal(github.name, name);
  assert.equal(codex.name, name);
  assert.equal(github.plugins[0].version, plugin.version);
  assert.equal(github.plugins[0].name, plugin.name);
  assert.equal(codex.plugins[0].name, plugin.name);
  assert.equal(codex.plugins[0].source.path, "./plugins/" + plugin.name);
  assert.equal(github.plugins[0].source, codex.plugins[0].source.path);
  assert.ok(files[root + "skills/shared-review/SKILL.md"]);
  assert.ok(files[root + "LICENSE"]);
  assert.ok(files[root + plugin.extensions["com.openai"].interface.logo.slice(2)]);
}

test("public catalogs agree and have no company endpoint", () => {
  const files = unzipSync(base);
  catalog(files, "studio-workspace");
  assert.deepEqual(read(files, root + "mcp.json").mcpServers, {chromatic});
  assert.match(page, /connect-src 'none'/);
  assert.doesNotMatch(page, /<script[^>]+src=|__ARCHIVE__|__SCRIPT__/);
  for (const path of Object.keys(files)) {
    assert.doesNotMatch(path, /\.env|credentials|\.git\/|\.DS_Store|\.pyc$/);
    if (!path.endsWith(".png")) {
      assert.doesNotMatch(strFromU8(files[path]), /[a-f\d]{24}[.-]|\.vercel\.app|\/Users\/|Bearer\s+[\w-]+/i);
    }
  }
});

test("team ZIPs keep endpoints isolated and use the same plugin payload", () => {
  for (const org of ["orchard", "lake"]) {
    const url = "https://" + org + ".example.org";
    const team = unzipSync(teamZip(base, url, "marketplace"));
    const plugin = unzipSync(teamZip(base, url + "/mcp/", "plugin"));
    catalog(team, "studio-team");
    assert.deepEqual(read(plugin, "mcp.json").mcpServers, {
      chromatic, "story-docs": {type: "streamable-http", url: url + "/mcp"},
    });
    for (const [key, value] of Object.entries(plugin)) {
      assert.deepEqual(value, team[root + key]);
      if (key !== "mcp.json") assert.deepEqual(value, unzipSync(base)[root + key]);
    }
  }
  assert.deepEqual(read(unzipSync(base), root + "mcp.json").mcpServers, {chromatic});
});

test("only accept a bare HTTPS origin or a specific MCP route", () => {
  assert.equal(storyEndpoint(" https://example.org/docs/mcp/ "), "https://example.org/docs/mcp");
  for (const value of [
    "", "http://example.org", "file:///tmp/mcp", "https://example.org?token=test",
    "https://user:pass@example.org/mcp", "https://www.chromatic.com",
    "https://mcp.chromatic.com/mcp", "https://example.org/mcp#secret",
    "https://example.org/../mcp", "https://example.org/story", "https://example.org/%2f/mcp",
  ]) assert.throws(() => storyEndpoint(value));
});
