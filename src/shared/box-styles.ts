export const BOX_STYLE_IDS = [
  "none", "custom", "kante", "neon", "tech", "stick", "hologramm", "hud", "terminal",
  "platine", "warnband", "runenstein", "elfenranke", "pixel", "fenster", "synthwave", "comic",
] as const;

export type BoxStyleId = (typeof BOX_STYLE_IDS)[number];
export type BoxStyleCategory = "clean" | "scifi" | "fantasy" | "retro" | "cute" | "nature";
export type BoxTone = "dark" | "light";

export interface BoxFigureDecoration {
  asset: string;
  anchor: "top-left" | "top-right" | "bottom-left" | "bottom-right" | "left-edge" | "right-edge";
  visibility: "all" | "newest";
}

export interface BoxStyleDefinition {
  id: BoxStyleId;
  labelKey: string;
  category: BoxStyleCategory;
  tone: BoxTone;
  surface: `#${string}`;
  namePlate: boolean;
  font: string;
  figure?: BoxFigureDecoration;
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
  const background = parseColor(surface);
  if (!foreground || !background) return 0;
  const visible = [foreground.red, foreground.green, foreground.blue].map((channel, index) =>
    channel * foreground.alpha + [background.red, background.green, background.blue][index]! * (1 - foreground.alpha));
  return contrastRatio(visible, [background.red, background.green, background.blue]);
}

export function boxStyleTextColor(color: string, surface: string, tone: BoxTone): string {
  if (boxStyleContrastRatio(color, surface) >= 7) return color;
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
