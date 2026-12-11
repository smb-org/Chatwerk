import { describe, expect, it } from "vitest";
import { BOX_STYLE_IDS, BOX_STYLE_REGISTRY, boxPaintCssVariables } from "../../src/shared/box-styles";
import {
  boxEditPatch,
  boxOverride,
  boxStyleChangePatch,
  createAdventureLookPatch,
  boxStylePreset,
  boxSurfaceOverride,
  DEFAULTS,
  effectiveOutline,
  validateTheme,
  type ThemeConfig,
} from "../../src/shared/theme";

const own = (values: Partial<ThemeConfig>): ThemeConfig => validateTheme({ ...DEFAULTS, boxColors: "own", ...values });

describe("box style presets", () => {
  it("describe every style but none and custom with valid theme values", () => {
    expect(boxStylePreset("none")).toEqual({});
    expect(boxStylePreset("custom")).toEqual({});
    for (const id of BOX_STYLE_IDS.filter((value) => value !== "none" && value !== "custom")) {
      const preset = boxStylePreset(id);
      const style = BOX_STYLE_REGISTRY[id];
      expect(preset, id).toMatchObject({
        backgroundColor: style.surface, panelBackgroundColor: style.surface, backgroundOpacity: 1, panelBackgroundOpacity: 1,
        panelBorderWidth: 2, panelRadius: 8, panelPadding: 8, textShadow: 0, boxStyleFont: true, boxColors: "own",
      });
      expect(preset.textColor, id).toBe(style.paint?.text ?? (style.tone === "light" ? "#17181b" : "#f4f7fa"));
      expect(preset.panelBorderColor, id).toBe(style.paint?.line ?? (style.tone === "light" ? "#58656f" : "#8aa0b2"));
      expect(() => validateTheme({ ...DEFAULTS, boxStyle: id, ...preset }), id).not.toThrow();
    }
  });

  it("writes the preset when a style is picked and takes back unchanged preset values for none and custom", () => {
    const picked = validateTheme({ ...DEFAULTS, ...boxStyleChangePatch(DEFAULTS, "katze") });
    expect(picked).toMatchObject({ boxStyle: "katze", boxColors: "own", backgroundColor: "#fff0dd" });

    const edited = validateTheme({ ...picked, backgroundColor: "#123456" });
    const plain = boxStyleChangePatch(edited, "none");
    expect(plain).toMatchObject({ boxStyle: "none", textColor: DEFAULTS.textColor, backgroundOpacity: DEFAULTS.backgroundOpacity });
    expect(plain).not.toHaveProperty("backgroundColor");
    expect(plain).toMatchObject({ boxColors: "own" });
    expect(validateTheme({ ...edited, ...boxStyleChangePatch(picked, "custom") })).toMatchObject({
      boxStyle: "custom", backgroundColor: DEFAULTS.backgroundColor, panelBorderWidth: DEFAULTS.panelBorderWidth,
    });
  });

  it("keeps a style's own version of every field that still equals its preset", () => {
    const theme = own({ boxStyle: "kante", ...boxStylePreset("kante") });
    expect(boxOverride(theme, "backgroundColor")).toBeUndefined();
    expect(boxSurfaceOverride(theme)).toBeUndefined();
    const changed = { ...theme, backgroundColor: "#102a5c" as const };
    expect(boxOverride(changed, "backgroundColor")).toBe("#102a5c");
    expect(boxSurfaceOverride(changed)).toEqual({ color: "#102a5c", opacity: 1 });
    expect(boxSurfaceOverride({ ...changed, boxColors: "style" })).toBeUndefined();
    expect(boxOverride({ ...changed, boxStyle: "none" }, "backgroundColor")).toBeUndefined();
  });

  it("uses the panel colors for whole-chat boxes, custom included, only when the panel is on", () => {
    const base = { boxStyle: "kante" as const, ...boxStylePreset("kante"), boxScope: "chat" as const, panelBackgroundColor: "#102a5c" as const };
    expect(boxSurfaceOverride(own(base))).toBeUndefined();
    expect(boxSurfaceOverride(own({ ...base, panelEnabled: true }))).toEqual({ color: "#102a5c", opacity: 1 });
    const custom = own({ boxStyle: "custom", boxScope: "chat", backgroundColor: "#445566", panelBackgroundColor: "#102a5c" });
    expect(boxSurfaceOverride(custom)).toBeUndefined();
    expect(boxSurfaceOverride({ ...custom, panelEnabled: true })).toEqual({ color: "#102a5c", opacity: 0.5 });
  });

  it("forces the outline from the surface really drawn", () => {
    const theme = own({ boxStyle: "kante", ...boxStylePreset("kante"), backgroundOpacity: 0.1 });
    expect(effectiveOutline(theme).width).toBe(1);
    expect(effectiveOutline({ ...theme, backgroundOpacity: 1 }).width).toBe(0);
  });

  it("writes the style's preset under the first edit of a saved overlay and leaves it alone afterwards", () => {
    const legacy = validateTheme({ ...DEFAULTS, boxStyle: "katze", textColor: "#abcdef" });
    expect(legacy.boxColors).toBe("style");
    const first = boxEditPatch(legacy, { backgroundColor: "#102a5c" });
    expect(first).toMatchObject({ boxColors: "own", backgroundColor: "#102a5c", backgroundOpacity: 1, textShadow: 0, textColor: "#17181b" });
    for (const name of ["panelBackgroundColor", "panelBorderColor", "boxStyleFont"]) expect(first, name).not.toHaveProperty(name);
    const next = validateTheme({ ...legacy, ...first });
    expect(boxEditPatch(next, { backgroundColor: "#000000" })).toEqual({ backgroundColor: "#000000" });
    expect(boxEditPatch(legacy, { boxScope: "chat" })).toEqual({ boxScope: "chat" });
    expect(boxEditPatch(legacy, { boxStyle: "none", backgroundColor: "#102a5c" })).toEqual({ boxStyle: "none", backgroundColor: "#102a5c" });
    expect(boxEditPatch(validateTheme({ ...DEFAULTS, boxStyle: "custom" }), { backgroundColor: "#102a5c" })).toEqual({ boxColors: "own", backgroundColor: "#102a5c" });
  });

  it("leaves a saved overlay without boxColors in style mode", () => {
    expect(validateTheme({ boxStyle: "katze" }).boxColors).toBe("style");
  });
});

