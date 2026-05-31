# Pre-merge 체크리스트 — 상세 gh 명령

## 상태 한눈에 확인

```bash
# PR 전체 상태 스캔
gh pr list --state open --json number,title,labels,isDraft,mergeable,mergeStateStatus,closingIssuesReferences

# 개별 PR 상세
gh pr view <N> --json title,body,labels,isDraft,mergeable,mergeStateStatus,closingIssuesReferences,baseRefName,headRefName,reviewDecision,statusCheckRollup
```

## 항목별 점검 및 수정

### 이슈 링크
```bash
# 미연결 확인
gh pr view <N> --json closingIssuesReferences -q '.closingIssuesReferences | length'
# 0이면 미연결 → PR 본문 끝에 추가
gh pr edit <N> --body "$(gh pr view <N> --json body -q .body)

closes #M"
```

### 라벨
```bash
# 현재 라벨 확인
gh pr view <N> --json labels -q '[.labels[].name]|join(", ")'
# 추가
gh pr edit <N> --add-label "bug,role:C,stage:2"
```

### Claude 귀속 부재 확인
```bash
gh pr view <N> --json body -q '.body' | grep -i "generated with\|co-authored-by: claude"
# 출력 없으면 OK. 있으면 스쿼시 커밋 메시지에서 제거(본문은 수정 안 함)
```

### DRAFT 확인
```bash
gh pr view <N> --json isDraft -q .isDraft
# true이면 머지 보류 — 팀원 확인 후 진행
```

### 거버넌스 파일 base 브랜치 점검
```bash
git ls-tree -r --name-only origin/<base-branch> | grep -E '\.github/workflows/ci|CONTRIBUTING'
# 결과 없으면 main에서 전파 필요
```

## 머지 가능 여부 최종 확인
```bash
gh pr view <N> --json mergeable,mergeStateStatus -q '"mergeable="+.mergeable+" state="+.mergeStateStatus'
# MERGEABLE + CLEAN or UNSTABLE(CI pending) → 머지 가능
# CONFLICTING or DIRTY → rebase 필요
```
