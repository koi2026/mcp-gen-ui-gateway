# Linked Issue Follow-up Policy

Merged PRs should not leave referenced issues silently open. If a PR uses
`Closes #N`, GitHub closes the issue automatically. If a PR uses `Refs #N`, or a
review thread links an issue without a closing keyword, maintainers still need a
visible follow-up.

The linked issue follow-up assistant runs after merged PRs and comments on open
issues referenced by the PR. It is a maintainer queue hygiene tool, not a product
owner.

## Default behavior

The default is `comment-only`:

- If a merged PR references an open issue, the assistant comments on the issue.
- The comment includes the PR number, deterministic checks, and whether closing
  is enabled.
- The assistant does not close issues unless explicitly configured.

This catches cases such as a PR body saying `Refs #30`, where the implementation
may be complete but GitHub does not auto-close the issue.

## Closing gates

The assistant may close an issue only when all of these are true:

- The PR is merged.
- The target is an open issue, not a PR.
- The issue does not have `keep-issue-open` or `do-not-close-issue`.
- Closing is explicitly enabled with `LINKED_ISSUE_CLOSE_ENABLED=true` or manual
  `workflow_dispatch` input `close_enabled=true`.
- The PR either uses a closing keyword for that issue (`Closes`, `Fixes`,
  `Resolves`) or has `close-linked-issues` / `resolved-by-pr` label.

If any gate fails, the assistant comments and leaves the issue open.

## AI boundary

OpenRouter may draft a maintainer-readable comment from the deterministic
decision JSON. The default model is `google/gemini-3.1-flash-lite` for cost
management. AI output never decides whether an issue is closed.

## Labels

- `keep-issue-open`: never auto-close this issue.
- `do-not-close-issue`: synonym for `keep-issue-open`.
- `close-linked-issues`: PR label that allows linked issue closing when closing
  is enabled.
- `resolved-by-pr`: PR label that allows linked issue closing when closing is
  enabled.
