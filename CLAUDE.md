## 하네스: 정부서비스 GenUI Gateway

**목표:** 정부24 유사 UI에서 공공데이터포털 OpenAPI와 MCP Tool 응답을 GenUI block으로 렌더링하는 Gateway 프론트 기반을 만든다.

**트리거:**
- 정부서비스 Gateway, 정부24 유사 UI, 공공 API, MCP Tool, GenUI renderer, C 역할 프론트/DevOps → `gov-service-genui-orchestrator`
- **새 이슈 처리·이슈 자동화·이슈 분류·이슈 자동 응답·패치 PR 생성·PR 코멘트 관리·스테일 이슈** → `issue-automation-orchestrator`
- PR 머지·머지 순서·스택 PR·머지 전 점검 → `merge-governance`
- GitHub 이슈/PR/라벨/링크 상태 관리(머지·자동화 제외) → `github-management`
- 단순 질문은 직접 응답 가능.

**변경 이력:**
| 날짜 | 변경 내용 | 대상 | 사유 |
|------|----------|------|------|
| 2026-05-26 | 초기 하네스 구성 | `.claude/agents`, `.claude/skills`, `CLAUDE.md` | C 역할 반복 실행과 검증 체계 구축 |
| 2026-05-26 | 정부24 참고 이미지 시각 일치 기준 추가 | `gov-service-ui-design`, `gov-service-genui-orchestrator` | 사용자가 폰트·스타일·레이아웃 동일감 강화를 요청 |
| 2026-05-26 | 정부24 컴포넌트 레이어 추가 | `apps/demo-ui/src/gov24-components.tsx`, `gov-service-genui-orchestrator` | 실제 plus.gov.kr 조사 기반 GenUI 재사용 컴포넌트 확보 |
| 2026-05-26 | JSON 아이콘 fallback 기준 추가 | `gov-service-ui-design`, `gov-service-genui-orchestrator` | 로컬 asset 실패 없이 정부24형 아이콘을 안정 표시 |
| 2026-05-26 | Playwright 임시 스크린샷 삭제 규칙 추가 | `gov-service-genui-orchestrator` | 검증 산출물이 작업 폴더와 커밋에 남지 않도록 관리 |
| 2026-05-30 | github-state-manager 에이전트 + github-management 스킬 추가 | `.claude/agents/github-state-manager.md`, `.claude/skills/github-management/` | GitHub 이슈/PR/브랜치 상태 관리 자동화 필요 |
| 2026-05-30 | github-management 트리거 등록 | `CLAUDE.md` | 새 세션에서 GitHub 관리 스킬이 자동 트리거되도록 |
| 2026-05-30 | merge-governance 스킬 신규 추가 | `.claude/skills/merge-governance/` | 거버넌스 전파 선결 점검·스택 PR rebase·Claude 귀속 차단·Squash 머지 규칙 반복 자동화 |
| 2026-05-30 | github-state-manager 에이전트 확장 | `.claude/agents/github-state-manager.md` | 머지 실행 권한(원칙 6) + 거버넌스 전파 선결 점검(원칙 7) + 스킬 연결 섹션 추가 |
| 2026-05-31 | 이슈 자동화 에이전트 팀 신규 구축 | `.claude/agents/issue-triage-agent.md`, `issue-responder-agent.md`, `code-analyst-agent.md`, `patch-agent.md`, `.claude/skills/issue-automation-orchestrator/` | 오픈소스 이슈 자동 분류·응답·패치 파이프라인 구축 |
