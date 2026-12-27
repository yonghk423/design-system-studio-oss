async function run() {
  const vars = await figma.variables.getLocalVariablesAsync("COLOR");
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const data = { meta: { variables: {}, variableCollections: {} } };
  for (const v of vars)
    data.meta.variables[v.id] = {
      name: v.name,
      resolvedType: v.resolvedType,
      variableCollectionId: v.variableCollectionId,
      valuesByMode: v.valuesByMode,
    };
  for (const c of cols)
    data.meta.variableCollections[c.id] = {
      defaultModeId: c.defaultModeId,
      modes: c.modes,
    };
  figma.showUI(__html__, { width: 380, height: 235 });
  figma.ui.onmessage = (msg) => {
    if (msg === "export") figma.ui.postMessage(data);
    if (msg === "close") figma.closePlugin();
  };
}
run().catch(() =>
  figma.closePlugin(
    "Could not read local color variables. Check your file permissions.",
  ),
);
