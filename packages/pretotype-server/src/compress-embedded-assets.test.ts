import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { compressFile, compressHtml, encodeToBudget, extractRasterDataUrls } from "./compress-embedded-assets.js";

const MAX_BYTES = 921_600;
const EMBEDDED_FILES = ["freelancer.html", "newlywed.html", "postdoc.html"];

function assetUrl(filename: string) {
  return new URL(`../assets/embedded/${filename}`, import.meta.url);
}

function countDataImages(html: string) {
  return html.match(/data:image\//g)?.length ?? 0;
}

function webpPayloads(html: string) {
  return [...html.matchAll(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g)].map((match) => Buffer.from(match[1], "base64"));
}

describe("embedded asset compression", () => {
  it.each(EMBEDDED_FILES)("keeps %s under the MCP tool-result budget", async (filename) => {
    const html = await readFile(assetUrl(filename), "utf8");

    expect(Buffer.byteLength(html)).toBeLessThanOrEqual(MAX_BYTES);
  });

  it.each(EMBEDDED_FILES)("stores %s without JPEG data URLs and with valid WebP payloads", async (filename) => {
    const html = await readFile(assetUrl(filename), "utf8");
    const payloads = webpPayloads(html);

    expect(html).not.toContain("data:image/jpeg");
    expect(payloads.length).toBeGreaterThanOrEqual(5);
    for (const payload of payloads) {
      const metadata = await sharp(payload).metadata();
      expect(metadata.format).toBe("webp");
      expect(metadata.width).toBeGreaterThan(0);
      expect(metadata.height).toBeGreaterThan(0);
    }
  });

  it.each(EMBEDDED_FILES)("is idempotent for already-compressed %s", async (filename) => {
    const html = await readFile(assetUrl(filename), "utf8");
    const compressed = await compressHtml(html, { maxBytes: MAX_BYTES });

    expect(Buffer.byteLength(compressed)).toBe(Buffer.byteLength(html));
    expect(compressed).toBe(html);
    expect(countDataImages(compressed)).toBe(countDataImages(html));
  });

  it("extracts only JPEG data URLs and encodes them as WebP", async () => {
    const jpeg = await sharp({
      create: {
        width: 24,
        height: 12,
        channels: 3,
        background: "#2563eb"
      }
    }).jpeg({ quality: 80 }).toBuffer();
    const jpegUrl = `data:image/jpeg;base64,${jpeg.toString("base64")}`;
    const html = `<img src="${jpegUrl}"><img src="data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AA/vuUAAA=">`;

    expect(extractRasterDataUrls(html)).toHaveLength(1);
    const webpUrl = await encodeToBudget(jpeg, { quality: 80 });
    expect(webpUrl.startsWith("data:image/webp;base64,")).toBe(true);
  });

  it("applies the same compression policy to an arbitrary HTML file path", async () => {
    const dir = await mkdtemp(join(tmpdir(), "pretotype-compress-"));
    const path = join(dir, "custom-artifact.html");
    try {
      const jpeg = await sharp({
        create: {
          width: 480,
          height: 270,
          channels: 3,
          background: "#f97316"
        }
      }).jpeg({ quality: 90 }).toBuffer();
      await writeFile(path, `<main><img src="data:image/jpeg;base64,${jpeg.toString("base64")}"></main>`);

      const first = await compressFile(path, { maxBytes: MAX_BYTES });
      const compressed = await readFile(path, "utf8");
      const second = await compressFile(path, { maxBytes: MAX_BYTES });

      expect(first.changed).toBe(true);
      expect(first.bytes).toBeLessThanOrEqual(MAX_BYTES);
      expect(compressed).not.toContain("data:image/jpeg");
      expect(compressed).toContain("data:image/webp;base64,");
      expect(second.changed).toBe(false);
      expect(second.bytes).toBe(first.bytes);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
