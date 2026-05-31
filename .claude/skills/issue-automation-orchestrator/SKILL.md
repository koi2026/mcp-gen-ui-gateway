---
name: issue-automation-orchestrator
description: >
  GitHub에 새로 올라온 이슈를 자동으로 분류·응답·패치(PR 생성)하는 에이전트 팀 오케스트레이터.
  "새 이슈 처리", "이슈 자동화", "이슈 트리아지", "이슈 분류해줘", "새 이슈 패치",
  "PR 코멘트 관리", "이슈 정리", "이슈 자동 응답", "새로 올라온 이슈 확인",
  "스테일 이슈", "다시 실행", "재처리", "이슈 업데이트" 요청 시 반드시 이 스킬을 사용할 것.
  단순 GitHub 상태 조회만이면 github-management 스킬 사용.
---

# Issue Automation Orchestrator

## 실행 모드: 하이브리드

- **Phase 1 (Triage)**: 서브 에이전트 — 직렬, 결과를 메인에 반환
- **Phase 2 (Response + Analysis)**: 서브 에이전트 — 병렬 팬아웃, 두 에이전트 동시 실행
- **Phase 3 (Patch)**: 서브 에이전트 — 조건부, patch_feasible=true일 때만

---

## Phase 0: 컨텍스트 확인

실행 전 모드를 결정한다:

```bash
# 처리할 이슈 결정
gh issue list --state open --json number,title,labels,createdAt \
  -q '.[] | select(.labels | map(.name) | inside(["bug","enhancement","documentation","question"]) | not)'
```

- **신규 이슈 처리**: 번호를 직접 받거나 라벨 미분류 이슈 목록에서 선택
- **재처리 요청**: 특정 이슈 번호로 Phase 1부터 재실행
- **부분 실행**: "응답만", "패치만" 요청 시 해당 Phase만 실행

---

## Phase 1: Triage (직렬)

`issue-triage-agent`를 서브 에이전트로 호출한다.

```
Agent(
  description: "이슈 #N 트리아지",
  prompt: """
    당신은 issue-triage-agent입니다.
    
    대상 이슈: koi2026/mcp-gen-ui-gateway #<N>
    
    다음을 수행하세요:
    1. gh issue view <N> --json title,body,comments,labels 로 이슈 전체 읽기
    2. 분류 체계에 따라 타입/심각도/역할/패키지 분류
    3. 중복 이슈 검색: gh issue list --state all --search "<키워드>"
    4. gh issue edit <N> --add-label "..."으로 라벨 추가
    5. Triage 리포트(JSON)를 반환
    
    에이전트 정의: /Users/junyeop_lee/Desktop/kaist/2026_S/KOI/.claude/agents/issue-triage-agent.md
  """,
  model: "opus"
)
```

**Triage 리포트를 파일로 저장:**
```
_workspace/triage_<N>.json
```

---

## Phase 2: 병렬 실행 — Response + Analysis

Triage 리포트를 기반으로 두 에이전트를 동시에 실행한다.

### 2-A: Response (항상 실행)

```
Agent(
  run_in_background: true,
  description: "이슈 #N 첫 응답 게시",
  prompt: """
    당신은 issue-responder-agent입니다.
    
    Triage 리포트: <_workspace/triage_<N>.json 내용>
    대상 이슈: koi2026/mcp-gen-ui-gateway #<N>
    
    응답 템플릿 가이드: references/response-templates.md
    
    1. Triage 타입에 맞는 템플릿 선택
    2. 이슈 내용을 읽어 구체적 내용으로 채우기
    3. gh issue comment <N> --body "..."로 게시
    4. duplicate 타입이면 gh issue close <N> 추가 실행
    5. 게시된 댓글 URL 반환
    
    에이전트 정의: /Users/junyeop_lee/Desktop/kaist/2026_S/KOI/.claude/agents/issue-responder-agent.md
  """,
  model: "opus"
)
```

### 2-B: Code Analysis (type=bug이고 patch_feasible≠false일 때만)

