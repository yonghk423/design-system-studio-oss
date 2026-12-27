import { zipSync } from "fflate";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const dir = (root) =>
  Object.fromEntries(
    readdirSync(root, { recursive: true, withFileTypes: true })
      .filter(
        (f) =>
          f.isFile() && !f.name.startsWith(".") && !f.name.endsWith(".pyc"),
      )
      .map((f) => {
        const path = f.parentPath + "/" + f.name;
        return [path.slice(root.length + 1), readFileSync(path)];
      }),
  );
const projectLicense = readFileSync("LICENSE");

function pack(name, files) {
  const data = zipSync({ ...files, LICENSE: projectLicense }, { level: 9 });
  writeFileSync("public/" + name + ".zip", data);
  // Older dashboard links must still deliver the current package.
  if (name.startsWith("design-system-studio")) {
    writeFileSync("public/" + name.replace("studio", "review") + ".zip", data);
  }
}
pack("design-system-studio", dir("plugin"));
pack("figma-export", dir("figma"));
const ci = [".github/workflows/design-review.yml", ".github/design-review.cjs"];

const remote = dir("plugin");
const config = JSON.parse(remote[".codex-plugin/plugin.json"]);
const bytes = (s) => new TextEncoder().encode(s);
config.mcpServers = "./.mcp.json";
const { review } = await import("../integrations/cases.js");
config.extensions = {
  "com.openai": {
    review,
    publication: {
      release_notes:
        "Design System Studio checks color token changes, React components and text contrast. Existing connections continue to work.",
    },
  },
};
config.interface.longDescription =
  "Explore shared CSS and React snippets, check contrast, trace token changes and compare Figma variables. The remote server only needs the specific excerpts you approve for sharing.";
remote[".codex-plugin/plugin.json"] = bytes(JSON.stringify(config, null, 2));
remote[".mcp.json"] = bytes(
  JSON.stringify(
    {
      mcpServers: {
        "design-system-review": {
          url: config.homepage + "/api/mcp",
          extensions: { "com.openai": { auth: { type: "none" } } },
        },
      },
    },
    null,
    2,
  ),
);
const sk = "skills/review-design-change/SKILL.md";
remote[sk] = bytes(
  new TextDecoder()
    .decode(remote[sk])
    .replace(
      "Work read-only",
      "For an explicitly requested remote check, send only approved, sanitized excerpts to the remote server. Use review_system for a baseline, find_components to locate UI candidates, trace_color for a proposed hex, compare_variables for exported variables and check_contrast for explicit color pairs. Do not send entire private files. Work read-only",
    )
    .replace(
      "Do not transmit files, install packages",
      "Do not install packages",
    ),
);
pack("design-system-studio-mcp", remote);
const { build } = await import("esbuild");
const dist = await build({
  entryPoints: ["cli/mcp.js"],
  write: false,
  metafile: true,
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  minify: true,
});
const libs = new Set(
  Object.keys(dist.metafile.inputs)
    .filter((f) => f.startsWith("node_modules/"))
    .map((s) =>
      s
        .split("/")
        .slice(0, s.startsWith("node_modules/@") ? 3 : 2)
        .join("/"),
    ),
);
const notices = [];
for (const lib of libs) {
  const file = readdirSync(lib).find((name) =>
    /^licen[cs]e(?:[.].*)?$/i.test(name),
  );
  if (file)
    notices.push(lib.slice(13) + "\n" + readFileSync(lib + "/" + file, "utf8"));
}
const license = bytes(notices.join("\n\n"));
pack("review-local", {
  "review-mcp.cjs": dist.outputFiles[0].contents,
  "THIRD-PARTY.txt": license,
  "START.txt": bytes(
    "Node.js 24 · No installation required.\nMCP stdio command: node\nArguments: /absolute/path/review-mcp.cjs and /absolute/path/to/project\nOnly open trusted source folders. Results are visible to the MCP client. No remote service required.\n프로젝트 폴더는 절대 경로로 지정하세요. MCP 클라이언트에서 분석 결과를 볼 수 있습니다.",
  ),
});
pack("pr-review", {
  ...Object.fromEntries(ci.map((a) => [a, readFileSync(a)])),
  "THIRD-PARTY.txt": license,
});
