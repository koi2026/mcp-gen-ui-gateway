#!/usr/bin/env node
import { appendFile, readFile, writeFile } from 'node:fs/promises';

export const MARKER = '<!-- pr-first-pass-reviewer -->';
const API = 'https://api.github.com';

export function classifyFile(filename) {
  if (filename.startsWith('.github/workflows/')) return 'workflow';
  if (filename.startsWith('.github/')) return 'github-meta';
  if (filename === 'package.json' || filename.endsWith('/package.json') || filename.includes('pnpm-lock.yaml')) return 'dependency';
  if (filename.endsWith('.md')) return 'docs';
  if (filename.endsWith('.test.ts') || filename.endsWith('.test.tsx') || filename.endsWith('.test.js') || filename.endsWith('.test.mjs')) return 'tests';
  if (filename.startsWith('scripts/')) return 'automation';
  if (filename.startsWith('apps/')) return 'app';
  if (filename.startsWith('packages/')) return 'package-source';
  return 'other';
}

export function summarizeFiles(files) {
  const buckets = new Map();
  let additions = 0;
  let deletions = 0;
  let removed = 0;

  for (const file of files) {
    const type = classifyFile(file.filename);
    buckets.set(type, (buckets.get(type) ?? 0) + 1);
    additions += file.additions ?? 0;
    deletions += file.deletions ?? 0;
    if (file.status === 'removed') removed += 1;
  }

  return {
    total: files.length,
    additions,
    deletions,
    removed,
    buckets: [...buckets.entries()].sort((a, b) => a[0].localeCompare(b[0])),
  };
}

export function riskNotes({ pr, files, labels = [] }) {
  const filenames = files.map((file) => file.filename);
  const notes = [];
  const labelSet = new Set(labels);

  if (pr.base.ref !== 'main') notes.push(`Base branch is \`${pr.base.ref}\`; verify this is intentional.`);
  if (filenames.some((name) => name.startsWith('.github/workflows/'))) {
    notes.push('Workflow changes present; review permissions, trigger type, token scope, and fork behavior.');
  }
  if (filenames.some((name) => name.includes('pnpm-lock.yaml') || name.endsWith('package.json'))) {
    notes.push('Dependency/package metadata changed; verify lockfile consistency and dependency necessity.');
  }
  if (filenames.some((name) => name.startsWith('scripts/'))) {
    notes.push('Automation script changes present; verify dry-run behavior, idempotency, and failure modes.');
  }
  if (files.some((file) => file.status === 'removed')) notes.push('Deleted files present; verify no public docs/API entrypoint was removed accidentally.');
  if (files.length > 20) notes.push('Large PR surface; consider splitting or asking for focused reviewer ownership.');
  if (labelSet.has('html-compression:autofix')) notes.push('Autofix label present; confirm bot writeback gates are expected.');
  if (notes.length === 0) notes.push('No special first-pass risk flags detected; proceed with normal maintainer review.');

  return notes;
}

export function buildChecklist(files) {
  const types = new Set(files.map((file) => classifyFile(file.filename)));
  const checklist = [
    'Confirm the base branch and merge target match the intended release lane.',
    'Check that the PR body explains user-visible intent, not only implementation details.',
    'Verify tests or explicit non-test rationale match the changed surface.',
  ];

  if (types.has('workflow') || types.has('automation')) {
    checklist.push('For automation/workflow changes: inspect permissions, trigger trust boundary, and comment/writeback behavior.');
  }
  if (types.has('dependency')) {
    checklist.push('For dependency changes: check lockfile diff, install impact, license/security need, and whether existing utilities suffice.');
  }
  if (types.has('docs')) {
    checklist.push('For docs changes: verify claims match what is actually merged on the target branch.');
  }
  if (types.has('package-source') || types.has('app')) {
    checklist.push('For runtime code changes: run or inspect relevant package tests/typecheck/build evidence.');
  }

  return checklist;
}

