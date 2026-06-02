# Pretotype Embedded HTML Compression Policy

This is the canonical policy for keeping Stage 0 pretotype HTML artifacts deliverable through MCP tool results.

The policy is intentionally deterministic: if another self-contained HTML artifact is added later, maintainers should be able to run the same command and get the same class of output without renegotiating the compression approach.

## Delivery Contract

Stage 0 artifacts are delivered as one MCP text content block and then opened verbatim as an HTML Artifact.

Non-negotiable invariants:

- The HTML remains the source of truth.
- CSS, JavaScript, logo, and raster images stay inline.
- Raster images are encoded as data URLs; no sibling asset folder is required at render time.
- `compose-pretotype.ts` and `pretotype-http.ts` do not gain special asset-serving behavior for Stage 0.
- The normal Stage 0 path is not chunked or split.

Rejected alternatives:

| Alternative | Why rejected |
| --- | --- |
| External image files | Breaks the `self-contained-html` / `inline-data-url` contract and requires a static serving path. |
| HTML chunking | Breaks the verbatim Artifact handoff semantics. |
| LLM-side re-rendering | Reintroduces layout drift; Stage 0 must return prepared HTML. |
| Recompressing existing WebP every run | Makes the compressor non-idempotent and causes quality drift. |

## Budget

Each checked-in embedded HTML file must be at or below **921,600 bytes**.

Rationale:

- MCP clients can reject tool results around 1 MB.
- 921,600 bytes gives a 0.9 MB maintained budget with headroom for transport/client overhead.
- Budget is measured as UTF-8 bytes of the final HTML file, not decoded image bytes.

Current Stage 0 sizes:

| Artifact | Bytes |
| --- | ---: |
| `packages/pretotype-server/assets/embedded/freelancer.html` | 882,208 |
| `packages/pretotype-server/assets/embedded/newlywed.html` | 819,333 |
| `packages/pretotype-server/assets/embedded/postdoc.html` | 778,028 |

## Supported Input Shape

The current compressor targets the real Stage 0 bottleneck: inline JPEG data URLs.

Supported transform:

```text
data:image/jpeg;base64,...  ->  data:image/webp;base64,...
```

Preserved as-is:

- existing `data:image/webp;base64,...` payloads
- CSS, HTML, JavaScript, text, links, and non-image bytes
- system-font stacks and outbound official handoff URLs

If a future artifact uses large PNG/AVIF/SVG data URLs and exceeds budget, do not silently apply a different rule. Extend the compressor with tests and update this policy first.

## Algorithm

For each target HTML file:

1. Extract only `data:image/jpeg;base64,...` payloads, preserving their exact positions in the original HTML.
2. If no JPEG data URLs exist, return the original file unchanged.
3. Decode every JPEG payload to a buffer.
4. Phase A — quality search:
   - Re-encode every extracted JPEG as WebP using a single shared quality value `Q`.
   - Search `Q` with binary search over the inclusive range `[62, 90]`.
   - Choose the highest `Q` whose full HTML output is `<= 921,600` bytes.
5. Phase B — downscale safety net:
   - Only if Phase A cannot meet the budget at `Q=62`, cap image longest edge to `round(1148 * 1.6) = 1837px` and repeat Phase A.
   - `1148px` is the measured longest rendered CSS box for the current Stage 0 hero/map slots.
   - The cap is a last resort because the original images are already near the displayed size.
6. If Phase B still exceeds budget, fail hard with `EmbeddedAssetBudgetError` and leave the source file unchanged.
7. Replace the original JPEG data URLs with WebP data URLs. No other bytes are intentionally rewritten.

Implementation constants live in `packages/pretotype-server/src/compress-embedded-assets.ts`:

| Constant | Value | Meaning |
| --- | ---: | --- |
| `DEFAULT_MAX_BYTES` | `921_600` | File-level HTML budget. |
| `QUALITY_MIN` | `62` | Lowest accepted WebP quality before downscale is considered. |
| `QUALITY_MAX` | `90` | Highest WebP quality considered. |
| `CSS_BOX_LONGEST_EDGE` | `1148` | Current rendered hero/map longest CSS box. |
| `DOWNSCALE_CAP` | `1837` | `round(CSS_BOX_LONGEST_EDGE * 1.6)`. |

## Commands

Compress the maintained Stage 0 artifacts:

```bash
pnpm --filter pretotype-mcp-gen-ui-gateway compress-assets
```

Compress a new or temporary HTML artifact with the same policy:

```bash
pnpm --filter pretotype-mcp-gen-ui-gateway compress-assets -- path/to/artifact.html
```

Use an explicit budget only when the delivery surface changes and reviewers agree to the new number:

```bash
pnpm --filter pretotype-mcp-gen-ui-gateway compress-assets -- --max-bytes 921600 path/to/artifact.html
```

Expected default output after the checked-in artifacts are already compressed:

```text
unchanged freelancer.html: 882208 bytes
unchanged newlywed.html: 819333 bytes
unchanged postdoc.html: 778028 bytes
```

## Required Verification

Run these checks after editing embedded HTML or image data URLs:

```bash
pnpm --filter pretotype-mcp-gen-ui-gateway compress-assets
pnpm --filter pretotype-mcp-gen-ui-gateway typecheck
pnpm --filter pretotype-mcp-gen-ui-gateway test
```

The regression tests must prove:

- every maintained embedded HTML file is `<= 921,600` bytes
- no `data:image/jpeg` payload remains in the maintained artifacts
- WebP payloads decode with `sharp` metadata
- image data URL count is preserved
- rerunning compression on already-compressed artifacts is a no-op
- an arbitrary HTML file path can be compressed with the same policy

For non-trivial visual changes, also render compressed and pre-compression HTML as standalone pages and compare screenshots. Temporary screenshots/contact sheets are verification artifacts only and should not be committed unless a reviewer explicitly asks for them.

## Maintainer Decision Tree

When a future embedded HTML exceeds budget:

1. Is it a Stage 0 self-contained Artifact?
   - No: this policy may not apply.
   - Yes: continue.
2. Are the oversized raster payloads inline JPEG data URLs?
   - Yes: run `compress-assets` with the default budget.
   - No: add explicit compressor support and tests before changing format policy.
3. Did the compressor finish below budget?
   - Yes: run typecheck/tests and visual parity review.
   - No: keep the hard failure; do not externalize or chunk as a shortcut.
4. Did visual parity fail?
   - Yes: inspect whether downscale was triggered or whether the source image needs a different crop/source.
   - No: commit the compressed HTML and evidence.
