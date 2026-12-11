export const BOX_STYLE_IDS = [
  "none", "custom", "kante", "neon", "tech", "stick", "hologramm", "hud", "terminal",
  "platine", "warnband", "runenstein", "elfenranke", "pixel", "fenster", "synthwave", "comic",
  "katze", "mond", "roboter", "planeten", "astronaut", "drache", "trank", "gruft", "pergament",
  "wald", "tiefsee", "kirschzweig", "mondbluete", "bluetengirlande", "wildblumen", "schneefuchs",
  "kuerbis", "weihnachten", "ostern", "silvester",
] as const;

export type BoxStyleId = (typeof BOX_STYLE_IDS)[number];
export type BoxStyleCategory = "clean" | "scifi" | "fantasy" | "retro" | "cute" | "nature" | "season";
export type BoxTone = "dark" | "light";

export type BoxFigureAnchor = "top-left" | "top-right" | "bottom-left" | "bottom-right" | "bottom-center" | "left-edge" | "right-edge" | "top-strip-right";
export type BoxFigureKind = "ornament" | "character";
export type BoxFigureSize = "character" | "corner" | "root";

export interface BoxFigureDecoration {
  asset: string;
  anchor: BoxFigureAnchor;
  kind: BoxFigureKind;
  size: BoxFigureSize;
  rotation?: 180;
  /** Anchor used instead of `anchor` when the box wraps the whole chat. */
  chatAnchor?: BoxFigureAnchor;
}

export interface BoxPaintTheme {
  surface: string;
  line: string;
  detail: string;
  frame: "single" | "double" | "soft" | "ornate" | "dotted";
  accentTarget: "frame" | "inner" | "detail";
  text?: string;
}

export interface BoxStyleDefinition {
  id: BoxStyleId;
  labelKey: string;
  category: BoxStyleCategory;
  tone: BoxTone;
  surface: `#${string}`;
  namePlate: boolean;
  font: string;
  fontWeight?: 600;
  figures?: readonly BoxFigureDecoration[];
  painted?: boolean;
  paint?: BoxPaintTheme;
}

export const BOX_PAINT_VARIABLES = [
  "--paint-surface", "--paint-line", "--paint-detail", "--paint-text", "--paint-figure",
  "--paint-message-overhang-top", "--paint-message-overhang-bottom", "--paint-message-inner-top",
  "--paint-message-inner-bottom", "--paint-message-left", "--paint-message-right",
  "--paint-root-width",
  "--paint-chat-top", "--paint-chat-bottom", "--paint-chat-bottom-padding", "--paint-chat-left",
  "--paint-chat-right", "--paint-chat-column-left", "--paint-chat-column-right", "--paint-chat-figure-size", "--paint-chat-root-size",
] as const;

