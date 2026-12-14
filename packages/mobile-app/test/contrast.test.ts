import { describe, expect, it } from "vitest";
import { darkColors, lightColors } from "../src/theme";

// Both the question card and exam review use translucent answer fills.
function luminance(color: string, surface: string) {
  const match = color.match(/^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/);
  const alpha = match ? Number(match[4]) : 1;
  const [r, g, b] = [1, 3, 5].map((start, index) => {
    const channel = (hex: string) => parseInt(hex.slice(start, start + 2), 16);
    const value = match
      ? Number(match[index + 1]) * alpha + channel(surface) * (1 - alpha)
      : channel(color);
    const s = value / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe.each([
  ["light", lightColors],
  ["dark", darkColors],
] as const)("%s answer contrast", (_, c) => {
  it.each([
    ["answer", c.textColor, c.bgColor],
    ["selection", c.textColor, c.surfaceSoftColor],
    ["correct", c.successColor, c.successLight],
    ["incorrect", c.errorColor, c.errorLight],
    ["translation", c.textMutedColor, c.bgColor],
    ["correct translation", c.textMutedColor, c.successLight],
    ["incorrect translation", c.textMutedColor, c.errorLight],
  ])("maintains at least 4.5:1 for %s", (_, color, fill) => {
    for (const surface of [c.bgColor, c.surfaceColor]) {
      const a = luminance(color, surface);
      const b = luminance(fill, surface);
      expect(
        (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
