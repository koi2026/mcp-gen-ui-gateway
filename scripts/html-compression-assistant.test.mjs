import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import {
  DEFAULT_MAX_BYTES,
  auditChangedFiles,
  buildComment,
  buildReport,
  classifyArtifactHtml,
  compressHtml,
  extractJpegDataUrls,
  hasReportableHtml,
  manifestArtifactPaths,
} from './html-compression-assistant.mjs';

async function jpegDataUrl() {
  const jpeg = await sharp({
    create: {
      width: 64,
      height: 32,
      channels: 3,
      background: '#2563eb',
    },
  }).jpeg({ quality: 90 }).toBuffer();
  return `data:image/jpeg;base64,${jpeg.toString('base64')}`;
}

describe('html compression assistant', () => {
  it('does not classify generic HTML as Claude Artifact HTML', () => {
    const result = classifyArtifactHtml({
      filename: 'apps/demo-ui/index.html',
      content: '<div>normal host page</div>',
      labels: [],
      manifestRefs: new Map(),
    });

    expect(result.inScope).toBe(false);
    expect(result.reason).toBe('not classified as Claude Artifact HTML');
  });

  it('classifies known embedded Artifact paths and manifest references', () => {
    const manifestRefs = manifestArtifactPaths([
      {
        filename: 'packages/pretotype-server/assets/scenarios/scenario_newlywed.json',
        content: JSON.stringify({ artifact: { mode: 'self-contained-html', html: '../embedded/newlywed.html' } }),
      },
    ]);

    expect(manifestRefs.has('packages/pretotype-server/assets/embedded/newlywed.html')).toBe(true);
    const result = classifyArtifactHtml({
      filename: 'packages/pretotype-server/assets/embedded/newlywed.html',
      content: '<!doctype html>',
      labels: [],
      manifestRefs,
    });

    expect(result.inScope).toBe(true);
    expect(result.evidence.length).toBeGreaterThanOrEqual(2);
  });

  it('compresses only JPEG data URLs to WebP and preserves idempotency', async () => {
    const jpegUrl = await jpegDataUrl();
    const html = `<html><body><img src="${jpegUrl}"></body></html>`;

    expect(extractJpegDataUrls(html)).toHaveLength(1);
    const first = await compressHtml(html, { maxBytes: DEFAULT_MAX_BYTES });
    const second = await compressHtml(first.html, { maxBytes: DEFAULT_MAX_BYTES });

    expect(first.changed).toBe(true);
    expect(first.html).not.toContain('data:image/jpeg');
    expect(first.html).toContain('data:image/webp;base64,');
    expect(second.changed).toBe(false);
    expect(second.html).toBe(first.html);
  });

  it('audits only Claude Artifact HTML candidates and reports skipped generic HTML', async () => {
    const jpegUrl = await jpegDataUrl();
    const files = [
      {
        filename: 'apps/demo-ui/index.html',
        status: 'modified',
        content: `<html><img src="${jpegUrl}"></html>`,
      },
      {
        filename: 'packages/pretotype-server/assets/embedded/newlywed.html',
        status: 'modified',
        content: `<html><img src="${jpegUrl}"></html>`,
      },
    ];

    const rows = await auditChangedFiles({ files, labels: [] });

    expect(rows.find((row) => row.file === 'apps/demo-ui/index.html')?.status).toBe('skipped');
    expect(rows.find((row) => row.file.endsWith('newlywed.html'))?.status).toBe('compressed');
  });

  it('requires same-repo label gate before autofix is enabled', () => {
    const pr = {
      number: 123,
      head: { ref: 'feature', sha: 'abc', protected: false, repo: { full_name: 'koi2026/mcp-gen-ui-gateway' } },
      base: { ref: 'main', repo: { full_name: 'koi2026/mcp-gen-ui-gateway' } },
    };
    const rows = [{ file: 'packages/pretotype-server/assets/embedded/newlywed.html', status: 'compressed' }];
    const noLabel = buildReport({ pr, labels: [], files: [], rows, autofixInput: true });
    const withLabel = buildReport({ pr, labels: ['html-compression:autofix'], files: [], rows, autofixInput: true });

    expect(noLabel.autofix.canAutofix).toBe(false);
    expect(withLabel.autofix.canAutofix).toBe(true);
    expect(buildComment(withLabel)).toContain('Claude Artifact HTML only');
  });

  it('blocks autofix when the resolved head branch is protected (H2)', () => {
    const pr = {
      number: 123,
      head: { ref: 'feature', sha: 'abc', repo: { full_name: 'koi2026/mcp-gen-ui-gateway' } },
      base: { ref: 'main', repo: { full_name: 'koi2026/mcp-gen-ui-gateway' } },
    };
    const rows = [{ file: 'packages/pretotype-server/assets/embedded/newlywed.html', status: 'compressed' }];
    const labels = ['html-compression:autofix'];

    const protectedReport = buildReport({ pr, labels, files: [], rows, autofixInput: true, headProtected: true });
    const unprotectedReport = buildReport({ pr, labels, files: [], rows, autofixInput: true, headProtected: false });

    expect(protectedReport.autofix.canAutofix).toBe(false);
    expect(protectedReport.autofix.reason).toBe('head branch is protected');
    expect(unprotectedReport.autofix.canAutofix).toBe(true);
  });

  it('suppresses comment creation when no HTML files are reportable (M1)', () => {
    expect(hasReportableHtml({ rows: [] })).toBe(false);
    expect(hasReportableHtml({})).toBe(false);
    expect(hasReportableHtml({ rows: [{ file: 'a.html', status: 'skipped' }] })).toBe(true);
  });
});
