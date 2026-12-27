import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { server } from "../integrations/mcp.js";
export default async function handle(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }
  if (
    req.headers.origin &&
    ![
      "https://chatgpt.com",
      "https://platform.openai.com",
      process.env.APP_ORIGIN,
    ].includes(req.headers.origin)
  )
    return res.status(403).end();
  const body = req.body;
  if (!body || Array.isArray(body) || JSON.stringify(body).length > 80000)
    return res.status(400).end();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  const instance = server();
  res.on("close", () => {
    void instance.close();
  });
  await instance.connect(transport);
  await transport.handleRequest(req, res, body);
}
