import { BOX_STYLE_REGISTRY, boxPaintSurfaceStops, boxStyleTextColor, isBoxStyleId, type BoxStyleCategory, type BoxStyleId } from "./box-styles";

export const SCHEMA_VERSION = 1;
export const LEGIBILITY_MINIMUM_RATIO = 4.5;
export const LEGIBILITY_OUTLINE_OPACITY_THRESHOLD = 0.35;

export const THEME_UI_GROUPS = [
  "Text",
  "Colors",
  "Panel",
  "Layout",
  "Messages",
  "Role Channels",
  "Boxes",
  "Emotes & Effects",
  "Reactions",
  "Channels",
  "Filters",
  "Advanced",
] as const;

export type ThemeUiGroup = (typeof THEME_UI_GROUPS)[number];
export type ThemeControl = "select" | "range" | "color" | "segmented" | "toggle" | "list" | "channels" | "text";

export const FONT_FAMILIES = [
  "Arial",
  "Arial Black",
  "Cinzel",
  "Georgia",
  "Trebuchet MS",
  "Verdana",
] as const;
export type FontFamily = (typeof FONT_FAMILIES)[number];
export type NameColorMode = "tag" | "text";
export type LineOrder = "name-first" | "message-first";
export type Motion = "fade" | "none";
export type MessageLayout = "stack" | "ticker";
export type BoxAccentSource = "fixed" | "name";
export type BoxWidth = "fit" | "full";
export type BoxScope = "message" | "chat";
export type BoxFigure = "newest" | "all" | "off";
export type BoxCorners = "round" | "cut";
/** "style": a box style draws its own colors. "own": Appearance and Layout fields override the style. */
export type BoxColors = "style" | "own";
export type SharedChatLabel = "text" | "pill" | "avatar" | "avatar-pill" | "hidden";
export type ChannelLogin = string;
export const ROLE_CHANNEL_DEFINITIONS = {
  highlighted: { labelKey: "roleHighlighted", name: { de: "Flüstern", en: "Whisper" }, color: "#FF80FF" },
  broadcaster: { labelKey: "roleBroadcaster", name: { de: "Schlachtzug", en: "Raid" }, color: "#FF7F00" },
  moderator: { labelKey: "roleModerator", name: { de: "Offizier", en: "Officer" }, color: "#40C040" },
  vip: { labelKey: "roleVip", name: { de: "Gruppe", en: "Party" }, color: "#AAAAFF" },
  subscriber: { labelKey: "roleSubscriber", name: { de: "Gilde", en: "Guild" }, color: "#40FF40" },
  everyone: { labelKey: "roleEveryone", name: { de: "Allgemein", en: "General" }, color: "#FFC0C0" },
} as const;
export type RoleChannelId = keyof typeof ROLE_CHANNEL_DEFINITIONS;
export type RoleChannelNameField =
  | "roleChannelHighlightedName" | "roleChannelBroadcasterName" | "roleChannelModeratorName"
  | "roleChannelVipName" | "roleChannelSubscriberName" | "roleChannelEveryoneName";
export type RoleChannelColorField =
  | "roleChannelHighlightedColor" | "roleChannelBroadcasterColor" | "roleChannelModeratorColor"
  | "roleChannelVipColor" | "roleChannelSubscriberColor" | "roleChannelEveryoneColor";
export const ROLE_CHANNEL_IDS = Object.keys(ROLE_CHANNEL_DEFINITIONS) as RoleChannelId[];

export function roleChannelNameField(channel: RoleChannelId): RoleChannelNameField {
  return `roleChannel${channel[0]!.toUpperCase()}${channel.slice(1)}Name` as RoleChannelNameField;
}

export function roleChannelColorField(channel: RoleChannelId): RoleChannelColorField {
  return `roleChannel${channel[0]!.toUpperCase()}${channel.slice(1)}Color` as RoleChannelColorField;
}

export const DEFAULT_BOT_NAMES = [
  "nightbot", "streamlabs", "streamelements", "moobot", "fossabot",
  "wizebot", "sery_bot", "deepbot", "phantombot", "coebot",
] as const;

interface ThemeUi {
  group: ThemeUiGroup;
  order: number;
  label: string;
  control: ThemeControl;
}

interface ThemeField<T> {
  defaultValue: T;
  validate(value: unknown): value is T;
  toCssValue(value: T): string;
  ui: ThemeUi;
  range?: { min: number; max: number; step: number; unit: string };
}

const field = <T>(
  defaultValue: T,
  validate: (value: unknown) => value is T,
  toCssValue: (value: T) => string,
  ui: ThemeUi,
  range?: ThemeField<T>["range"],
): ThemeField<T> => ({ defaultValue, validate, toCssValue, ui, ...(range ? { range } : {}) });

const numberIn = (min: number, max: number, step = 0) =>
  (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value) && value >= min && value <= max &&
    (step === 0 || Math.abs((value - min) / step - Math.round((value - min) / step)) < 1e-8);

export const isValidColor = (value: unknown): value is string =>
  typeof value === "string" && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/iu.test(value);

const hasControlCharacters = (value: string): boolean => {
  for (const character of value) {
    const code = character.codePointAt(0);
    if (code !== undefined && ((code >= 0 && code <= 0x1f) || (code >= 0x7f && code <= 0x9f))) return true;
  }
  return false;
};

const isValidRoleChannelName = (value: unknown): value is string =>
  typeof value === "string" && value.trim() === value && Array.from(value).length <= 24 && !hasControlCharacters(value);

