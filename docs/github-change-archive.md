# GitHub Change Archive

This document records the issue -> PR -> merge-commit trail for changes whose
cause and verification must stay easy to audit after branches are retired.
This archive was introduced by
[#46](https://github.com/koi2026/mcp-gen-ui-gateway/issues/46).

For day-to-day branch, commit, and PR rules, see
[`docs/git-workflow.md`](git-workflow.md). For branch cleanup rules, see
[`docs/branch-retirement-policy.md`](branch-retirement-policy.md).

## When To Add An Entry

Add an entry when a change affects a demo boundary, MCP contract, artifact
delivery behavior, repository workflow, or a public presentation path.

Do not duplicate every small PR here. Use this archive for changes where future
maintainers need the original failure, rejected alternatives, and validation
evidence without reopening old branch history.

## Required Trail

Every archived change should include:

- Issue: original problem, expected behavior, actual behavior, environment.
- PR: implementation summary, related issue, validation, remaining risk.
- Merge commit: final code state on the long-lived branch.
- Decision notes: constraints, rejected alternatives, and follow-up boundary.
- Verification commands: exact local checks that should still work.

## Archived Changes

### 2026-06-02 — Stage 0 Artifact Payload Budget

| Field | Value |
|-------|-------|
| Issue | [#41](https://github.com/koi2026/mcp-gen-ui-gateway/issues/41) |
| PR | [#43](https://github.com/koi2026/mcp-gen-ui-gateway/pull/43) |
| Merge commit | `3df31fc3416954a6f2bce60cde943dcd23a9fdb1` |
| Base branch | `pretotype/genui-demo` |
| Head branch | `fix/embedded-payload-diet` |
| Status | Merged |

#### Problem

`render_pretotype_scenario` and the compatibility alias
`compose_genui_artifact` returned self-contained Stage 0 HTML payloads that
were larger than MCP client tool-result limits. The client rejected the tool
result before Claude could render the HTML as an Artifact.

Observed client failure:

```text
Tool result is too large. Maximum size is 1MB.
```

#### Constraints

- Keep the Stage 0 response contract as `self-contained-html`.
- Keep images inline as data URLs.
- Keep verbatim Artifact handoff semantics.
- Keep `compose-pretotype.ts` behavior unchanged for the fixed Stage 0 route.

#### Rejected Alternatives

| Alternative | Why rejected |
|-------------|--------------|
| Externalize images | Violates the Stage 0 self-contained Artifact contract. |
| Chunked delivery | Breaks the single verbatim HTML handoff semantics. |
| Text fallback | Avoids the payload error but fails the Artifact demo goal. |

#### Implemented Change

- Added `packages/pretotype-server/src/compress-embedded-assets.ts`.
- Added `pnpm --filter pretotype-mcp-gen-ui-gateway compress-assets`.
- Converted embedded JPEG data URLs to inline WebP data URLs.
- Added regression tests for size budget, WebP payload validity, no JPEG
  residue, and compression idempotency.

Affected files:

```text
packages/pretotype-server/assets/embedded/freelancer.html
packages/pretotype-server/assets/embedded/newlywed.html
packages/pretotype-server/assets/embedded/postdoc.html
packages/pretotype-server/package.json
packages/pretotype-server/src/compress-embedded-assets.ts
packages/pretotype-server/src/compress-embedded-assets.test.ts
pnpm-lock.yaml
```

#### Size Evidence

Budget: `<= 921,600 bytes` per embedded HTML file.

| File | Bytes |
|------|------:|
| `packages/pretotype-server/assets/embedded/freelancer.html` | 882,208 |
| `packages/pretotype-server/assets/embedded/newlywed.html` | 819,333 |
| `packages/pretotype-server/assets/embedded/postdoc.html` | 778,028 |

#### Verification

Run from the repository root:

```bash
pnpm install
pnpm --filter pretotype-mcp-gen-ui-gateway typecheck
pnpm --filter pretotype-mcp-gen-ui-gateway test
pnpm --filter pretotype-mcp-gen-ui-gateway build
pnpm --filter pretotype-mcp-gen-ui-gateway compress-assets
wc -c packages/pretotype-server/assets/embedded/*.html
git diff --check
```

Expected local result after the merge:

```text
Test Files  8 passed
Tests       48 passed
```

#### Remaining Risk

The payload-budget fix proves that the MCP server can return smaller
self-contained HTML strings. It does not by itself prove live Claude Desktop
Artifact-pane behavior. Before a presentation, run the local Claude Desktop
MCP setup and verify all three prompts render as HTML Artifacts.

Presentation prompts:

```text
[신혼부부] 대전 유성구로 이사 왔어요. 이사 관련 행정·세무·우리 동네 데이터를 한 곳에서 확인하고 싶어요.
[프리랜서] 대전 유성구로 이사 왔어요. 이사 관련 행정·세무·우리 동네 데이터를 한 곳에서 확인하고 싶어요.
[박사후연구원] 대전 유성구로 이사 왔어요. 이사 관련 행정·세무·우리 동네 데이터를 한 곳에서 확인하고 싶어요.
```

#### Future Maintenance Rule

After editing any embedded Stage 0 HTML image payload, run:

```bash
pnpm --filter pretotype-mcp-gen-ui-gateway compress-assets
pnpm --filter pretotype-mcp-gen-ui-gateway test
wc -c packages/pretotype-server/assets/embedded/*.html
```

Do not merge if any embedded HTML file exceeds `921,600` bytes unless the
Stage 0 Artifact contract is explicitly changed in an issue or ADR.
