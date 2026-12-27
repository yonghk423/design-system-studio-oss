import { hex, refs, contrast, resolve } from "./colors.js";
export function impact(r, key, next) {
  const to = hex(next);
  if (!Object.hasOwn(r.tokens, key) || !to)
    throw Error("Unknown token or invalid hex");
  const after = { ...r.defs, [key]: to },
    related = new Set([key]);
  const aliases = new Map();
  for (const [k, v] of Object.entries(r.defs))
    for (const ref of refs(v)) {
      if (!aliases.has(ref)) aliases.set(ref, []);
      aliases.get(ref).push(k);
    }
  for (const ref of related)
    for (const alias of aliases.get(ref) ?? []) related.add(alias);
  const direct = r.uses.filter((u) => related.has(u.key));
  const paths = new Map(direct.map((u) => [u.file, [u.file]]));
  const incoming = new Map();
  for (const e of r.edges) {
    if (!incoming.has(e.to)) incoming.set(e.to, []);
    incoming.get(e.to).push(e.from);
  }
  for (const [f, path] of paths)
    for (const from of incoming.get(f) ?? [])
      if (!paths.has(from)) paths.set(from, [...path, from]);
  const checks = r.pairs
    .filter((p) => refs(p.fg + " " + p.bg).some((v) => related.has(v)))
    .map((p) => {
      const before = contrast(resolve(p.fg, r.defs), resolve(p.bg, r.defs));
      const now = contrast(resolve(p.fg, after), resolve(p.bg, after));
      return {
        ...p,
        before,
        now,
        text: resolve(p.fg, after),
        background: resolve(p.bg, after),
        status:
          now == null
            ? "unknown"
            : now < 4.5
              ? before == null
                ? "risk"
                : before < 4.5
                  ? "existing"
                  : "new"
              : before != null && before < 4.5
                ? "fixed"
                : "pass",
      };
    });
  return {
    key,
    to,
    from: r.tokens[key],
    related: [...related],
    direct,
    paths: [...paths.values()],
    checks,
  };
}
