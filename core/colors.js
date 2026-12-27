export const refs = (value) =>
  [...String(value).matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]);
export const norm = (s) =>
  s
    .replace(/^--(?:color-)?/, "")
    .replace(/^colors?[./-]/i, "")
    .replace(/[\s./_]+/g, "-")
    .toLowerCase();
export function hex(value) {
  if (
    typeof value !== "string" ||
    !/^#(?:[a-f\d]{6}|[a-f\d]{3})$/i.test(value.trim())
  )
    return null;
  const h = value.trim().slice(1).toUpperCase();
  return "#" + (h.length === 3 ? [...h].map((x) => x + x).join("") : h);
}
export function contrast(a, b) {
  function lum(s) {
    return hex(s)
      .slice(1)
      .match(/../g)
      .map((x) => parseInt(x, 16) / 255)
      .reduce(
        (v, c, i) =>
          v +
          [0.2126, 0.7152, 0.0722][i] *
            (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4),
        0,
      );
  }
  if (!hex(a) || !hex(b)) return null;
  const x = lum(a),
    y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export function rgb(obj) {
  const c = obj?.components ?? [obj?.r, obj?.g, obj?.b];
  if (
    (obj?.alpha ?? obj?.a ?? 1) !== 1 ||
    (obj?.colorSpace && obj.colorSpace !== "srgb") ||
    !Array.isArray(c) ||
    c.length !== 3 ||
    !c.every((x) => typeof x === "number" && x >= 0 && x <= 1)
  )
    return null;
  return (
    "#" +
    c
      .map((x) =>
        Math.round(x * 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
      .toUpperCase()
  );
}
export function resolve(value, defs) {
  const seen = new Set();
  while (typeof value === "string") {
    const key = value.trim().match(/^var\(\s*(--[\w-]+)\s*\)$/)?.[1];
    if (!key) return hex(value);
    if (seen.has(key) || seen.size > 100 || !Object.hasOwn(defs, key))
      return null;
    seen.add(key);
    value = defs[key];
  }
  return null;
}
export function parseTokens(json) {
  const tokens = Object.create(null);
  function visit(node, path, depth) {
    if (depth > 20 || node === null || typeof node !== "object") return;
    if (Object.hasOwn(node, "$value") || Object.hasOwn(node, "value")) {
      const raw = node.$value ?? node.value;
      const val = typeof raw === "object" ? rgb(raw) : hex(raw);
      const alias = typeof raw === "string" && raw.match(/^\{([^}]+)\}$/)?.[1];
      if (val || alias)
        tokens["--" + path.join("-")] =
          val || "var(--" + alias.replaceAll(".", "-") + ")";
      return;
    }
    for (const [name, child] of Object.entries(node))
      if (!name.startsWith("$")) visit(child, [...path, name], depth + 1);
  }
  visit(json, [], 0);
  return tokens;
}
export function compareFigma(report, json) {
  const all = json?.meta?.variables ?? json?.variables;
  const rows = [];
  if (all) {
    const variables = Object.values(all);
    for (const v of variables) {
      if (v.resolvedType !== "COLOR" || v.remote) continue;
      for (const [mode, original] of Object.entries(v.valuesByMode ?? {})) {
        let val = original;
        const seen = new Set();
        while (val?.type === "VARIABLE_ALIAS" && !seen.has(val.id)) {
          seen.add(val.id);
          const ref = all[val.id],
            coll = (json.meta ?? json).variableCollections?.[
              ref?.variableCollectionId
            ];
          val =
            ref?.valuesByMode?.[mode] ??
            ref?.valuesByMode?.[coll?.defaultModeId];
        }
        const coll = (json.meta ?? json).variableCollections?.[
          v.variableCollectionId
        ];
        rows.push({
          name: v.name,
          mode: coll?.modes?.find((m) => m.modeId === mode)?.name ?? mode,
          figma: rgb(val),
        });
      }
    }
  } else {
    const d = parseTokens(json);
    for (const [name, val] of Object.entries(d))
      rows.push({
        name: name.slice(2),
        mode: "Default",
        figma: resolve(val, d),
      });
  }
  const index = new Map();
  for (const key of Object.keys(report.tokens)) {
    const n = norm(key);
    index.set(n, index.has(n) ? null : key);
  }
  return rows.map((row) => {
    const key = index.get(norm(row.name));
    const code = key ? report.tokens[key] : null;
    return {
      ...row,
      key,
      code,
      status:
        key === null
          ? "ambiguous"
          : !key
            ? "missing"
            : !code || !row.figma
              ? "unknown"
              : code === row.figma
                ? "match"
                : "drift",
    };
  });
}
