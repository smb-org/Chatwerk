import {
  BOX_PAINT_VARIABLES,
  BOX_STYLE_IDS,
  BOX_STYLE_REGISTRY,
  boxPaintCssVariables,
  boxStyleTextColor,
  computeBoxAccentShades,
  type BoxStyleCategory,
  type BoxStyleId,
} from "../shared/box-styles";
import {
  ensureReadableNameColor,
  isValidColor,
  LEGIBILITY_OUTLINE_OPACITY_THRESHOLD,
  ROLE_CHANNEL_DEFINITIONS,
  themeRowBackground,
  type ThemeConfig,
  type ThemeFieldName,
  type ThemeValues,
} from "../shared/theme";
import { translate, type Language, type TranslationKey } from "../shared/i18n";

export interface BoxSettingsPanelOptions {
  document: Document;
  language: Language;
  getTheme: () => ThemeConfig;
  setThemeField: <K extends ThemeFieldName>(name: K, value: ThemeValues[K]) => boolean;
  applyAdventureLook?: () => void;
}

const BOX_CATEGORIES: readonly BoxStyleCategory[] = ["clean", "scifi", "fantasy", "retro", "cute", "nature", "season"];
const BOX_ACCENT_PROPERTIES = [
  ["--t-box-accent-bright", "bright"],
  ["--t-box-accent-mid", "mid"],
  ["--t-box-accent-dark", "dark"],
  ["--t-box-accent-translucent", "translucent"],
  ["--t-box-accent-ink", "ink"],
] as const;

export function createBoxSettingsPanel(options: BoxSettingsPanelOptions): HTMLElement {
  const { document } = options;
  const panel = document.createElement("section");
  panel.className = "box-settings";
  panel.setAttribute("aria-label", t(options.language, "settingsBoxes"));
  panel.dataset.boxCategory = "all";

  const controls = document.createElement("div");
  controls.className = "box-settings-controls";
  const main = makeGroup(document, t(options.language, "groupBox"));
  main.appendChild(makeRadioGroup(document, options, "boxScope", [
    ["message", "boxScopeMessage"], ["chat", "boxScopeChat"],
  ], { span: "full" }));
  main.appendChild(makeAccentControl(document, options));
  main.appendChild(makeRadioGroup(document, options, "boxFigure", [
    ["newest", "boxFigureNewest"], ["all", "boxFigureAll"], ["off", "boxFigureOff"],
  ], { hintKey: "boxHintFigures" }));
  main.appendChild(makeRadioGroup(document, options, "boxAccentSource", [
    ["fixed", "boxAccentFixed"], ["name", "boxAccentName"],
  ], { hintKey: "boxHintScopeMessage" }));
  main.appendChild(makeRadioGroup(document, options, "boxWidth", [
    ["fit", "boxWidthFit"], ["full", "boxWidthFull"],
  ], { hintKey: "boxHintScopeMessage" }));
  main.appendChild(makeToggle(document, options, "boxStyleFont"));
  controls.appendChild(main);
  controls.appendChild(makeKitControls(document, options));
  panel.appendChild(controls);

  const picker = document.createElement("section");
  picker.className = "box-picker";
  const pickerTitle = document.createElement("h2");
  pickerTitle.className = "box-picker-title";
  pickerTitle.textContent = t(options.language, "boxStylePickerTitle");
  picker.appendChild(pickerTitle);

  const filters = document.createElement("div");
  filters.className = "box-category-filters";
  filters.id = "box-category-filters";
  filters.setAttribute("role", "group");
  filters.setAttribute("aria-label", t(options.language, "boxCategoryFilter"));
  const availableCategories = BOX_CATEGORIES.filter((category) =>
    BOX_STYLE_IDS.some((id) => BOX_STYLE_REGISTRY[id].category === category));
  const categories: Array<readonly ["all" | BoxStyleCategory, string]> = [
    ["all", "boxCategoryAll"], ...availableCategories.map((category) => [category, categoryKey(category)] as const),
  ];
  for (const [category, labelKey] of categories) {
    const filter = document.createElement("button");
    filter.type = "button";
    filter.className = "box-category-filter";
    filter.dataset.boxCategory = category;
    filter.textContent = t(options.language, labelKey);
    filter.setAttribute("aria-pressed", String(category === "all"));
    filter.addEventListener("click", () => {
      panel.dataset.boxCategory = category;
      syncBoxSettingsPanel(panel, options.language, options.getTheme());
    });
    filters.appendChild(filter);
  }
  picker.appendChild(filters);

  const region = document.createElement("div");
  region.className = "box-picker-region";
  region.dataset.boxPickerRegion = "true";
  const cards = document.createElement("div");
  cards.className = "box-style-cards";
  cards.id = "box-style-options";
  cards.setAttribute("role", "radiogroup");
  cards.setAttribute("aria-label", t(options.language, "boxStylePickerTitle"));

  for (const id of BOX_STYLE_IDS) {
    const style = BOX_STYLE_REGISTRY[id];
    const label = t(options.language, style.labelKey);
    const card = document.createElement("button");
    card.type = "button";
    card.className = "box-style-card";
    card.id = `box-style-${id}`;
    card.dataset.boxStyleCard = id;
    card.dataset.boxStyleOption = id;
    card.dataset.boxStyleCategory = style.category;
    card.setAttribute("role", "radio");
    card.setAttribute("aria-label", label);
    card.setAttribute("aria-checked", "false");

    const cardLabel = document.createElement("span");
    cardLabel.className = "box-style-card-label";
    cardLabel.textContent = label;
    card.appendChild(cardLabel);
    card.appendChild(makeStyleSample(document, id, options.language));
    card.addEventListener("click", () => changeThemeField(options, panel, "boxStyle", id));
    card.addEventListener("keydown", (event) => moveRadioSelection(event, card, cards, options, panel));
    cards.appendChild(card);
    if (id === "custom") cards.appendChild(makeWowCard(document, options));
  }

  region.appendChild(cards);
  picker.appendChild(region);
  panel.appendChild(picker);
  syncBoxSettingsPanel(panel, options.language, options.getTheme());
  return panel;
}

