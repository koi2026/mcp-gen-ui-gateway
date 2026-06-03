# MCP GenUI Gateway — 공공서비스 GenUI 프리토타입

> 🇬🇧 **English**: [README.en.md](README.en.md) — full reference, troubleshooting, and roadmap.

**같은 말을 해도, "내가 누구냐"에 따라 정부24가 다르게 펼쳐집니다.**

신혼부부·프리랜서·박사후연구원이 *똑같이* "대전 유성구로 이사 왔어요"라고 말해도,
Claude가 각자에게 필요한 정부 서비스 화면을 **서로 다르게** 만들어 보여줍니다.
설명보다 한 번 보는 게 빠릅니다 → [**직접 보기 (5분)**](#직접-보기-5분--백문이-불여일견)

---

## 한눈에 보기

같은 발화 + 태그 하나(`[신혼부부]`, `[프리랜서]`, `[박사후연구원]`)를 넣으면,
Claude 안에 정부24 스타일 화면이 페르소나별로 다르게 뜹니다.

| `[신혼부부]` | `[프리랜서]` | `[박사후연구원]` |
|:---:|:---:|:---:|
| ![신혼부부 — 전입신고·특별공급·전세 법적체크가 담긴 체크리스트형 화면](docs/images/newlywed.png) | ![프리랜서 — 종합소득세 신고 일정이 담긴 타임라인형 화면](docs/images/freelancer.png) | ![박사후연구원 — 연구기관·국가R&D 지역 데이터가 담긴 테이블형 화면](docs/images/postdoc.png) |
| **체크리스트** 중심<br/>전입신고·신혼부부 특별공급·전세 법적 체크 | **세금 일정** 중심<br/>전입신고·종합소득세·사업장 주소 변경 | **지역 데이터** 중심<br/>전입신고·연말정산·연구기관/국가R&D |

> 같은 셸·같은 문법인데 **카드 종류·순서·블록 모양**(체크리스트 vs 일정 vs 데이터 테이블)이 상황에 따라 달라집니다. 이게 GenUI가 주는 느낌입니다.

---

## 이게 뭔가요?

**GenUI(Generative UI)**: 미리 정해 둔 고정 화면이 아니라, **상황에 맞춰 그때그때 조립되는 화면**입니다.
검색창 하나가 아니라, "당신에게 필요한 것"이 알아서 화면으로 배치되는 방식이라고 생각하면 됩니다.

이 저장소는 그 경험을 **공공서비스(정부24)** 맥락에서 미리 보여 주는 **프리토타입(pretotype)** 입니다.

```text
당신의 발화 + [상황 태그]
   → MCP 서버가 태그에 맞는 화면을 고름
   → Claude가 그 화면을 그대로 Artifact로 띄움
```

- **두뇌는 (아직) 가짜**: 진짜 추천 엔진 대신, 태그 → 미리 만든 화면을 그대로 꺼내 줍니다.
- **전달 채널은 진짜**: MCP 서버 → Claude Artifact 경로는 실제로 동작합니다.
- 즉, *"완성되면 이런 느낌"* 을 코드를 다 만들기 전에 먼저 체감해 보는 단계입니다.

> **프리토타입이란?** 다 만들기 전에 "이 경험이 쓸 만한가"를 최소 비용으로 **미리 확인**하는 단계입니다. 버리는 목업이 아니라, 앞으로 0.5·0.6으로 확장되는 출발점(회귀 기준선)입니다. 이 데모의 3개 시나리오는 하드코딩되어 있습니다.

---

## 직접 보기 (5분)

로컬에서 클론 → 빌드 → Claude Desktop에 연결하는 흐름입니다.
Vercel·서버·공개 URL 필요 없이, **Claude Desktop이 내 컴퓨터의 MCP 서버를 직접 실행**합니다.
(예시는 macOS 기준입니다.)

### 0. 준비물

- **Claude Desktop** 설치 및 로그인
- **Node.js 24 LTS** 권장 (`node -v` → `v24.x`). 안 되면 22 LTS로. *Node 26 등 최신 버전은 피하세요* — 네이티브 의존성 빌드가 깨질 수 있습니다.
- **pnpm 9.x 이상** (없으면: `corepack enable && corepack prepare pnpm@9.15.4 --activate`)

### 1. 클론 & 빌드

```bash
git clone -b pretotype/genui-demo https://github.com/koi2026/mcp-gen-ui-gateway.git
cd mcp-gen-ui-gateway
pnpm install
pnpm --filter pretotype-mcp-gen-ui-gateway build
pwd   # 이 경로를 아래 설정에서 /ABS/PATH 자리에 그대로 씁니다
```

### 2. Claude Desktop 설정

설정 파일을 엽니다:

```bash
mkdir -p "$HOME/Library/Application Support/Claude"
open -e "$HOME/Library/Application Support/Claude/claude_desktop_config.json"
```

아래 내용을 넣습니다. `/ABS/PATH`는 **1번의 `pwd` 출력값**으로 바꾸세요.
(이미 다른 MCP 서버가 있다면 `mcpServers` 안에 `pretotype-mcp-gen-ui-gateway` 항목만 추가하면 됩니다.)

```json
{
  "mcpServers": {
    "pretotype-mcp-gen-ui-gateway": {
      "command": "node",
      "args": [
        "/ABS/PATH/packages/pretotype-server/dist/pretotype-index.js"
      ]
    }
  }
}
```

### 3. Claude 재시작 + 호스트 지시문 붙여넣기

`Cmd+Q`로 **완전히 종료** 후 다시 엽니다 (MCP 서버는 시작 시 로드됩니다).
그다음 채팅에 아래 지시문을 한 번 붙여넣습니다:

```text
당신은 공공포털 GenUI 프리토타입을 렌더링합니다.

사용자 입력에 [신혼부부], [프리랜서], [박사후연구원] 중 정확히 하나가 있으면
render_pretotype_scenario를 { "utterance": "<사용자 발화 전체>" } 인자로 호출하세요.

도구가 HTML을 반환하면, 그 self-contained HTML을 그대로 Claude HTML Artifact로 띄우세요.
요약·재작성·재디자인·일부만 추출·다른 레이아웃 재생성·별도 에셋 생성은 하지 마세요.

태그가 없거나, 지원되지 않거나, 여러 개면
[신혼부부]·[프리랜서]·[박사후연구원] 중 하나를 정확히 요청하세요. 시나리오를 지어내지 마세요.
```

### 4. 발화 입력 → Artifact 확인

아래 세 가지를 하나씩 넣어 보세요. **같은 문장인데 태그만 다릅니다.**

```text
[신혼부부] 대전 유성구로 이사 왔어요. 이사 관련 행정·세무·우리 동네 데이터를 한 곳에서 확인하고 싶어요.
```
```text
[프리랜서] 대전 유성구로 이사 왔어요. 이사 관련 행정·세무·우리 동네 데이터를 한 곳에서 확인하고 싶어요.
```
```text
[박사후연구원] 대전 유성구로 이사 왔어요. 이사 관련 행정·세무·우리 동네 데이터를 한 곳에서 확인하고 싶어요.
```

✅ **성공**: Claude가 채팅 요약이 아니라, 페르소나별로 다른 **정부24 스타일 HTML Artifact**를 띄웁니다.
🛠 잘 안 되면 → [README.en.md의 Troubleshooting](README.en.md#9-troubleshooting) (설정 파일 오타, `node` 경로, Node 버전 등).

---

## 안전 경계

이 프리토타입은 **보여 주기**까지만 합니다. 다음은 **하지 않습니다**:

- ❌ 로그인 · 본인인증 · 신청서 제출 · 세금 신고 자동화 없음
- ❌ 실시간 공공 API 호출 없음 (3개 시나리오는 하드코딩)
- ❌ 자격 확정·법률·세무 결론을 Artifact 안에서 내리지 않음 (추천은 "후보"일 뿐)
- ✅ 공식 포털 링크(gov.kr·hometax.go.kr·data.go.kr·law.go.kr 등)는 **외부로 넘겨주는 핸드오프 링크**만

---

## 프로젝트 현황 & 로드맵

> 한눈에 보는 진행 상황입니다. 상세 할일·계약이 담긴 단일 라이브 보드는 [docs/STATUS.md](docs/STATUS.md)에 있습니다.

**버전 사다리** — 버전마다 새 능력 하나씩. 0.5↔0.6은 같은 GenUI Renderer를 공유하고 데이터 출처만 달라집니다.

| 버전 | 더하는 능력 | 상태 |
|------|------------|------|
| **0** · 프리토타입 | 정부서비스 고정 아티팩트 3종(`[신혼부부]`·`[프리랜서]`·`[박사후연구원]`) | ✅ 완료·동결 |
| **0.5** · korean-law 킬러 UX | `action_plan` 5단계를 GenUI Artifact로 렌더 | 🔜 다음 작업 |
| **0.6** · Federation | Gateway가 MCP 클라이언트로 korean-law-mcp를 직접 호출 | ⬜ 예정 |
| **G-1~4** · Gateway 트랙 | Ranking Pipeline 채점 · 멀티소스 · 배포 (ADR-0003) | ⬜ 예정 |

**🙋 지금 기여가 필요한 곳 (Stage 0.5):** `kind` 목록 확정 · GenUI Renderer 도구 + Zod 입력 스캐폴드 · `action_plan` 5단계 임베디드 HTML 템플릿. 세부 체크리스트는 [STATUS.md](docs/STATUS.md), 역할 분담은 아래 [팀 역할](#팀-역할)을 참고하세요.

**⚠️ 알려진 기술 병목 (정직하게):** 현재 데모는 호스트(Claude)에 [호스트 지시문](#3-claude-재시작--호스트-지시문-붙여넣기)을 한 번 붙여넣어야 동작합니다. 자연어 발화만으로 (1) MCP 도구 자동 호출과 (2) 반환 HTML의 Artifact 자연 렌더가 **아직 보장되지 않습니다.** 추적: [#48](../../issues/48)(자동 호출) · [#49](../../issues/49)(자동 렌더). 프리토타입 단계에서는 지시문 붙여넣기로 우회하며, 이 자동화는 이후 트랙의 과제입니다.

---

## 팀 역할

기여는 **사람이 아니라 역할(기능) 단위**로 나눕니다. 각 역할은 책임과 리뷰 권한을 뜻하며,
한 사람이 여러 역할을 맡을 수 있고 **개인 담당자명은 두지 않습니다.** 이슈·PR에는 대응하는
`role:*` 라벨을 붙여, 이름 없이도 소유와 리뷰가 분명해지도록 합니다.

| 역할 | 라벨 | 책임 | 주요 영역 |
|------|------|------|-----------|
| **Maintainer** | `role:maintainer` | 병합·릴리스·CI/저장소 거버넌스, 최종 리뷰, 보안 트리아지 | `/.github/`, 브랜치 정책 |
| **Contributor** | `role:contributor` | 모노레포 전반의 기능/버그 코드, 테스트 | `packages/*`, `apps/demo-ui` |
| **Docs** | `role:docs` | README(KO/EN)·ADR·용어집·기여 문서 | `README*.md`, `/docs/`, `CONTEXT.md` |
| **AI-Automation** | `role:ai-automation` | 에이전트 하네스·저장소 봇·자동화 워크플로우 | `/.claude/`, `/.github/workflows/` |

리뷰 요청은 [`.github/CODEOWNERS`](.github/CODEOWNERS)(경로 → 역할 팀)가 처리하므로,
개인별 리뷰어 매핑을 따로 관리하지 않습니다.

## 더 알아보기

| 무엇을 | 어디서 |
|---|---|
| 전체 영문 가이드 · 트러블슈팅 · 원격 커넥터 · MCP 도구 목록 | [README.en.md](README.en.md) |
| 제품 로드맵 · 버전 사다리 · 작업 보드 | [docs/STATUS.md](docs/STATUS.md) |
| 도메인 용어집 | [CONTEXT.md](CONTEXT.md) |
| 프리토타입 아키텍처 / 라우팅 | [docs/pretotype-architecture.md](docs/pretotype-architecture.md) |
| 설계 지시서 (한국어) | [PRETOTYPE.md](PRETOTYPE.md) |
| 기여 방법 | [CONTRIBUTING.md](CONTRIBUTING.md) ([한국어](CONTRIBUTING.ko.md)) · [docs/git-workflow.md](docs/git-workflow.md) |
| 행동 강령 · 보안 정책 · 변경 이력 | [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) · [SECURITY.md](SECURITY.md) · [CHANGELOG.md](CHANGELOG.md) |
| 사용 컴포넌트 라이선스 고지 | [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) |

라이선스: [Apache-2.0](LICENSE) · 사용한 오픈소스 컴포넌트 고지는 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) 참고.
