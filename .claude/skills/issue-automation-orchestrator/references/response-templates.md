# Issue Response Templates

이슈 타입별 첫 응답 템플릿. 이슈가 한국어로 작성된 경우 한국어 섹션도 함께 포함한다.

---

## Bug Acknowledged (버그, 정보 충분)

```markdown
Thank you for the detailed report!

**Understood:** <triage 요약을 1-2문장으로 재서술>

We've triaged this as a **<P0/P1/P2/P3> bug** affecting `<affected package/file>`. It's now labeled and in our queue.

We'll review and follow up here. If you have a workaround in the meantime, feel free to share it.

---

<이슈가 한국어인 경우>

자세한 리포트 감사합니다!

이슈를 **<심각도> 버그**로 분류하고 `<관련 패키지/파일>`에 라벨을 추가했습니다. 검토 후 여기에 업데이트하겠습니다.
```

---

## Bug + Info Request (버그, 정보 부족)

```markdown
Thank you for the report!

To reproduce and investigate this issue, we need a bit more information:

- [ ] **Steps to reproduce** — exact sequence of actions that trigger the problem
- [ ] **Expected behavior** — what should happen
- [ ] **Actual behavior** — what actually happens (error message or screenshot if applicable)
- [ ] **Environment**
  - Node.js version (`node -v`)
  - pnpm version (`pnpm -v`)
  - OS (macOS / Linux / Windows)
  - Branch / commit (`git rev-parse --short HEAD`)

Once we have these details, we can investigate further.

---

<이슈가 한국어인 경우>

리포트 감사합니다!

이슈를 재현하고 조사하려면 추가 정보가 필요합니다:

- [ ] **재현 단계** — 문제를 발생시키는 정확한 단계
- [ ] **기대 동작** — 어떻게 동작해야 하는지
- [ ] **실제 동작** — 실제로 일어난 일 (오류 메시지 또는 스크린샷)
- [ ] **환경**
  - Node.js 버전 (`node -v`)
  - pnpm 버전 (`pnpm -v`)
  - OS
  - 브랜치 / 커밋 (`git rev-parse --short HEAD`)
```

---

## Feature Request Received

```markdown
Thanks for the suggestion!

**Summary:** <기능 요청 1줄 요약>

We'll review this against the current roadmap. A few questions to help us understand the use case better:

- What problem does this solve for you?
- Is there a workaround you're currently using?
- How critical is this to your workflow?

Feel free to add any additional context or examples.

---

<이슈가 한국어인 경우>

제안해 주셔서 감사합니다!

현재 로드맵과 함께 검토하겠습니다. 다음 사항을 알 수 있다면 검토에 도움이 됩니다:

- 이 기능이 해결하려는 구체적인 문제는 무엇인가요?
- 현재 사용 중인 대안이 있나요?
- 워크플로우에서 얼마나 중요한 기능인가요?
```

---

## Question Response

```markdown
<질문에 대한 직접 답변>

<관련 문서 링크가 있으면 포함>

Let us know if this answers your question or if you need more clarification.

---

<이슈가 한국어인 경우>

<직접 답변>

<관련 문서 링크>

추가로 궁금한 점이 있으면 말씀해 주세요.
```

---

## Duplicate Notice

```markdown
This appears to be a duplicate of #<M> (<기존 이슈 제목>).

Please follow that issue for updates. Closing this one to keep the discussion in one place.

If you believe this is a different issue, feel free to reopen with additional context explaining how it differs.
```

---

## Out of Scope (wontfix)

```markdown
Thank you for raising this!

After review, this falls outside the current scope of this project. Specifically: <한 줄 이유>

**Current scope:** See [README.md](../README.md) for the full list of what's in and out of scope.

<대안이 있으면 제안>

We're closing this for now, but feel free to open a discussion if you'd like to explore whether the scope should change.
```

---

## Documentation Issue

```markdown
Thanks for pointing this out!

We've labeled this as a documentation issue. <구체적인 내용 확인 or 동의 표현>

Contributions are welcome — if you'd like to submit a fix, please see [CONTRIBUTING.md](../CONTRIBUTING.md) for the docs-only branch and PR workflow.
```

---

## PR Comment: Review Acknowledgment

PR에 리뷰 코멘트가 달렸을 때 응답 패턴:

```markdown
Good catch — <수정 사항 요약>. I'll address this in the next commit.
```

또는 동의하지 않는 경우:

```markdown
I kept it this way because <이유>. Happy to discuss further if you see a different approach.
```