export function syncBoxSettingsPanel(panel: HTMLElement, language: Language, theme: ThemeConfig): void {
  const chatScope = theme.boxScope === "chat";
  const customActive = theme.boxStyle === "custom";
  syncRadios(panel, "boxScope", theme.boxScope);
  syncRadios(panel, "boxFigure", theme.boxFigure);
  setDisabled(panel, "boxFigure", !(BOX_STYLE_REGISTRY[theme.boxStyle].figures?.length));
  const accent = panel.querySelector<HTMLInputElement>("#theme-boxAccentColor-color");
  const hex = panel.querySelector<HTMLInputElement>("#theme-boxAccentColor-hex");
  if (accent) accent.value = theme.boxAccentColor.slice(0, 7);
  if (hex && panel.ownerDocument.activeElement !== hex) {
    hex.value = theme.boxAccentColor.toUpperCase();
    hex.removeAttribute("aria-invalid");
  }
  syncRadios(panel, "boxAccentSource", chatScope ? "fixed" : theme.boxAccentSource);
  setDisabled(panel, "boxAccentSource", chatScope);
  syncRadios(panel, "boxWidth", theme.boxWidth);
  setDisabled(panel, "boxWidth", chatScope);
  const fontToggle = panel.querySelector<HTMLInputElement>("#theme-boxStyleFont");
  if (fontToggle) fontToggle.checked = theme.boxStyleFont;
  const kit = panel.querySelector<HTMLFieldSetElement>("#box-kit-controls");
  if (kit) kit.disabled = !customActive;
  const kitHint = kit?.querySelector<HTMLElement>(":scope > .control-hint");
  if (kitHint) kitHint.style.visibility = customActive ? "hidden" : "visible";
  for (const control of panel.querySelectorAll<HTMLElement>("#box-kit-controls .theme-control[data-theme-field]")) {
    const namePlate = control.dataset.themeField === "boxNamePlate";
    setDisabled(panel, control.dataset.themeField!, !customActive || (chatScope && namePlate), namePlate && customActive);
  }

  syncRange(panel, "boxBorderWidth", theme.boxBorderWidth, language);
  syncRange(panel, "boxRadius", theme.boxRadius, language);
  syncRange(panel, "boxPadding", theme.boxPadding, language);
  syncRadios(panel, "boxCorners", theme.boxCorners);
  const glow = panel.querySelector<HTMLInputElement>("#theme-boxGlow");
  if (glow) glow.checked = theme.boxGlow;
  const namePlate = panel.querySelector<HTMLInputElement>("#theme-boxNamePlate");
  if (namePlate) namePlate.checked = theme.boxNamePlate;

  for (const filter of panel.querySelectorAll<HTMLButtonElement>(".box-category-filter")) {
    filter.setAttribute("aria-pressed", String(filter.dataset.boxCategory === (panel.dataset.boxCategory ?? "all")));
  }
  const category = panel.dataset.boxCategory ?? "all";
  const cards = [...panel.querySelectorAll<HTMLButtonElement>("[data-box-style-option]")];
  for (const card of cards) {
    const styleId = card.dataset.boxStyleOption as BoxStyleId;
    const style = BOX_STYLE_REGISTRY[styleId];
    const checked = styleId === theme.boxStyle;
    card.setAttribute("aria-checked", String(checked));
    card.dataset.selected = String(checked);
    card.hidden = category !== "all" && style.category !== category;
    updateStyleSample(card.querySelector<HTMLElement>(".box-style-sample"), styleId, theme);
  }
  const wowCard = panel.querySelector<HTMLElement>("[data-box-wow-card]");
  if (wowCard) wowCard.hidden = category !== "all" && category !== "fantasy";
  const visibleCards = cards.filter((card) => !card.hidden);
  const active = visibleCards.find((card) => card.getAttribute("aria-checked") === "true") ?? visibleCards[0];
  for (const card of cards) card.tabIndex = card === active ? 0 : -1;
  const title = panel.querySelector<HTMLElement>(".box-picker-title");
  if (title) title.textContent = t(language, "boxStylePickerTitle");
}

