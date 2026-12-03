import {
  DEFAULT_GLOBAL_STYLES,
  EMAIL_WIDTH,
  FONT_OPTIONS,
} from "./blockDefaults";

export const DEFAULT_BLOCK_BACKGROUND = "#ffffff";
export const DEFAULT_CARD_BACKGROUND = "#f7fbff";
export const DEFAULT_TEXT_COLOR = "#1b3046";
export const DEFAULT_LINK_COLOR = "#0f6abf";
export const DEFAULT_BUTTON_BACKGROUND = "#2563eb";

const DEFAULT_ACCENT_COLORS = [
  DEFAULT_LINK_COLOR,
  DEFAULT_BUTTON_BACKGROUND,
  "#0a4d8b",
  "#1d4ed8",
  "#1e40af",
  "#16a34a",
  "#15803d",
  "#14532d",
  "#dc2626",
  "#ff6b57",
  "#d97706",
  "#92400e",
  "#78350f",
  "#ea580c",
  "#c2410c",
  "#9333ea",
  "#6b21a8",
  "#4a044e",
  "#0284c7",
  "#0c4a6e",
  "#082f49",
  "#ca8a04",
  "#713f12",
  "#0f172a",
  "#1e293b",
];

const DEFAULT_SOFT_ACCENT_COLORS = [
  "#e8f2fd",
  "#eff6ff",
  "#dbeafe",
  "#f0fdf4",
  "#dcfce7",
  "#fffbeb",
  "#fde68a",
  "#fed7aa",
  "#fff7ed",
  "#fdf4ff",
  "#e9d5ff",
  "#f0f9ff",
  "#bae6fd",
  "#fef3c7",
  "#fffbeb",
  "#fafaf9",
];

const normalizeColor = (value = "") => String(value || "").trim().toLowerCase();

export const colorsEqual = (left, right) =>
  Boolean(left && right) && normalizeColor(left) === normalizeColor(right);

const isDefaultColor = (value, defaults) =>
  !value || defaults.some((defaultValue) => colorsEqual(value, defaultValue));

const parseHexColor = (value) => {
  const hex = normalizeColor(value).replace(/^#/, "");
  if (!/^[0-9a-f]{6}$/.test(hex)) return null;

  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
  };
};

const toHex = (channel) =>
  Math.max(0, Math.min(255, Math.round(channel)))
    .toString(16)
    .padStart(2, "0");

const mixColor = (color, target, ratio) => {
  const sourceRgb = parseHexColor(color);
  const targetRgb = parseHexColor(target);
  if (!sourceRgb || !targetRgb) return color;

  return `#${toHex(sourceRgb.r + (targetRgb.r - sourceRgb.r) * ratio)}${toHex(
    sourceRgb.g + (targetRgb.g - sourceRgb.g) * ratio,
  )}${toHex(sourceRgb.b + (targetRgb.b - sourceRgb.b) * ratio)}`;
};

export function resolveGlobalStyles(globalStyles = {}) {
  const requestedContentWidth = Number(
    globalStyles.contentWidth || DEFAULT_GLOBAL_STYLES.contentWidth,
  );
  const primaryColor =
    globalStyles.primaryColor ||
    globalStyles.linkColor ||
    DEFAULT_GLOBAL_STYLES.primaryColor ||
    DEFAULT_LINK_COLOR;
  const contentBackground =
    globalStyles.contentBackground ||
    globalStyles.cardBackground ||
    DEFAULT_GLOBAL_STYLES.contentBackground;
  const defaultTextColor =
    globalStyles.defaultTextColor ||
    globalStyles.textColor ||
    DEFAULT_GLOBAL_STYLES.defaultTextColor;

  return {
    ...DEFAULT_GLOBAL_STYLES,
    ...globalStyles,
    bodyBackground:
      globalStyles.bodyBackground || DEFAULT_GLOBAL_STYLES.bodyBackground,
    contentBackground,
    defaultFont: globalStyles.defaultFont || DEFAULT_GLOBAL_STYLES.defaultFont,
    defaultTextColor,
    primaryColor,
    primaryStrongColor:
      globalStyles.primaryStrongColor || mixColor(primaryColor, "#000000", 0.24),
    primarySoftColor:
      globalStyles.primarySoftColor || mixColor(primaryColor, "#ffffff", 0.9),
    primaryBorderColor:
      globalStyles.primaryBorderColor || mixColor(primaryColor, "#ffffff", 0.7),
    linkColor: globalStyles.linkColor || primaryColor,
    contentWidth: Number.isFinite(requestedContentWidth)
      ? Math.min(EMAIL_WIDTH, requestedContentWidth)
      : EMAIL_WIDTH,
    cardRadius:
      globalStyles.cardRadius ??
      globalStyles.borderRadius ??
      globalStyles.containerRadius ??
      DEFAULT_GLOBAL_STYLES.cardRadius,
  };
}

