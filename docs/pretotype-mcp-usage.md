# Pretotype MCP Usage

The pretotype is intentionally simple: a JSON tool call carries the user's fixed staged prompt, and the MCP server selects one checked-in, self-contained HTML artifact by exact tag.

## Repository Shape

```text
apps/demo-ui/public/pretotype/embedded/
  newlywed.html
  freelancer.html
  postdoc.html

apps/demo-ui/public/pretotype/scenarios/
  scenario_newlywed.json
  scenario_freelancer.json
  scenario_postdoc.json

packages/mcp-server/src/
  compose-pretotype.ts
  compose-pretotype.test.ts
  pretotype-server.ts
  index.ts
  pretotype-index.ts
  pretotype-http.ts
```

The scenario JSON files are the visible routing manifest. The embedded HTML files already contain their CSS, JS, and local images. There are no required sibling `assets/`, `shared.css`, or `toggle.js` files in the repo.

## Scenario Manifest

Each JSON file explains the staged prompt, exact tag, selected artifact, surface signature, official handoff domains, and pretotype boundaries.

```json
{
  "id": "freelancer",
  "tag": "[프리랜서]",
  "label": "프리랜서 5월 이사·종합소득세",
  "stagedPrompt": "[프리랜서] 대전 유성구로 이사 왔어요...",
  "routePolicy": "exact-tag-only",
  "artifact": {
    "mode": "self-contained-html",
    "html": "embedded/freelancer.html"
  },
  "assets": [
    {
      "id": "hero-slides",
      "kind": "image",
      "delivery": "inline-data-url",
      "format": "webp",
      "count": 3,
      "note": "HTML img src data URL로 포함; JPEG 원본은 compress-assets로 WebP 재인코딩"
    },
    {
      "id": "font-stack",
      "kind": "font",
      "delivery": "system-font-stack",
      "format": "css-font-family",
      "count": 0,
      "note": "외부 폰트 파일 없이 시스템 한글 폰트 스택 사용"
    }
  ],
  "surface": {
    "headline": "프리랜서 이사와 5월 세금 마감 동시 관리",
    "signature": "종합소득세 일정과 주소 변경 작업을 먼저 보여주는 GenUI Surface",
    "modules": [
      "deadline-timeline",
      "tax-action-panel"
    ]
  },
  "officialHandoffs": [
    {
      "label": "종합소득세 신고",
      "domain": "hometax.go.kr",
      "purpose": "5월 세금 신고 공식 이동"
    }
  ],
  "boundaries": [
    "세무 신고가 완료된 것으로 표현하지 않음",
    "자연어 의미 추론 없이 정확한 태그만 라우팅"
  ]
}
```

## Tool Contract

```json
{
  "utterance": "[프리랜서] 대전 유성구로 이사 왔어요..."
}
```

Supported tag routes:

- `[신혼부부]` -> `scenarios/scenario_newlywed.json` -> `embedded/newlywed.html`
- `[프리랜서]` -> `scenarios/scenario_freelancer.json` -> `embedded/freelancer.html`
- `[박사후연구원]` -> `scenarios/scenario_postdoc.json` -> `embedded/postdoc.html`

`pretotype-mcp-gen-ui-gateway` exposes `render_pretotype_scenario` for the dedicated pretotype server. The full gateway keeps `compose_genui_artifact` as a compatibility path.

`render_pretotype_scenario` returns the prepared HTML as a single text content block so Claude can open that HTML verbatim as an Artifact:

```json
{
  "content": [
    {
      "type": "text",
      "text": "<!DOCTYPE html>..."
    }
  ],
  "structuredContent": {
    "status": "ok",
    "artifact": {
      "mode": "self-contained-html",
      "uri": "ui://pretotype/stage0/newlywed.html"
    },
    "expectedRender": "prepared-html-artifact"
  }
}
```

Claude Desktop does not currently surface MCP `EmbeddedResource` blocks as user-visible artifacts; see [anthropics/claude-ai-mcp#287](https://github.com/anthropics/claude-ai-mcp/issues/287).

Missing, unsupported, or ambiguous tags return a short disclosure and do not fabricate a scenario. For the pretotype, the LLM should not infer from the rest of the prompt: the tag is the route.

The returned HTML should not require sibling assets. Images, CSS, and runtime JS are inline; official portal URLs remain only as outbound handoff links.


## Payload Budget

The Stage 0 tool response is a single text block, so each embedded HTML file must stay within the maintained **921,600 byte** budget. This leaves headroom below clients that reject tool results around 1 MB while preserving the self-contained Artifact contract.

Use [Pretotype Embedded HTML Compression Policy](pretotype-embedded-compression.md) as the source of truth for the generalizable algorithm. The official compressor:

- extracts only inline JPEG data URLs
- searches the highest shared WebP quality `Q` in `[62, 90]` that keeps the whole HTML under budget
- uses downscale only as a last-resort safety net
- skips existing WebP payloads to keep reruns idempotent
- hard-fails instead of externalizing images or chunking HTML

Current compressed sizes:

| Artifact | Bytes |
| --- | ---: |
| `embedded/freelancer.html` | 882,208 |
| `embedded/newlywed.html` | 819,333 |
| `embedded/postdoc.html` | 778,028 |

Run the official compressor after changing embedded HTML or image data URLs:

```bash
pnpm --filter pretotype-mcp-gen-ui-gateway compress-assets
pnpm --filter pretotype-mcp-gen-ui-gateway test
```

For a new HTML artifact that follows the same self-contained JPEG-data-URL shape:

```bash
pnpm --filter pretotype-mcp-gen-ui-gateway compress-assets -- path/to/artifact.html
```

Do not externalize images or chunk the response unless the Stage 0 Artifact contract is explicitly changed.

## Run

```bash
pnpm pretotype:mcp
```

That starts the `stdio` MCP entrypoint for local Desktop config.

For Claude custom connector demos, start the Streamable HTTP entrypoint:

```bash
MCP_HTTP_HOST=127.0.0.1 MCP_HTTP_PORT=8787 pnpm pretotype:http
```

Then expose `/mcp` through an HTTPS origin and enter this in the connector dialog:

```text
Name: pretotype-mcp-gen-ui-gateway
Remote MCP server URL: https://YOUR-DOMAIN.example/mcp
```

Host prompt rule: call `render_pretotype_scenario`, then open the returned self-contained HTML text verbatim as an HTML Artifact. Do not summarize, rewrite, regenerate, or rebuild it.

## Verify

```bash
pnpm --filter pretotype-mcp-gen-ui-gateway typecheck
pnpm --filter pretotype-mcp-gen-ui-gateway test
pnpm --filter @mcp-gen-ui-gateway/demo-ui build
```