function makeGroup(document: Document, title: string): HTMLFieldSetElement {
  const group = document.createElement("fieldset");
  group.className = "settings-group";
  const legend = document.createElement("legend");
  legend.textContent = title;
  group.appendChild(legend);
  return group;
}

function makeControl(document: Document, field: string, span?: "full"): HTMLElement {
  const control = document.createElement("div");
  control.className = "theme-control";
  control.dataset.themeField = field;
  if (span) control.dataset.span = span;
  return control;
}

/** The hint's space is always reserved; setDisabled only toggles its visibility. */
function makeHint(document: Document, language: Language, key: string): HTMLElement {
  const hint = document.createElement("p");
  hint.className = "control-hint";
  hint.textContent = t(language, key);
  hint.style.visibility = "hidden";
  return hint;
}

/** Dims a control like the other tabs do and shows its hint; also disables its form controls. */
function setDisabled(panel: HTMLElement, field: string, disabled: boolean, showHint = true): void {
  const control = panel.querySelector<HTMLElement>(`.theme-control[data-theme-field="${field}"]`);
  if (!control) return;
  control.dataset.disabled = String(disabled);
  for (const element of control.querySelectorAll<HTMLInputElement | HTMLFieldSetElement>("fieldset, input")) {
    element.disabled = disabled;
  }
  const hint = control.querySelector<HTMLElement>(":scope > .control-hint");
  if (hint) hint.style.visibility = disabled && showHint ? "visible" : "hidden";
}

function syncRadios(panel: HTMLElement, field: string, value: string): void {
  for (const input of panel.querySelectorAll<HTMLInputElement>(`input[name="theme-${field}"]`)) {
    input.checked = input.value === value;
    input.tabIndex = input.checked ? 0 : -1;
    input.closest("label")?.classList.toggle("is-selected", input.checked);
  }
}

