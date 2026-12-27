import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scan, impact, diff } from "../core/scan.js";
import { readSources, load } from "../cli/files.js";
import { compareFigma, contrast, parseTokens } from "../core/colors.js";
import { pr } from "../core/review.js";
import vm from "node:vm";
const sample = load("example");
test("resolve aliases, barrels, story imports, avoid circular evaluation", () => {
  const x = impact(sample, "--color-brand", "#ADA2FF");
  assert.equal(x.checks.filter((c) => c.status === "new").length, 2);
  assert.equal(x.paths.length, 6);
  assert.equal(x.related.length, 3);
  assert(x.paths.some((p) => p.at(-1) === "src/Order.stories.tsx"));
  assert.equal(impact(sample, "--color-link", "#111").checks[0].status, "pass");
  const cycle = scan({
    "base.css":
      ":root{--a:var(--b);--b:var(--a)}.a{color:var(--a);background:#fff}",
  });
  assert.equal(cycle.tokens["--a"], null);
  assert.equal(impact(cycle, "--a", "#222").related.length, 2);
});
test("skip excluded sources and flag conflicting definitions", () => {
  const x = scan({
    "node_modules/lib/x.ts": "",
    "a.test.ts": "",
    "x.css": ":root{--a:#000;--a:#111}.x{color:var(--a);background:#fff}",
    "empty.jsx": "<bad",
  });
  assert.equal(x.files, 2);
  assert.equal(x.tokens["--a"], null);
  assert.equal(x.warnings.length, 2);
});
test("trace utility, TSX and static indirect consumers", () => {
  const r = scan({
    "src/index.css":
      "@theme static{--color-sky:#012} @utility pill{background:var(--color-sky);color:#fff}",
    "src/ui/A.tsx": 'export function A(){return <button className="pill"/>}',
    "src/page.tsx":
      'import {A} from "@/ui/A";export default function Home(){return <A/>}',
    "src/other.tsx":
      'export const Box=()=> <span className="text-white bg-sky" />',
  });
  assert.equal(impact(r, "--color-sky", "#fff").paths.length, 4);
  assert.ok(impact(r, "--color-sky", "#fff").checks.length >= 2);
});
test("PR delta ignores line moves and reports aliases", () => {
  const files = readSources("example");
  const r = scan({
    ...files,
    "src/order.css": "\n" + files["src/order.css"],
    "src/theme.css": files["src/theme.css"].replace("#5641CB", "#FFFFFF"),
  });
  const d = diff(sample, r);
  assert.equal(d.added.length, 2);
  assert.equal(d.changes.length, 3);
  assert.match(pr(sample, r), /2 new findings/);
});
test("Figma modes, alias, alpha and sRGB DTCG", () => {
  const json = JSON.parse(readFileSync("example/figma.json", "utf8"));
  assert.deepEqual(
    compareFigma(sample, json).map((r) => r.status),
    ["drift", "match", "drift"],
  );
  json.meta.variables.v1.valuesByMode.light.a = 0.7;
  assert.equal(compareFigma(sample, json)[0].status, "unknown");
  assert.equal(
    parseTokens({
      brand: { $value: { components: [0, 1, 0], colorSpace: "srgb" } },
    })["--brand"],
    "#00FF00",
  );
  assert.equal(contrast("#000", "#fff"), 21);
  assert.equal(contrast("#0000", "#aaa"), null);
});
test("Figma exporter reads variables without network access", async () => {
  let data;
  const figma = {
    variables: {
      getLocalVariablesAsync: async () => [
        {
          id: "red",
          name: "brand",
          resolvedType: "COLOR",
          valuesByMode: { light: { r: 1, g: 0, b: 0 } },
        },
      ],
      getLocalVariableCollectionsAsync: async () => [],
    },
    ui: { postMessage: (v) => (data = v) },
    showUI: () => {},
    closePlugin: () => {},
  };
  await vm.runInNewContext(readFileSync("figma/code.js", "utf8"), {
    figma,
    __html__: "",
  });
  figma.ui.onmessage("export");
  assert.equal(compareFigma(sample, data)[0].figma, "#FF0000");
});
test("starter tokens exclude literals already mapped to a token", async () => {
  const { draft } = await import("../core/draft.js");
  const r = scan({
    "a.css": ":root{--paper:#fff}.a{color:#333;background:#ffffff}",
  });
  const result = draft(r);
  assert.equal(Object.keys(result.color).length, 1);
  assert.equal(parseTokens(result)["--color-sample-333333"], "#333333");
});
