#!/usr/bin/env node
import { mkdir, readFile, writeFile, cp } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

export const DEFAULT_MAX_BYTES = 921_600;
export const QUALITY_MIN = 62;
export const QUALITY_MAX = 90;
export const CSS_BOX_LONGEST_EDGE = 1148;
export const DOWNSCALE_CAP = Math.round(CSS_BOX_LONGEST_EDGE * 1.6);
export const MARKER = '<!-- html-compression-assistant -->';

const API = 'https://api.github.com';
const AUTOFIX_LABEL = 'html-compression:autofix';
const OPT_OUT_LABELS = new Set(['skip-html-compression', 'do-not-compress-html']);
const OPT_IN_LABELS = new Set(['claude-artifact-html']);

export function byteLength(text) {
  return Buffer.byteLength(text, 'utf8');
}

export function extractJpegDataUrls(html) {
  const matches = [];
  const pattern = /data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/g;
  for (const match of html.matchAll(pattern)) {
    if (match.index === undefined) continue;
    matches.push({
      start: match.index,
      end: match.index + match[0].length,
      dataUrl: match[0],
      base64: match[1],
    });
  }
  return matches;
}

export async function encodeWebpDataUrl(jpegBuf, { quality, longestEdgeCap } = {}) {
  const metadata = await sharp(jpegBuf, { failOn: 'error' }).metadata();
  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  const longest = Math.max(width, height);
  const pipeline = sharp(jpegBuf, { failOn: 'error' });

  if (longestEdgeCap && longest > longestEdgeCap) {
    pipeline.resize({
      width: width >= height ? longestEdgeCap : undefined,
      height: height > width ? longestEdgeCap : undefined,
      withoutEnlargement: true,
    });
  }

  const webp = await pipeline.webp({ quality }).toBuffer();
  return `data:image/webp;base64,${webp.toString('base64')}`;
}

async function encodeAll(html, entries, buffers, quality, longestEdgeCap) {
  const replacements = await Promise.all(
    buffers.map((buffer) => encodeWebpDataUrl(buffer, { quality, longestEdgeCap })),
  );
  let output = '';
  let cursor = 0;

  entries.forEach((entry, index) => {
    output += html.slice(cursor, entry.start);
    output += replacements[index];
    cursor = entry.end;
  });

  return output + html.slice(cursor);
}

async function findBestEncoding(html, entries, buffers, maxBytes, longestEdgeCap) {
  let low = QUALITY_MIN;
  let high = QUALITY_MAX;
  let best;

  while (low <= high) {
    const quality = Math.floor((low + high) / 2);
    const candidate = await encodeAll(html, entries, buffers, quality, longestEdgeCap);
    if (byteLength(candidate) <= maxBytes) {
      best = candidate;
      low = quality + 1;
    } else {
      high = quality - 1;
    }
  }

  return best;
}

export async function compressHtml(html, { maxBytes = DEFAULT_MAX_BYTES } = {}) {
  const entries = extractJpegDataUrls(html);
  if (entries.length === 0) return { html, changed: false, jpegCount: 0, webpCount: countWebpDataUrls(html) };

  const buffers = entries.map((entry) => Buffer.from(entry.base64, 'base64'));
  const qualityResult = await findBestEncoding(html, entries, buffers, maxBytes);
  const compressed = qualityResult ?? (await findBestEncoding(html, entries, buffers, maxBytes, DOWNSCALE_CAP));

  if (!compressed) {
    const smallest = await encodeAll(html, entries, buffers, QUALITY_MIN, DOWNSCALE_CAP);
    const bytes = byteLength(smallest);
    const error = new Error(`compressed HTML is ${bytes} bytes, above ${maxBytes}`);
    error.details = { bytes, maxBytes };
    throw error;
  }

  return { html: compressed, changed: compressed !== html, jpegCount: entries.length, webpCount: countWebpDataUrls(compressed) };
}

export function countWebpDataUrls(html) {
  return html.match(/data:image\/webp;base64,/g)?.length ?? 0;
}

export function htmlPathFromManifest(manifestPath, artifactPath) {
  const base = dirname(manifestPath);
  return normalizeRepoPath(join(base, artifactPath));
}

