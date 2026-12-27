import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { validPath, scan } from "../core/scan.js";
export function readSources(root) {
  const out = Object.create(null);
  let bytes = 0,
    count = 0;
  function walk(dir) {
    for (const ent of readdirSync(join(root, dir), { withFileTypes: true })) {
      const file = dir + ent.name;
      if (ent.isSymbolicLink()) continue;
      if (ent.isDirectory()) {
        if (validPath(file + "/check.tsx")) walk(file + "/");
      } else if (ent.isFile() && validPath(file)) {
        const path = join(root, file),
          size = statSync(path).size;
        if (size > 1500000 || (bytes += size) > 24000000 || ++count > 2500)
          throw Error(
            "Analysis limit reached. Select a smaller source folder: " + file,
          );
        out[file] = readFileSync(path, "utf8");
      }
    }
  }
  walk("");
  return out;
}
export const load = (root) => scan(readSources(root));
