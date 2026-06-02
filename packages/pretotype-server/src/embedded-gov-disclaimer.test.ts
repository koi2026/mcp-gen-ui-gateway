import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Regression guard for the gov-banner disclaimer (surfaced during issue #41).
 *
 * The top gov-banner copied the live portal claim verbatim — "이 누리집은
 * 대한민국 공식 전자정부 누리집입니다." — which falsely asserts the pretotype
 * is the official e-government site. It is replaced with an honest demo
 * disclaimer that states it is NOT the real site.
 *
 * The banner is duplicated across all three persona artifacts, so this test
 * locks all three at once.
 */
const PERSONA_ARTIFACTS = ["newlywed", "freelancer", "postdoc"] as const;

const FALSE_OFFICIAL_CLAIM = "대한민국 공식 전자정부 누리집입니다";
const HONEST_DISCLAIMER = "실제 전자정부 누리집이 아닌 시연용 프로토타입입니다";

function readArtifact(name: string): string {
  const url = new URL(`../assets/embedded/${name}.html`, import.meta.url);
  return readFileSync(fileURLToPath(url), "utf8");
}

describe("gov-banner disclaimer honesty (#41)", () => {
  it.each(PERSONA_ARTIFACTS)(
    "%s.html drops the false official-site claim",
    (persona) => {
      expect(readArtifact(persona)).not.toContain(FALSE_OFFICIAL_CLAIM);
    },
  );

  it.each(PERSONA_ARTIFACTS)(
    "%s.html states it is a demo, not the real site",
    (persona) => {
      expect(readArtifact(persona)).toContain(HONEST_DISCLAIMER);
    },
  );
});
