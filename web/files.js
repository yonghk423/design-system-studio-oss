import { unzipSync, strFromU8 } from "fflate";
import { validPath } from "../core/filter";
const sample = import.meta.glob("../example/src/*", {
  query: "?raw",
  import: "default",
  eager: true,
});
export const example = Object.fromEntries(
  Object.entries(sample).map(([k, v]) => [k.replace("../example/", ""), v]),
);
function filter() {
  let total = 0,
    n = 0;
  return (name, size) => {
    if (!validPath(name)) return false;
    if (size > 1500000 || (total += size) > 24000000 || ++n > 2500)
      throw Error("limit");
    return true;
  };
}
export async function gather(input) {
  const allow = filter(),
    list = Array.from(input);
  if (!list.length) return;
  if (list.length === 1 && /\.zip$/i.test(list[0].name)) {
    if (list[0].size > 32000000) throw Error("limit");
    const raw = unzipSync(new Uint8Array(await list[0].arrayBuffer()), {
      filter: (f) => allow(f.name, f.originalSize),
    });
    const entries = Object.entries(raw);
    const root = entries[0]?.[0].split("/")[0] + "/";
    const strip =
      entries.every(([k]) => k.startsWith(root)) && !root.startsWith("src/");
    return [
      list[0].name,
      Object.fromEntries(
        entries.map(([k, v]) => [
          strip ? k.slice(root.length) : k,
          strFromU8(v),
        ]),
      ),
    ];
  }
  const root = list[0].webkitRelativePath?.split("/")[0];
  const rows = list
    .map((f) => [
      f.webkitRelativePath?.split("/").slice(1).join("/") || f.name,
      f,
    ])
    .filter(([k, f]) => allow(k, f.size));
  return [
    root || list[0].name,
    Object.fromEntries(
      await Promise.all(rows.map(async ([k, f]) => [k, await f.text()])),
    ),
  ];
}
export async function github(input) {
  const repo = input
    .trim()
    .replace(/^https:\/\/github.com\//, "")
    .replace(/\/$/, "");
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || repo.includes(".."))
    throw Error("repo");
  const get = async (u) => {
    const r = await fetch("https://api.github.com/repos/" + repo + u);
    if (!r.ok) throw Error("github");
    return r.json();
  };
  const meta = await get("");
  const commit = await get(
    "/commits/" + encodeURIComponent(meta.default_branch),
  );
  const tree = await get("/git/trees/" + commit.sha + "?recursive=1");
  const allow = filter(),
    entries = tree.tree.filter(
      (f) => f.type === "blob" && f.mode !== "120000" && allow(f.path, f.size),
    );
  if (tree.truncated || entries.length > 500) throw Error("limit");
  const files = Object.create(null);
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (entries.length) {
        const file = entries.pop();
        const r = await fetch(
          "https://raw.githubusercontent.com/" +
            repo +
            "/" +
            commit.sha +
            "/" +
            file.path.split("/").map(encodeURIComponent).join("/"),
        );
        if (!r.ok) throw Error("github");
        files[file.path] = await r.text();
      }
    }),
  );
  return [repo, files];
}
export function download(name, data, type = "application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
