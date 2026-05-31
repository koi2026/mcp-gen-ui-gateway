---
name: github-management
description: KOI 레포의 GitHub 상태를 오픈소스 지침에 맞게 관리하는 스킬. 이슈-브랜치-PR 연결 누락 발견, PR 생성, 이슈 코멘트, 라벨 정합성 검사, Role C 작업 범위 식별 등 모든 GitHub 메타데이터 관리 작업에 반드시 이 스킬을 사용할 것. 코드 수정 없이 GitHub 상태만 다루는 작업이면 무조건 트리거한다.
---

# GitHub Management — KOI Role C

## 목표

레포 상태를 심사·팀원·외부 기여자가 언제 봐도 명확하게 유지한다. "이슈가 있으면 PR이 있고, PR이 있으면 이슈가 있어야 한다."

## 작업 순서

### Step 1: 상태 스캔
```bash
gh issue list --state open
gh pr list --state all --limit 20
git branch -a
```

세 결과를 교차 분석해 다음을 찾는다:
- **고아 브랜치**: PR 없는 브랜치 (특히 `codex/`, `fix/`, `feat/` 접두어)
- **미연결 PR**: `closingIssuesReferences: []` 인 PR
- **라벨 누락**: `role:C` 또는 `stage:N` 없는 이슈/PR
- **stale 브랜치**: 병합됐지만 삭제 안 된 브랜치

### Step 2: 이슈-브랜치-PR 매핑

| 이슈 | 구현 브랜치 | PR | 상태 |
|------|----------|----|------|
| 각 이슈 번호 | 관련 브랜치명 | PR 번호 또는 "없음" | 연결/미연결 |

이 표를 만들어 누락 항목을 파악한다.

### Step 3: PR 생성 / 업데이트

**새 PR 생성 기준:**
- 브랜치가 이슈를 구현했음이 명확하고 PR이 없으면 생성한다
- base 브랜치는 분기한 시점 기준으로 판단 (대부분 `pretotype/genui-demo` 또는 `main`)
- PR 본문 필수 포함: 배경 1-3 bullet, `closes #N` 라인, 테스트 방법

**기존 PR 업데이트 기준:**
- `closingIssuesReferences: []` → 본문 끝에 `closes #N` 추가
- Draft PR은 Draft 상태 유지, 본문/라벨만 수정

**PR 본문 템플릿:**
```markdown
## Summary
- (변경 내용 bullet)

## 관련 이슈
closes #N

## 테스트
- [ ] 로컬 빌드 확인
- [ ] 타입체크 통과
```

### Step 4: 이슈 상태 코멘트

구현이 존재하는 이슈에 다음 형식으로 코멘트:
```
구현 브랜치: `branch-name`
PR: #N (또는 PR 생성 예정)
현황: [brief status]
```

미구현 이슈에는 코멘트 추가하지 않음 (노이즈).

### Step 5: ADR/문서 PR

문서 전용 파일(`docs/adr/`, `README.md`, `docs/*.md`)은 별도 브랜치(`docs/` 접두어)로 분리해 PR을 연다. 코드와 섞지 않는다.

## 오픈소스 컨벤션

### 라벨 체계
| 라벨 | 의미 |
|------|------|
| `bug` | 버그 수정 |
| `enhancement` | 새 기능 |
| `discussion` | RFC, 의사결정 토론 |
| `architecture` | ADR, 설계 변경 |
| `documentation` | 문서 전용 |
| `role:C` | Role C(Renderer/Demo) 담당 |
| `stage:N` | 해당 Stage 작업 |

### PR 제목 컨벤션
```
feat(scope): 새 기능
fix(scope): 버그 수정
refactor(scope): 구조 개선
docs: 문서만
chore: 빌드/설정만
```

### 커밋 메시지
- 제목 72자 이내
- 본문에 `Constraint:`, `Rejected:`, `Tested:` 형식 (팀 컨벤션)
- Claude 귀속 표시 없음

## 가드레일

- 팀원이 만든 소스 파일은 절대 수정하지 않는다
- `git push --force` 절대 금지
- DRAFT PR을 ready로 전환하려면 팀원에게 먼저 확인
- 같은 브랜치로 PR이 이미 존재하면 중복 생성 금지