export function boxPaintCssVariables(
  style: BoxStyleDefinition,
  figuresEnabled = true,
): Readonly<Partial<Record<(typeof BOX_PAINT_VARIABLES)[number], string>>> {
  if (!style.painted || !style.paint) return {};
  const figures = figuresEnabled ? style.figures ?? [] : [];
  const top = figures.some(({ anchor }) => anchor.startsWith("top-") || anchor.endsWith("-edge"));
  const chatAnchors = figures.map((figure) => ({ ...figure, anchor: figure.chatAnchor ?? figure.anchor }));
  const chatTop = chatAnchors.some(({ anchor }) => anchor.startsWith("top-") || anchor.endsWith("-edge"));
  const bottom = figures.some(({ anchor }) => anchor.startsWith("bottom-"));
  const sideFigures = figures.filter(({ size }) => size !== "root");
  const left = sideFigures.some(({ anchor }) => anchor.endsWith("-left") || anchor === "left-edge");
  const right = sideFigures.some(({ anchor }) => anchor.endsWith("-right") || anchor === "right-edge" || anchor === "top-strip-right");
  const root = figures.some(({ size }) => size === "root");
  const figureSize = left && right
    ? "min(2.4em, calc(var(--t-chat-width, 100vw) * 0.16))"
    : "min(2.9em, calc(var(--t-chat-width, 100vw) * 0.2))";
  const messageGap = "min(0.35em, calc(var(--t-chat-width, 100vw) * 0.02))";
  const rootWidth = root ? "min(4em, calc(var(--t-chat-width, 100vw) * 0.4))" : "4em";
  const messageLeft = left ? `calc(var(--paint-figure) + ${messageGap})` : "min(0.75em, 5vw)";
  const messageRight = right ? `calc(var(--paint-figure) + ${messageGap})` : "min(0.75em, 5vw)";
  const chatSideFigures = chatAnchors.filter(({ size }) => size !== "root");
  const bottomLeft = chatSideFigures.some(({ anchor }) => anchor === "bottom-left");
  const bottomRight = chatSideFigures.some(({ anchor }) => anchor === "bottom-right");
  const leftCorner = figures.some(({ kind, anchor }) => kind === "ornament" && anchor === "top-left");
  const chatColumn = "max(0px, calc(min(22%, var(--paint-chat-figure-size)) - min(0.4em, 6px)))";
  return {
    "--paint-surface": style.paint.surface,
    "--paint-line": style.paint.line,
    "--paint-detail": style.paint.detail,
    "--paint-text": style.paint.text ?? (style.tone === "light" ? "#17181b" : "#f4f7fa"),
    "--paint-figure": figureSize,
    "--paint-message-overhang-top": top || bottom ? "0.9em" : "0em",
    "--paint-message-overhang-bottom": bottom ? "0.35em" : "0em",
    "--paint-message-inner-top": root ? "0.15em" : "0.45em",
    "--paint-message-inner-bottom": root ? "1.2em" : "0.45em",
    "--paint-message-left": messageLeft,
    "--paint-message-right": messageRight,
    "--paint-root-width": rootWidth,
    // One variable sizes the top figures and reserves their space, so the two cannot drift apart.
    "--paint-chat-top": chatTop ? "min(clamp(72px, 26vw, 170px), calc(var(--t-chat-h, 100vh) * 0.22))" : "calc(1px + 0.75em - 0.4em)",
    "--paint-chat-bottom": "1px",
    "--paint-chat-bottom-padding": root ? "calc(var(--paint-chat-root-size) + 0.3em)" : "0.75em",
    "--paint-chat-left": leftCorner ? "calc(1px + 0.75em + min(0.28em, 6px))" : "calc(1px + 0.75em)",
    "--paint-chat-right": "calc(1px + 0.75em)",
    "--paint-chat-column-left": bottomLeft ? chatColumn : "0px",
    "--paint-chat-column-right": bottomRight ? chatColumn : "0px",
    "--paint-chat-figure-size": "min(clamp(64px, 20vw, 130px), 20vw, calc(var(--t-chat-h, 100vh) * 0.22))",
    "--paint-chat-root-size": "min(clamp(36px, 12vw, 64px), calc(var(--t-chat-h, 100vh) * 0.14))",
  };
}

