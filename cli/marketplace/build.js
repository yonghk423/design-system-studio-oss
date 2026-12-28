import { build } from "esbuild";
import { zipSync } from "fflate";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

// Only ship reviewed files. Never include local credentials or generated team archives.
const root = "plugins/design-system-studio/";
const paths = [
  ".agents/plugins/marketplace.json", ".github/plugin/marketplace.json",
  ...["plugin.json", "mcp.json", "assets/mark.png", "LICENSE",
    "skills/shared-review/SKILL.md", "skills/shared-review/agents/openai.yaml",
    "skills/shared-review/references/checkout-review.md"].map(name => root + name),
];
const contents = Object.fromEntries(paths.map(name => [name, readFileSync(name)]));
contents["README.md"] = readFileSync("cli/marketplace/TEAM.md");
const archive = zipSync(contents, {level: 9});
const script = await build({
  entryPoints: ["cli/marketplace/setup.js"], bundle: true, minify: true,
  platform: "browser", write: false, format: "iife", target: "es2020",
});
const page = readFileSync("cli/marketplace/setup.html", "utf8")
  .replace("__ICON__", () => contents[root + "assets/mark.png"].toString("base64"))
  .replace("__ARCHIVE__", () => Buffer.from(archive).toString("base64"))
  .replace("__SCRIPT__", () => script.outputFiles[0].text.replace(/<\/script/gi, "<\\/script"))
  .replace("__FFLATE_LICENSE__", () => readFileSync("node_modules/fflate/LICENSE", "utf8"));
mkdirSync("dist", {recursive:true});
writeFileSync("dist/Studio-Setup.html", page);
