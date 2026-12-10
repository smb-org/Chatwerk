import { describe, expect, it } from "vitest";
import { BOX_STYLE_IDS, BOX_STYLE_REGISTRY, boxStyleContrastRatio, boxStyleTextColor, computeBoxAccentShades } from "../../src/shared/box-styles";

describe("message box styles", () => {
  it("keeps every versioned style id in the registry with usable presentation metadata", () => {
    expect(BOX_STYLE_IDS).toEqual([
      "none", "custom", "kante", "neon", "tech", "stick", "hologramm", "hud", "terminal",
      "platine", "warnband", "runenstein", "elfenranke", "pixel", "fenster", "synthwave", "comic",
    ]);
    for (const id of BOX_STYLE_IDS) {
      const style = BOX_STYLE_REGISTRY[id];
      expect(style.id).toBe(id);
      expect(style.labelKey).toMatch(/^boxStyle/u);
      expect(["clean", "scifi", "fantasy", "retro", "cute", "nature"]).toContain(style.category);
      expect(["dark", "light"]).toContain(style.tone);
      expect(style.surface).toMatch(/^#[0-9a-f]{6}$/iu);
      expect(typeof style.namePlate).toBe("boolean");
      expect(style.font.length).toBeGreaterThan(0);
    }
  });

  it("records the four approved styles with their intended visual metadata", () => {
    expect(BOX_STYLE_REGISTRY.kante).toMatchObject({ category: "clean", namePlate: false, tone: "dark" });
    expect(BOX_STYLE_REGISTRY.neon).toMatchObject({ category: "scifi", namePlate: true, font: "Oxanium" });
    expect(BOX_STYLE_REGISTRY.tech).toMatchObject({ category: "scifi", namePlate: false, font: "Oxanium" });
    expect(BOX_STYLE_REGISTRY.stick).toMatchObject({ category: "cute", namePlate: true, tone: "light", font: "Baloo 2" });
  });

  it("derives stable accent shades and readable ink from a six-digit accent", () => {
    expect(computeBoxAccentShades("#35c8ff")).toEqual({
      bright: "#6ed7ff",
      mid: "#35c8ff",
      dark: "#1b6480",
      translucent: "rgba(53, 200, 255, 0.22)",
      ink: "#000000",
    });
  });

  it("keeps preset message text at seven-to-one contrast", () => {
    expect(boxStyleTextColor("#ffffff", "#fffdf6", "light")).toBe("#17181b");
    expect(boxStyleTextColor("#ffffff", "#101c22", "dark")).toBe("#ffffff");
    expect(boxStyleTextColor("#000000", "#030906", "dark")).toBe("#f4f7fa");
    expect(boxStyleContrastRatio("#17181b", "#fffdf6")).toBeGreaterThanOrEqual(7);
  });
});
