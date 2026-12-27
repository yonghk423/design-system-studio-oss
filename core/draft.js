export function draft(r) {
  const mapped = new Map(
    Object.entries(r.tokens)
      .filter(([, v]) => v)
      .map(([key, v]) => [v, key]),
  );
  const counts = new Map();
  for (const { kind, value } of r.issues)
    if (kind === "literal") counts.set(value, (counts.get(value) || 0) + 1);
  const colors = {};
  for (const [value, count] of [...counts.entries()].sort(
    (a, b) => b[1] - a[1],
  )) {
    if (mapped.has(value)) continue;
    const components = value
      .slice(1)
      .match(/../g)
      .map((v) => parseInt(v, 16) / 255);
    colors["sample-" + value.slice(1).toLowerCase()] = {
      $type: "color",
      $value: { colorSpace: "srgb", components, alpha: 1, hex: value },
      $description: count + " literal usages. Verify the role before adoption.",
    };
  }
  return { color: colors };
}
