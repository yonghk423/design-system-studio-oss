import { load } from "./files.js";
import { pr } from "../core/review.js";
import { appendFileSync } from "node:fs";
const [base, head] = process.argv.slice(2);
const body = pr(load(base), load(head));
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, body + "\n");
console.log(body);
async function comment() {
  if (
    process.env.GITHUB_TOKEN &&
    process.env.GITHUB_REPOSITORY &&
    /^\d+$/.test(process.env.PR_NUMBER)
  ) {
    const url =
      "https://api.github.com/repos/" +
      process.env.GITHUB_REPOSITORY +
      "/issues/";
    const api = async (path, method = "GET") => {
      const r = await fetch(url + path, {
        method,
        headers: {
          Authorization: "Bearer " + process.env.GITHUB_TOKEN,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
        },
        body: method === "GET" ? undefined : JSON.stringify({ body }),
      });
      if (!r.ok) throw Error("GitHub " + r.status);
      return r.json();
    };
    const path = process.env.PR_NUMBER + "/comments";
    let previous;
    for (let page = 1; page <= 20; page++) {
      const list = await api(path + "?per_page=100&page=" + page);
      previous = list.find(
        (x) =>
          x.user.login === "github-actions[bot]" &&
          x.body?.startsWith("<!-- design-system-review -->"),
      );
      if (previous || list.length < 100) break;
    }
    if (previous) await api("comments/" + previous.id, "PATCH");
    else await api(path, "POST");
  }
}
comment().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
