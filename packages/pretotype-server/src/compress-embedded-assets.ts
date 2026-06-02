import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { basename } from "node:path";
import sharp from "sharp";

const DEFAULT_MAX_BYTES = 921_600;
const QUALITY_MIN = 62;
const QUALITY_MAX = 90;
const CSS_BOX_LONGEST_EDGE = 1148;
const DOWNSCALE_CAP = Math.round(CSS_BOX_LONGEST_EDGE * 1.6);
const EMBEDDED_FILES = ["freelancer.html", "newlywed.html", "postdoc.html"];

export type RasterDataUrl = {
  start: number;
  end: number;
  dataUrl: string;
  base64: string;
};

type CompressOptions = {
  maxBytes?: number;
};

type EncodeOptions = {
  quality: number;
  longestEdgeCap?: number;
};

export class EmbeddedAssetBudgetError extends Error {
  constructor(message: string, readonly details: { file?: string; bytes: number; maxBytes: number }) {
    super(message);
    this.name = "EmbeddedAssetBudgetError";
  }
}

export function extractRasterDataUrls(html: string): RasterDataUrl[] {
  const matches: RasterDataUrl[] = [];
  const pattern = /data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/g;
  for (const match of html.matchAll(pattern)) {
    if (match.index === undefined) continue;
    matches.push({
      start: match.index,
      end: match.index + match[0].length,
      dataUrl: match[0],
      base64: match[1]
    });
  }
  return matches;
}

export async function encodeToBudget(jpegBuf: Buffer, opts: EncodeOptions): Promise<string> {
  const image = sharp(jpegBuf, { failOn: "error" });
  const metadata = await image.metadata();
  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  const longest = Math.max(width, height);
  const pipeline = sharp(jpegBuf, { failOn: "error" });

  if (opts.longestEdgeCap && longest > opts.longestEdgeCap) {
    pipeline.resize({
      width: width >= height ? opts.longestEdgeCap : undefined,
      height: height > width ? opts.longestEdgeCap : undefined,
      withoutEnlargement: true
    });
  }

  const webp = await pipeline.webp({ quality: opts.quality }).toBuffer();
  return `data:image/webp;base64,${webp.toString("base64")}`;
}

export async function compressHtml(html: string, opts: CompressOptions = {}): Promise<string> {
  const maxBytes = opts.maxBytes ?? DEFAULT_MAX_BYTES;
  const dataUrls = extractRasterDataUrls(html);
  if (dataUrls.length === 0) return html;

  const buffers = dataUrls.map((entry) => Buffer.from(entry.base64, "base64"));
  const qualityResult = await findBestEncoding(html, dataUrls, buffers, maxBytes);
  if (qualityResult) return qualityResult;

  const scaledResult = await findBestEncoding(html, dataUrls, buffers, maxBytes, DOWNSCALE_CAP);
  if (scaledResult) return scaledResult;

  const smallest = await encodeAll(html, dataUrls, buffers, QUALITY_MIN, DOWNSCALE_CAP);
  const bytes = Buffer.byteLength(smallest);
  throw new EmbeddedAssetBudgetError(
    `Compressed embedded HTML is ${bytes} bytes, above the ${maxBytes} byte budget.`,
    { bytes, maxBytes }
  );
}

export async function compressFile(path: string | URL, opts: CompressOptions = {}): Promise<{ bytes: number; changed: boolean }> {
  const maxBytes = opts.maxBytes ?? DEFAULT_MAX_BYTES;
  const original = await readFile(path, "utf8");
  const compressed = await compressHtml(original, { maxBytes });
  const bytes = Buffer.byteLength(compressed);
  if (bytes > maxBytes) {
    throw new EmbeddedAssetBudgetError(`${String(path)} is ${bytes} bytes, above ${maxBytes}.`, {
      file: String(path),
      bytes,
      maxBytes
    });
  }
  if (compressed !== original) await writeFile(path, compressed);
  return { bytes, changed: compressed !== original };
}

async function findBestEncoding(
  html: string,
  dataUrls: RasterDataUrl[],
  buffers: Buffer[],
  maxBytes: number,
  longestEdgeCap?: number
) {
  let low = QUALITY_MIN;
  let high = QUALITY_MAX;
  let best: string | undefined;

  while (low <= high) {
    const quality = Math.floor((low + high) / 2);
    const candidate = await encodeAll(html, dataUrls, buffers, quality, longestEdgeCap);
    if (Buffer.byteLength(candidate) <= maxBytes) {
      best = candidate;
      low = quality + 1;
    } else {
      high = quality - 1;
    }
  }

  return best;
}

async function encodeAll(
  html: string,
  dataUrls: RasterDataUrl[],
  buffers: Buffer[],
  quality: number,
  longestEdgeCap?: number
) {
  const replacements = await Promise.all(buffers.map((buf) => encodeToBudget(buf, { quality, longestEdgeCap })));
  let output = "";
  let cursor = 0;

  dataUrls.forEach((entry, index) => {
    output += html.slice(cursor, entry.start);
    output += replacements[index];
    cursor = entry.end;
  });

  output += html.slice(cursor);
  return output;
}

function embeddedFileUrl(filename: string) {
  return new URL(`../assets/embedded/${filename}`, import.meta.url);
}

function parseCliArgs(args: string[]) {
  const files: string[] = [];
  let maxBytes = DEFAULT_MAX_BYTES;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--") continue;
    if (arg === "--max-bytes") maxBytes = Number(args[++i]);
    else if (arg.startsWith("--max-bytes=")) maxBytes = Number(arg.slice("--max-bytes=".length));
    else if (arg.startsWith("-")) throw new Error(`Unknown option: ${arg}`);
    else files.push(arg);
  }

  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
    throw new Error(`Invalid --max-bytes value: ${maxBytes}`);
  }

  return { maxBytes, files };
}

async function main() {
  const cli = parseCliArgs(process.argv.slice(2));
  const targets = cli.files.length
    ? cli.files.map((file) => ({ label: file, path: file }))
    : EMBEDDED_FILES.map((file) => ({ label: file, path: embeddedFileUrl(file) }));

  for (const target of targets) {
    const result = await compressFile(target.path, { maxBytes: cli.maxBytes });
    const state = result.changed ? "compressed" : "unchanged";
    console.log(`${state} ${target.label}: ${result.bytes} bytes`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    const label = error instanceof Error ? error.message : String(error);
    console.error(`compress-embedded-assets failed in ${basename(fileURLToPath(import.meta.url))}: ${label}`);
    process.exitCode = 1;
  });
}
