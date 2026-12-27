import { diff } from "./scan.js";
export const safe = (s) =>
  String(s)
    .replace(/[^\p{Letter}\p{Number} /.,:()#_+=%-]/gu, "")
    .slice(0, 140);
export function pr(before, r) {
  const { changes, added } = diff(before, r);
  return [
    "<!-- design-system-review -->",
    "## Design System Studio",
    "**" +
      added.length +
      " new findings** · " +
      changes.length +
      " changed tokens · " +
      r.components.length +
      " component candidates",
    "",
    "### Changes",
    ...changes
      .slice(0, 12)
      .map(
        (c) =>
          "- " +
          safe(c.key) +
          " · " +
          (c.from || "unresolved") +
          " → " +
          (c.to || "removed or unresolved") +
          " · " +
          c.candidates +
          " candidate files",
      ),
    ...(!changes.length ? ["No resolved color changes."] : []),
    "",
    "### Inspect",
    ...added
      .slice(0, 25)
      .map(
        (i) =>
          "- **" +
          i.kind +
          "** · " +
          safe(i.file) +
          ":" +
          i.line +
          " · " +
          safe(i.value),
      ),
    ...(!added.length ? ["No new static findings."] : []),
    "",
    "Static review · " +
      r.files +
      " files, " +
      r.warnings.length +
      " warnings. Verify computed styles and dynamic states in a browser. Lists are limited to 12 changes and 25 findings.",
  ].join("\n");
}
