import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { resolve } from "node:path";
import { load } from "./files.js";
import { server } from "../integrations/mcp.js";
const root = process.argv[2];
if (!root)
  throw Error(
    "Pass an explicit project directory, e.g. npm run mcp -- ./example",
  );
const dir = resolve(root);
server(() => load(dir))
  .connect(new StdioServerTransport())
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
