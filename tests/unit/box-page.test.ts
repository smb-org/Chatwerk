import { afterEach, describe, expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import { DEFAULTS, validateTheme, type ThemeConfig, type ThemeFieldName, type ThemeValues } from "../../src/shared/theme";
import { activateBoxStyleAssets, createBoxSettingsPanel, syncBoxSettingsPanel } from "../../src/studio/box-page";

let dom: JSDOM | undefined;

afterEach(() => {
  dom?.window.close();
  dom = undefined;
  vi.restoreAllMocks();
});

describe("Studio box settings", () => {
  it("renders accessible style radios and keeps the fixed-height picker below its controls", () => {
    dom = new JSDOM("<!doctype html><body></body>", { url: "https://chatwerk.test" });
    let theme: ThemeConfig = DEFAULTS;
    const setThemeField = <K extends ThemeFieldName>(name: K, value: ThemeValues[K]): boolean => {
      theme = validateTheme({ ...theme, [name]: value });
      return true;
    };
    const panel = createBoxSettingsPanel({
      document: dom.window.document,
      language: "de",
      getTheme: () => theme,
      setThemeField,
    });
    dom.window.document.body.appendChild(panel);

    expect(panel.querySelectorAll("#box-style-options [role=radio]")).toHaveLength(37);
    expect(panel.querySelector("#box-style-options [role=radio][aria-checked=true]")?.getAttribute("data-box-style-option"))
      .toBe("none");
    expect(panel.querySelector("#box-category-filters [data-box-category=nature]")?.textContent).toBe("Natur");
    expect(panel.querySelector("#box-category-filters [data-box-category=season]")?.textContent).toBe("Jahreszeiten");
    expect(panel.querySelector("#box-kit-controls")).not.toBeNull();
    expect([...panel.querySelectorAll<HTMLInputElement>("[data-box-kit-control]")].every((control) => control.disabled)).toBe(true);
    expect(panel.querySelector(".box-settings-controls")!.compareDocumentPosition(panel.querySelector(".box-picker")!))
      .toBe(dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("keeps Figures in place and disables it only for styles without artwork", () => {
    dom = new JSDOM("<!doctype html><body></body>", { url: "https://chatwerk.test" });
    let theme: ThemeConfig = DEFAULTS;
    const setThemeField = <K extends ThemeFieldName>(name: K, value: ThemeValues[K]): boolean => {
      theme = validateTheme({ ...theme, [name]: value });
      return true;
    };
    const panel = createBoxSettingsPanel({ document: dom.window.document, language: "en", getTheme: () => theme, setThemeField });
    dom.window.document.body.appendChild(panel);
    expect(panel.querySelector('[data-box-style-option="katze"] .chat-box-figure')?.getAttribute("src")).toBeNull();
    activateBoxStyleAssets(panel);
    expect(panel.querySelector('[data-box-style-option="katze"] .chat-box-figure')?.getAttribute("src"))
      .toBe("/assets/boxes/katze.webp");

    const figures = panel.querySelector<HTMLFieldSetElement>('[data-box-field="boxFigure"]')!;
    const geometry = () => {
      const { x, y, width, height } = figures.getBoundingClientRect();
      return [x, y, width, height];
    };
    const before = geometry();
    expect(figures.disabled).toBe(true);
    panel.querySelector<HTMLButtonElement>('[data-box-style-option="katze"]')!.click();
    expect(figures.disabled).toBe(false);
    expect(geometry()).toEqual(before);

    panel.querySelector<HTMLInputElement>('input[name="theme-boxFigure"][value="all"]')!.click();
    expect(theme.boxFigure).toBe("all");
    panel.querySelector<HTMLButtonElement>('[data-box-style-option="neon"]')!.click();
    expect(figures.disabled).toBe(true);
    expect(geometry()).toEqual(before);
  });

  it("enables the custom kit only for Custom and filters cards without changing the selected theme", () => {
    dom = new JSDOM("<!doctype html><body></body>", { url: "https://chatwerk.test" });
    let theme: ThemeConfig = DEFAULTS;
    const setThemeField = <K extends ThemeFieldName>(name: K, value: ThemeValues[K]): boolean => {
      theme = validateTheme({ ...theme, [name]: value });
      return true;
    };
    const panel = createBoxSettingsPanel({ document: dom.window.document, language: "de", getTheme: () => theme, setThemeField });
    dom.window.document.body.appendChild(panel);

    panel.querySelector<HTMLButtonElement>('[data-box-style-option="custom"]')!.click();
    syncBoxSettingsPanel(panel, "de", theme);
    expect(theme.boxStyle).toBe("custom");
    expect([...panel.querySelectorAll<HTMLInputElement>("[data-box-kit-control]")].every((control) => !control.disabled)).toBe(true);

    panel.querySelector<HTMLButtonElement>('[data-box-category="cute"]')!.click();
    expect(theme.boxStyle).toBe("custom");
    expect(panel.querySelector<HTMLElement>('[data-box-style-card="stick"]')!.hidden).toBe(false);
    expect(panel.querySelector<HTMLElement>('[data-box-style-card="neon"]')!.hidden).toBe(true);
  });

  it("puts scope first and disables controls that do not apply to a whole chat", () => {
    dom = new JSDOM("<!doctype html><body></body>", { url: "https://chatwerk.test" });
    let theme: ThemeConfig = validateTheme({ ...DEFAULTS, boxStyle: "custom", boxAccentSource: "name" });
    const setThemeField = <K extends ThemeFieldName>(name: K, value: ThemeValues[K]): boolean => {
      theme = validateTheme({ ...theme, [name]: value });
      return true;
    };
    const panel = createBoxSettingsPanel({ document: dom.window.document, language: "de", getTheme: () => theme, setThemeField });
    dom.window.document.body.appendChild(panel);

    expect(panel.querySelector(".box-settings-controls")!.firstElementChild?.getAttribute("data-box-field")).toBe("boxScope");
    panel.querySelector<HTMLInputElement>('input[name="theme-boxScope"][value="chat"]')!.click();

    expect(theme.boxScope).toBe("chat");
    expect(theme.boxAccentSource).toBe("name");
    expect(panel.querySelector<HTMLInputElement>('input[name="theme-boxAccentSource"][value="fixed"]')!.checked).toBe(true);
    expect(panel.querySelector<HTMLFieldSetElement>('[data-box-field="boxAccentSource"]')!.disabled).toBe(true);
    expect(panel.querySelector<HTMLFieldSetElement>('[data-box-field="boxWidth"]')!.disabled).toBe(true);
    expect(panel.querySelector<HTMLInputElement>("#theme-boxNamePlate")!.disabled).toBe(true);
    expect(panel.querySelector<HTMLInputElement>("#theme-boxPadding")!.disabled).toBe(false);
    expect(panel.querySelector<HTMLButtonElement>('[data-box-style-option="neon"]')!.hidden).toBe(false);
  });

  it("updates every miniature with the current accent while keeping the style font toggle", () => {
    dom = new JSDOM("<!doctype html><body></body>", { url: "https://chatwerk.test" });
    let theme: ThemeConfig = DEFAULTS;
    const setThemeField = <K extends ThemeFieldName>(name: K, value: ThemeValues[K]): boolean => {
      theme = validateTheme({ ...theme, [name]: value });
      return true;
    };
    const panel = createBoxSettingsPanel({ document: dom.window.document, language: "en", getTheme: () => theme, setThemeField });
    dom.window.document.body.appendChild(panel);

    const accent = panel.querySelector<HTMLInputElement>("#theme-boxAccentColor-color")!;
    accent.value = "#e04090";
    accent.dispatchEvent(new dom.window.Event("input", { bubbles: true }));

    expect(theme.boxAccentColor).toBe("#e04090");
    expect(panel.querySelector<HTMLElement>('[data-box-style-card="neon"] .box-style-sample')!
      .style.getPropertyValue("--t-box-accent-mid")).toBe("#e04090");
    expect(panel.querySelector<HTMLInputElement>("#theme-boxStyleFont")!.checked).toBe(true);
  });

  it("clears stale invalid hex state when an authoritative accent is synchronized", () => {
    dom = new JSDOM("<!doctype html><body></body>", { url: "https://chatwerk.test" });
    const panel = createBoxSettingsPanel({ document: dom.window.document, language: "en", getTheme: () => DEFAULTS, setThemeField: () => true });
    dom.window.document.body.appendChild(panel);
    const hex = panel.querySelector<HTMLInputElement>("#theme-boxAccentColor-hex")!;
    hex.value = "not-a-color";
    hex.setAttribute("aria-invalid", "true");

    syncBoxSettingsPanel(panel, "en", { ...DEFAULTS, boxAccentColor: "#123456" });

    expect(hex.value).toBe("#123456");
    expect(hex.hasAttribute("aria-invalid")).toBe(false);
  });

  it("does not write the theme when an active card or value is clicked again", () => {
    dom = new JSDOM("<!doctype html><body></body>", { url: "https://chatwerk.test" });
    let theme: ThemeConfig = DEFAULTS;
    const setThemeField = vi.fn(<K extends ThemeFieldName>(name: K, value: ThemeValues[K]): boolean => {
      theme = validateTheme({ ...theme, [name]: value });
      return true;
    });
    const panel = createBoxSettingsPanel({ document: dom.window.document, language: "de", getTheme: () => theme, setThemeField });
    dom.window.document.body.appendChild(panel);

    panel.querySelector<HTMLButtonElement>('[data-box-style-option="none"]')!.click();
    const accent = panel.querySelector<HTMLInputElement>("#theme-boxAccentColor-color")!;
    accent.dispatchEvent(new dom.window.Event("input", { bubbles: true }));

    expect(setThemeField).not.toHaveBeenCalled();
  });

  it("localizes the miniature message in both supported languages", () => {
    dom = new JSDOM("<!doctype html><body></body>", { url: "https://chatwerk.test" });
    const german = createBoxSettingsPanel({ document: dom.window.document, language: "de", getTheme: () => DEFAULTS, setThemeField: () => true });
    expect(german.querySelector('[data-box-style-option="neon"] .chat-message')?.textContent).toBe("Stark!");
    german.remove();
    const english = createBoxSettingsPanel({ document: dom.window.document, language: "en", getTheme: () => DEFAULTS, setThemeField: () => true });
    expect(english.querySelector('[data-box-style-option="neon"] .chat-message')?.textContent).toBe("Nice!");
  });
});