export const THEME_FIELDS = {
  fontFamily: field<FontFamily>(
    "Arial",
    (value): value is FontFamily => typeof value === "string" && FONT_FAMILIES.includes(value as FontFamily),
    (value) => `"${value}", sans-serif`,
    { group: "Text", order: 1, label: "Font", control: "select" },
  ),
  fontSize: field(18, numberIn(14, 72, 1), (value) => `${value}px`,
    { group: "Text", order: 2, label: "Text size", control: "range" },
    { min: 14, max: 72, step: 1, unit: "px" }),
  fontWeight: field(600, numberIn(300, 900, 100), (value) => String(value),
    { group: "Text", order: 3, label: "Weight", control: "range" },
    { min: 300, max: 900, step: 100, unit: "unitless" }),
  textShadow: field(0, numberIn(0, 8, 1), (value) => value === 0 ? "none" : `0 1px ${value}px rgba(0, 0, 0, 0.9)`,
    { group: "Text", order: 4, label: "Text shadow", control: "range" },
    { min: 0, max: 8, step: 1, unit: "px" }),
  smallCaps: field(false, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Text", order: 5, label: "Small caps", control: "toggle" }),
  textColor: field("#ffffff", isValidColor, (value) => value,
    { group: "Colors", order: 1, label: "Text color", control: "color" }),
  nameColorMode: field<NameColorMode>("tag", (value): value is NameColorMode => value === "tag" || value === "text",
    (value) => value, { group: "Colors", order: 2, label: "Name color", control: "segmented" }),
  backgroundColor: field("#000000", isValidColor, (value) => value,
    { group: "Colors", order: 3, label: "Background color", control: "color" }),
  backgroundOpacity: field(0.65, numberIn(0, 1, 0.01), (value) => String(value),
    { group: "Colors", order: 4, label: "Background opacity", control: "range" },
    { min: 0, max: 1, step: 0.01, unit: "ratio" }),
  panelEnabled: field(false, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Panel", order: 1, label: "Panel", control: "toggle" }),
  panelBackgroundColor: field("#000000", isValidColor, (value) => value,
    { group: "Panel", order: 2, label: "Panel background", control: "color" }),
  panelBackgroundOpacity: field(0.5, numberIn(0, 1, 0.01), (value) => String(value),
    { group: "Panel", order: 3, label: "Panel background opacity", control: "range" },
    { min: 0, max: 1, step: 0.01, unit: "ratio" }),
  panelBorderWidth: field(0, numberIn(0, 8, 1), (value) => `${value}px`,
    { group: "Panel", order: 4, label: "Panel border width", control: "range" },
    { min: 0, max: 8, step: 1, unit: "px" }),
  panelBorderColor: field("#ffffff", isValidColor, (value) => value,
    { group: "Panel", order: 5, label: "Panel border color", control: "color" }),
  panelRadius: field(8, numberIn(0, 32, 1), (value) => `${value}px`,
    { group: "Panel", order: 6, label: "Panel corner radius", control: "range" },
    { min: 0, max: 32, step: 1, unit: "px" }),
  panelPadding: field(8, numberIn(0, 32, 1), (value) => `${value}px`,
    { group: "Panel", order: 7, label: "Panel padding", control: "range" },
    { min: 0, max: 32, step: 1, unit: "px" }),
  boxStyle: field<BoxStyleId>("none", isBoxStyleId, (value) => value,
    { group: "Boxes", order: 1, label: "Message box", control: "select" }),
  boxScope: field<BoxScope>("message", (value): value is BoxScope => value === "message" || value === "chat",
    (value) => value, { group: "Boxes", order: 0, label: "Box scope", control: "segmented" }),
  boxFigure: field<BoxFigure>("newest", (value): value is BoxFigure => value === "newest" || value === "all" || value === "off",
    (value) => value, { group: "Boxes", order: 1, label: "Figures", control: "segmented" }),
  boxAccentColor: field("#35c8ff", isValidColor, (value) => value,
    { group: "Boxes", order: 2, label: "Box accent", control: "color" }),
  boxAccentSource: field<BoxAccentSource>("fixed", (value): value is BoxAccentSource => value === "fixed" || value === "name",
    (value) => value, { group: "Boxes", order: 3, label: "Accent source", control: "segmented" }),
  boxWidth: field<BoxWidth>("fit", (value): value is BoxWidth => value === "fit" || value === "full",
    (value) => value, { group: "Boxes", order: 4, label: "Box width", control: "segmented" }),
  boxStyleFont: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Boxes", order: 5, label: "Style font", control: "toggle" }),
  boxBorderWidth: field(2, numberIn(0, 8, 1), (value) => `${value}px`,
    { group: "Boxes", order: 6, label: "Box border width", control: "range" },
    { min: 0, max: 8, step: 1, unit: "px" }),
  boxRadius: field(8, numberIn(0, 32, 1), (value) => `${value}px`,
    { group: "Boxes", order: 7, label: "Box corner radius", control: "range" },
    { min: 0, max: 32, step: 1, unit: "px" }),
  boxCorners: field<BoxCorners>("round", (value): value is BoxCorners => value === "round" || value === "cut",
    (value) => value, { group: "Boxes", order: 8, label: "Box corners", control: "segmented" }),
  boxGlow: field(false, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Boxes", order: 9, label: "Box glow", control: "toggle" }),
  boxPadding: field(8, numberIn(0, 24, 1), (value) => `${value}px`,
    { group: "Boxes", order: 10, label: "Box padding", control: "range" },
    { min: 0, max: 24, step: 1, unit: "px" }),
  boxNamePlate: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Boxes", order: 11, label: "Name plate", control: "toggle" }),
  boxColors: field<BoxColors>("style", (value): value is BoxColors => value === "style" || value === "own",
    (value) => value, { group: "Boxes", order: 12, label: "Box colors", control: "segmented" }),
  spacing: field(8, numberIn(0, 32, 1), (value) => `${value}px`,
    { group: "Layout", order: 1, label: "Message spacing", control: "range" },
    { min: 0, max: 32, step: 1, unit: "px" }),
  lineOrder: field<LineOrder>("name-first", (value): value is LineOrder => value === "name-first" || value === "message-first",
    (value) => value, { group: "Layout", order: 2, label: "Line order", control: "segmented" }),
  layout: field<MessageLayout>("stack", (value): value is MessageLayout => value === "stack" || value === "ticker",
    (value) => value, { group: "Layout", order: 3, label: "Layout", control: "segmented" }),
  tickerSpeed: field(80, numberIn(20, 400, 1), (value) => `${value}px`,
    { group: "Layout", order: 4, label: "Ticker speed", control: "range" },
    { min: 20, max: 400, step: 1, unit: "px/s" }),
  emoteSpacing: field(0, numberIn(0, 16, 1), (value) => `${value}px`,
    { group: "Layout", order: 5, label: "Emote spacing", control: "range" },
    { min: 0, max: 16, step: 1, unit: "px" }),
  lifetime: field(120_000, numberIn(1_000, 300_000, 1_000), (value) => `${value}ms`,
    { group: "Messages", order: 1, label: "Lifetime", control: "range" },
    { min: 1_000, max: 300_000, step: 1_000, unit: "ms" }),
  neverFade: field(false, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Messages", order: 2, label: "Never expire", control: "toggle" }),
  maxLines: field(100, numberIn(1, 100, 1), (value) => String(value),
    { group: "Messages", order: 3, label: "Maximum lines", control: "range" },
    { min: 1, max: 100, step: 1, unit: "lines" }),
  maxChatHeight: field(0, numberIn(0, 2_160, 10), (value) => `${value}px`,
    { group: "Messages", order: 4, label: "Maximum chat height", control: "range" },
    { min: 0, max: 2_160, step: 10, unit: "px" }),
  linePadding: field(0, numberIn(0, 16, 1), (value) => `${value}px`,
    { group: "Messages", order: 5, label: "Line padding", control: "range" },
    { min: 0, max: 16, step: 1, unit: "px" }),
  outline: field(0, numberIn(0, 4, 0.5), (value) => `${value}px`,
    { group: "Messages", order: 6, label: "Text outline", control: "range" },
    { min: 0, max: 4, step: 0.5, unit: "px" }),
  motion: field<Motion>("fade", (value): value is Motion => value === "fade" || value === "none",
    (value) => value, { group: "Messages", order: 7, label: "Motion", control: "segmented" }),
  emoteScale: field(1.5, numberIn(0.5, 3, 0.1), (value) => `${value}em`,
    { group: "Messages", order: 10, label: "Emote size", control: "range" },
    { min: 0.5, max: 3, step: 0.1, unit: "em" }),
  gigantifiedScale: field(2.5, numberIn(1, 5, 0.1), (value) => `${value}em`,
    { group: "Messages", order: 11, label: "Gigantified emote size", control: "range" },
    { min: 1, max: 5, step: 0.1, unit: "em" }),
  showBadges: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Messages", order: 12, label: "Show badges", control: "toggle" }),
  backlog: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Messages", order: 14, label: "Recent message backlog", control: "toggle" }),
  nameOnOwnLine: field(false, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Messages", order: 15, label: "Name on own line", control: "toggle" }),
  hideNames: field(false, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Messages", order: 16, label: "Hide names", control: "toggle" }),
  readableNames: field(false, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Messages", order: 17, label: "Readable names", control: "toggle" }),
  showPronouns: field(false, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Messages", order: 13, label: "Show pronouns", control: "toggle" }),
  emotes7tv: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Emotes & Effects", order: 1, label: "7TV emotes", control: "toggle" }),
  emotesBttv: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Emotes & Effects", order: 2, label: "BTTV emotes", control: "toggle" }),
  emotesFfz: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Emotes & Effects", order: 3, label: "FFZ emotes", control: "toggle" }),
  showPaints: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Emotes & Effects", order: 4, label: "7TV paints", control: "toggle" }),
  badges7tv: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Emotes & Effects", order: 5, label: "7TV badges", control: "toggle" }),
  badgesBttv: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Emotes & Effects", order: 6, label: "BTTV badges", control: "toggle" }),
  badgesFfz: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Emotes & Effects", order: 7, label: "FFZ badges", control: "toggle" }),
  badgesChatterino: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Emotes & Effects", order: 8, label: "Chatterino badges", control: "toggle" }),
  badgesHomies: field(false, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Emotes & Effects", order: 9, label: "Chatterino Homies badges", control: "toggle" }),
  showGifs: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Emotes & Effects", order: 10, label: "Show Twitch GIFs", control: "toggle" }),
  gifHeight: field(6, numberIn(2, 12, 0.5), (value) => `${value}em`,
    { group: "Emotes & Effects", order: 11, label: "GIF height", control: "range" },
    { min: 2, max: 12, step: 0.5, unit: "em" }),
  reactionRaid: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Reactions", order: 1, label: "Raid", control: "toggle" }),
  reactionSub: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Reactions", order: 2, label: "New subscription", control: "toggle" }),
  reactionResub: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Reactions", order: 3, label: "Resubscription", control: "toggle" }),
  reactionSubgift: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Reactions", order: 4, label: "Gift subscription", control: "toggle" }),
  reactionBits: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Reactions", order: 5, label: "Bits", control: "toggle" }),
  reactionHypeTrain: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Reactions", order: 6, label: "Hype Train", control: "toggle" }),
  reactionIntensity: field(0.35, numberIn(0, 1, 0.05), (value) => String(value),
    { group: "Reactions", order: 7, label: "Effect intensity", control: "range" },
    { min: 0, max: 1, step: 0.05, unit: "ratio" }),
  reactionSoundEnabled: field(false, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Reactions", order: 8, label: "Sound effects", control: "toggle" }),
  reactionVolume: field(0.4, numberIn(0, 1, 0.05), (value) => String(value),
    { group: "Reactions", order: 9, label: "Sound volume", control: "range" },
    { min: 0, max: 1, step: 0.05, unit: "ratio" }),
  highlightBackgroundColor: field("#ffe680", isValidColor, (value) => value,
    { group: "Messages", order: 8, label: "Highlight background", control: "color" }),
  highlightTextColor: field("#17181b", isValidColor, (value) => value,
    { group: "Messages", order: 9, label: "Highlight text", control: "color" }),
  channels: field<ChannelLogin[]>([], isValidChannelList, (value) => JSON.stringify(value),
    { group: "Channels", order: 1, label: "Channels", control: "channels" }),
  hideNumbers: field(false, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Filters", order: 1, label: "Hide number-only messages", control: "toggle" }),
  filterWords: field<string[]>([], (value): value is string[] => isValidStringList(value, 50, 32), (value) => JSON.stringify(value),
    { group: "Filters", order: 2, label: "Exact words", control: "list" }),
  filterPrefixes: field<string[]>([], (value): value is string[] => isValidStringList(value, 20, 16), (value) => JSON.stringify(value),
    { group: "Filters", order: 3, label: "Message prefixes", control: "list" }),
  hideBots: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Filters", order: 4, label: "Hide bots", control: "toggle" }),
  showSharedChat: field(true, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Filters", order: 5, label: "Show shared chat messages", control: "toggle" }),
  roleChannels: field(false, (value): value is boolean => typeof value === "boolean", (value) => String(value),
    { group: "Role Channels", order: 0, label: "Roles as channels", control: "toggle" }),
  roleChannelHighlightedName: field("", isValidRoleChannelName, (value) => value,
    { group: "Role Channels", order: 1, label: "Highlighted channel name", control: "text" }),
  roleChannelHighlightedColor: field(ROLE_CHANNEL_DEFINITIONS.highlighted.color, isValidColor, (value) => value,
    { group: "Role Channels", order: 2, label: "Highlighted channel color", control: "color" }),
  roleChannelBroadcasterName: field("", isValidRoleChannelName, (value) => value,
    { group: "Role Channels", order: 3, label: "Broadcaster channel name", control: "text" }),
  roleChannelBroadcasterColor: field(ROLE_CHANNEL_DEFINITIONS.broadcaster.color, isValidColor, (value) => value,
    { group: "Role Channels", order: 4, label: "Broadcaster channel color", control: "color" }),
  roleChannelModeratorName: field("", isValidRoleChannelName, (value) => value,
    { group: "Role Channels", order: 5, label: "Moderator channel name", control: "text" }),
  roleChannelModeratorColor: field(ROLE_CHANNEL_DEFINITIONS.moderator.color, isValidColor, (value) => value,
    { group: "Role Channels", order: 6, label: "Moderator channel color", control: "color" }),
  roleChannelVipName: field("", isValidRoleChannelName, (value) => value,
    { group: "Role Channels", order: 7, label: "VIP channel name", control: "text" }),
  roleChannelVipColor: field(ROLE_CHANNEL_DEFINITIONS.vip.color, isValidColor, (value) => value,
    { group: "Role Channels", order: 8, label: "VIP channel color", control: "color" }),
  roleChannelSubscriberName: field("", isValidRoleChannelName, (value) => value,
    { group: "Role Channels", order: 9, label: "Subscriber channel name", control: "text" }),
  roleChannelSubscriberColor: field(ROLE_CHANNEL_DEFINITIONS.subscriber.color, isValidColor, (value) => value,
    { group: "Role Channels", order: 10, label: "Subscriber channel color", control: "color" }),
  roleChannelEveryoneName: field("", isValidRoleChannelName, (value) => value,
    { group: "Role Channels", order: 11, label: "Everyone channel name", control: "text" }),
  roleChannelEveryoneColor: field(ROLE_CHANNEL_DEFINITIONS.everyone.color, isValidColor, (value) => value,
    { group: "Role Channels", order: 12, label: "Everyone channel color", control: "color" }),
  sharedChatLabel: field<SharedChatLabel>("text", (value): value is SharedChatLabel =>
    value === "text" || value === "pill" || value === "avatar" || value === "avatar-pill" || value === "hidden",
  (value) => value, { group: "Messages", order: 18, label: "Shared Chat source label", control: "select" }),
  sharedChatPrefix: field("via", (value): value is string =>
    typeof value === "string" && Array.from(value).length <= 12 && !Array.from(value).some((character) => {
      const codePoint = character.codePointAt(0)!;
      return codePoint < 0x20 || (codePoint >= 0x7f && codePoint <= 0x9f);
    }),
  (value) => value, { group: "Messages", order: 19, label: "Text label prefix", control: "text" }),
  botNames: field<string[]>([...DEFAULT_BOT_NAMES], isValidBotNameList, (value) => JSON.stringify(value),
    { group: "Filters", order: 6, label: "Bot names", control: "list" }),
} as const;

export type ThemeFieldName = keyof typeof THEME_FIELDS;
export type ThemeValues = {
  [K in ThemeFieldName]: (typeof THEME_FIELDS)[K]["defaultValue"];
};
export type ThemeConfig = ThemeValues & { schemaVersion: number };

export function createAdventureLookPatch(language: "de" | "en"): Partial<ThemeValues> {
  return {
    roleChannels: true,
    roleChannelHighlightedName: ROLE_CHANNEL_DEFINITIONS.highlighted.name[language],
    roleChannelBroadcasterName: ROLE_CHANNEL_DEFINITIONS.broadcaster.name[language],
    roleChannelModeratorName: ROLE_CHANNEL_DEFINITIONS.moderator.name[language],
    roleChannelVipName: ROLE_CHANNEL_DEFINITIONS.vip.name[language],
    roleChannelSubscriberName: ROLE_CHANNEL_DEFINITIONS.subscriber.name[language],
    roleChannelEveryoneName: ROLE_CHANNEL_DEFINITIONS.everyone.name[language],
    boxStyle: "custom",
    boxColors: "own",
    boxScope: "chat",
    panelEnabled: false,
    panelBackgroundColor: "#000000",
    panelBackgroundOpacity: 0.85,
    panelBorderColor: "#B98A2F",
    backgroundColor: "#000000",
    backgroundOpacity: 0.85,
    boxAccentColor: "#B98A2F",
    boxBorderWidth: 2,
    boxRadius: 8,
    boxCorners: "round",
    boxPadding: 8,
    boxGlow: false,
    boxNamePlate: false,
    fontFamily: "Cinzel",
    showBadges: true,
  };
}

export const DEFAULTS: ThemeConfig = {
  schemaVersion: SCHEMA_VERSION,
  fontFamily: "Arial",
  fontSize: 18,
  fontWeight: 600,
  textShadow: 0,
  smallCaps: false,
  textColor: "#ffffff",
  nameColorMode: "tag",
  backgroundColor: "#000000",
  backgroundOpacity: 0.65,
  panelEnabled: false,
  panelBackgroundColor: "#000000",
  panelBackgroundOpacity: 0.5,
  panelBorderWidth: 0,
  panelBorderColor: "#ffffff",
  panelRadius: 8,
  panelPadding: 8,
  boxStyle: "none",
  boxScope: "message",
  boxFigure: "newest",
  boxAccentColor: "#35c8ff",
  boxAccentSource: "fixed",
  boxWidth: "fit",
  boxStyleFont: true,
  boxBorderWidth: 2,
  boxRadius: 8,
  boxCorners: "round",
  boxGlow: false,
  boxPadding: 8,
  boxNamePlate: true,
  boxColors: "style",
  spacing: 8,
  lineOrder: "name-first",
  layout: "stack",
  tickerSpeed: 80,
  emoteSpacing: 0,
  lifetime: 120_000,
  neverFade: false,
  maxLines: 100,
  maxChatHeight: 0,
  outline: 0,
  motion: "fade",
  emoteScale: 1.5,
  gigantifiedScale: 2.5,
  showBadges: true,
  backlog: true,
  nameOnOwnLine: false,
  hideNames: false,
  readableNames: false,
  linePadding: 0,
  showPronouns: false,
  emotes7tv: true,
  emotesBttv: true,
  emotesFfz: true,
  showPaints: true,
  badges7tv: true,
  badgesBttv: true,
  badgesFfz: true,
  badgesChatterino: true,
  badgesHomies: false,
  showGifs: true,
  gifHeight: 6,
  reactionRaid: true,
  reactionSub: true,
  reactionResub: true,
  reactionSubgift: true,
  reactionBits: true,
  reactionHypeTrain: true,
  reactionIntensity: 0.35,
  reactionSoundEnabled: false,
  reactionVolume: 0.4,
  highlightBackgroundColor: "#ffe680",
  highlightTextColor: "#17181b",
  channels: [],
  hideNumbers: false,
  filterWords: [],
  filterPrefixes: [],
  hideBots: true,
  showSharedChat: true,
  roleChannels: false,
  roleChannelHighlightedName: "",
  roleChannelHighlightedColor: ROLE_CHANNEL_DEFINITIONS.highlighted.color,
  roleChannelBroadcasterName: "",
  roleChannelBroadcasterColor: ROLE_CHANNEL_DEFINITIONS.broadcaster.color,
  roleChannelModeratorName: "",
  roleChannelModeratorColor: ROLE_CHANNEL_DEFINITIONS.moderator.color,
  roleChannelVipName: "",
  roleChannelVipColor: ROLE_CHANNEL_DEFINITIONS.vip.color,
  roleChannelSubscriberName: "",
  roleChannelSubscriberColor: ROLE_CHANNEL_DEFINITIONS.subscriber.color,
  roleChannelEveryoneName: "",
  roleChannelEveryoneColor: ROLE_CHANNEL_DEFINITIONS.everyone.color,
  sharedChatLabel: "text",
  sharedChatPrefix: "via",
  botNames: [...DEFAULT_BOT_NAMES],
};

export class ThemeValidationError extends TypeError {
  constructor(readonly fieldName: string, message: string) {
    super(`Invalid theme field ${fieldName}: ${message}`);
    this.name = "ThemeValidationError";
  }
}

export function validateTheme(input: unknown): ThemeConfig {
  if (!isRecord(input)) throw new ThemeValidationError("theme", "expected an object");
  const rawVersion = input.schemaVersion;
  if (rawVersion !== undefined && (!Number.isInteger(rawVersion) || (rawVersion as number) < 0 ||
    (rawVersion as number) > SCHEMA_VERSION)) {
    throw new ThemeValidationError("schemaVersion", "unsupported schema version");
  }

  const result = { ...DEFAULTS };
  for (const key of Object.keys(THEME_FIELDS) as ThemeFieldName[]) {
    if (!(key in input)) continue;
    const definition = THEME_FIELDS[key] as ThemeField<ThemeValues[typeof key]>;
    const value = input[key];
    if (!definition.validate(value)) {
      if (key === "boxStyle" && typeof value === "string") continue;
      throw new ThemeValidationError(key, "value is outside its schema");
    }
    (result as unknown as Record<string, unknown>)[key] = value;
  }
  return result;
}

/** Upgrade older stored themes to the current schema; already migrated themes are unchanged. */
export function migrate(input: unknown): ThemeConfig {
  if (!isRecord(input)) throw new ThemeValidationError("theme", "expected an object");
  const version = input.schemaVersion ?? 0;
  if (!Number.isInteger(version) || typeof version !== "number" || version < 0) {
    throw new ThemeValidationError("schemaVersion", "expected a non-negative integer");
  }
  if (version > SCHEMA_VERSION) throw new ThemeValidationError("schemaVersion", "newer schema needs a newer renderer");
  return validateTheme({ ...input, schemaVersion: SCHEMA_VERSION });
}

export function cssVariableName(fieldName: ThemeFieldName): `--t-${string}` {
  const kebab = fieldName.replace(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);
  return `--t-${kebab}`;
}

export function themeCssVariables(theme: ThemeConfig): Record<`--t-${string}`, string> {
  const entries = (Object.keys(THEME_FIELDS) as ThemeFieldName[])
    .filter((key) => !PRIVATE_THEME_FIELDS.has(key) && !BOX_THEME_FIELDS.has(key)).map((key) => {
    const definition = THEME_FIELDS[key] as ThemeField<ThemeValues[typeof key]>;
    return [cssVariableName(key), definition.toCssValue(theme[key])] as const;
  });
  return Object.fromEntries(entries) as Record<`--t-${string}`, string>;
}

const PRIVATE_THEME_FIELDS = new Set<ThemeFieldName>([
  "channels", "hideNumbers", "filterWords", "filterPrefixes", "hideBots", "showSharedChat", "botNames",
]);

const BOX_THEME_FIELDS = new Set<ThemeFieldName>([
  "boxStyle", "boxScope", "boxFigure", "boxAccentColor", "boxAccentSource", "boxWidth", "boxStyleFont", "boxBorderWidth",
  "boxRadius", "boxCorners", "boxGlow", "boxPadding", "boxNamePlate", "boxColors",
]);

/** Shareable appearance keys for gallery looks; overlay-local routing and filtering never cross this boundary. */
export function getShareableThemeKeys(): ThemeFieldName[] {
  return (Object.keys(THEME_FIELDS) as ThemeFieldName[]).filter((key) => !PRIVATE_THEME_FIELDS.has(key));
}

/** Validate a look while retaining only values that can be shared with another overlay. */
export function validateShareableTheme(input: unknown): Partial<ThemeConfig> {
  if (!isRecord(input)) throw new ThemeValidationError("theme", "expected an object");
  const values: Record<string, unknown> = Object.fromEntries(
    getShareableThemeKeys().filter((key) => key in input).map((key) => [key, input[key]]),
  );
  if ("schemaVersion" in input) values.schemaVersion = input.schemaVersion;
  const validated = validateTheme(values);
  return Object.fromEntries(getShareableThemeKeys().map((key) => [key, validated[key]])) as Partial<ThemeConfig>;
}

/** Validate a sparse look patch while retaining only the shareable fields it supplies. */
export function validateShareableThemePatch(input: unknown): Partial<ThemeConfig> {
  if (!isRecord(input)) throw new ThemeValidationError("theme", "expected an object");
  const keys = getShareableThemeKeys().filter((key) => key in input);
  const values: Record<string, unknown> = Object.fromEntries(keys.map((key) => [key, input[key]]));
  if ("schemaVersion" in input) values.schemaVersion = input.schemaVersion;
  const validated = validateTheme(values);
  return Object.fromEntries(keys.map((key) => [key, validated[key]])) as Partial<ThemeConfig>;
}

export function colorWithOpacity(color: string, opacity: number): string {
  const { rgb, alpha } = colorChannels(color);
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${opacity * alpha})`;
}

export function themeRowBackground(theme: ThemeConfig): string {
  return colorWithOpacity(theme.backgroundColor, theme.backgroundOpacity);
}

export function themePanelBackground(theme: ThemeConfig): string {
  return colorWithOpacity(theme.panelBackgroundColor, theme.panelBackgroundOpacity);
}

/** Theme values a box style stands for; picking the style writes them so Appearance shows the real colors. */
export function boxStylePreset(id: BoxStyleId): Partial<ThemeValues> {
  if (id === "none" || id === "custom") return {};
  const style = BOX_STYLE_REGISTRY[id];
  return {
    backgroundColor: style.surface,
    backgroundOpacity: 1,
    panelBackgroundColor: style.surface,
    panelBackgroundOpacity: 1,
    textColor: style.paint?.text ?? (style.tone === "light" ? "#17181b" : "#f4f7fa"),
    panelBorderColor: style.paint?.line ?? (style.tone === "light" ? "#58656f" : "#8aa0b2"),
    panelBorderWidth: 2,
    panelRadius: 8,
    panelPadding: 8,
    textShadow: 0,
    boxStyleFont: true,
    boxColors: "own",
  };
}

type PrefixEntry = { name: { de: string; en: string }; color: string };
export type RolePrefixPresetId = "wow" | "starship" | "tavern" | "arcade" | "plain";
/** Prefix presets in role order: highlighted, broadcaster, moderator, vip, subscriber, everyone. "wow" is ROLE_CHANNEL_DEFINITIONS. */
export const ROLE_PREFIX_PRESETS: Record<RolePrefixPresetId, { labelKey: string; roles: Record<RoleChannelId, PrefixEntry> }> = {
  wow: { labelKey: "rolePrefixPresetWow", roles: ROLE_CHANNEL_DEFINITIONS },
  starship: { labelKey: "rolePrefixPresetStarship", roles: {
    highlighted: { name: { de: "Notruf", en: "Distress" }, color: "#FF5A5A" },
    broadcaster: { name: { de: "Kapitän", en: "Captain" }, color: "#FFB347" },
    moderator: { name: { de: "Brücke", en: "Bridge" }, color: "#2EC4D6" },
    vip: { name: { de: "Gast an Bord", en: "Guest aboard" }, color: "#B388FF" },
    subscriber: { name: { de: "Crew", en: "Crew" }, color: "#5AA9FF" },
    everyone: { name: { de: "Funk", en: "Comms" }, color: "#8FA8BA" },
  } },
  tavern: { labelKey: "rolePrefixPresetTavern", roles: {
    highlighted: { name: { de: "Geheim", en: "Secret" }, color: "#C58AE0" },
    broadcaster: { name: { de: "Thron", en: "Throne" }, color: "#E0A030" },
    moderator: { name: { de: "Wache", en: "Guard" }, color: "#E07B39" },
    vip: { name: { de: "Ehrengast", en: "Guest of honour" }, color: "#D9B65C" },
    subscriber: { name: { de: "Gefährten", en: "Companions" }, color: "#7FB85A" },
    everyone: { name: { de: "Schankraum", en: "Taproom" }, color: "#C49A6C" },
  } },
  arcade: { labelKey: "rolePrefixPresetArcade", roles: {
    highlighted: { name: { de: "Bonus", en: "Bonus" }, color: "#FF4FD8" },
    broadcaster: { name: { de: "Endboss", en: "Final boss" }, color: "#FF5252" },
    moderator: { name: { de: "Schiri", en: "Ref" }, color: "#F2C200" },
    vip: { name: { de: "Highscore", en: "High score" }, color: "#2BC8F0" },
    subscriber: { name: { de: "Team", en: "Team" }, color: "#3DD65C" },
    everyone: { name: { de: "Lobby", en: "Lobby" }, color: "#9C94F0" },
  } },
  plain: { labelKey: "rolePrefixPresetPlain", roles: {
    highlighted: { name: { de: "Hervorgehoben", en: "Highlighted" }, color: "#E8A24F" },
    broadcaster: { name: { de: "Streamer", en: "Streamer" }, color: "#E8586F" },
    moderator: { name: { de: "Mod", en: "Mod" }, color: "#3FAF6A" },
    vip: { name: { de: "VIP", en: "VIP" }, color: "#AD78E6" },
    subscriber: { name: { de: "Sub", en: "Sub" }, color: "#5594E0" },
    everyone: { name: { de: "Chat", en: "Chat" }, color: "#9AA3AC" },
  } },
};
export const ROLE_PREFIX_PRESET_IDS = Object.keys(ROLE_PREFIX_PRESETS) as RolePrefixPresetId[];

/** Names and colors of every role for one preset. Does not touch roleChannels (on/off). */
export function rolePrefixPresetPatch(preset: RolePrefixPresetId, language: "de" | "en"): Partial<ThemeValues> {
  const patch: Record<string, string> = {};
  for (const role of ROLE_CHANNEL_IDS) {
    const entry = ROLE_PREFIX_PRESETS[preset].roles[role];
    patch[roleChannelNameField(role)] = entry.name[language];
    patch[roleChannelColorField(role)] = entry.color;
  }
  return patch as Partial<ThemeValues>;
}

const ROLE_PREFIX_CATEGORY_PRESET: Partial<Record<BoxStyleCategory, RolePrefixPresetId>> = { scifi: "starship", fantasy: "tavern", retro: "arcade" };

const PRESET_NAMES: ReadonlySet<string> = new Set(
  Object.values(ROLE_PREFIX_PRESETS).flatMap((preset) => Object.values(preset.roles).flatMap((entry) => [entry.name.de, entry.name.en])),
);

/**
 * Prefix fill for picking a box style. A role is replaced (name and color) only when its name is empty or a preset
 * name in either language, so hand-typed names stay. Never touches roleChannels.
 */
export function boxStylePrefixPatch(theme: ThemeConfig, id: BoxStyleId, language: "de" | "en"): Partial<ThemeValues> {
  const preset = rolePrefixPresetPatch(ROLE_PREFIX_CATEGORY_PRESET[BOX_STYLE_REGISTRY[id].category] ?? "plain", language) as Record<string, string>;
  const patch: Record<string, string> = {};
  for (const role of ROLE_CHANNEL_IDS) {
    const nameField = roleChannelNameField(role);
    const current = theme[nameField];
    if (current !== "" && !PRESET_NAMES.has(current)) continue;
    patch[nameField] = preset[nameField]!;
    const colorField = roleChannelColorField(role);
    patch[colorField] = preset[colorField]!;
  }
  return patch as Partial<ThemeValues>;
}

/** Patch for picking a box style: its preset, or for none/custom the defaults of every field still at the old preset. */
export function boxStyleChangePatch(theme: ThemeConfig, id: BoxStyleId, language?: "de" | "en"): Partial<ThemeValues> {
  const prefixes = language ? boxStylePrefixPatch(theme, id, language) : {};
  const preset = boxStylePreset(id);
  if (Object.keys(preset).length > 0) return { ...prefixes, boxStyle: id, ...preset };
  const patch: Record<string, unknown> = { ...prefixes, boxStyle: id, boxColors: "own" };
  for (const [name, value] of Object.entries(boxStylePreset(theme.boxStyle))) {
    if (name !== "boxColors" && theme[name as ThemeFieldName] === value) patch[name] = DEFAULTS[name as ThemeFieldName];
  }
  return patch as Partial<ThemeValues>;
}

const PRESET_FIELD_NAMES = Object.keys(boxStylePreset("kante")) as ThemeFieldName[];
const PANEL_PRESET_FIELDS: readonly ThemeFieldName[] = [
  "panelBackgroundColor", "panelBackgroundOpacity", "panelBorderColor", "panelBorderWidth", "panelRadius", "panelPadding",
];

/**
 * The first edit of a preset field on a saved overlay in "style" mode switches it to "own". Only fields that had no
 * visible effect until now are seeded from the style (or the row background for custom), so nothing else moves.
 */
export function boxEditPatch(theme: ThemeConfig, patch: Partial<ThemeValues>): Partial<ThemeValues> {
  if (theme.boxColors !== "style" || "boxStyle" in patch || theme.boxStyle === "none") return patch;
  const painted = theme.boxStyle !== "custom" && Boolean(BOX_STYLE_REGISTRY[theme.boxStyle].painted);
  if (!Object.keys(patch).some((name) => name !== "boxColors" && (PRESET_FIELD_NAMES.includes(name as ThemeFieldName) || (painted && name === "linePadding")))) return patch;
  const seed: Record<string, unknown> = { boxColors: "own" };
  const chat = theme.boxScope === "chat";
  if (theme.boxStyle === "custom") {
    if (chat && theme.panelEnabled) {
      seed.panelBackgroundColor = theme.backgroundColor;
      seed.panelBackgroundOpacity = theme.backgroundOpacity;
    }
    return { ...seed, ...patch } as Partial<ThemeValues>;
  }
  const preset = boxStylePreset(theme.boxStyle) as Record<string, unknown>;
  const style = BOX_STYLE_REGISTRY[theme.boxStyle];
  for (const name of ["backgroundColor", "backgroundOpacity", "textShadow"]) seed[name] = preset[name];
  const surface = style.paint?.surface ?? style.surface;
  if (painted) seed.linePadding = 0;
  if (style.paint?.text || theme.boxStyle === "terminal" || boxStyleTextColor(theme.textColor, surface, style.tone) !== theme.textColor) seed.textColor = preset.textColor;
  if (chat) for (const name of PANEL_PRESET_FIELDS) seed[name] = preset[name];
  return { ...seed, ...patch } as Partial<ThemeValues>;
}

/**
 * The value of a field the user changed away from the active style's preset, otherwise undefined
 * (the style then draws its own version of that part).
 */
export function boxOverride<K extends ThemeFieldName>(theme: ThemeConfig, name: K): ThemeValues[K] | undefined {
  if (theme.boxColors !== "own" || theme.boxStyle === "none") return undefined;
  const preset = boxStylePreset(theme.boxStyle)[name];
  return preset !== undefined && theme[name] === preset ? undefined : theme[name];
}

/**
 * The surface a styled box must draw instead of its own, or undefined to keep the style's version.
 * Whole-chat scope with a panel uses the panel colors; custom only follows the panel there.
 */
export function boxSurfaceOverride(theme: ThemeConfig): { color: string; opacity: number } | undefined {
  if (theme.boxStyle === "none" || theme.boxColors !== "own") return undefined;
  const panel = theme.boxScope === "chat" && theme.panelEnabled;
  if (theme.boxStyle === "custom" && !panel) return undefined;
  const colorName = panel ? "panelBackgroundColor" : "backgroundColor";
  const opacityName = panel ? "panelBackgroundOpacity" : "backgroundOpacity";
  if (boxOverride(theme, colorName) === undefined && boxOverride(theme, opacityName) === undefined) return undefined;
  return { color: theme[colorName], opacity: theme[opacityName] };
}

export function ensureTagColorContrast(color: string, theme: ThemeConfig): string {
  if (!isValidColor(color)) return color;

  const background = colorChannels(theme.backgroundColor);
  const counterpart = colorChannels(counterpartColor(theme.backgroundColor)).rgb;
  const rowBackground = composite(background.rgb, counterpart, background.alpha * theme.backgroundOpacity);
  const foreground = colorChannels(color);
  const visibleColor = composite(foreground.rgb, rowBackground, foreground.alpha);
  if (contrast(visibleColor, rowBackground) >= 3) return color;

  const black = [0, 0, 0];
  const white = [255, 255, 255];
  const target = contrast(black, rowBackground) > contrast(white, rowBackground) ? black : white;
  let low = 0;
  let high = 1;
  for (let iteration = 0; iteration < 24; iteration += 1) {
    const amount = (low + high) / 2;
    const candidate = visibleColor.map((channel, index) => channel + (target[index]! - channel) * amount);
    if (contrast(candidate, rowBackground) >= 3) high = amount;
    else low = amount;
  }
  const adjusted = visibleColor.map((channel, index) => {
    const candidate = channel + (target[index]! - channel) * high;
    return target[index]! > channel ? Math.ceil(candidate) : Math.floor(candidate);
  });
  return `#${adjusted.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

/** Adjust a valid foreground along its HSL lightness axis until it meets 4.5:1 contrast. */
export function ensureReadableNameColor(color: string, backgroundColor: string): string {
  if (!isValidColor(color) || !isValidColor(backgroundColor)) return color;

  const background = colorChannels(backgroundColor).rgb;
  const foreground = colorChannels(color);
  if (contrast(composite(foreground.rgb, background, foreground.alpha), background) >= LEGIBILITY_MINIMUM_RATIO) return color;

  const { hue, saturation, lightness } = rgbToHsl(foreground.rgb);
  const dark = hslToRgb(hue, saturation, 0);
  const light = hslToRgb(hue, saturation, 1);
  let alpha = foreground.alpha;
  let darkContrast = contrast(composite(dark, background, alpha), background);
  let lightContrast = contrast(composite(light, background, alpha), background);
  if (Math.max(darkContrast, lightContrast) < LEGIBILITY_MINIMUM_RATIO) {
    alpha = 1;
    darkContrast = contrast(dark, background);
    lightContrast = contrast(light, background);
  }
  const lighten = lightContrast >= darkContrast;
  const target = lighten ? 1 : 0;
  let low = lighten ? lightness : target;
  let high = lighten ? target : lightness;
  let passing = target;
  for (let iteration = 0; iteration < 32; iteration += 1) {
    const midpoint = (low + high) / 2;
    const candidate = hslToRgb(hue, saturation, midpoint);
    const meets = contrast(composite(candidate, background, alpha), background) >= LEGIBILITY_MINIMUM_RATIO;
    if (lighten) {
      if (meets) { high = midpoint; passing = midpoint; }
      else low = midpoint;
    } else if (meets) {
      low = midpoint;
      passing = midpoint;
    } else high = midpoint;
  }
  const adjusted = hslToRgb(hue, saturation, passing);
  const rgb = `#${adjusted.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
  const result = alpha < 1
    ? `${rgb}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`
    : rgb;
  return result;
}

/** Keep the hue of a color readable on every stop of a painted surface (all stops share one tone). */
export function ensureReadableOnPaint(color: string, surface: string): string {
  return boxPaintSurfaceStops(surface).reduce((adjusted, stop) => ensureReadableNameColor(adjusted, stop), color);
}

export function effectiveOutline(theme: ThemeConfig): { width: number; color: string } {
  const surface = boxSurfaceOverride(theme);
  const opacity = surface
    ? surface.opacity * colorChannels(surface.color).alpha
    : theme.backgroundOpacity * colorChannels(theme.backgroundColor).alpha;
  const forced = opacity < LEGIBILITY_OUTLINE_OPACITY_THRESHOLD;
  return {
    width: forced ? Math.max(1, theme.outline) : theme.outline,
    color: counterpartColor(theme.textColor),
  };
}

export interface TextLegibilityEstimate {
  againstBlack: boolean;
  againstWhite: boolean;
  meetsOnBoth: boolean;
  contrastOnBlack: number;
  contrastOnWhite: number;
}

/** Estimate WCAG contrast after compositing a translucent message background on either video extreme. */
export function estimateTextLegibility(
  textColor: string,
  backgroundColor: string,
  backgroundOpacity: number,
  minimumRatio = LEGIBILITY_MINIMUM_RATIO,
): TextLegibilityEstimate {
  if (!isValidColor(textColor) || !isValidColor(backgroundColor) || !numberIn(0, 1)(backgroundOpacity)) {
    throw new ThemeValidationError("legibility", "invalid color or opacity");
  }
  const black = [0, 0, 0];
  const white = [255, 255, 255];
  const background = colorChannels(backgroundColor);
  const foreground = colorChannels(textColor);
  const contrastOnBlack = contrast(
    composite(foreground.rgb, composite(background.rgb, black, background.alpha * backgroundOpacity), foreground.alpha),
    composite(background.rgb, black, background.alpha * backgroundOpacity),
  );
  const contrastOnWhite = contrast(
    composite(foreground.rgb, composite(background.rgb, white, background.alpha * backgroundOpacity), foreground.alpha),
    composite(background.rgb, white, background.alpha * backgroundOpacity),
  );
  const againstBlack = contrastOnBlack >= minimumRatio;
  const againstWhite = contrastOnWhite >= minimumRatio;
  return { againstBlack, againstWhite, meetsOnBoth: againstBlack && againstWhite, contrastOnBlack, contrastOnWhite };
}

/** True for a color that needs dark text on it. */
export function isLightColor(color: string): boolean {
  return counterpartColor(color) === "#000000";
}

function counterpartColor(color: string): string {
  const { rgb } = colorChannels(color);
  const luminance = linear(rgb[0]) * 0.2126 + linear(rgb[1]) * 0.7152 + linear(rgb[2]) * 0.0722;
  return luminance < 0.5 ? "#ffffff" : "#000000";
}

function colorChannels(color: string): { rgb: number[]; alpha: number } {
  const hex = color.slice(1);
  return {
    rgb: [0, 2, 4].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16)),
    alpha: hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) / 255 : 1,
  };
}

function composite(foreground: number[], background: number[], alpha: number): number[] {
  return foreground.map((channel, index) => channel * alpha + background[index]! * (1 - alpha));
}

function contrast(first: number[], second: number[]): number {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0]! + 0.05) / (values[1]! + 0.05);
}

function luminance(rgb: number[]): number {
  return linear(rgb[0]!) * 0.2126 + linear(rgb[1]!) * 0.7152 + linear(rgb[2]!) * 0.0722;
}

function rgbToHsl(rgb: number[]): { hue: number; saturation: number; lightness: number } {
  const [red, green, blue] = rgb.map((channel) => channel / 255) as [number, number, number];
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const delta = maximum - minimum;
  const lightness = (maximum + minimum) / 2;
  if (delta === 0) return { hue: 0, saturation: 0, lightness };
  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  const hue = maximum === red ? ((green - blue) / delta) % 6
    : maximum === green ? (blue - red) / delta + 2
    : (red - green) / delta + 4;
  return { hue: ((hue * 60) + 360) % 360, saturation, lightness };
}

function hslToRgb(hue: number, saturation: number, lightness: number): number[] {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const sector = hue / 60;
  const secondary = chroma * (1 - Math.abs((sector % 2) - 1));
  const match = lightness - chroma / 2;
  const channels = sector < 1 ? [chroma, secondary, 0]
    : sector < 2 ? [secondary, chroma, 0]
    : sector < 3 ? [0, chroma, secondary]
    : sector < 4 ? [0, secondary, chroma]
    : sector < 5 ? [secondary, 0, chroma]
    : [chroma, 0, secondary];
  return channels.map((channel) => Math.round((channel + match) * 255));
}

function linear(channel: number): number {
  const normalized = channel / 255;
  return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidStringList(value: unknown, maximumItems: number, maximumLength: number): value is string[] {
  return Array.isArray(value) && value.length <= maximumItems && value.every((item) =>
    typeof item === "string" && item.length > 0 && item.length <= maximumLength && item === item.trim());
}

function isValidChannelList(value: unknown): value is ChannelLogin[] {
  if (!Array.isArray(value) || value.length > 5) return false;
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string" || !/^[a-z0-9_]{1,25}$/iu.test(item)) return false;
    const normalized = item.toLowerCase();
    if (seen.has(normalized)) return false;
    seen.add(normalized);
  }
  return true;
}

function isValidBotNameList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= 50 && value.every((item) =>
    typeof item === "string" && /^[a-z0-9_]{1,32}$/iu.test(item));
}
