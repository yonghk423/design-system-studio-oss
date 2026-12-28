import { storyEndpoint, teamZip } from "./team.js";

const form = document.querySelector("form");
const input = document.querySelector("input");
const preview = document.querySelector("output");
const status = document.querySelector("#status");
const base = Uint8Array.from(atob(document.querySelector("#package").textContent.trim()), c => c.charCodeAt(0));

function check() {
  status.textContent = "";
  let url;
  try { url = storyEndpoint(input.value); } catch { /* Keep invalid input out of the archive. */ }
  const error = "Storybook의 HTTPS 기본 주소 또는 /mcp 주소를 입력하세요. 쿼리와 인증 정보는 제외하세요.";
  input.setCustomValidity(url ? "" : error);
  preview.textContent = url || (input.value ? error : "주소를 입력하면 연결할 경로가 표시됩니다.");
  preview.classList.toggle("error", Boolean(input.value && !url));
  for (const button of form.querySelectorAll("button")) button.disabled = !url;
}
input.addEventListener("input", check);
check();

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const kind = event.submitter?.value || "plugin";
  const bytes = teamZip(base, input.value, kind);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([bytes], {type: "application/zip"}));
  a.download = "studio-team-" + kind + ".zip";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  status.textContent = kind === "plugin"
    ? "팀원에게 ZIP을 공유하고 플러그인 가져오기로 설치하세요."
    : "빈 비공개 저장소에 숨김 폴더까지 풀고 설치 가이드를 따라 주세요.";
});
