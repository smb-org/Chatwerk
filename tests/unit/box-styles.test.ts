import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BOX_STYLE_IDS,
  BOX_STYLE_REGISTRY,
  boxPaintCssVariables,
  boxPaintSurfaceStops,
  boxStyleContrastRatio,
  boxStyleTextColor,
  computeBoxAccentShades,
} from "../../src/shared/box-styles";
import { DEFAULTS, ensureReadableOnPaint, ROLE_CHANNEL_IDS, roleChannelColorField } from "../../src/shared/theme";
import { translate, type TranslationKey } from "../../src/shared/i18n";

describe("message box styles", () => {
  it("keeps every versioned style id in the registry with usable presentation metadata", () => {
    expect(BOX_STYLE_IDS).toEqual([
      "none", "custom", "kante", "neon", "tech", "stick", "hologramm", "hud", "terminal",
      "platine", "warnband", "runenstein", "elfenranke", "pixel", "fenster", "synthwave", "comic",
      "katze", "mond", "roboter", "planeten", "astronaut", "drache", "trank", "gruft", "pergament",
      "wald", "tiefsee", "kirschzweig", "mondbluete", "bluetengirlande", "wildblumen", "schneefuchs",
      "kuerbis", "weihnachten", "ostern", "silvester",
    ]);
    for (const id of BOX_STYLE_IDS) {
      const style = BOX_STYLE_REGISTRY[id];
      expect(style.id).toBe(id);
      expect(style.labelKey).toMatch(/^boxStyle/u);
      expect(["clean", "scifi", "fantasy", "retro", "cute", "nature", "season"]).toContain(style.category);
      expect(["dark", "light"]).toContain(style.tone);
      expect(style.surface).toMatch(/^#[0-9a-f]{6}$/iu);
      expect(typeof style.namePlate).toBe("boolean");
      expect(style.font.length).toBeGreaterThan(0);
    }
  });

  it("registers 35 named styles with bilingual labels and existing painted assets", () => {
    const styles = BOX_STYLE_IDS.filter((id) => id !== "none" && id !== "custom");
    expect(styles).toHaveLength(35);
    for (const id of styles) {
      const style = BOX_STYLE_REGISTRY[id];
      for (const language of ["de", "en"] as const) {
        const label = translate(language, style.labelKey as TranslationKey);
        expect(label, `${language} label for ${id}`).not.toBe(style.labelKey);
        expect(label.length).toBeGreaterThan(0);
      }
      expect(style.figures?.length ?? 0).toBeLessThanOrEqual(2);
      for (const figure of style.figures ?? []) {
        expect(existsSync(resolve(process.cwd(), "public", figure.asset.replace(/^\//u, ""))),
          `${id} asset ${figure.asset}`).toBe(true);
      }
    }
    expect(styles.filter((id) => BOX_STYLE_REGISTRY[id].painted)).toHaveLength(20);
  });

  it("sizes painted figures from the chat width and keeps short edge overhangs", () => {
    expect(boxPaintCssVariables(BOX_STYLE_REGISTRY.katze)).toMatchObject({
      "--paint-figure": "min(2.9em, calc(var(--t-chat-width, 100vw) * 0.2))",
      "--paint-message-overhang-top": "0.9em",
      "--paint-message-overhang-bottom": "0em",
      "--paint-message-left": "min(0.75em, 5vw)",
      "--paint-message-right": "calc(var(--paint-figure) + min(0.35em, calc(var(--t-chat-width, 100vw) * 0.02)))",
    });
    expect(boxPaintCssVariables(BOX_STYLE_REGISTRY.trank)).toMatchObject({
      "--paint-message-overhang-top": "0.9em",
      "--paint-message-overhang-bottom": "0.35em",
      "--paint-message-right": "calc(var(--paint-figure) + min(0.35em, calc(var(--t-chat-width, 100vw) * 0.02)))",
    });
    expect(boxPaintCssVariables(BOX_STYLE_REGISTRY.mondbluete)).toMatchObject({
      "--paint-figure": "min(2.9em, calc(var(--t-chat-width, 100vw) * 0.2))",
      "--paint-message-left": "min(0.75em, 5vw)",
      "--paint-message-right": "calc(var(--paint-figure) + min(0.35em, calc(var(--t-chat-width, 100vw) * 0.02)))",
      "--paint-message-inner-top": "0.15em",
      "--paint-message-inner-bottom": "1.2em",
      "--paint-root-width": "min(4em, calc(var(--t-chat-width, 100vw) * 0.4))",
    });
    expect(boxPaintCssVariables(BOX_STYLE_REGISTRY.ostern)).toMatchObject({
      "--paint-chat-column-left": "max(0px, calc(min(22%, var(--paint-chat-figure-size)) - min(0.4em, 6px)))",
      "--paint-chat-column-right": "0px",
      "--paint-message-left": "calc(var(--paint-figure) + min(0.35em, calc(var(--t-chat-width, 100vw) * 0.02)))",
    });
    expect(boxPaintCssVariables(BOX_STYLE_REGISTRY.kirschzweig)["--paint-chat-left"])
      .toBe("calc(1px + 0.75em + min(0.28em, 6px))");
    expect(boxPaintCssVariables(BOX_STYLE_REGISTRY.bluetengirlande)["--paint-figure"])
      .toBe("min(2.4em, calc(var(--t-chat-width, 100vw) * 0.16))");
    expect(boxPaintCssVariables(BOX_STYLE_REGISTRY.weihnachten)["--paint-figure"])
      .toBe("min(2.4em, calc(var(--t-chat-width, 100vw) * 0.16))");
    for (const id of BOX_STYLE_IDS.filter((styleId) => BOX_STYLE_REGISTRY[styleId].painted)) {
      expect(boxPaintCssVariables(BOX_STYLE_REGISTRY[id])["--paint-figure"], `${id} has a width cap, not a row-height percentage`)
        .not.toContain("%");
    }
    expect(boxPaintCssVariables(BOX_STYLE_REGISTRY.katze, false)).toMatchObject({
      "--paint-message-overhang-top": "0em",
      "--paint-message-overhang-bottom": "0em",
      "--paint-message-left": "min(0.75em, 5vw)",
      "--paint-message-right": "min(0.75em, 5vw)",
    });
  });

  it("keeps newest character art on the right while reserving Easter's bottom ornament column", () => {
    for (const id of ["mond", "schneefuchs"] as const) {
      expect(BOX_STYLE_REGISTRY[id].figures?.[0]?.anchor).toBe("top-right");
      expect(boxPaintCssVariables(BOX_STYLE_REGISTRY[id])["--paint-message-left"]).toBe("min(0.75em, 5vw)");
    }
    expect(BOX_STYLE_REGISTRY.ostern.figures?.[0]?.anchor).toBe("top-right");
    expect(BOX_STYLE_REGISTRY.ostern.figures?.[1]).toMatchObject({ kind: "ornament", anchor: "bottom-left" });
    expect(boxPaintCssVariables(BOX_STYLE_REGISTRY.ostern)["--paint-message-left"])
      .toBe("calc(var(--paint-figure) + min(0.35em, calc(var(--t-chat-width, 100vw) * 0.02)))");
    for (const id of ["wald", "kirschzweig", "bluetengirlande", "weihnachten"] as const) {
      expect(boxPaintCssVariables(BOX_STYLE_REGISTRY[id])["--paint-message-left"])
        .toBe("calc(var(--paint-figure) + min(0.35em, calc(var(--t-chat-width, 100vw) * 0.02)))");
    }
    expect(boxPaintCssVariables(BOX_STYLE_REGISTRY.mondbluete)["--paint-message-left"]).toBe("min(0.75em, 5vw)");
  });

  it("uses each painted style's requested detail color", () => {
    expect({
      katze: BOX_STYLE_REGISTRY.katze.paint?.detail,
      mond: BOX_STYLE_REGISTRY.mond.paint?.detail,
      planeten: BOX_STYLE_REGISTRY.planeten.paint?.detail,
      drache: BOX_STYLE_REGISTRY.drache.paint?.detail,
      trank: BOX_STYLE_REGISTRY.trank.paint?.detail,
      gruft: BOX_STYLE_REGISTRY.gruft.paint?.detail,
      pergament: BOX_STYLE_REGISTRY.pergament.paint?.detail,
      tiefsee: BOX_STYLE_REGISTRY.tiefsee.paint?.detail,
      kirschzweig: BOX_STYLE_REGISTRY.kirschzweig.paint?.detail,
      bluetengirlande: BOX_STYLE_REGISTRY.bluetengirlande.paint?.detail,
      wildblumen: BOX_STYLE_REGISTRY.wildblumen.paint?.detail,
      schneefuchs: BOX_STYLE_REGISTRY.schneefuchs.paint?.detail,
      kuerbis: BOX_STYLE_REGISTRY.kuerbis.paint?.detail,
      weihnachten: BOX_STYLE_REGISTRY.weihnachten.paint?.detail,
      ostern: BOX_STYLE_REGISTRY.ostern.paint?.detail,
      silvester: BOX_STYLE_REGISTRY.silvester.paint?.detail,
    }).toEqual({
      katze: "#75435f", mond: "#e7ce85", planeten: "#8070b6", drache: "#c79a45",
      trank: "#b483d2", gruft: "#8d243d", pergament: "#b6804c", tiefsee: "#247f88",
      kirschzweig: "#e7af7c", bluetengirlande: "#f0bac8", wildblumen: "#bddbc8",
      schneefuchs: "#d9edf8", kuerbis: "#e87830", weihnachten: "#d8b962",
      ostern: "#f0d978", silvester: "#e2c36e",
    });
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
    for (const id of BOX_STYLE_IDS.filter((styleId) => styleId !== "none" && styleId !== "custom")) {
      const style = BOX_STYLE_REGISTRY[id];
      const surface = style.paint?.surface ?? style.surface;
      const text = boxStyleTextColor(style.paint?.text ?? "#ffffff", surface, style.tone);
      expect(boxStyleContrastRatio(text, surface), `${id} text contrast at the worst gradient stop`).toBeGreaterThanOrEqual(7);
    }
  });

  it("keeps readable default role-channel colors and their hues on every stop of every painted surface", () => {
    for (const id of BOX_STYLE_IDS.filter((styleId) => BOX_STYLE_REGISTRY[styleId].painted)) {
      const surface = BOX_STYLE_REGISTRY[id].paint!.surface;
      const results = ROLE_CHANNEL_IDS.map((role) => {
        const configured = DEFAULTS[roleChannelColorField(role)];
        const adjusted = ensureReadableOnPaint(configured, surface);
        for (const stop of boxPaintSurfaceStops(surface)) {
          expect(boxStyleContrastRatio(adjusted, stop), `${role} contrast on ${id} stop ${stop}`).toBeGreaterThanOrEqual(4.5);
        }
        if (boxStyleContrastRatio(configured, surface) >= 4.5) {
          expect(adjusted, `${role} keeps its configured color on ${id}`).toBe(configured);
        }
        return adjusted;
      });
      expect(new Set(results).size, `six distinct channel colors on ${id}`).toBe(ROLE_CHANNEL_IDS.length);
    }
  });
});
