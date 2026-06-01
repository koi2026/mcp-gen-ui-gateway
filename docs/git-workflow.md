# Git Workflow

이 저장소는 GitHub flow를 기본으로 사용한다. `main`과 `pretotype/genui-demo`만 장기 브랜치로 유지하고, 모든 변경은 기능 단위 브랜치에서 작업한 뒤 PR review를 거쳐 병합한다.

## Long-lived branches

| Branch | 역할 | 기준 |
|--------|------|------|
| `main` | 공개 프로젝트 홈 + future real-gateway 트랙 | README/community files, schema/core/MCP gateway work |
| `pretotype/genui-demo` | 완료된 Stage 0 회귀 기준선 + 0.5/0.6 pretotype-family 진화 | fixed Artifacts, korean-law GenUI renderer, federation experiments |

그 외 브랜치는 PR 작업용 임시 브랜치다. squash-merge 후 원격 브랜치를 삭제해 GitHub branch 목록이 제품 구조처럼 보이지 않게 유지한다.

## Branch

브랜치는 변경 목적을 앞에 붙이고, 올바른 장기 브랜치에서 시작한다.

- `feat/...`: 새 기능
- `fix/...`: 버그 수정
- `docs/...`: 문서 수정
- `chore/...`: 관리 작업, 설정, 빌드 보조 작업

예시:

```text
feat/gov24-genui-renderer
fix/mobile-guide-overflow
docs/git-workflow
chore/license-metadata
```

## Commit

커밋은 atomic commit을 원칙으로 한다.

- 한 커밋은 한 가지 일만 담는다.
- 가능하면 5-50줄 수준의 작은 변경으로 유지한다.
- 제목 한 줄만 보고 변경 의도를 이해할 수 있어야 한다.
- 제목과 본문 사이에는 빈 줄을 둔다.
- 본문에는 왜 바꿨는지, 어떻게 확인했는지, 관련 이슈를 적는다.
- 관련 이슈를 닫아야 하면 본문에 `Closes #123` 형식을 사용한다.

Conventional Commits를 사용한다.

```text
feat: add service result GenUI block
fix: prevent life guide overflow on mobile
docs: document GitHub flow
chore: update build metadata
```

본문 예시:

```text
feat: add service result GenUI block

Render Government24-style service result cards from generated UI data.
Verified with demo-ui typecheck, test, build, and mobile Playwright overflow check.
```

## Command Flow

일반 작업 흐름:

```bash
git switch -c feat/example-work
git add <changed-files>
git commit -m "feat: describe one change"
git push origin feat/example-work
```

이미 작업 브랜치가 있으면 `git switch <branch>`로 전환한 뒤 이어서 작업한다. 기준 브랜치 변경사항이 필요하면 작업 브랜치에 최신 기준 브랜치를 반영한 뒤 충돌 여부를 확인한다.

## Pull Request

PR은 review하기 쉬운 작은 크기로 유지한다.

- 실제 diff에 있는 내용만 설명한다.
- breaking change가 있으면 PR을 멈추고 별도 논의한다.
- README만 바꾸더라도 별도 브랜치에서 `add -> commit -> push -> PR` 흐름을 따른다.
- PR description에는 변경 내용, 확인 방법, 남은 리스크를 적는다.
- feedback은 GitHub review 기능으로 묶어서 남기는 것을 권장한다.

병합 전략:

- `Squash and merge`: 기본 권장. 여러 커밋을 하나로 합쳐 main에 반영한다.
- `Rebase and merge`: 작은 커밋 각각이 의미 있을 때 사용한다.
- `Create a merge commit`: feature 단위 분기 흔적을 보존해야 할 때만 사용한다.

## Branch retirement

> 정식 기준(SoT)은 [docs/branch-retirement-policy.md](branch-retirement-policy.md)이며, 이를 집행하는 자동화는 [`.github/workflows/branch-retirement-assistant.yml`](../.github/workflows/branch-retirement-assistant.yml)에 있다. 아래는 한국어 요약으로, 충돌 시 정책 문서가 우선한다.

PR이 squash-merge되면 그 브랜치의 목적은 끝난다.

- GitHub의 "Delete branch" 버튼 또는 `git push origin --delete <branch>`로 원격 PR 브랜치를 삭제한다.
- 로컬에서는 `git fetch --prune` 후 `git branch -d <branch>`로 정리한다.
- 예외는 `main`, `pretotype/genui-demo`, 그리고 명시적으로 문서화된 release/support 브랜치뿐이다.

### Bot 기준

레포 봇이나 GitHub Action이 브랜치 정리를 돕는다면 아래 조건을 모두 만족할 때만 삭제 후보로 판단한다.

**자동 삭제 가능**

- PR 상태가 `merged` 이고 squash/rebase/merge commit이 기준 브랜치에 존재한다.
- PR head branch가 이 저장소 안의 브랜치다. Fork의 contributor branch는 건드리지 않는다.
- head branch가 `main`, `pretotype/genui-demo`, `release/*`, `support/*` 가 아니다.
- 같은 head branch를 사용하는 열린 PR이 없다.
- 다른 열린 PR의 base branch로 쓰이고 있지 않다. stacked PR 중간 브랜치는 삭제하지 않는다.
- PR에 `keep-branch` 또는 `do-not-delete-branch` 라벨이 없다.

**사람 확인 필요**

- PR이 닫혔지만 merge되지 않았다.
- 브랜치 diff가 현재 기준 브랜치보다 오래된 파일 삭제를 크게 포함한다.
- 로드맵/ADR/릴리스 후보처럼 제품 방향을 바꿀 수 있는 문서 브랜치다.
- 봇이 "삭제해도 안전"과 "아직 기준 브랜치에 없는 고유 변경"을 구분하지 못한다.

봇은 삭제 전에 PR에 한 줄 근거를 남긴다: `merged into <base>, no open stacked PRs, no keep label, branch is temporary`.
이 저장소의 기본값은 **merge된 임시 PR 브랜치는 닫고, 판단 애매한 브랜치는 label/comment로 사람에게 넘기는 것**이다.

## Linked issue follow-up

Merged PRs that reference issues with `Refs #N` do not close those issues automatically. Use the [linked issue follow-up policy](linked-issue-follow-up-policy.md) as the source of truth for the assistant that comments on, and optionally closes, referenced issues after PR merge.

## Local Hygiene

- 생성된 임시 스크린샷은 확인 후 삭제한다.
- Playwright, build output, local artifact 등 PR과 무관한 파일은 commit하지 않는다.
- AI 도움을 받을 때는 실제 변경에 없는 내용을 PR/commit 설명에 쓰지 않는다.
