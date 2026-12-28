import { strFromU8, strToU8, zipSync, unzipSync } from "fflate";

const pluginRoot = "plugins/design-system-studio/";
const catalogs = [".agents/plugins/marketplace.json", ".github/plugin/marketplace.json"];
const encode = (value) => strToU8(JSON.stringify(value, null, 2) + "\n");
const decode = (bytes) => JSON.parse(strFromU8(bytes));

// Accept the published origin or an explicit HTTPS MCP endpoint, never a token or a dashboard URL.
export function storyEndpoint(input) {
  const text = input.trim();
  const invalid = () => { throw new Error("Enter the published HTTPS origin or an explicit /mcp URL."); };
  if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/[a-z0-9_./~-]*)?$/i.test(text) ||
      /\/\.{1,2}(\/|$)/.test(text)) invalid();
  const url = new URL(text);
  if (!url.hostname.includes(".") || /^(?:www\.|mcp\.|www\.storybook\.)?chromatic\.com\.?$/i.test(url.hostname))
    invalid();
  const path = url.pathname.replace(/\/$/, "");
  if (path && !path.endsWith("/mcp")) invalid();
  url.pathname = path || "/mcp";
  return url.href;
}

export function teamZip(base, input, kind) {
  const files = unzipSync(base);
  const path = pluginRoot + "mcp.json";
  const config = decode(files[path]);
  config.mcpServers["story-docs"] = { type: "streamable-http", url: storyEndpoint(input) };
  files[path] = encode(config);
  if (kind === "plugin") {
    return zipSync(Object.fromEntries(Object.entries(files)
      .filter(([key]) => key.startsWith(pluginRoot))
      .map(([key, value]) => [key.slice(pluginRoot.length), value])));
  }
  if (kind !== "marketplace") throw new Error("Unsupported archive");
  for (const key of catalogs) {
    const catalog = decode(files[key]);
    catalog.name = "studio-team";
    files[key] = encode(catalog);
  }
  return zipSync(files);
}