export function normalizeRepoPath(path) {
  return path.replaceAll('\\\\', '/').replace(/^\.\//, '');
}

export function manifestArtifactPaths(files) {
  const paths = new Map();

  for (const file of files) {
    if (!file.filename.endsWith('.json') || !file.content) continue;
    try {
      const parsed = JSON.parse(file.content);
      const artifact = parsed?.artifact;
      if (artifact?.mode !== 'self-contained-html' || typeof artifact?.html !== 'string') continue;
      const htmlPath = htmlPathFromManifest(file.filename, artifact.html);
      const evidence = `referenced by ${file.filename} artifact.mode=self-contained-html`;
      paths.set(htmlPath, [...(paths.get(htmlPath) ?? []), evidence]);
    } catch {
      // Non-JSON or unrelated JSON files are ignored.
    }
  }

  return paths;
}

export function classifyArtifactHtml({ filename, content, labels = [], manifestRefs = new Map() }) {
  const evidence = [];
  const labelSet = new Set(labels);

  if (!filename.endsWith('.html')) return { inScope: false, evidence, reason: 'not an HTML file' };
  if (filename.startsWith('packages/pretotype-server/assets/embedded/')) {
    evidence.push('known Claude Artifact payload path');
  }
  if (manifestRefs.has(filename)) evidence.push(...manifestRefs.get(filename));
  if ([...OPT_IN_LABELS].some((label) => labelSet.has(label))) evidence.push('maintainer opt-in label claude-artifact-html');
  if (content?.includes('claude-artifact-html') || content?.includes('data-claude-artifact')) {
    evidence.push('in-file Claude Artifact marker');
  }

  if (evidence.length === 0) return { inScope: false, evidence, reason: 'not classified as Claude Artifact HTML' };
  return { inScope: true, evidence, reason: 'classified as Claude Artifact HTML' };
}

export async function auditChangedFiles({ files, labels = [], maxBytes = DEFAULT_MAX_BYTES, writeDir }) {
  const manifestRefs = manifestArtifactPaths(files);
  const rows = [];

  for (const file of files.filter((entry) => entry.filename.endsWith('.html'))) {
    if (file.status === 'removed') {
      rows.push({ file: file.filename, status: 'skipped', reason: 'removed file' });
      continue;
    }

    const scope = classifyArtifactHtml({ filename: file.filename, content: file.content, labels, manifestRefs });
    if (!scope.inScope) {
      rows.push({ file: file.filename, status: 'skipped', reason: scope.reason });
      continue;
    }

    const beforeBytes = byteLength(file.content ?? '');
    const jpegCount = extractJpegDataUrls(file.content ?? '').length;
    const beforeWebpCount = countWebpDataUrls(file.content ?? '');

    if (jpegCount === 0) {
      rows.push({
        file: file.filename,
        status: beforeBytes <= maxBytes ? 'unchanged' : 'failed',
        reason: beforeBytes <= maxBytes ? 'no JPEG data URLs; already within budget' : 'over budget but no supported JPEG data URLs',
        evidence: scope.evidence,
        beforeBytes,
        afterBytes: beforeBytes,
        jpegCount,
        webpCount: beforeWebpCount,
      });
      continue;
    }

    try {
      const compressed = await compressHtml(file.content ?? '', { maxBytes });
      const afterBytes = byteLength(compressed.html);
      const status = compressed.changed ? 'compressed' : 'unchanged';
      rows.push({
        file: file.filename,
        status,
        reason: status === 'compressed' ? 'JPEG data URLs converted to WebP' : 'compression produced no byte changes',
        evidence: scope.evidence,
        beforeBytes,
        afterBytes,
        jpegCount,
        webpCount: compressed.webpCount,
      });

      if (writeDir && compressed.changed) {
        const outPath = join(writeDir, file.filename);
        await mkdir(dirname(outPath), { recursive: true });
        await writeFile(outPath, compressed.html);
      }
    } catch (error) {
      rows.push({
        file: file.filename,
        status: 'failed',
        reason: error instanceof Error ? error.message : String(error),
        evidence: scope.evidence,
        beforeBytes,
        jpegCount,
        webpCount: beforeWebpCount,
      });
    }
  }

  return rows;
}

export function buildReport({ pr, labels, files, rows, maxBytes = DEFAULT_MAX_BYTES, autofixInput = false, headProtected }) {
  const labelSet = new Set(labels);
  const optOut = labels.some((label) => OPT_OUT_LABELS.has(label));
  const sameRepo = pr?.head?.repo?.full_name && pr?.head?.repo?.full_name === pr?.base?.repo?.full_name;
  // The Pulls API head object has no `protected` field; callers must resolve protection
  // via the Branches API and pass it as `headProtected`. Fall back to the (usually
  // undefined) PR field only when the caller cannot determine protection.
  const protectedHead = headProtected ?? Boolean(pr?.head?.protected);
  const autofixLabel = labelSet.has(AUTOFIX_LABEL);
  const failed = rows.some((row) => row.status === 'failed');
  const compressed = rows.filter((row) => row.status === 'compressed');
  const canAutofix = Boolean(sameRepo && !protectedHead && autofixLabel && !optOut && !failed && compressed.length > 0 && autofixInput);

  return {
    marker: MARKER,
    generatedAt: new Date().toISOString(),
    maxBytes,
    pr: pr ? {
      number: pr.number,
      headRef: pr.head.ref,
      headSha: pr.head.sha,
      headRepo: pr.head.repo.full_name,
      baseRef: pr.base.ref,
      baseRepo: pr.base.repo.full_name,
      sameRepo,
      protectedHead,
    } : null,
    labels,
    scannedHtmlFiles: files.filter((file) => file.filename.endsWith('.html')).length,
    optOut,
    autofix: {
      requested: Boolean(autofixInput),
      label: autofixLabel,
      canAutofix,
      reason: canAutofix
        ? 'same-repo PR with html-compression:autofix label and no failed candidates'
        : explainNoAutofix({ sameRepo, protectedHead, autofixLabel, optOut, failed, compressed, autofixInput }),
    },
    rows,
  };
}

function explainNoAutofix({ sameRepo, protectedHead, autofixLabel, optOut, failed, compressed, autofixInput }) {
  if (!autofixInput) return 'autofix input disabled';
  if (!sameRepo) return 'not a same-repository PR';
  if (protectedHead) return 'head branch is protected';
  if (!autofixLabel) return `missing ${AUTOFIX_LABEL} label`;
  if (optOut) return 'opt-out label present';
  if (failed) return 'one or more candidate files failed compression';
  if (compressed.length === 0) return 'no compressed files to commit';
  return 'autofix gates not satisfied';
}

export function hasReportableHtml(report) {
  return Array.isArray(report?.rows) && report.rows.length > 0;
}

export function buildComment(report) {
  const lines = [
    MARKER,
    '## HTML Compression Assistant',
    '',
    `Scope: **Claude Artifact HTML only**. Generic app/docs/static HTML is skipped unless positively classified.`,
    '',
    `Budget: \`${report.maxBytes}\` bytes per Artifact HTML file.`,
    `Autofix: **${report.autofix.canAutofix ? 'enabled for this run' : 'not enabled'}** — ${report.autofix.reason}.`,
    '',
  ];

  if (report.rows.length === 0) {
    lines.push('No changed HTML files were found.');
  } else {
    lines.push('| File | Decision | Bytes | Evidence / reason |');
    lines.push('| --- | --- | ---: | --- |');
    for (const row of report.rows) {
      const bytes = row.afterBytes === undefined ? row.beforeBytes ?? '' : `${row.beforeBytes} → ${row.afterBytes}`;
      const evidence = row.evidence?.length ? row.evidence.join('<br>') : row.reason;
      lines.push(`| \`${row.file}\` | ${row.status} | ${bytes} | ${evidence} |`);
    }
  }

  lines.push('', 'Policy: #45 / #44. Compression is deterministic; LLMs must not decide scope or safety.');
  return lines.join('\n');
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

async function loadContent({ owner, repo, path, ref, token }) {
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  const payload = await githubRequest(`/repos/${owner}/${repo}/contents/${encodedPath}?ref=${encodeURIComponent(ref)}`, { token });
  if (payload.type !== 'file' || !payload.content) return '';
  return Buffer.from(payload.content, 'base64').toString('utf8');
}

async function loadPr({ owner, repo, prNumber, token }) {
  return githubRequest(`/repos/${owner}/${repo}/pulls/${prNumber}`, { token });
}

async function loadBranchProtected({ owner, repo, branch, token }) {
  try {
    const payload = await githubRequest(`/repos/${owner}/${repo}/branches/${encodeURIComponent(branch)}`, { token });
    return Boolean(payload.protected);
  } catch {
    // If branch protection cannot be resolved (missing branch, insufficient scope),
    // fail safe by treating the head as protected so autofix never pushes blindly.
    return true;
  }
}

async function loadPrFilesWithContent({ owner, repo, pr, token }) {
  const files = await paginate(`/repos/${owner}/${repo}/pulls/${pr.number}/files`, { token });
  const headOwner = pr.head.repo.owner.login;
  const headRepo = pr.head.repo.name;
  const tree = await githubRequest(`/repos/${headOwner}/${headRepo}/git/trees/${pr.head.sha}?recursive=1`, { token });
  const jsonPaths = new Set((tree.tree ?? []).filter((item) => item.type === 'blob' && item.path?.endsWith('.json')).map((item) => item.path));
  const needed = new Set([...files.map((file) => file.filename), ...jsonPaths]);

  return Promise.all([...needed].map(async (filename) => {
    const listed = files.find((file) => file.filename === filename);
    const shouldLoad = filename.endsWith('.html') || filename.endsWith('.json');
    const content = shouldLoad && listed?.status !== 'removed'
      ? await loadContent({ owner: headOwner, repo: headRepo, path: filename, ref: pr.head.sha, token })
      : undefined;
    return { filename, status: listed?.status ?? 'context', content };
  }));
}

async function upsertComment({ owner, repo, issueNumber, body, token, createWhenMissing = true }) {
  const comments = await paginate(`/repos/${owner}/${repo}/issues/${issueNumber}/comments`, { token });
  const previous = comments.find((comment) => comment.user?.type === 'Bot' && comment.body?.includes(MARKER));
  if (previous) {
    await githubRequest(`/repos/${owner}/${repo}/issues/comments/${previous.id}`, { token, method: 'PATCH', body: { body } });
  } else if (createWhenMissing) {
    await githubRequest(`/repos/${owner}/${repo}/issues/${issueNumber}/comments`, { token, method: 'POST', body: { body } });
  }
}

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) args._.push(arg);
    else args[arg.slice(2)] = argv[i + 1]?.startsWith('--') ? true : argv[++i] ?? true;
  }
  return args;
}

