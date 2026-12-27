import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { scan, impact } from "../core/scan.js";
import { contrast, compareFigma } from "../core/colors.js";
const color = z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6})$/i);
export function server(getLocal) {
  const m = new McpServer({
    name: "design-system-review",
    title: "Design System Studio",
    version: "0.2.1",
  });
  const snippets = getLocal
    ? {}
    : {
        files: z
          .array(
            z.object({
              path: z.string().min(1).max(180),
              content: z.string().max(24000),
            }),
          )
          .min(1)
          .max(12)
          .describe(
            "Only explicitly shared CSS, TSX or tokens.json snippets. No credentials or confidential data.",
          ),
      };
  const read = (x) =>
    getLocal
      ? getLocal()
      : scan(Object.fromEntries(x.files.map((f) => [f.path, f.content])));
  const register = (name, description, inputSchema, run) =>
    m.registerTool(
      name,
      {
        description,
        inputSchema,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) => {
        const data = run(args);
        const str = JSON.stringify(data);
        return {
          content: [
            {
              type: "text",
              text:
                str.length > 90000
                  ? JSON.stringify({
                      warning: "Result is large. Narrow the input or query.",
                      sample: str.slice(0, 12000),
                    })
                  : str,
            },
          ],
        };
      },
    );
  register(
    "review_system",
    "Review static color use and source evidence. Results are candidates, not runtime measurements.",
    snippets,
    (a) => {
      const r = read(a);
      return {
        files: r.files,
        components: r.components.length,
        tokens: r.tokens,
        tokenReferencePercent: r.tokenRate,
        issues: r.issues.slice(0, 35),
        warnings: r.warnings.slice(0, 12),
      };
    },
  );
  register(
    "find_components",
    "Find exported React component and story candidates by name.",
    { ...snippets, query: z.string().max(80) },
    (a) => {
      const r = read(a);
      return {
        results: r.components
          .filter((c) => c.name.toLowerCase().includes(a.query.toLowerCase()))
          .slice(0, 50)
          .map((c) => ({
            ...c,
            stories: r.edges
              .filter((e) => e.to === c.file && e.from.includes(".stories."))
              .map((e) => e.from),
          })),
      };
    },
  );
  register(
    "trace_color",
    "Trace a CSS variable through aliases and imports, then simulate a proposed opaque color. No files change.",
    { ...snippets, token: z.string().max(120), proposed: color },
    (a) => impact(read(a), a.token, a.proposed),
  );
  register(
    "check_contrast",
    "Calculate the contrast of two solid sRGB colors for ordinary text.",
    { foreground: color, background: color },
    (a) => {
      const ratio = contrast(a.foreground, a.background);
      return { ratio, meets45: ratio >= 4.5 };
    },
  );
  register(
    "compare_variables",
    "Compare exported Figma local color variables or design token JSON to the code. Provide sanitized JSON text.",
    { ...snippets, variables: z.string().max(50000) },
    (a) => ({
      rows: compareFigma(read(a), JSON.parse(a.variables)).slice(0, 100),
    }),
  );
  return m;
}
