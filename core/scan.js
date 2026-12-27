import { parse } from "@babel/parser";
import postcss from "postcss";
import { hex, parseTokens, resolve, refs, contrast } from "./colors.js";
import { validPath } from "./filter.js";
export { validPath };
const literal = /#(?:[0-9a-f]{6}|[0-9a-f]{3})(?![\da-f])/gi;
const unique = (a) => [...new Set(a)];
function link(file, spec, files) {
  const roots = spec.startsWith(".")
    ? [file.split("/").slice(0, -1).join("/") + "/" + spec]
    : spec.startsWith("@/") || spec.startsWith("~/")
      ? ["src/" + spec.slice(2), spec.slice(2)]
      : [];
  for (const root of roots) {
    const parts = [];
    for (const p of root.split("/"))
      if (p === "..") parts.pop();
      else if (p !== "." && p) parts.push(p);
    const name = parts.join("/");
    for (const ext of [
      "",
      ".tsx",
      ".ts",
      ".jsx",
      ".js",
      ".css",
      "/index.tsx",
      "/index.ts",
      "/index.js",
      "/index.jsx",
    ])
      if (files.has(name + ext)) return name + ext;
  }
}
function walk(ast, fn) {
  const stack = [ast];
  while (stack.length) {
    const n = stack.pop();
    if (!n?.type) continue;
    fn(n);
    for (const v of Object.values(n))
      if (Array.isArray(v)) {
        for (const x of v) if (x?.type) stack.push(x);
      } else if (v?.type) stack.push(v);
  }
}
export function scan(sources) {
  const entries = Object.entries(sources)
    .filter(([name, s]) => validPath(name) && typeof s === "string")
    .sort(([a], [b]) => a.localeCompare(b));
  const files = new Set(entries.map(([k]) => k));
  const defs = Object.create(null),
    tokens = Object.create(null),
    origins = Object.create(null);
  const edges = [],
    uses = [],
    pairs = [],
    warnings = [],
    issues = [],
    components = [],
    utilities = new Map(),
    conflicts = new Set();
  const issue = (kind, file, line, value) =>
    issues.push({ kind, file, line, value });
  const add = (key, value, file, line) => {
    if (Object.hasOwn(defs, key) && defs[key] !== value) {
      conflicts.add(key);
      return;
    }
    defs[key] = value;
    origins[key] = { file, line };
  };
  function inspect(value, file, line, label, prop) {
    for (const key of unique(refs(value)))
      uses.push({ key, file, line, label, prop });
    for (const m of value.replace(/url\([^)]*\)/g, "").matchAll(literal))
      issue("literal", file, line, hex(m[0]));
  }
  function pair(map, file, line, label) {
    const fg = map.color,
      bg = map.backgroundColor || map["background-color"] || map.background;
    if (
      fg &&
      bg &&
      !map.opacity &&
      !map.filter &&
      !map["background-image"] &&
      !map.backgroundImage &&
      !(map.background && (map.backgroundColor || map["background-color"]))
    )
      pairs.push({ fg, bg, file, line, label });
  }
  for (const [file, code] of entries)
    try {
      if (file.endsWith(".json")) {
        for (const [k, v] of Object.entries(parseTokens(JSON.parse(code))))
          add(k, v, file, 1);
        continue;
      }
      if (!file.endsWith(".css")) continue;
      const sheet = postcss.parse(code, { from: undefined });
      sheet.walk((node) => {
        const theme =
          (node.type === "atrule" && node.name === "theme") ||
          (node.type === "rule" &&
            node.selector === ":root" &&
            node.parent.type === "root");
        const utility = node.type === "atrule" && node.name === "utility";
        if (node.type !== "rule" && !theme && !utility) return;
        const label = node.selector ?? node.params;
        const props = Object.create(null);
        let repeated = false;
        for (const d of node.nodes ?? []) {
          if (d.type !== "decl") continue;
          const line = d.source.start.line;
          if (d.prop.startsWith("--")) {
            if (theme) add(d.prop, d.value, file, line);
            else if (!utility)
              warnings.push(file + ":" + line + " · scoped " + d.prop);
            continue;
          }
          if (Object.hasOwn(props, d.prop)) repeated = true;
          props[d.prop] = d.value;
          inspect(d.value, file, line, label, d.prop);
        }
        if (utility) utilities.set(node.params, props);
        if (!repeated) pair(props, file, node.source.start.line, label);
      });
    } catch {
      warnings.push(file + " · invalid CSS/JSON");
    }
  for (const k of conflicts) {
    defs[k] = "";
    warnings.push(k + " · multiple definitions");
  }
  for (const [k, v] of Object.entries(defs))
    if (
      hex(v) ||
      refs(v).length ||
      k.startsWith("--color-") ||
      conflicts.has(k)
    )
      tokens[k] = resolve(v, defs);
  function tw(text, props, file, line, label) {
    for (const part of text.split(/\s+/)) {
      if (utilities.has(part)) {
        for (const [prop, v] of Object.entries(utilities.get(part))) {
          props[prop] = v;
          inspect(v, file, line, label, prop);
        }
        continue;
      }
      const hit = part.match(
        /^(?:[\w-]+:)*(bg|text|border|ring|fill|stroke|outline)-([\w-]+)(?:\/\d+)?$/,
      );
      if (!hit) continue;
      const key = "--color-" + hit[2],
        prop =
          hit[1] === "bg"
            ? "background-color"
            : hit[1] === "text"
              ? "color"
              : hit[1];
      if (!Object.hasOwn(tokens, key) && !["white", "black"].includes(hit[2]))
        continue;
      if (Object.hasOwn(tokens, key))
        uses.push({ file, line, label, key, prop });
      if (!part.includes(":") && !part.includes("/"))
        props[prop] = Object.hasOwn(tokens, key)
          ? "var(" + key + ")"
          : hit[2] === "white"
            ? "#FFFFFF"
            : "#000000";
    }
  }
  for (const [file, code] of entries) {
    if (!/\.[jt]sx?$/.test(file)) continue;
    try {
      const ast = parse(code, {
        sourceType: "unambiguous",
        plugins: ["typescript", "jsx", "decorators-legacy"],
        errorRecovery: true,
      });
      if (ast.errors.length) warnings.push(file + " · parser recovery");
      const imports = new Map(),
        seen = new Set();
      for (const n of ast.program.body) {
        if (
          [
            "ImportDeclaration",
            "ExportNamedDeclaration",
            "ExportAllDeclaration",
          ].includes(n.type) &&
          n.source &&
          n.importKind !== "type"
        ) {
          const dep = link(file, n.source.value, files);
          if (dep) {
            edges.push({ from: file, to: dep });
            for (const x of n.specifiers ?? [])
              if (x.local) imports.set(x.local.name, dep);
          }
        }
        if (n.type.startsWith("Export") && n.declaration) {
          const node = n.declaration;
          for (const decl of node.declarations ?? [node]) {
            const name = decl.id?.name;
            if (
              name &&
              /^[A-Z][a-zA-Z0-9]*$/.test(name) &&
              (/^(?:Class|Function)Declaration$/.test(decl.type) ||
                /FunctionExpression|CallExpression/.test(decl.init?.type ?? ""))
            )
              components.push({ name, file, line: decl.loc.start.line });
          }
        }
      }
      walk(ast, (n) => {
        if (n.type !== "JSXOpeningElement") return;
        const label = n.name.name ?? "JSX",
          line = n.loc.start.line,
          props = Object.create(null);
        if (imports.has(label)) seen.add(label);
        for (const a of n.attributes) {
          const name = a.name?.name;
          if (
            ![
              "className",
              "class",
              "style",
              "color",
              "fill",
              "stroke",
              "bg",
            ].includes(name)
          )
            continue;
          const val = a.value?.expression ?? a.value;
          if (!val) continue;
          if (name === "style" && val.type === "ObjectExpression") {
            for (const p of val.properties) {
              const k = p.key?.name ?? p.key?.value;
              if (k && typeof p.value?.value === "string")
                props[k] = p.value.value;
            }
          }
          walk(val, (x) => {
            const v =
              x.type === "StringLiteral"
                ? x.value
                : x.type === "TemplateElement"
                  ? x.value.raw
                  : null;
            if (v == null) return;
            inspect(v, file, x.loc.start.line, label, name);
            if (/^class/.test(name))
              tw(
                v,
                val === x ? props : Object.create(null),
                file,
                x.loc.start.line,
                label,
              );
          });
        }
        pair(props, file, line, label);
      });
      for (const n of seen)
        if (/\.stories\./.test(file))
          edges.push({ from: file, to: imports.get(n), story: true });
    } catch {
      warnings.push(file + " · invalid JS/TS");
    }
  }
  for (const p of pairs) {
    const ratio = contrast(resolve(p.fg, defs), resolve(p.bg, defs));
    if (ratio != null && ratio < 4.5)
      issue(
        "contrast",
        p.file,
        p.line,
        p.label + " " + ratio.toFixed(2) + ":1",
      );
  }
  const count = uses.filter((u) => tokens[u.key]).length,
    bare = issues.filter((i) => i.kind === "literal").length;
  return {
    files: files.size,
    defs,
    tokens,
    origins,
    uses,
    pairs,
    edges,
    components,
    issues,
    warnings,
    tokenRate: count + bare ? Math.round((count * 100) / (count + bare)) : null,
  };
}
import { impact } from "./impact.js";
export { impact };
export function diff(before, after) {
  const sig = (i) => JSON.stringify([i.kind, i.file, i.value]);
  const counts = new Map();
  for (const i of before.issues)
    counts.set(sig(i), (counts.get(sig(i)) ?? 0) + 1);
  const added = after.issues.filter((i) => {
    const k = sig(i),
      n = counts.get(k) || 0;
    if (n) counts.set(k, n - 1);
    return !n;
  });
  const changes = unique([
    ...Object.keys(after.tokens),
    ...Object.keys(before.tokens),
  ])
    .filter((k) => before.tokens[k] !== after.tokens[k])
    .map((key) => ({
      key,
      from: before.tokens[key],
      to: after.tokens[key],
      candidates: after.tokens[key]
        ? impact(after, key, after.tokens[key]).paths.length
        : 0,
    }));
  return { added, changes };
}