async function commandAudit(args) {
  const event = args.event ? JSON.parse(await readFile(args.event, 'utf8')) : {};
  const [owner, repo] = (args.repo || event.repository?.full_name || process.env.GITHUB_REPOSITORY || '').split('/');
  const token = args.token || process.env.GITHUB_TOKEN;
  const prNumber = Number(args['pr-number'] || event.pull_request?.number || event.inputs?.pr_number);
  if (!owner || !repo || !Number.isInteger(prNumber)) throw new Error('audit requires repo and pr number');

  const pr = await loadPr({ owner, repo, prNumber, token });
  const labels = (pr.labels ?? []).map((label) => label.name);
  const files = await loadPrFilesWithContent({ owner, repo, pr, token });
  const rows = await auditChangedFiles({ files, labels, maxBytes: Number(args['max-bytes'] || DEFAULT_MAX_BYTES), writeDir: args['write-dir'] });
  const headProtected = await loadBranchProtected({ owner: pr.head.repo.owner.login, repo: pr.head.repo.name, branch: pr.head.ref, token });
  const report = buildReport({ pr, labels, files: files.filter((file) => file.status !== 'context'), rows, autofixInput: String(args.autofix || 'false') === 'true', headProtected });
  await writeFile(args.out || 'html-compression-report.json', JSON.stringify(report, null, 2));
}

