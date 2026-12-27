import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { billing, seal, unseal } from "../api/account.js";
import { unzipSync } from "fflate";
import { readFileSync } from "node:fs";
test("local MCP via child process", async () => {
  const client = new Client({ name: "test", version: "1.0.0" });
  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: ["cli/mcp.js", "example"],
      }),
    );
    assert.equal((await client.listTools()).tools.length, 5);
    const result = await client.callTool({
      name: "trace_color",
      arguments: { token: "--color-brand", proposed: "#FFF" },
    });
    assert.equal(JSON.parse(result.content[0].text).checks.length, 2);
  } finally {
    await client.close();
  }
});
test("session expiry and verification", () => {
  const s = seal({ id: 123 }, "test");
  assert.equal(unseal(s, "test").id, 123);
  assert.equal(unseal(s, "other"), null);
  assert.equal(unseal(seal({ id: 1 }, "test", -1), "test"), null);
});
const env = {
  STRIPE_PRO_PRICE: "price_pro",
  STRIPE_TEAM_PRICE: "price_team",
  APP_ORIGIN: "https://example.org",
};
test("Stripe adapter mock: checkout, active plan, portal, cancellation and invalid price", async () => {
  let id,
    sub = [],
    sent;
  const stripe = {
    customers: {
      search: async () => ({ data: id ? [{ id }] : [] }),
      create: async () => ({ id: (id = "cus_test") }),
    },
    subscriptions: { list: async () => ({ data: sub }) },
    checkout: {
      sessions: {
        list: async () => ({ data: [] }),
        create: async (params) => {
          sent = params;
          return { url: "checkout" };
        },
      },
    },
    billingPortal: { sessions: { create: async () => ({ url: "portal" }) } },
  };
  const api = (action, plan) => billing(stripe, env, { id: 123 }, action, plan);
  assert.equal((await api("status")).plan, "free");
  assert.equal((await api("checkout", "team")).url, "checkout");
  assert.equal(sent.mode, "subscription");
  assert.equal(sent.line_items[0].price, "price_team");
  sub = [
    { status: "active", items: { data: [{ price: { id: "price_team" } }] } },
  ];
  assert.equal((await api("status")).plan, "team");
  assert.equal((await api("checkout", "pro")).url, "portal");
  assert.equal((await api("portal")).url, "portal");
  sub[0].status = "canceled";
  assert.equal((await api("status")).plan, "free");
  await assert.rejects(api("checkout", "invalid"));
});
test("distribution packages contain manifests and no environment files", () => {
  for (const [k, manifest] of [
    ["pr-review", ".github/design-review.cjs"],
    ["design-system-studio", ".codex-plugin/plugin.json"],
    ["figma-export", "manifest.json"],
  ]) {
    const bundle = unzipSync(readFileSync("public/" + k + ".zip"));
    assert(bundle[manifest]);
    assert(!Object.keys(bundle).some((f) => f.includes(".env")));
  }
});
test("installable ZIP includes MCP URL and reviewer cases", () => {
  const z = unzipSync(readFileSync("public/design-system-studio-mcp.zip"));
  const read = (p) => JSON.parse(new TextDecoder().decode(z[p]));
  const p = read(".codex-plugin/plugin.json");
  assert.equal(p.interface.displayName, "Design System Studio");
  assert.equal(p.extensions["com.openai"].review.test_cases.positive.length, 5);
  assert.equal(p.extensions["com.openai"].review.test_cases.negative.length, 3);
  assert.equal(
    read(".mcp.json").mcpServers["design-system-review"].url,
    p.homepage + "/api/mcp",
  );
  assert(z["assets/mark.png"]);
  assert(z["skills/review-components/SKILL.md"]);
});
test("published local bundle runs as an MCP process", async () => {
  const { mkdtempSync, writeFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "review-"));
  const script = join(dir, "review-mcp.cjs");
  writeFileSync(
    script,
    unzipSync(readFileSync("public/review-local.zip"))["review-mcp.cjs"],
  );
  const client = new Client({ name: "test", version: "1.0.0" });
  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [script, "example"],
      }),
    );
    assert.equal((await client.listTools()).tools.length, 5);
    const x = await client.callTool({ name: "review_system", arguments: {} });
    assert.equal(JSON.parse(x.content[0].text).files, 7);
  } finally {
    await client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test("Studio keeps the existing plugin identity and direct download links", () => {
  for (const suffix of ["", "-mcp"]) {
    const zip = readFileSync("public/design-system-studio" + suffix + ".zip");
    assert.deepEqual(
      zip,
      readFileSync("public/design-system-review" + suffix + ".zip"),
    );
    const contents = unzipSync(zip);
    const pkg = JSON.parse(Buffer.from(contents[".codex-plugin/plugin.json"]));
    assert.equal(pkg.name, "design-system-review");
    assert.equal(pkg.interface.displayName, "Design System Studio");
    assert.equal(pkg.version, JSON.parse(readFileSync("package.json")).version);
    assert.match(
      new TextDecoder().decode(
        contents["skills/review-design-change/agents/openai.yaml"],
      ),
      /Design System Studio/,
    );
  }
});
