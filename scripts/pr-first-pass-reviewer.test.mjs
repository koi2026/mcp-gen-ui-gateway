import { describe, expect, it } from 'vitest';
import {
  buildChecklist,
  buildComment,
  classifyFile,
  isReadOnlyCommentPermissionError,
  riskNotes,
  summarizeFiles,
} from './pr-first-pass-reviewer.mjs';

const pr = {
  number: 77,
  head: { ref: 'feat/example' },
  base: { ref: 'main' },
};

describe('pr first-pass reviewer', () => {
  it('classifies workflow, docs, dependency, and package source surfaces', () => {
    expect(classifyFile('.github/workflows/ci.yml')).toBe('workflow');
    expect(classifyFile('docs/readme.md')).toBe('docs');
    expect(classifyFile('pnpm-lock.yaml')).toBe('dependency');
    expect(classifyFile('packages/core/src/index.ts')).toBe('package-source');
  });

  it('summarizes file count and churn', () => {
    const summary = summarizeFiles([
      { filename: 'README.md', additions: 5, deletions: 1 },
      { filename: 'packages/core/src/index.ts', additions: 10, deletions: 2 },
    ]);

    expect(summary.total).toBe(2);
    expect(summary.additions).toBe(15);
    expect(summary.deletions).toBe(3);
    expect(summary.buckets).toContainEqual(['docs', 1]);
  });

  it('flags workflow and dependency review risks', () => {
    const notes = riskNotes({
      pr,
      files: [
        { filename: '.github/workflows/reviewer.yml' },
        { filename: 'package.json' },
      ],
      labels: [],
    });

    expect(notes.join('\n')).toContain('Workflow changes present');
    expect(notes.join('\n')).toContain('Dependency/package metadata changed');
  });

  it('adds automation-specific checklist items', () => {
    const checklist = buildChecklist([{ filename: 'scripts/bot.mjs' }]);

    expect(checklist.join('\n')).toContain('permissions');
  });

  it('builds an upsertable non-approval comment', () => {
    const body = buildComment({
      pr,
      labels: [],
      files: [{ filename: 'README.md', status: 'modified', additions: 3, deletions: 1 }],
    });

    expect(body).toContain('<!-- pr-first-pass-reviewer -->');
    expect(body).toContain('not** an approval');
    expect(body).toContain('Reviewer checklist');
  });

  it('detects read-only GitHub token comment failures as non-blocking', () => {
    const error = new Error(
      'GitHub API POST /repos/example/repo/issues/55/comments failed: 403 {"message":"Resource not accessible by integration"}',
    );

    expect(isReadOnlyCommentPermissionError(error)).toBe(true);
    expect(isReadOnlyCommentPermissionError(new Error('GitHub API failed: 500'))).toBe(false);
  });
});