export function resolveBlockBackground(block = {}, globalStyles = {}) {
  const resolvedGlobal = resolveGlobalStyles(globalStyles);
  if (isDefaultColor(block.backgroundColor, [DEFAULT_BLOCK_BACKGROUND])) {
    return resolvedGlobal.contentBackground;
  }

  if (isDefaultColor(block.backgroundColor, DEFAULT_ACCENT_COLORS)) {
    return resolvedGlobal.primaryColor;
  }

  if (isDefaultColor(block.backgroundColor, DEFAULT_SOFT_ACCENT_COLORS)) {
    return resolvedGlobal.primarySoftColor;
  }

  return block.backgroundColor;
}

export function resolveCardBackground(value, globalStyles = {}) {
  const resolvedGlobal = resolveGlobalStyles(globalStyles);
  if (isDefaultColor(value, [DEFAULT_BLOCK_BACKGROUND, DEFAULT_CARD_BACKGROUND])) {
    return resolvedGlobal.contentBackground;
  }

  if (isDefaultColor(value, DEFAULT_SOFT_ACCENT_COLORS)) {
    return resolvedGlobal.primarySoftColor;
  }

  return value;
}

export function resolveTextColor(value, globalStyles = {}) {
  const resolvedGlobal = resolveGlobalStyles(globalStyles);
  return isDefaultColor(value, [
    DEFAULT_TEXT_COLOR,
    DEFAULT_GLOBAL_STYLES.defaultTextColor,
  ])
    ? resolvedGlobal.defaultTextColor
    : value;
}

export function resolveFontFamily(value, globalStyles = {}) {
  const resolvedGlobal = resolveGlobalStyles(globalStyles);
  return !value || value === FONT_OPTIONS[0].value
    ? resolvedGlobal.defaultFont
    : value;
}

export function resolveLinkColor(value, globalStyles = {}) {
  const resolvedGlobal = resolveGlobalStyles(globalStyles);
  return isDefaultColor(value, [DEFAULT_LINK_COLOR, DEFAULT_BUTTON_BACKGROUND])
    ? resolvedGlobal.linkColor
    : value;
}

export function resolveAccentColor(value, globalStyles = {}) {
  const resolvedGlobal = resolveGlobalStyles(globalStyles);
  return isDefaultColor(value, DEFAULT_ACCENT_COLORS)
    ? resolvedGlobal.primaryColor
    : value;
}

export function resolveAccentLineColor(value, globalStyles = {}) {
  const resolvedGlobal = resolveGlobalStyles(globalStyles);
  if (isDefaultColor(value, DEFAULT_ACCENT_COLORS)) {
    return resolvedGlobal.primaryColor;
  }

  if (
    isDefaultColor(value, [
      "#dbe6f1",
      "#e2e8f0",
      "#dbeafe",
      "#dcfce7",
      "#fde68a",
      "#fed7aa",
      "#e9d5ff",
      "#bae6fd",
      "#e7e5e4",
      "#fef3c7",
    ])
  ) {
    return resolvedGlobal.primaryBorderColor;
  }

  return value;
}

export function resolveTextBlockStyles(block = {}, globalStyles = {}) {
  return {
    fontFamily: resolveFontFamily(block.fontFamily, globalStyles),
    color: resolveTextColor(block.color, globalStyles),
  };
}
