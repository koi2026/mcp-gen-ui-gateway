import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Regression guard for issue #50.
 *
 * The newlywed Stage 0 "주거급여 신청" handoff must stay on a live, specific
 * Bokjiro welfare detail page. The old ssis-park deep link resolves to
 * /error/error.html, so both the source scenario manifest and embedded artifact
 * must reject it and share the same replacement URL.
 */
const BROKEN_HOUSING_BENEFIT_HREF =
  "https://www.bokjiro.go.kr/ssis-park/syp/forcesym/UGT01001L.do";
const LIVE_HOUSING_BENEFIT_HREF =
  "https://www.bokjiro.go.kr/ssis-tbu/twataa/wlfareInfo/moveTWAT52011M.do?wlfareInfoId=WLF00003201";

function readRepoAsset(relativePath: string): string {
  const url = new URL(relativePath, import.meta.url);
  return readFileSync(fileURLToPath(url), "utf8");
}

describe("issue #50: newlywed Bokjiro housing benefit link", () => {
  it("keeps the scenario source on the live Bokjiro welfare detail URL", () => {
    const scenario = JSON.parse(
      readRepoAsset("../assets/scenarios/scenario_newlywed.json"),
    ) as {
      officialHandoffs: Array<{ label: string; url: string }>;
    };

    const housingBenefitLink = scenario.officialHandoffs.find(
      (link) => link.label === "주거급여 신청",
    );

    expect(JSON.stringify(scenario)).not.toContain(BROKEN_HOUSING_BENEFIT_HREF);
    expect(housingBenefitLink?.url).toBe(LIVE_HOUSING_BENEFIT_HREF);
  });

  it("keeps the embedded Stage 0 artifact synchronized with the source URL", () => {
    const html = readRepoAsset("../assets/embedded/newlywed.html");

    expect(html).not.toContain(BROKEN_HOUSING_BENEFIT_HREF);
    expect(html).toContain(`href="${LIVE_HOUSING_BENEFIT_HREF}"`);
  });
});