```
Agent(
  run_in_background: true,
  description: "이슈 #N 코드 분석",
  prompt: """
    당신은 code-analyst-agent입니다.
    
    Triage 리포트: <_workspace/triage_<N>.json 내용>
    레포 경로: /Users/junyeop_lee/Desktop/kaist/2026_S/KOI
    
    1. affected_files/packages 탐색 (git show, grep 활용)
    2. 근본 원인 파악
    3. 수정 범위·방법·위험도 평가
    4. patch_feasible 최종 판단 (기준: 파일 5개 이하, 단순 수정)
    5. Analysis Report(JSON) 반환
    
    에이전트 정의: /Users/junyeop_lee/Desktop/kaist/2026_S/KOI/.claude/agents/code-analyst-agent.md
  """,
  model: "opus"
)
```

**두 에이전트 결과 대기 후:**
```
_workspace/analysis_<N>.json  (2-B 결과)
```

---

## Phase 3: Patch (조건부)

Analysis Report의 `patch_feasible: true`일 때만 실행.

```
Agent(
  description: "이슈 #N 패치 PR 생성",
  prompt: """
    당신은 patch-agent입니다.
    
    Analysis Report: <_workspace/analysis_<N>.json 내용>
    대상 이슈: koi2026/mcp-gen-ui-gateway #<N>
    레포 경로: /Users/junyeop_lee/Desktop/kaist/2026_S/KOI
    
    1. git worktree add /tmp/koi-patch-<N> origin/<base_branch> -b <branch_name>
    2. affected_files 수정 (fix_description 준수, 범위 초과 금지)
    3. pnpm --filter <package> build/typecheck/test 통과 확인
    4. Conventional Commits 형식으로 커밋
    5. 테스트 필요 시 테스트 추가 후 별도 커밋
    6. git push + gh pr create (closes #<N> 포함, Claude 귀속 없음)
    7. Worktree 정리
    8. PR URL 반환
    
    에이전트 정의: /Users/junyeop_lee/Desktop/kaist/2026_S/KOI/.claude/agents/patch-agent.md
  """,
  model: "opus"
)
```

---

## 에러 핸들링

| 상황 | 처리 |
|------|------|
| Triage 실패 | 보고 후 종료. 수동 처리 요청 |
| 응답 게시 실패 | 3초 후 1회 재시도. 재실패 시 보고 |
| 분석 불가 (patch_feasible=false) | Phase 3 건너뜀. 보고서에 "수동 패치 필요" 명시 |
| 빌드/테스트 실패 | 패치 중단, 브랜치 삭제, 보고서에 실패 내용 기록 |
| 중복 이슈 | Phase 2-A에서 중복 댓글 + close. Phase 3 건너뜀 |

---

## Post-Execution Report

모든 Phase 완료 후 출력:

```
**[Issue Automation] #<N> 완료**
- Triage: <type> / <severity> / <roles> / labels: <추가된 라벨>
- Response: ✅ 게시 / ❌ 실패 (사유)
- Analysis: patch_feasible=<true/false> / 원인: <요약>
- Patch PR: ✅ #<PR번호> / ⏭ 건너뜀 / ❌ 실패 (사유)
```

---

## 여러 이슈 일괄 처리

```bash
# 미분류 이슈 목록 가져오기
gh issue list --state open --json number,title,labels \
  -q '[.[] | select([.labels[].name] | inside(["bug","enhancement","documentation"]) | not) | .number]'
```

목록의 각 이슈에 대해 Phase 1-3을 순서대로 반복 실행한다. 동시 실행은 하지 않는다 (PR 브랜치 충돌 방지).

---

## 테스트 시나리오

**정상 흐름 — 버그 이슈:**
1. 이슈 #N 오픈 (버그, 재현 단계 있음)
2. Triage: `bug/P2/role:C` 라벨 추가
3. 병렬: 응답 코멘트 게시 + 코드 분석 실행
4. Analysis: `patch_feasible=true`, 3개 HTML 파일 CSS 수정
5. Patch: 브랜치 생성 → 수정 → 테스트 통과 → PR #X 오픈

**에러 흐름 — 정보 부족:**
1. 이슈 #N 오픈 (버그, 재현 단계 없음)
2. Triage: `bug/P2/needs-info` 라벨 추가
3. 응답: 정보 요청 코멘트 게시
4. Analysis: 정보 부족으로 `patch_feasible=false`
5. Patch: 건너뜀

**에러 흐름 — 중복 이슈:**
1. 이슈 #N 오픈
2. Triage: `duplicate` — 기존 이슈 #M 발견
3. 응답: 중복 안내 + `gh issue close #N`
4. Analysis/Patch: 건너뜀