function makeAccentControl(document: Document, options: BoxSettingsPanelOptions): HTMLElement {
  const field = makeControl(document, "boxAccentColor");
  const head = document.createElement("div");
  head.className = "control-head";
  const label = document.createElement("label");
  label.className = "control-label";
  label.htmlFor = "theme-boxAccentColor-color";
  label.textContent = t(options.language, "fieldBoxAccentColor");
  const line = document.createElement("div");
  line.className = "color-line";
  const color = document.createElement("input");
  color.type = "color";
  color.id = "theme-boxAccentColor-color";
  color.setAttribute("aria-label", label.textContent);
  const hex = document.createElement("input");
  hex.type = "text";
  hex.id = "theme-boxAccentColor-hex";
  hex.className = "hex-control";
  hex.maxLength = 9;
  hex.pattern = "#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?";
  hex.setAttribute("aria-label", `${label.textContent} ${t(options.language, "colorHex")}`);
  color.addEventListener("input", () => {
    hex.value = color.value.toUpperCase();
    hex.removeAttribute("aria-invalid");
    changeThemeField(options, field.closest(".box-settings") as HTMLElement, "boxAccentColor", color.value);
  });
  hex.addEventListener("input", () => {
    const value = hex.value.trim();
    if (!isValidColor(value)) {
      hex.setAttribute("aria-invalid", "true");
      return;
    }
    hex.removeAttribute("aria-invalid");
    color.value = value.slice(0, 7);
    changeThemeField(options, field.closest(".box-settings") as HTMLElement, "boxAccentColor", value.toLowerCase());
  });
  head.appendChild(label);
  line.appendChild(color);
  line.appendChild(hex);
  field.appendChild(head);
  field.appendChild(line);
  return field;
}

function makeRadioGroup<K extends "boxScope" | "boxFigure" | "boxAccentSource" | "boxWidth" | "boxCorners">(
  document: Document,
  options: BoxSettingsPanelOptions,
  fieldName: K,
  choices: ReadonlyArray<readonly [ThemeValues[K] & string, string]>,
  layout: { span?: "full"; hintKey?: string } = {},
): HTMLElement {
  const control = makeControl(document, fieldName, layout.span);
  const group = document.createElement("fieldset");
  group.className = "theme-control";
  group.dataset.boxField = fieldName;
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-label", t(options.language, fieldLabelKey(fieldName)));
  const legend = document.createElement("legend");
  legend.className = "control-label";
  legend.textContent = t(options.language, fieldLabelKey(fieldName));
  const row = document.createElement("div");
  row.className = "segmented-group";
  for (const [value, labelKey] of choices) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = `theme-${fieldName}`;
    input.value = value;
    input.addEventListener("change", () => {
      if (input.checked) changeThemeField(options, control.closest(".box-settings") as HTMLElement, fieldName, value);
    });
    label.appendChild(input);
    label.appendChild(document.createTextNode(t(options.language, labelKey)));
    row.appendChild(label);
  }
  group.appendChild(legend);
  group.appendChild(row);
  control.appendChild(group);
  if (layout.hintKey) control.appendChild(makeHint(document, options.language, layout.hintKey));
  return control;
}

function makeToggle<K extends "boxStyleFont" | "boxGlow" | "boxNamePlate">(
  document: Document,
  options: BoxSettingsPanelOptions,
  fieldName: K,
  hintKey?: string,
): HTMLElement {
  const control = makeControl(document, fieldName);
  const label = document.createElement("label");
  label.className = "control-label toggle-control";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.id = `theme-${fieldName}`;
  input.setAttribute("aria-label", t(options.language, fieldLabelKey(fieldName)));
  input.addEventListener("change", () => {
    changeThemeField(options, control.closest(".box-settings") as HTMLElement, fieldName, input.checked);
  });
  label.appendChild(input);
  label.appendChild(document.createTextNode(t(options.language, fieldLabelKey(fieldName))));
  control.appendChild(label);
  if (hintKey) control.appendChild(makeHint(document, options.language, hintKey));
  return control;
}

function makeKitControls(document: Document, options: BoxSettingsPanelOptions): HTMLElement {
  const kit = makeGroup(document, t(options.language, "boxKitLegend"));
  kit.id = "box-kit-controls";
  kit.dataset.boxKit = "true";
  const hint = makeHint(document, options.language, "boxHintKit");
  kit.appendChild(hint);
  kit.appendChild(makeRangeControl(document, options, "boxBorderWidth", 0, 8, 1));
  kit.appendChild(makeRangeControl(document, options, "boxRadius", 0, 32, 1));
  kit.appendChild(makeRangeControl(document, options, "boxPadding", 0, 24, 1));
  kit.appendChild(makeRadioGroup(document, options, "boxCorners", [["round", "boxCornersRound"], ["cut", "boxCornersCut"]]));
  kit.appendChild(makeToggle(document, options, "boxGlow"));
  kit.appendChild(makeToggle(document, options, "boxNamePlate", "boxHintScopeMessage"));
  for (const input of kit.querySelectorAll<HTMLInputElement>("input")) input.dataset.boxKitControl = "true";
  return kit;
}

