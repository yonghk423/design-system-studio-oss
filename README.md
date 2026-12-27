# Design System Studio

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