export const BOX_STYLE_REGISTRY: Readonly<Record<BoxStyleId, BoxStyleDefinition>> = {
  none: { id: "none", labelKey: "boxStyleNone", category: "clean", tone: "dark", surface: "#000000", namePlate: false, font: "inherit" },
  custom: { id: "custom", labelKey: "boxStyleCustom", category: "clean", tone: "dark", surface: "#111418", namePlate: false, font: "inherit" },
  kante: { id: "kante", labelKey: "boxStyleKante", category: "clean", tone: "dark", surface: "#07131c", namePlate: false, font: "inherit" },
  neon: { id: "neon", labelKey: "boxStyleNeon", category: "scifi", tone: "dark", surface: "#07131d", namePlate: true, font: "Oxanium" },
  tech: { id: "tech", labelKey: "boxStyleTech", category: "scifi", tone: "dark", surface: "#091720", namePlate: false, font: "Oxanium" },
  stick: { id: "stick", labelKey: "boxStyleStick", category: "cute", tone: "light", surface: "#fff3e7", namePlate: true, font: "Baloo 2" },
  hologramm: { id: "hologramm", labelKey: "boxStyleHologramm", category: "scifi", tone: "dark", surface: "#0a1922", namePlate: false, font: "Oxanium" },
  hud: { id: "hud", labelKey: "boxStyleHud", category: "scifi", tone: "dark", surface: "#101c22", namePlate: false, font: "Oxanium" },
  terminal: { id: "terminal", labelKey: "boxStyleTerminal", category: "scifi", tone: "dark", surface: "#030906", namePlate: false, font: "Share Tech Mono" },
  platine: { id: "platine", labelKey: "boxStylePlatine", category: "scifi", tone: "dark", surface: "#111d27", namePlate: false, font: "Oxanium" },
  warnband: { id: "warnband", labelKey: "boxStyleWarnband", category: "scifi", tone: "dark", surface: "#252a2d", namePlate: false, font: "Oxanium" },
  runenstein: { id: "runenstein", labelKey: "boxStyleRunenstein", category: "fantasy", tone: "light", surface: "#d4d1c9", namePlate: false, font: "Cinzel" },
  elfenranke: { id: "elfenranke", labelKey: "boxStyleElfenranke", category: "fantasy", tone: "dark", surface: "#10241d", namePlate: false, font: "Cinzel" },
  pixel: { id: "pixel", labelKey: "boxStylePixel", category: "retro", tone: "light", surface: "#f4e8bd", namePlate: false, font: "Pixelify Sans" },
  fenster: { id: "fenster", labelKey: "boxStyleFenster", category: "retro", tone: "light", surface: "#c1c6c7", namePlate: true, font: "Arial" },
  synthwave: { id: "synthwave", labelKey: "boxStyleSynthwave", category: "retro", tone: "dark", surface: "#1b102d", namePlate: false, font: "Oxanium" },
  comic: { id: "comic", labelKey: "boxStyleComic", category: "retro", tone: "light", surface: "#fffdf6", namePlate: false, font: "Comic Neue" },
  katze: {
    id: "katze", labelKey: "boxStyleKatze", category: "cute", tone: "light", surface: "#fff0dd", namePlate: true, font: "Baloo 2",
    painted: true, figures: [{ asset: "/assets/boxes/katze.webp", anchor: "top-right", kind: "character", size: "character", chatAnchor: "bottom-right" }],
    paint: { surface: "linear-gradient(135deg, #fff5e7, #f7e4d0)", line: "#58334d", detail: "#75435f", frame: "soft", accentTarget: "inner" },
  },
  mond: {
    id: "mond", labelKey: "boxStyleMond", category: "cute", tone: "dark", surface: "#181e3b", namePlate: false, font: "Cinzel",
    painted: true, figures: [{ asset: "/assets/boxes/mond.webp", anchor: "top-right", kind: "character", size: "character" }],
    paint: { surface: "radial-gradient(circle at 18% 28%, rgba(245, 219, 148, .28) 1px, transparent 2px), radial-gradient(circle at 76% 66%, rgba(245, 219, 148, .2) 1px, transparent 2px), linear-gradient(140deg, #151b36, #292442)", line: "#e9d39a", detail: "#e7ce85", frame: "double", accentTarget: "inner", text: "#f6edce" },
  },
  roboter: {
    id: "roboter", labelKey: "boxStyleRoboter", category: "scifi", tone: "light", surface: "#eaf5fb", namePlate: true, font: "Oxanium",
    painted: true, figures: [{ asset: "/assets/boxes/roboter.webp", anchor: "top-right", kind: "character", size: "character", chatAnchor: "bottom-right" }],
    paint: { surface: "linear-gradient(125deg, #f5fbff, #dcecf5)", line: "#56abc1", detail: "#a9d8e6", frame: "single", accentTarget: "frame", text: "#172b35" },
  },
  planeten: {
    id: "planeten", labelKey: "boxStylePlaneten", category: "scifi", tone: "dark", surface: "#17112f", namePlate: false, font: "Oxanium",
    painted: true, figures: [{ asset: "/assets/boxes/planet.webp", anchor: "top-right", kind: "character", size: "character" }],
    paint: { surface: "radial-gradient(circle at 15% 28%, #d7c6ff 1px, transparent 2px), radial-gradient(circle at 77% 62%, #b7c8ff 1px, transparent 2px), linear-gradient(135deg, #110d27, #2c1e4b)", line: "#a896dd", detail: "#8070b6", frame: "double", accentTarget: "inner" },
  },
  astronaut: {
    id: "astronaut", labelKey: "boxStyleAstronaut", category: "scifi", tone: "dark", surface: "#101d39", namePlate: false, font: "Oxanium",
    painted: true, figures: [{ asset: "/assets/boxes/astronaut.webp", anchor: "right-edge", kind: "character", size: "character" }],
    paint: { surface: "radial-gradient(circle at 12% 18%, #d7e8ff 1px, transparent 2px), radial-gradient(circle at 78% 72%, #d7e8ff 1px, transparent 2px), linear-gradient(145deg, #0c1932, #1d2b48)", line: "#5cc9db", detail: "#d6b766", frame: "double", accentTarget: "frame" },
  },
  drache: {
    id: "drache", labelKey: "boxStyleDrache", category: "fantasy", tone: "dark", surface: "#301819", namePlate: false, font: "Cinzel",
    painted: true, figures: [{ asset: "/assets/boxes/drache.webp", anchor: "top-right", kind: "character", size: "corner" }],
    paint: { surface: "linear-gradient(145deg, #281417, #462322 55%, #2d1618)", line: "#dcb45f", detail: "#c79a45", frame: "double", accentTarget: "inner", text: "#f5e7c7" },
  },
  trank: {
    id: "trank", labelKey: "boxStyleTrank", category: "fantasy", tone: "dark", surface: "#26143a", namePlate: false, font: "Cinzel",
    painted: true, figures: [{ asset: "/assets/boxes/trank.webp", anchor: "bottom-right", kind: "ornament", size: "corner" }],
    paint: { surface: "radial-gradient(circle at 18% 72%, rgba(212, 150, 255, .16) 3px, transparent 4px), radial-gradient(circle at 73% 25%, rgba(212, 150, 255, .13) 2px, transparent 3px), linear-gradient(145deg, #211235, #381b4d)", line: "#b88ce0", detail: "#b483d2", frame: "soft", accentTarget: "inner" },
  },
  gruft: {
    id: "gruft", labelKey: "boxStyleGruft", category: "fantasy", tone: "dark", surface: "#100d17", namePlate: false, font: "Cinzel",
    painted: true, figures: [{ asset: "/assets/boxes/fledermaus.webp", anchor: "top-right", kind: "character", size: "character" }],
    paint: { surface: "linear-gradient(135deg, #0c0a13, #1b1019)", line: "#a52d43", detail: "#8d243d", frame: "single", accentTarget: "inner", text: "#f1e5e2" },
  },
  pergament: {
    id: "pergament", labelKey: "boxStylePergament", category: "fantasy", tone: "light", surface: "#f1e0bc", namePlate: false, font: "Cinzel",
    painted: true, figures: [{ asset: "/assets/boxes/siegel.webp", anchor: "bottom-right", kind: "ornament", size: "corner" }],
    paint: { surface: "linear-gradient(110deg, #d8b785 0%, #f0dfb9 12%, #f7ebce 48%, #ead3a5 88%, #d8b785 100%)", line: "#795037", detail: "#b6804c", frame: "ornate", accentTarget: "inner", text: "#39271c" },
  },
  wald: {
    id: "wald", labelKey: "boxStyleWald", category: "nature", tone: "dark", surface: "#10251d", namePlate: false, font: "Cinzel",
    painted: true, figures: [{ asset: "/assets/boxes/wald.webp", anchor: "bottom-left", kind: "ornament", size: "corner" }],
    paint: { surface: "radial-gradient(circle at 18% 25%, rgba(204, 224, 161, .25) 1px, transparent 2px), radial-gradient(circle at 80% 68%, rgba(204, 224, 161, .18) 1px, transparent 2px), linear-gradient(135deg, #0d211a, #183327)", line: "#8caf83", detail: "#d1c996", frame: "ornate", accentTarget: "inner", text: "#eff4dd" },
  },
  tiefsee: {
    id: "tiefsee", labelKey: "boxStyleTiefsee", category: "nature", tone: "dark", surface: "#0d2832", namePlate: false, font: "Oxanium",
    painted: true, figures: [{ asset: "/assets/boxes/qualle.webp", anchor: "right-edge", kind: "character", size: "character" }],
    paint: { surface: "radial-gradient(circle at 76% 28%, rgba(109, 234, 219, .2) 3px, transparent 4px), radial-gradient(circle at 17% 72%, rgba(109, 234, 219, .15) 2px, transparent 3px), linear-gradient(145deg, #0e4548, #0a2335 72%)", line: "#50c9c4", detail: "#247f88", frame: "double", accentTarget: "frame" },
  },
  kirschzweig: {
    id: "kirschzweig", labelKey: "boxStyleKirschzweig", category: "nature", tone: "dark", surface: "#34263a", namePlate: false, font: "Cormorant Garamond", fontWeight: 600,
    painted: true, figures: [{ asset: "/assets/boxes/kirschzweig.webp", anchor: "top-left", kind: "ornament", size: "corner" }],
    paint: { surface: "linear-gradient(135deg, #271c2c, #453247)", line: "#e3a7b8", detail: "#e7af7c", frame: "double", accentTarget: "inner", text: "#f9e9ce" },
  },
  mondbluete: {
    id: "mondbluete", labelKey: "boxStyleMondbluete", category: "nature", tone: "dark", surface: "#33253b", namePlate: false, font: "Cormorant Garamond", fontWeight: 600,
    painted: true, figures: [
      { asset: "/assets/boxes/bluetenmond.webp", anchor: "top-right", kind: "character", size: "corner" },
      { asset: "/assets/boxes/wurzel.webp", anchor: "bottom-left", kind: "ornament", size: "root" },
    ],
    paint: { surface: "linear-gradient(135deg, #271c2c, #453247)", line: "#dfad91", detail: "#b483af", frame: "double", accentTarget: "inner", text: "#f9e9ce" },
  },
  bluetengirlande: {
    id: "bluetengirlande", labelKey: "boxStyleBluetengirlande", category: "nature", tone: "light", surface: "#fff4e8", namePlate: false, font: "Cormorant Garamond", fontWeight: 600,
    painted: true, figures: [
      { asset: "/assets/boxes/blumen.webp", anchor: "top-left", kind: "ornament", size: "corner" },
      { asset: "/assets/boxes/blumen.webp", anchor: "bottom-right", kind: "ornament", size: "corner", rotation: 180 },
    ],
    paint: { surface: "linear-gradient(135deg, #fff8f1, #f8e6de)", line: "#d98fa5", detail: "#f0bac8", frame: "soft", accentTarget: "inner", text: "#35252d" },
  },
  wildblumen: {
    id: "wildblumen", labelKey: "boxStyleWildblumen", category: "nature", tone: "light", surface: "#e7f3ed", namePlate: false, font: "Baloo 2",
    painted: true, figures: [{ asset: "/assets/boxes/wiese.webp", anchor: "bottom-right", kind: "ornament", size: "corner" }],
    paint: { surface: "linear-gradient(145deg, #e5efff, #d9f2e7 72%)", line: "#7ca99b", detail: "#bddbc8", frame: "soft", accentTarget: "inner", text: "#1c302c" },
  },
  schneefuchs: {
    id: "schneefuchs", labelKey: "boxStyleSchneefuchs", category: "season", tone: "light", surface: "#eaf5fb", namePlate: false, font: "Baloo 2",
    painted: true, figures: [{ asset: "/assets/boxes/fuchs.webp", anchor: "top-right", kind: "character", size: "character" }],
    paint: { surface: "radial-gradient(ellipse at 50% 0%, #ffffff 0 7%, transparent 28%), linear-gradient(145deg, #f2faff, #dceefa)", line: "#8bbddc", detail: "#d9edf8", frame: "soft", accentTarget: "frame", text: "#172c38" },
  },
  kuerbis: {
    id: "kuerbis", labelKey: "boxStyleKuerbis", category: "season", tone: "dark", surface: "#25152e", namePlate: false, font: "Cinzel",
    painted: true, figures: [{ asset: "/assets/boxes/kuerbis.webp", anchor: "bottom-right", kind: "ornament", size: "corner" }],
    paint: { surface: "linear-gradient(140deg, #21132b, #382039)", line: "#eb7933", detail: "#e87830", frame: "double", accentTarget: "inner", text: "#f8e6d6" },
  },
  weihnachten: {
    id: "weihnachten", labelKey: "boxStyleWeihnachten", category: "season", tone: "dark", surface: "#11271f", namePlate: false, font: "Cinzel",
    painted: true, figures: [
      { asset: "/assets/boxes/tanne.webp", anchor: "top-left", kind: "ornament", size: "corner" },
      { asset: "/assets/boxes/lebkuchen.webp", anchor: "top-right", kind: "character", size: "character" },
    ],
    paint: { surface: "linear-gradient(135deg, #0e231d, #18372a)", line: "#d8b962", detail: "#d8b962", frame: "double", accentTarget: "inner", text: "#f1e8c9" },
  },
  ostern: {
    id: "ostern", labelKey: "boxStyleOstern", category: "season", tone: "light", surface: "#e7f3e3", namePlate: false, font: "Baloo 2",
    painted: true, figures: [
      { asset: "/assets/boxes/hase.webp", anchor: "top-right", kind: "character", size: "character" },
      { asset: "/assets/boxes/eier.webp", anchor: "bottom-left", kind: "ornament", size: "corner" },
    ],
    paint: { surface: "linear-gradient(145deg, #eaf5e3, #d8eee0)", line: "#ebcf7a", detail: "#f0d978", frame: "soft", accentTarget: "inner", text: "#263329" },
  },
  silvester: {
    id: "silvester", labelKey: "boxStyleSilvester", category: "season", tone: "dark", surface: "#121c36", namePlate: false, font: "Oxanium",
    painted: true, figures: [{ asset: "/assets/boxes/feuerwerk.webp", anchor: "top-strip-right", kind: "ornament", size: "corner" }],
    paint: { surface: "radial-gradient(circle at 18% 30%, rgba(255, 213, 125, .22) 1px, transparent 2px), radial-gradient(circle at 82% 68%, rgba(237, 135, 192, .2) 1px, transparent 2px), linear-gradient(145deg, #101a33, #202343)", line: "#e2c36e", detail: "#e2c36e", frame: "dotted", accentTarget: "detail" },
  },
};