export function buildComment({ pr, files, labels = [] }) {
  const summary = summarizeFiles(files);
  const risks = riskNotes({ pr, files, labels });
  const checklist = buildChecklist(files);
  const bucketText = summary.buckets.length
    ? summary.buckets.map(([type, count]) => `\`${type}\` ${count}`).join(', ')
    : 'none';

  return [
    MARKER,
    '## First-pass PR review',
    '',
    'This is an automated first-pass maintainer checklist. It is **not** an approval and does not replace human review.',
    '',
    `PR: #${pr.number} — \`${pr.head.ref}\` → \`${pr.base.ref}\``,
    `Changed files: **${summary.total}** (${summary.additions}+ / ${summary.deletions}-). Surface: ${bucketText}.`,
    '',
    '### Risk flags',
    ...risks.map((note) => `- ${note}`),
    '',
    '### Reviewer checklist',
    ...checklist.map((item) => `- [ ] ${item}`),
    '',
    '### Files changed',
    ...files.slice(0, 12).map((file) => `- \`${file.filename}\` (${file.status}, +${file.additions ?? 0}/-${file.deletions ?? 0})`),
    files.length > 12 ? `- ...and ${files.length - 12} more file(s).` : '',
    '',
    'If this comment is noisy or misses a repo-specific rule, update the first-pass reviewer policy instead of relying on ad-hoc review memory.',
  ].filter(Boolean).join('\n');
}

async function githubRequest(path, { token, method = 'GET', body } = {}) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) throw new Error(`GitHub API ${method} ${path} failed: ${response.status} ${await response.text()}`);
  return response.json();
}

async function paginate(path, { token }) {
  const items = [];
  let page = 1;
  while (true) {
    const separator = path.includes('?') ? '&' : '?';
    const batch = await githubRequest(`${path}${separator}per_page=100&page=${page}`, { token });
    items.push(...batch);
    if (batch.length < 100) return items;
    page += 1;
  }
}

async function upsertComment({ owner, repo, issueNumber, body, token }) {
  const comments = await paginate(`/repos/${owner}/${repo}/issues/${issueNumber}/comments`, { token });
  const previous = comments.find((comment) => comment.user?.type === 'Bot' && comment.body?.includes(MARKER));
  if (previous) {
    await githubRequest(`/repos/${owner}/${repo}/issues/comments/${previous.id}`, { token, method: 'PATCH', body: { body } });
  } else {
    await githubRequest(`/repos/${owner}/${repo}/issues/${issueNumber}/comments`, { token, method: 'POST', body: { body } });
  }
}

export function isReadOnlyCommentPermissionError(error) {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes('403') && message.includes('Resource not accessible by integration');
}

async function writePermissionWarningSummary({ body, error }) {
  const message = [
    'PR first-pass reviewer could not post a PR comment because this repository or organization gives `GITHUB_TOKEN` read-only permissions.',
    '',
    'Enable Actions workflow read/write permissions at the organization/repository policy level, then rerun this workflow to post as `github-actions[bot]`.',
    '',
    `Original error: ${error instanceof Error ? error.message : String(error)}`,
  ].join('\n');

  console.warn(message);

  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(
      process.env.GITHUB_STEP_SUMMARY,
      [
        '## PR First-pass Reviewer',
        '',
        message,
        '',
        '### Generated comment body',
        '',
        body,
        '',
      ].join('\n'),
    );
  }
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) args[arg.slice(2)] = argv[i + 1]?.startsWith('--') ? true : argv[++i] ?? true;
  }
  return args;
}

async function commandBuild(args) {
  const event = JSON.parse(await readFile(args.event, 'utf8'));
  const pr = event.pull_request;
  if (!pr) throw new Error('build requires a pull_request event payload');
  const [owner, repo] = (args.repo || event.repository?.full_name || process.env.GITHUB_REPOSITORY || '').split('/');
  const token = args.token || process.env.GITHUB_TOKEN;
  const files = await paginate(`/repos/${owner}/${repo}/pulls/${pr.number}/files`, { token });
  const labels = (pr.labels ?? []).map((label) => label.name);
  const body = buildComment({ pr, files, labels });
  await writeFile(args.out || 'pr-first-pass-review.md', body);
}

async function commandComment(args) {
  const event = JSON.parse(await readFile(args.event, 'utf8'));
  const pr = event.pull_request;
  if (!pr) throw new Error('comment requires a pull_request event payload');
  const [owner, repo] = (args.repo || event.repository?.full_name || process.env.GITHUB_REPOSITORY || '').split('/');
  const token = args.token || process.env.GITHUB_TOKEN;
  const body = await readFile(args.body, 'utf8');
  try {
    await upsertComment({ owner, repo, issueNumber: pr.number, body, token });
  } catch (error) {
    if (isReadOnlyCommentPermissionError(error)) {
      await writePermissionWarningSummary({ body, error });
      return;
    }
    throw error;
  }
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);
  if (command === 'build') return commandBuild(args);
  if (command === 'comment') return commandComment(args);
  throw new Error(`Unknown command: ${command}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
