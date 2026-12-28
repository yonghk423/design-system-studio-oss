# Design System Studio

## Team setup

**[회사별 설치 파일 만들기 · Download Studio-Setup.html](https://github.com/yonghk423/design-system-studio-oss/releases/download/v0.3.1/Studio-Setup.html)** · [Release notes](https://github.com/yonghk423/design-system-studio-oss/releases/tag/v0.3.1)

Storybook에서 컴포넌트 상태를 찾고 Chromatic에서 같은 프로젝트와 빌드에 달린 리뷰를 확인합니다. 회사의 Storybook MCP와 Chromatic을 직접 사용합니다. Studio 서버나 회사 소스 코드 업로드가 필요 없습니다. 조회한 정보는 사용하는 AI 클라이언트에 전달됩니다.

1. **관리자 한 명이 준비합니다.** [Storybook MCP 배포 안내](https://www.chromatic.com/docs/storybook-mcp/)에 따라 MCP가 활성화된 Storybook을 준비하세요. 일반 Storybook만 배포하면 조회되지 않습니다. Chromatic을 쓴다면 프로젝트 대시보드 주소 대신 Storybook 브랜치 고정 주소를 복사하세요.
2. **내려받은 HTML을 브라우저로 엽니다.** Storybook 기본 주소 또는 HTTPS `/mcp` 주소를 입력합니다. 서버 접속 없이 이 기기에서 ZIP을 만듭니다. 인증 정보와 토큰은 입력하지 마세요.
3. **한 가지 방법으로 배포합니다.** ZIP을 직접 가져올 수 있는 클라이언트에는 **플러그인 ZIP**을 공유하세요. 팀 전체에는 **사내 마켓플레이스 ZIP**을 풀고 `.agents`, `.github`, `plugins` 폴더와 README를 비공개 GitHub 저장소에 올리세요. ZIP에는 팀의 주소가 들어 있으므로 공개하지 마세요. [팀원용 설치 안내](cli/marketplace/TEAM.md)
4. **각자 로그인합니다.** 본인의 Chromatic 계정으로 읽기 권한만 승인하세요. 비공개 Storybook은 별도 인증이 필요할 수 있습니다. 새 세션에서 “Button의 Storybook 상태 목록과 링크를 보여줘”라고 요청한 뒤, 프로젝트와 빌드를 지정해 “이 버튼의 미해결 댓글을 정리해줘”라고 요청하세요.

**큰 Storybook에서 조회가 느릴 때** “컴포넌트 목록만 먼저 확인하고 Button 문서에서 필요한 상태만 찾아줘”라고 요청하세요. 전체 상태 요청이 시간 초과되면 플러그인은 컴포넌트별로 조회하도록 안내합니다. 접근 권한 오류가 나면 해당 서비스에 로그인하세요.

[ChatGPT 워크스페이스에서 GitHub 가져오기](https://learn.chatgpt.com/docs/enterprise/plugin-management)를 지원하면 관리자가 **Admin → Plugins → Add → Import marketplace**에서 사내 저장소 URL을 입력하고 Path를 비운 뒤 팀에 게시할 수 있습니다. MCP가 포함된 플러그인은 데스크톱 전용으로 표시될 수 있습니다.

### Install from the public GitHub marketplace

The public `studio-workspace` catalog includes a shared review skill and the [Chromatic MCP](https://www.chromatic.com/docs/mcp/). Each organization provides its own Storybook URL. For a single package with both servers, download the offline setup above, paste your published Storybook origin or MCP URL and choose the second button. Extract the marketplace ZIP into a **private** repository and follow the [team guide](cli/marketplace/TEAM.md). Use the first button for a standalone plugin ZIP in compatible clients. Use one edition per profile.

For a direct Codex install, replace the example URL with the team's real MCP endpoint. Skip the third command if Storybook is already connected. Check for existing servers with the same names first.

```sh
codex plugin marketplace add yonghk423/design-system-studio-oss
codex plugin add design-system-studio@studio-workspace
codex mcp add story-docs --url https://storybook.example.com/mcp
codex mcp login chromatic --scopes user:read,account:read,project:read,build:read,storybook:read --oauth-client-registration cimd
codex mcp list
```

GitHub Copilot CLI users with an existing Storybook connection can add the same public plugin.

```sh
copilot plugin marketplace add yonghk423/design-system-studio-oss
copilot plugin install design-system-studio@studio-workspace
copilot plugin list
```

Restart the client and try “Show Button states and summarize open reviews for this project, build and story.” The skill requests read operations only. Chromatic also provides write tools. Limit OAuth scopes and block writes in client policy where possible. Keep review data within approved clients. To try the included fictional example without a login, ask “Review the sample checkout processing state offline.”

The [Codex catalog](.agents/plugins/marketplace.json) and [Copilot catalog](.github/plugin/marketplace.json) point to the same [Agent Plugins package](plugins/design-system-studio). These catalogs are installed by repository URL. To rebuild the offline setup with Node.js 24, run `npm ci --ignore-scripts`, `npm test` and `npm run build:marketplace`. Find the resulting file at `dist/Studio-Setup.html`.

## Earlier file review tools · v0.2.3

The tools below use the original package. They are independent of the team plugin above.

[Public beta](https://design-system-review.vercel.app) · [Connect tools](https://design-system-review.vercel.app/#plugins) · [Walkthrough](https://design-system-review.vercel.app/walkthrough.mp4)

[ChatGPT plugin with MCP](https://design-system-review.vercel.app/design-system-studio-mcp.zip) · [File-only plugin](https://design-system-review.vercel.app/design-system-studio.zip)

The display name is **Design System Studio**. The original package identifier, MCP key and verified host are retained for existing connections.

## 빠른 시작

웹에서 **프로젝트 열기**로 소스 폴더, ZIP, 개별 파일 또는 공개 GitHub 저장소를 엽니다. 색상 토큰을 고르고 제안값을 입력하면 정적 참조와 관련 파일, 글자 명암비 후보가 표시됩니다. 예제 화면만 결제 버튼을 재현합니다. 실제 프로젝트에서는 해당 화면과 Storybook 상태를 별도로 확인하세요.

폴더와 ZIP은 브라우저에서만 읽습니다. 이름과 집계는 로컬 분석 기록에 남습니다. GitHub 열기는 공개 저장소의 기본 브랜치에서 최대 500개 소스 파일을 받습니다. 프로젝트 제한은 대상 파일 2,500개, 파일당 1.5MB, 합계 24MB입니다. 비공개 소스는 외부 MCP로 전송하지 마세요.

## Run locally

Use Node.js 24. Run `npm ci`, `npm test`, `npm run build`, then `npm run preview`. Use `npm run dev` for Vite. The Vercel functions handle remote MCP and optional accounts separately. The beta needs no credentials.

```sh
node cli/index.js scan example
node cli/index.js impact example --color-brand '#ADA2FF'
node cli/index.js figma example example/figma.json
node cli/index.js pr /absolute/base /absolute/head
npm run mcp -- /absolute/path/to/source
```

### Clients

* The file-only ZIP exposes two review skills. The MCP ZIP also connects to the public, stateless endpoint. Where available, import one ZIP from ChatGPT web → Plugins → Add ZIP file. Use the MCP ZIP for an initial developer submission. The service requires no sign-in.
* To use the bundled stdio server, download review-local.zip and unpack it. For Codex use the TOML below. For Claude Desktop merge the JSON entry into the existing mcpServers config. Use real absolute paths. No package installation is needed with the bundle. The client receives tool results.
* For hosted tools use the Streamable HTTP endpoint at https://design-system-review.vercel.app/api/mcp and provide only short authorized snippets. The remote handler accepts up to 12 files, 24,000 characters each, and 80,000 characters for a whole JSON request.

```toml
[mcp_servers.design_system_review]
command = "node"
args = ["/absolute/review-mcp.cjs", "/absolute/your-project"]
```

```json
{"mcpServers":{"design-system-review":{"command":"node","args":["/absolute/review-mcp.cjs","/absolute/your-project"]}}}
```

### GitHub and Figma

Use `node cli/index.js install-ci /path/to/repo` or unpack pr-review.zip into a trusted base branch. Check both paths for collisions and retain the license notice. The workflow runs the base branch scanner on source text, skips symlinks and does not install or execute the target project's dependencies. Same-repository PRs update one bot comment. Forks and Dependabot get a job summary. After changing the scanner rerun `npm run bundle:ci` and commit .github/design-review.cjs.

Import figma-export.zip via Figma Desktop's Development → Import plugin from manifest, then export local color variables. Load the JSON in the Figma tab. The CLI also accepts `node cli/index.js figma example file:FILE_KEY` using FIGMA_TOKEN with Variables API access. Figma compares by normalized name and reports each mode against the CSS default. The exported JSON path works independently of REST permissions.

### Scope

Supported evidence includes plain CSS variables, Tailwind theme colors, simple aliases, static utility classes, inline JSX styles and exported React component candidates. Literal HEX uses, text pair checks and reference counts are heuristics. Dynamic CSS, nested themes, cascade, component variants, custom resolvers, runtime rendering, opacity and gradients can alter results. Imported modules show possible usage. Starter token exports are proposals. Verify the rendered product before releasing changes.

### Release

Vercel deploys the public app. The [GitHub release](https://github.com/yonghk423/design-system-studio-oss/releases/tag/v0.2.3) includes installable ZIPs for the plugin, local MCP server, Figma exporter, and PR checks. Each build produces two plugin ZIPs, a local MCP archive, Figma exporter and CI package. Review metadata comes from integrations/cases.js. The walkthrough demonstrates actual MCP calls and labels negative examples as expected behavior. OpenAI portal approval and publication are separate steps.

The public beta keeps account features off. Leave optional credentials unset. Tests use a mock provider. No payment processor or customer data is needed.

## License

The project is available under the [MIT License](LICENSE). Keep the included third-party notices when redistributing bundles.
