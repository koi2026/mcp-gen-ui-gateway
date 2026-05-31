---
name: merge-governance
description: >
  KOI 레포의 PR 머지를 오픈소스 규칙에 맞게 실행하는 스킬.
  "머지 진행", "PR 머지", "머지 순서", "스택 PR", "머지해줘",
  "머지 보류", "재머지", "머지 전에 점검", "스쿼시 머지", "PR 정리"
  등 머지 실행·순서 결정·사전 점검 작업이 있으면 반드시 이 스킬을 사용할 것.
  GitHub 상태 관리(이슈·라벨·링크)만 필요한 경우는 github-management 스킬을 사용한다.
---

# Merge Governance — KOI

## 핵심 원칙

머지는 단순한 버튼 클릭이 아니다. 각 PR이 오픈소스 기여 기준을 충족하는지 확인하고, 올바른 순서로 실행하며, git 이력이 클린하게 유지되도록 보장한다.

---

## Step 0: 거버넌스 인프라 선결 점검

**모든 머지 시작 전** 활성 PR의 base 브랜치에 `.github/` 거버넌스 파일이 있는지 확인한다.

```bash
git ls-tree -r --name-only origin/<base-branch> | grep -E '\.github/|CONTRIBUTING'
```

**왜 중요한가:** GitHub Actions의 `pull_request` 이벤트는 *타깃 브랜치*의 워크플로우를 사용한다. `.github/workflows/ci.yml`이 없으면 CI가 실행되지 않고, `assign-reviewers.yml`이 없으면 리뷰어가 자동 배정되지 않는다. default 브랜치(`main`)에만 거버넌스 파일이 있고 통합 브랜치(`pretotype/genui-demo` 등)에는 없는 경우 — **먼저 chore PR로 전파하고 그것을 머지한 뒤** 나머지를 진행한다.

전파 방법: `git checkout origin/main -- .github/ CONTRIBUTING.md` → 커밋 → PR → 머지

---

## Step 1: Pre-merge 체크리스트 (PR당)

상세 gh 명령은 `references/pre-merge-checklist.md` 참조.

| 항목 | 확인 방법 | 미충족 시 조치 |
|------|----------|--------------|
| 이슈 링크 | PR 본문에 `closes #N` 또는 `refs #N` | `gh pr edit N --body` 로 추가 |
| 라벨 | `bug`/`enhancement`/`docs` + `role:C` + `stage:N` | `gh pr edit N --add-label` |
| 제목 컨벤션 | `feat(scope):` / `fix(scope):` / `docs:` / `chore:` | PR 제목 수정(GitHub UI) |
| **Claude 귀속 부재** | PR 본문에 `🤖 Generated with` 또는 `Co-Authored-By: Claude` 없는지 | 스쿼시 커밋 메시지에서 제거(본문 수정 불필요) |
| DRAFT 아님 | `isDraft: false` | 팀원 확인 후 ready 전환 — 임의 전환 금지 |
| base 브랜치 | 의도된 타깃인지 | `gh pr edit N --base <correct-branch>` |

**Claude 귀속 제거 방법:** PR 본문은 팀원 작성물이므로 수정하지 않는다. `gh pr merge N --squash --subject "..." --body "..."` 로 스쿼시 커밋 메시지를 직접 작성해 푸터를 포함시키지 않는다.

---

## Step 2: 머지 순서 규칙

```
1. 거버넌스 전파 PR (없으면 생성)
2. 독립 fix/bug PR (서로 의존 없음 → 병렬 가능)
3. 스택 체인 (bottom-up 순서 엄수)
4. RFC 의존 ADR/문서 PR (합의 후)
5. DRAFT PR (팀원 확인 후 마지막)
```

**RFC 의존 PR:** RFC 이슈가 미합의인 경우 머지하지 않는다. 이슈에 합의 촉구 코멘트를 남기고 대기한다. 합의 후 ADR 본문에 결과를 반영하고 머지.

---

## Step 3: 스택 PR 머지 프로토콜

스쿼시 머지는 원본 커밋 SHA를 새 커밋으로 교체한다. 그 위에 쌓인 PR은 "이미 머지된 커밋 + 아직 머지 안 된 커밋"을 함께 가지고 있어 base 변경 시 CONFLICTING이 된다.

**처리 절차:**
1. 최하단 PR 머지 → base 브랜치에 스쿼시 커밋 생성
2. 다음 PR의 base를 통합 브랜치로 변경 → CONFLICTING 발생 확인
3. 해당 PR 브랜치를 `--onto <new-base> <old-ancestor>` 로 rebase
4. `--force-with-lease` 로 PR 브랜치 업데이트
5. MERGEABLE 확인 후 머지
6. 3→5 반복

```bash
# 예시: stage-2가 stage-1 squash 이후 CONFLICTING일 때
git rebase --onto origin/pretotype/genui-demo origin/codex/stage-1 <stage-2-branch>
git push origin <stage-2-branch> --force-with-lease
```

**왜 force-with-lease인가:** `--force`는 다른 사람의 push를 덮어쓸 위험이 있다. `--force-with-lease`는 내가 마지막으로 fetch한 이후 remote가 변경됐으면 실패해서 안전하다.

---

## Step 4: 머지 실행 — Squash and Merge (기본)

```bash
gh pr merge <N> --squash \
  --subject "feat(scope): 간결한 변경 요약" \
  --body "$(cat <<'EOF'
변경 내용 설명 (what + why).

refs #N  (또는 Closes #N)
EOF
)"
```

- **제목:** `feat(scope):` / `fix(scope):` / `docs:` / `chore:` Conventional Commits 형식, 72자 이내
- **본문:** What + Why, Claude 귀속 푸터 없음
- **Rebase and merge:** 각 커밋이 독립적 의미를 가질 때
- **Merge commit:** 명시적 이유가 있을 때만

---

## Step 5: 머지 후 정리

```bash
# 이슈 자동 close 확인 (default 브랜치 타깃 PR만 자동 close)
gh issue view <N> --json state -q .state

# pretotype/genui-demo 등 비-default 브랜치 타깃이면 수동 close
gh issue close <N> --comment "PR #M 머지로 해결. 비-default 브랜치 타깃이라 수동 close."

# 임시 rebase 브랜치 삭제
git push origin --delete <temp-branch>
```

---

## 가드레일

- `git push --force` 금지 — 반드시 `--force-with-lease` 사용
- `main` / `pretotype/genui-demo` 직접 push 금지 — 항상 PR 경유
- 팀원 PR 본문 내용 임의 수정 금지 (스쿼시 커밋 메시지는 새로 작성)
- DRAFT PR 임의 ready 전환 금지
- 같은 이슈에 중복 코멘트 금지

---

## 테스트 시나리오

**정상 흐름:** 거버넌스 점검 → fix PR 2개 라벨 추가 → Squash merge → 이슈 수동 close → 스택 체인 rebase → bottom-up merge → RFC 합의 후 ADR 머지  
**에러 흐름:** base 변경 후 CONFLICTING → `--onto` rebase → `--force-with-lease` 업데이트 → MERGEABLE 재확인 → 머지