export function isBoxStyleId(value: unknown): value is BoxStyleId {
  return typeof value === "string" && BOX_STYLE_IDS.includes(value as BoxStyleId);
}

export interface BoxAccentShades {
  bright: string;
  mid: string;
  dark: string;
  translucent: string;
  ink: string;
}

/** Precompute accent colors once in TypeScript so the overlay stays compatible with Chromium 103. */
export function computeBoxAccentShades(color: string): BoxAccentShades {
  const parsed = parseColor(color) ?? { red: 53, green: 200, blue: 255, alpha: 1 };
  const bright = [parsed.red, parsed.green, parsed.blue].map((channel) => mix(channel, 255, 0.28));
  const dark = [parsed.red, parsed.green, parsed.blue].map((channel) => mix(channel, 0, 0.5));
  const ink = contrastRatio([parsed.red, parsed.green, parsed.blue], [0, 0, 0]) >=
    contrastRatio([parsed.red, parsed.green, parsed.blue], [255, 255, 255]) ? "#000000" : "#ffffff";
  const alpha = Number((parsed.alpha * 0.22).toFixed(2));
  return {
    bright: toHex(bright),
    mid: toHex([parsed.red, parsed.green, parsed.blue]),
    dark: toHex(dark),
    translucent: `rgba(${parsed.red}, ${parsed.green}, ${parsed.blue}, ${alpha})`,
    ink,
  };
}