function makeRangeControl<K extends "boxBorderWidth" | "boxRadius" | "boxPadding">(
  document: Document,
  options: BoxSettingsPanelOptions,
  fieldName: K,
  min: number,
  max: number,
  step: number,
): HTMLElement {
  const control = makeControl(document, fieldName);
  const head = document.createElement("div");
  head.className = "control-head";
  const label = document.createElement("label");
  label.className = "control-label";
  label.htmlFor = `theme-${fieldName}`;
  label.textContent = t(options.language, fieldLabelKey(fieldName));
  const line = document.createElement("div");
  line.className = "range-line";
  const input = document.createElement("input");
  input.type = "range";
  input.id = `theme-${fieldName}`;
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.setAttribute("aria-label", label.textContent);
  const output = document.createElement("output");
  output.id = `theme-${fieldName}-readout`;
  output.htmlFor = input.id;
  output.className = "value-readout";
  output.setAttribute("aria-hidden", "true");
  input.addEventListener("input", () => {
    output.textContent = rangeValue(options.language, Number(input.value));
    changeThemeField(options, control.closest(".box-settings") as HTMLElement, fieldName, Number(input.value));
  });
  head.appendChild(label);
  line.appendChild(input);
  line.appendChild(output);
  control.appendChild(head);
  control.appendChild(line);
  return control;
}

/** A plain button next to the radio cards: it applies the role-playing chat look instead of picking a style. */
function makeWowCard(document: Document, options: BoxSettingsPanelOptions): HTMLElement {
  const label = t(options.language, "boxWowChat");
  const card = document.createElement("button");
  card.type = "button";
  card.className = "box-style-card box-wow-card";
  card.id = "box-wow-card";
  card.dataset.boxWowCard = "true";
  card.setAttribute("aria-label", label);
  const cardLabel = document.createElement("span");
  cardLabel.className = "box-style-card-label";
  cardLabel.textContent = label;
  const preview = document.createElement("span");
  preview.className = "box-style-preview";
  const sample = document.createElement("span");
  sample.className = "box-wow-sample";
  sample.textContent = `[${ROLE_CHANNEL_DEFINITIONS.subscriber.name[options.language]}] [pixelfox]: ${t(options.language, "boxStyleSampleMessage")}`;
  preview.appendChild(sample);
  card.appendChild(cardLabel);
  card.appendChild(preview);
  card.addEventListener("click", () => options.applyAdventureLook?.());
  return card;
}

function makeStyleSample(document: Document, id: BoxStyleId, language: Language): HTMLElement {
  const preview = document.createElement("span");
  preview.className = "box-style-preview";
  if (BOX_STYLE_REGISTRY[id].figures?.length) preview.classList.add("box-style-preview-figures");
  const line = document.createElement("span");
  line.className = "chat-line box-style-sample";
  line.dataset.boxStyleSample = id;
  line.style.setProperty("font-size", "12px");
  line.style.setProperty("font-weight", "var(--t-box-font-weight, 700)");
  line.style.setProperty("font-family", "var(--t-box-font, var(--t-font-family, Arial, sans-serif))");
  line.style.setProperty("gap", "4px");
  const metadata = document.createElement("span");
  metadata.className = "chat-meta";
  const badges = document.createElement("span");
  badges.className = "chat-badges";
  badges.textContent = "✦";
  const name = document.createElement("span");
  name.className = "chat-name";
  name.textContent = "pixelfox";
  const message = document.createElement("span");
  message.className = "chat-message";
  message.textContent = t(language, "boxStyleSampleMessage");
  metadata.appendChild(badges);
  metadata.appendChild(name);
  line.appendChild(metadata);
  line.appendChild(message);
  for (const figure of BOX_STYLE_REGISTRY[id].figures ?? []) {
    const image = document.createElement("img");
    image.className = "chat-box-figure";
    image.alt = "";
    image.loading = "lazy";
    image.dataset.assetSrc = figure.asset;
    image.dataset.anchor = figure.anchor;
    image.dataset.kind = figure.kind;
    image.dataset.size = figure.size;
    image.dataset.visible = "true";
    if (figure.rotation) image.dataset.rotation = String(figure.rotation);
    line.appendChild(image);
  }
  preview.appendChild(line);
  return preview;
}

