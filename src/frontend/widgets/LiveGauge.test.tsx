import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "preact-render-to-string";

import { LiveGauge, paceColor } from "./LiveGauge";
import { DEFAULT_SETTINGS } from "../settings";

const targets = DEFAULT_SETTINGS.targets;

function render(props: Partial<Parameters<typeof LiveGauge>[0]> = {}) {
  return renderToStaticMarkup(
    <LiveGauge
      elapsedSec={507}
      distanceM={1764}
      paceSec={142}
      spm={21}
      lapDistanceM={500}
      targets={targets}
      {...props}
    />,
  );
}

function testIdText(html: string, id: string) {
  const m = new RegExp(`data-testid="${id}"[^>]*>(.*?)</text>`).exec(html);
  return m?.[1]?.replace(/<[^>]+>/g, "") ?? "";
}

describe("LiveGauge", () => {
  test("draws 100 outer ticks, active = metres in the current 100 m", () => {
    const html = render();
    expect(html.match(/data-testid="outer-tick"/g)).toHaveLength(100);
    expect(html.match(/data-active="true"/g)).toHaveLength(64);
  });

  test("lap ring shows progress through the lap", () => {
    expect(render()).toContain('data-progress="0.528"');
    expect(render({ lapDistanceM: 1000 })).toContain('data-progress="0.764"');
  });

  test("centre shows elapsed, pace, distance and stroke rate", () => {
    const html = render();
    expect(testIdText(html, "gauge-elapsed")).toBe("8:27");
    expect(testIdText(html, "gauge-pace")).toContain("2:22.0");
    expect(testIdText(html, "gauge-distance")).toContain("1,764");
    expect(testIdText(html, "gauge-spm")).toContain("21");
  });

  test("centre order below the stroke rate: distance, pace, then time", () => {
    const html = render();
    const pos = ["gauge-spm", "gauge-distance", "gauge-pace", "gauge-elapsed"].map((id) =>
      html.indexOf(`data-testid="${id}"`),
    );
    expect(pos.every((p) => p >= 0)).toBe(true);
    expect([...pos].sort((a, b) => a - b)).toEqual(pos);
  });

  test("hides the target band when the stroke rate target is off", () => {
    expect(render()).toContain('data-testid="spm-zone"');
    const off = { ...targets, spm: { ...targets.spm, enabled: false } };
    expect(render({ targets: off })).not.toContain('data-testid="spm-zone"');
  });

  test("pace colour against the target", () => {
    expect(paceColor(135, targets)).toBe("var(--green)");
    expect(paceColor(136, targets)).toBe("var(--green)");
    expect(paceColor(137, targets)).toBe("var(--red)");
    expect(paceColor(0, targets)).toBe("var(--orange)");
    expect(paceColor(137, { ...targets, pace: { ...targets.pace, enabled: false } })).toBe(
      "var(--orange)",
    );
  });
});