async function commandComment(args) {
  const report = JSON.parse(await readFile(args.report, 'utf8'));
  const [owner, repo] = (args.repo || process.env.GITHUB_REPOSITORY || '').split('/');
  const token = args.token || process.env.GITHUB_TOKEN;
  if (!owner || !repo || !report.pr?.number) throw new Error('comment requires repo and PR report');
  // Only open a new comment when there is HTML to report. An existing assistant
  // comment is still refreshed so a previously-flagged PR does not go stale.
  await upsertComment({
    owner,
    repo,
    issueNumber: report.pr.number,
    body: buildComment(report),
    token,
    createWhenMissing: hasReportableHtml(report),
  });
}

async function commandApply(args) {
  const report = JSON.parse(await readFile(args.report, 'utf8'));
  if (!report.autofix?.canAutofix) return;
  for (const row of report.rows.filter((entry) => entry.status === 'compressed')) {
    const source = join(args['write-dir'], row.file);
    const target = join(args['target-dir'], row.file);
    await mkdir(dirname(target), { recursive: true });
    await cp(source, target);
  }
}

async function commandOutputs(args) {
  const report = JSON.parse(await readFile(args.report, 'utf8'));
  console.log(`can_autofix=${report.autofix.canAutofix}`);
  console.log(`compressed_count=${report.rows.filter((row) => row.status === 'compressed').length}`);
  console.log(`failed_count=${report.rows.filter((row) => row.status === 'failed').length}`);
  console.log(`head_repo=${report.pr?.headRepo ?? ''}`);
  console.log(`head_ref=${report.pr?.headRef ?? ''}`);
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);
  if (command === 'audit') return commandAudit(args);
  if (command === 'comment') return commandComment(args);
  if (command === 'apply') return commandApply(args);
  if (command === 'outputs') return commandOutputs(args);
  throw new Error(`Unknown command: ${command}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