export function activateBoxStyleAssets(panel: HTMLElement): void {
  for (const image of panel.querySelectorAll<HTMLImageElement>("img.chat-box-figure[data-asset-src]:not([src])")) {
    image.src = image.dataset.assetSrc!;
  }
}

function updateStyleSample(sample: HTMLElement | null, id: BoxStyleId, theme: ThemeConfig): void {
  if (!sample) return;
  const style = BOX_STYLE_REGISTRY[id];
  const name = sample.querySelector<HTMLElement>(".chat-name");
  const accentSource = theme.boxScope === "chat" ? "fixed" : theme.boxAccentSource;
  const nameColor = accentSource === "name" ? "#b36a2e" : theme.boxAccentColor;
  const backgroundAlpha = theme.backgroundColor.length === 9
    ? Number.parseInt(theme.backgroundColor.slice(7, 9), 16) / 255
    : 1;
  const rowBackground = theme.backgroundOpacity * backgroundAlpha < LEGIBILITY_OUTLINE_OPACITY_THRESHOLD && theme.panelEnabled
    ? theme.panelBackgroundColor
    : theme.backgroundColor;
  const accentColor = nameColor;
  const shades = computeBoxAccentShades(accentColor);
  const paintSurface = style.paint?.surface ?? style.surface;
  const readableBackground = id === "custom" ? rowBackground
    : id === "fenster" && accentSource === "fixed" ? shades.mid
      : id === "fenster" ? "#354148" : id === "stick" ? "#fff7ea" : paintSurface;
  if (name) name.style.setProperty("color", id === "fenster" && accentSource === "fixed"
    ? shades.ink
    : style.paint
      ? boxStyleTextColor(nameColor, style.paint.surface, style.tone)
      : ensureReadableNameColor(nameColor, readableBackground));
  if (id === "none") sample.style.removeProperty("color");
  else if (id === "custom") sample.style.setProperty("color", ensureReadableNameColor(theme.textColor, rowBackground));
  else if (id === "terminal") sample.style.setProperty("color", ensureReadableNameColor(shades.bright, style.surface));
  else sample.style.setProperty("color", boxStyleTextColor(style.paint?.text ?? theme.textColor, paintSurface, style.tone));

  if (id === "none") {
    for (const key of ["boxStyle", "boxTone", "boxWidth", "boxStyleFont", "boxAccentSource", "boxCorners", "boxGlow"] as const) {
      delete sample.dataset[key];
    }
    sample.classList.remove("chat-box-name-plate", "chat-line-newest");
    sample.style.removeProperty("--t-box-font");
    sample.style.removeProperty("--t-box-font-weight");
    sample.style.removeProperty("--t-box-surface");
    sample.style.removeProperty("--t-row-background");
    sample.style.removeProperty("background-color");
    sample.classList.remove("chat-line-painted");
    delete sample.dataset.boxPainted;
    delete sample.dataset.paintFrame;
    delete sample.dataset.boxAccentTarget;
    delete sample.dataset.boxAccentDefault;
    for (const property of BOX_PAINT_VARIABLES) sample.style.removeProperty(property);
    for (const [property] of BOX_ACCENT_PROPERTIES) sample.style.removeProperty(property);
    return;
  }

  sample.dataset.boxStyle = id;
  sample.dataset.boxTone = style.tone;
  sample.dataset.boxWidth = theme.boxWidth;
  sample.dataset.boxStyleFont = String(theme.boxStyleFont);
  sample.dataset.boxAccentSource = accentSource;
  if (style.painted && style.paint) {
    sample.classList.add("chat-line-painted");
    sample.dataset.boxPainted = "true";
    sample.dataset.paintFrame = style.paint.frame;
    sample.dataset.boxAccentTarget = style.paint.accentTarget;
    sample.dataset.boxAccentDefault = String(accentSource === "fixed" && theme.boxAccentColor.toLowerCase() === "#35c8ff");
    for (const [property, value] of Object.entries(boxPaintCssVariables(style))) sample.style.setProperty(property, value);
  } else {
    sample.classList.remove("chat-line-painted");
    delete sample.dataset.boxPainted;
    delete sample.dataset.paintFrame;
    delete sample.dataset.boxAccentTarget;
    delete sample.dataset.boxAccentDefault;
    for (const property of BOX_PAINT_VARIABLES) sample.style.removeProperty(property);
  }
  sample.style.removeProperty("background-color");
  if (id === "custom") {
    const rowSurface = themeRowBackground(theme);
    sample.style.setProperty("--t-box-surface", rowSurface);
    sample.style.setProperty("--t-row-background", rowSurface);
  } else {
    sample.style.removeProperty("--t-box-surface");
    sample.style.removeProperty("--t-row-background");
  }
  for (const [property, shade] of BOX_ACCENT_PROPERTIES) sample.style.setProperty(property, shades[shade]);
  if (theme.boxStyleFont && style.font !== "inherit") {
    sample.style.setProperty("--t-box-font", `"${style.font}", sans-serif`);
    if (style.fontWeight) sample.style.setProperty("--t-box-font-weight", String(style.fontWeight));
    else sample.style.removeProperty("--t-box-font-weight");
  } else {
    sample.style.removeProperty("--t-box-font");
    sample.style.removeProperty("--t-box-font-weight");
  }
  const namePlate = id === "custom" ? theme.boxNamePlate : style.namePlate;
  sample.classList.toggle("chat-box-name-plate", namePlate);
  sample.classList.toggle("chat-line-newest", id === "terminal" || Boolean(style.figures?.some((figure) => figure.kind === "character")));
  if (id === "custom") {
    sample.dataset.boxCorners = theme.boxCorners;
    sample.dataset.boxGlow = String(theme.boxGlow);
    sample.style.setProperty("--t-box-border-width", `${theme.boxBorderWidth}px`);
    sample.style.setProperty("--t-box-radius", `${theme.boxRadius}px`);
    sample.style.setProperty("--t-box-padding", `${theme.boxPadding}px`);
  } else {
    delete sample.dataset.boxCorners;
    delete sample.dataset.boxGlow;
    sample.style.removeProperty("--t-box-border-width");
    sample.style.removeProperty("--t-box-radius");
    sample.style.removeProperty("--t-box-padding");
  }
}

