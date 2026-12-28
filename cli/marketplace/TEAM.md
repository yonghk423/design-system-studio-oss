# Design System Studio · Team

이 폴더에는 회사의 Storybook 주소가 들어 있습니다. 비공개 저장소에서만 공유하세요. GitHub에 올릴 때 `.agents`와 `.github`도 포함해야 합니다. 팀원은 각자 Chromatic에 로그인합니다. 프로젝트 토큰이나 다른 사람의 인증 정보를 저장하지 마세요.

Keep this generated marketplace private. Use a clean directory or a private GitHub repository, including both hidden folders. Replace ORG/REPO with its repository name. For a local install, pass the absolute path of this folder instead of ORG/REPO. Choose one client and one edition per profile. Disable other Studio connections with the same server names first.

## Codex

```sh
codex plugin marketplace add ORG/REPO
codex plugin add design-system-studio@studio-team
codex mcp list
codex mcp login chromatic --scopes user:read,account:read,project:read,build:read,storybook:read --oauth-client-registration cimd
```

## GitHub Copilot CLI

```sh
copilot plugin marketplace add ORG/REPO
copilot plugin install design-system-studio@studio-team
copilot plugin list
```

## ChatGPT workspace

Where supported, a workspace admin can import the private repository from Plugins → Add → Import marketplace and publish it to the team. Leave Path blank. MCP packages may be Desktop only.

## Verify

Restart the client or start a fresh session. Confirm the Storybook URL in `plugins/design-system-studio/mcp.json` belongs to your company. Each member needs their own permissions. For a private Storybook, sign in separately if prompted. Request read scopes only and decline write permissions. The upstream service can expose write tools. Restrict them in your client where supported.

Try “Button의 Storybook 상태 목록을 보여줘.” Then specify a project, build and story for a Chromatic discussion summary. An empty result and missing access are different. Keep review data inside approved tools. To change the endpoint, regenerate the package, review it and reinstall in a fresh profile.

[Project and updates](https://github.com/yonghk423/design-system-studio-oss)
