import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { compressHtml, encodeToBudget, extractRasterDataUrls } from "./compress-embedded-assets.js";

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
});