describe("whole-chat paint geometry", () => {
  it("puts every figure inside the panel and caps top and bottom figures at 22 percent of the height", () => {
    for (const id of BOX_STYLE_IDS) {
      const style = BOX_STYLE_REGISTRY[id];
      const variables = boxPaintCssVariables(style);
      if (!style.painted) continue;
      expect(variables["--paint-chat-bottom"], id).toBe("1px");
      expect(variables["--paint-chat-figure-size"], id).toContain("* 0.22");
      if (variables["--paint-chat-top"]?.includes("clamp")) expect(variables["--paint-chat-top"], id).toContain("* 0.22");
    }
  });

  it("moves the cat and the robot to the bottom-right corner of a whole-chat panel only", () => {
    for (const id of ["katze", "roboter"] as const) {
      const style = BOX_STYLE_REGISTRY[id];
      expect(style.figures?.[0]?.anchor).toBe("top-right");
      expect(style.figures?.[0]?.chatAnchor).toBe("bottom-right");
      const variables = boxPaintCssVariables(style);
      expect(variables["--paint-chat-column-right"]).not.toBe("0px");
      expect(variables["--paint-chat-top"]).not.toContain("clamp");
      expect(variables["--paint-message-overhang-top"]).toBe("0.9em");
    }
    expect(BOX_STYLE_IDS.filter((id) => BOX_STYLE_REGISTRY[id].figures?.some((figure) => figure.chatAnchor))).toEqual(["katze", "roboter"]);
  });
});

describe("first edit on a saved overlay (fix round)", () => {
  it("seeds only what had no effect before and keeps panel, font and readable text colour", () => {
    const legacy = validateTheme({
      ...DEFAULTS, boxStyle: "katze", boxScope: "message", panelEnabled: true, panelBackgroundColor: "#19437c", panelBackgroundOpacity: 0.9,
      boxStyleFont: false, fontFamily: "Georgia", textColor: "#521010",
    });
    const patch = boxEditPatch(legacy, { textShadow: 4 });
    const next = validateTheme({ ...legacy, ...patch });
    expect(next).toMatchObject({
      panelBackgroundColor: "#19437c", panelBackgroundOpacity: 0.9, boxStyleFont: false, fontFamily: "Georgia", textShadow: 4, boxColors: "own",
    });
    expect(patch).not.toHaveProperty("boxStyleFont");
  });

  it("seeds the panel only for whole-chat boxes", () => {
    const chat = validateTheme({ ...DEFAULTS, boxStyle: "katze", boxScope: "chat" });
    expect(boxEditPatch(chat, { textShadow: 2 })).toHaveProperty("panelBorderColor");
  });

  it("switches a saved custom box to own colours and copies its row background into a visible panel", () => {
    const saved = validateTheme({ ...DEFAULTS, boxStyle: "custom", boxScope: "chat", panelEnabled: true, backgroundColor: "#334455", backgroundOpacity: 0.7 });
    expect(boxEditPatch(saved, { textShadow: 2 })).toMatchObject({ boxColors: "own", panelBackgroundColor: "#334455", panelBackgroundOpacity: 0.7, textShadow: 2 });
  });

  it("makes none and custom picks always use own colours", () => {
    for (const id of ["none", "custom"] as const) expect(boxStyleChangePatch(DEFAULTS, id)).toMatchObject({ boxColors: "own" });
  });

  it("makes the WoW-Chat look the same whatever was picked before", () => {
    const before = validateTheme({ ...DEFAULTS, boxStyle: "katze", boxScope: "chat", panelEnabled: true, panelBackgroundColor: "#102a5c", panelBorderColor: "#58334d" });
    const after = validateTheme({ ...before, ...createAdventureLookPatch("en") });
    expect(after).toMatchObject({
      boxColors: "own", panelEnabled: false, panelBackgroundColor: "#000000", panelBackgroundOpacity: 0.85, panelBorderColor: "#B98A2F",
    });
  });

  it("keeps Terminal's accent text and a painted style's ignored line padding on the first edit", () => {
    const terminal = validateTheme({ ...DEFAULTS, boxStyle: "terminal", textColor: "#ffffff" });
    const next = validateTheme({ ...terminal, ...boxEditPatch(terminal, { textShadow: 3 }) });
    expect(boxOverride(next, "textColor")).toBeUndefined();

    const katze = validateTheme({ ...DEFAULTS, boxStyle: "katze", boxScope: "message", linePadding: 16 });
    expect(boxEditPatch(katze, { textShadow: 3 })).toMatchObject({ boxColors: "own", linePadding: 0 });
    expect(boxEditPatch(katze, { linePadding: 4 })).toMatchObject({ boxColors: "own", linePadding: 4 });
  });

  it("copies only the fill from the panel into a saved custom box", () => {
    const saved = validateTheme({ ...DEFAULTS, boxStyle: "custom", boxScope: "chat", panelEnabled: true, boxBorderWidth: 3 });
    const patch = boxEditPatch(saved, { textShadow: 2 });
    for (const name of ["panelBorderColor", "panelBorderWidth", "panelRadius", "panelPadding"]) expect(patch, name).not.toHaveProperty(name);
  });
});