export function boxStyleContrastRatio(color: string, surface: string): number {
  const foreground = parseColor(color);
  const backgrounds = parseGradientSurfaces(surface);
  if (!foreground || backgrounds.length === 0) return 0;
  return Math.min(...backgrounds.map((background) => {
    const visible = [foreground.red, foreground.green, foreground.blue].map((channel, index) =>
      channel * foreground.alpha + [background.red, background.green, background.blue][index]! * (1 - foreground.alpha));
    return contrastRatio(visible, [background.red, background.green, background.blue]);
  }));
}

export function boxStyleTextColor(color: string, surface: string, tone: BoxTone, minimumContrast = 7): string {
  if (boxStyleContrastRatio(color, surface) >= minimumContrast) return color;
  return tone === "light" ? "#17181b" : "#f4f7fa";
}

function parseColor(color: string): { red: number; green: number; blue: number; alpha: number } | undefined {
  if (!/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/iu.test(color)) return undefined;
  return {
    red: Number.parseInt(color.slice(1, 3), 16),
    green: Number.parseInt(color.slice(3, 5), 16),
    blue: Number.parseInt(color.slice(5, 7), 16),
    alpha: color.length === 9 ? Number.parseInt(color.slice(7, 9), 16) / 255 : 1,
  };
}

/** Hex colors of every gradient stop (or the solid color) of a painted surface. */
export function boxPaintSurfaceStops(surface: string): string[] {
  return parseGradientSurfaces(surface).map(({ red, green, blue }) => toHex([red, green, blue]));
}

function parseGradientSurfaces(surface: string): Array<{ red: number; green: number; blue: number }> {
  const gradients = [...surface.matchAll(/linear-gradient\(([^)]*)\)/giu)];
  const stops = gradients.flatMap(([, gradient]) =>
    [...(gradient ?? "").matchAll(/#([\da-f]{6})(?:[\da-f]{2})?\b/giu)]
      .map(([, hex]) => parseColor(`#${hex}`))
      .filter((color): color is NonNullable<typeof color> => Boolean(color)));
  if (stops.length > 0) return stops;
  const solid = parseColor(surface);
  return solid ? [solid] : [];
}

function mix(value: number, target: number, amount: number): number {
  return Math.round(value + (target - value) * amount);
}

function toHex(rgb: number[]): string {
  return `#${rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function contrastRatio(left: number[], right: number[]): number {
  const lighter = Math.max(relativeLuminance(left), relativeLuminance(right));
  const darker = Math.min(relativeLuminance(left), relativeLuminance(right));
  return (lighter + 0.05) / (darker + 0.05);
}

function relativeLuminance(rgb: number[]): number {
  const [red, green, blue] = rgb.map((channel) => {
    const linear = channel / 255;
    return linear <= 0.04045 ? linear / 12.92 : ((linear + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}
