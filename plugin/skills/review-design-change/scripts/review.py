"""Review a proposed CSS variable change without loading a browser or project code."""
import argparse
import json
import re
from pathlib import Path

HEX = re.compile(r"#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?")
VAR = re.compile(r"var\(\s*(--[\w-]+)\s*\)")
REF = re.compile(r"var\(\s*(--[\w-]+)")
RULE = re.compile(r"([^{}]+)\{([^{}]*)\}")


def light(value):
    digits = value[1:]
    if len(digits) == 3:
        digits = "".join(c * 2 for c in digits)
    rgb = [int(digits[i:i+2], 16)/255 for i in (0, 2, 4)]
    return sum(w * (v/12.92 if v <= 0.04045 else ((v+0.055)/1.055)**2.4)
               for w, v in zip((0.2126, 0.7152, 0.0722), rgb))


def contrast(a, b):
    lo, hi = sorted((light(a), light(b)))
    return (hi+0.05)/(lo+0.05)


def parse(files):
    definitions, locations, rules = {}, {}, []
    for path in files:
        if path.suffix.lower() != ".css" or not path.is_file() or path.stat().st_size > 2_000_000:
            raise ValueError(f"Expected a CSS file up to 2 MB: {path.name}")
        css = path.read_text(encoding="utf-8-sig")
        css = re.sub(r"/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m[0]), css, flags=re.S)
        if re.search(r"""[@"'\\]|url\s*\(|!\s*important""", css, re.I):
            raise ValueError("Isolate flat CSS without at-rules, strings, URLs, escapes or !important.")
        cursor = 0
        for match in RULE.finditer(css):
            if css[cursor:match.start()].strip():
                raise ValueError("Nested or malformed CSS. Supply flat rules only.")
            cursor = match.end()
            selector = match[1].strip()
            if not selector:
                raise ValueError("Empty selector.")
            properties = {}
            for decl in re.finditer(r"[^;]+", match[2]):
                raw = decl[0].strip()
                if not raw:
                    continue
                prop, sep, value = raw.partition(":")
                prop, value = prop.strip(), value.strip()
                pos = match.start(2) + decl.start() + len(decl[0]) - len(decl[0].lstrip())
                source = f"{path.name}:{css.count(chr(10), 0, pos)+1}"
                if not sep or not prop or not value:
                    raise ValueError(f"Incomplete declaration at {source}")
                if prop.startswith("--"):
                    if selector != ":root" or prop in definitions:
                        raise ValueError(f"Supply one global definition per variable, one theme at a time ({source}).")
                    definitions[prop], locations[prop] = value, source
                else:
                    prop = prop.lower()
                    if prop in properties:
                        raise ValueError(f"Resolve repeated declarations first ({source}).")
                    properties[prop] = (value, source)
            if properties:
                rules.append((selector, properties))
        if css[cursor:].strip():
            raise ValueError("Unparsed CSS. Supply flat rules only.")
    return definitions, locations, rules


def resolve(expr, definitions):
    seen = set()
    while VAR.fullmatch(expr):
        key = VAR.fullmatch(expr)[1]
        if key in seen or key not in definitions:
            return None
        seen.add(key)
        expr = definitions[key]
    return expr.upper() if HEX.fullmatch(expr) else None


def review(files, key, to):
    defs, locs, rules = parse(files)
    if key not in defs or not re.fullmatch(r"--[\w-]+", key) or not HEX.fullmatch(to):
        raise ValueError("Choose a declared --token and a new #RGB or #RRGGBB color.")
    after = {**defs, key: to}
    paths = {key: [key]}
    queue = [key]
    reverse = {}
    for alias, expr in defs.items():
        for parent in REF.findall(expr):
            reverse.setdefault(parent, []).append(alias)
    for current in queue:
        for alias in reverse.get(current, []):
            if alias not in paths:
                paths[alias] = paths[current] + [alias]
                queue.append(alias)
    hits = []
    for selector, props in rules:
        uses = [{"property": prop, "source": src, "path": paths[var]}
                for prop, (expr, src) in props.items()
                for var in dict.fromkeys(REF.findall(expr)) if var in paths]
        if not uses:
            continue
        hit = dict(selector=selector, uses=uses)
        hits.append(hit)
        bg = "background-color" if "background-color" in props else "background"
        if not any(use["property"] in ("color", "background", "background-color") for use in uses):
            hit["status"] = "inspect_other_usage"
            continue
        if ("color" not in props or bg not in props or
                {"background", "background-color"} <= props.keys() or
                set(props) & {"opacity", "filter", "background-image", "mix-blend-mode"}):
            hit["status"] = "inspect_in_browser"
            continue
        pairs = [[resolve(props[p][0], d) for p in ("color", bg)] for d in (defs, after)]
        if any(None in pair for pair in pairs):
            hit["status"] = "inspect_in_browser"
            continue
        old, new = [contrast(*pair) for pair in pairs]
        hit.update(before_pair=pairs[0], after_pair=pairs[1],
                   before_ratio=round(old, 4), after_ratio=round(new, 4))
        hit["status"] = ("new_risk" if old >= 4.5 else "existing_risk") if new < 4.5 else (
            "improved_to_target" if old < 4.5 else "within_target")
    return {"token": key, "definition": locs[key], "before": resolve(defs[key], defs), "after": to.upper(),
            "basis": "Static declarations in supplied rules only. Ordinary text target 4.5. Verify in browser.",
            "rules_scanned": len(rules), "results": hits}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--token", required=True, help="Use --token=--brand")
    parser.add_argument("--to", required=True, help="Proposed opaque hex")
    parser.add_argument("files", type=Path, nargs="+")
    args = parser.parse_args()
    try:
        print(json.dumps(review(args.files, args.token, args.to), indent=2, ensure_ascii=False))
    except (OSError, ValueError) as error:
        parser.error(str(error))
