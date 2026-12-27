#!/usr/bin/env node
import { load } from "./files.js";
import { impact } from "../core/scan.js";
import { compareFigma } from "../core/colors.js";
import { pr } from "../core/review.js";
import { readFileSync, mkdirSync, copyFileSync, constants } from "node:fs";
import { join } from "node:path";
const [op, root = ".", a, b] = process.argv.slice(2);
const print = (x) => console.log(JSON.stringify(x, null, 2));
if (op === "install-ci") {
  mkdirSync(join(root, ".github/workflows"), { recursive: true });
  for (const file of ["design-review.cjs", "workflows/design-review.yml"])
    copyFileSync(
      new URL("../.github/" + file, import.meta.url),
      join(root, ".github", file),
      constants.COPYFILE_EXCL,
    );
} else if (op === "scan") print(load(root));
else if (op === "impact") print(impact(load(root), a, b));
else if (op === "pr") console.log(pr(load(root), load(a)));
else if (op === "figma") {
  let data;
  if (a?.startsWith("file:")) {
    if (!process.env.FIGMA_TOKEN || !/^file:[a-zA-Z0-9_-]+$/.test(a))
      throw Error("Provide FIGMA_TOKEN and file:FILE_ID");
    const r = await fetch(
      "https://api.figma.com/v1/files/" + a.slice(5) + "/variables/local",
      { headers: { "X-Figma-Token": process.env.FIGMA_TOKEN } },
    );
    if (!r.ok)
      throw Error(
        "Figma HTTP " +
          r.status +
          ". Check Variables API access or use exported JSON.",
      );
    data = await r.json();
  } else data = JSON.parse(readFileSync(a, "utf8"));
  print(compareFigma(load(root), data));
} else
  console.log(
    'scan DIR | impact DIR --color-brand "#abcdef" | pr BASE HEAD | install-ci DIR | figma DIR [tokens.json or file:KEY]',
  );