function moveRadioSelection(
  event: KeyboardEvent,
  card: HTMLButtonElement,
  cards: HTMLElement,
  options: BoxSettingsPanelOptions,
  panel: HTMLElement,
): void {
  const visible = [...cards.querySelectorAll<HTMLButtonElement>("[data-box-style-option]")].filter((item) => !item.hidden);
  const index = visible.indexOf(card);
  let next: number | undefined;
  if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % visible.length;
  else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + visible.length) % visible.length;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = visible.length - 1;
  if (next === undefined) return;
  event.preventDefault();
  const target = visible[next]!;
  changeThemeField(options, panel, "boxStyle", target.dataset.boxStyleOption as BoxStyleId);
  target.focus();
}

function changeThemeField<K extends ThemeFieldName>(
  options: BoxSettingsPanelOptions,
  panel: HTMLElement,
  name: K,
  value: ThemeValues[K],
): void {
  const current = options.getTheme()[name];
  if (Object.is(current, value) || (Array.isArray(current) && Array.isArray(value) &&
    current.length === value.length && current.every((item, index) => item === value[index]))) return;
  if (options.setThemeField(name, value)) syncBoxSettingsPanel(panel, options.language, options.getTheme());
}

function syncRange(panel: HTMLElement, name: "boxBorderWidth" | "boxRadius" | "boxPadding", value: number, language: Language): void {
  const input = panel.querySelector<HTMLInputElement>(`#theme-${name}`);
  if (input) input.value = String(value);
  const output = panel.querySelector<HTMLOutputElement>(`#theme-${name}-readout`);
  if (output) output.textContent = rangeValue(language, value);
}

function rangeValue(language: Language, value: number): string {
  return translate(language, "rangeValue", { value, unit: translate(language, "pixelsUnit") });
}

function fieldLabelKey(field: ThemeFieldName): TranslationKey {
  return `field${field[0]!.toUpperCase()}${field.slice(1)}` as TranslationKey;
}

function categoryKey(category: BoxStyleCategory): TranslationKey {
  return `boxCategory${category[0]!.toUpperCase()}${category.slice(1)}` as TranslationKey;
}

function t(language: Language, key: string): string {
  return translate(language, key as TranslationKey);
}
