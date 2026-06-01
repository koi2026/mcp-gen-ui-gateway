# Git Workflow

**[한국어 →](git-workflow.ko.md)**

This repository follows GitHub Flow. `main` and `pretotype/genui-demo` are the always-on product branches; all changes go through a feature branch and PR review before merging.

## Long-lived branches

| Branch | Role | Use |
|--------|------|-----|
| `main` | Public project home + future real-gateway track | README/community files, repo automation, schema/core/MCP gateway work |
| `pretotype/genui-demo` | Completed Stage 0 regression baseline + 0.5/0.6 pretotype-family evolution | fixed Artifacts, korean-law GenUI renderer, federation experiments |

All other branches are temporary PR branches unless explicitly documented as `release/*` or `support/*`.

---

## Branch Naming

Prefix branch names with the type of change:

| Prefix | Use |
|--------|-----|
| `feat/...` | New feature |
| `fix/...` | Bug fix |
| `docs/...` | Documentation only |
| `chore/...` | Build, config, or tooling |

Examples:

```
feat/gov24-genui-renderer
fix/mobile-guide-overflow
docs/readme-i18n
chore/license-metadata
```

---

## Commits

Follow **atomic commits** — one logical change per commit.

- Keep changes small (5–50 lines is a good target).
- The subject line alone should convey intent.
- Separate subject from body with a blank line.
- The body explains **why** the change was made, **how** it was verified, and references related issues.
- Use `Closes #N` in the body to auto-close issues on merge to `main`.

This project uses [**Conventional Commits**](https://www.conventionalcommits.org/):

```
feat(scope): add service result GenUI block
fix(pretotype): correct gov.kr authentication center URL
docs: document GitHub flow
chore: update build metadata
refactor(core): extract Matrix scorer into separate module
```

**Body example:**

```
feat: add service result GenUI block

Render Government24-style service result cards from GenUI response data.
Verified with demo-ui typecheck, test, build, and mobile Playwright check.

Closes #42
```

---

## Typical Command Flow

```bash
# Create a branch from the correct long-lived branch
git switch -c feat/example-work

# Stage and commit atomically
git add <changed-files>
git commit -m "feat: describe one change"

# Push and open a PR
git push origin feat/example-work
```

To incorporate upstream changes while working on a branch:

```bash
git fetch origin
git rebase origin/main        # or the relevant long-lived branch
```

---

## Pull Requests

- Keep PRs small and review-friendly — one concern per PR.
- Describe only what is actually in the diff.
- Stop for a separate discussion if a PR introduces a **breaking change**.
- Even documentation-only changes follow the full branch → commit → push → PR flow.
- PR description: explain **what** changed, **how** you verified it, and any **remaining risks**.
- Group review feedback using GitHub's review feature rather than individual line comments.

**Required in every PR:**
- Issue reference: `closes #N` (complete implementation) or `refs #N` (partial/RFC)
- Conventional Commits title (`feat(scope): ...`, `fix(scope): ...`, etc.)
- Labels: one of `bug` / `enhancement` / `documentation` / `architecture`, plus `role:?` and `stage:N` where applicable

**Merge strategies:**

| Strategy | When to use |
|----------|------------|
| **Squash and merge** *(default)* | Collapses commits into one clean entry on `main` |
| Rebase and merge | When each commit independently tells a meaningful story |
| Merge commit | Only when preserving feature-branch history is explicitly required |

---

## Branch retirement

After a PR is squash-merged, its temporary branch is no longer part of the product surface.

- Delete merged PR branches with GitHub's "Delete branch" button or `git push origin --delete <branch>`.
- Local cleanup: `git fetch --prune` and `git branch -d <branch>`.
- Exceptions: `main`, `pretotype/genui-demo`, documented `release/*` and `support/*` branches, stacked PR bases, and branches marked with `keep-branch` or `do-not-delete-branch`.

The [branch retirement policy](branch-retirement-policy.md) is the source of truth for the assistant that comments on, and optionally deletes, safe merged PR branches.

## Linked issue follow-up

Merged PRs that reference issues with `Refs #N` do not close those issues automatically. Use the [linked issue follow-up policy](linked-issue-follow-up-policy.md) as the source of truth for the assistant that comments on, and optionally closes, referenced issues after PR merge.

---

## Local Hygiene

- Delete generated/temporary screenshots after verification; do not commit them.
- Do not commit Playwright output, build artifacts, or local-only config.
