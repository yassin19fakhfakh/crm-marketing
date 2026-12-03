export const ROOT_SYMBOLS = [
  { match: "demograph",   symbol: "👤" },
  { match: "communicat",  symbol: "📡" },
  { match: "survey",      symbol: "📝" },
  { match: "visit",       symbol: "👁️" },
  { match: "recency",     symbol: "📁" },
  { match: "transaction", symbol: "💳" },
  { match: "campaign",    symbol: "📣" },
  { match: "location",    symbol: "📍" },
  { match: "consent",     symbol: "✅" },
  { match: "encrypted",   symbol: "🔒" },
  { match: "day",         symbol: "⏱️" },
  { match: "segment",     symbol: "🎯" },
  { match: "first name",  symbol: "✍️" },
  { match: "gift",        symbol: "🎁" },
];

export const getRootSymbol = (label) => {
  const normalized = String(label || "").toLowerCase();
  const matched = ROOT_SYMBOLS.find((item) => normalized.includes(item.match));
  return matched?.symbol || "📂";
};

export const buildSavedAudienceRule = (audience, mode) => ({
  ruleType:     "savedSelection",
  audienceId:   audience.audienceId,
  mode,
  label:        audience.name,
  audienceName: audience.name,
  description:  `Saved audience (${mode})`,
});

export const formatAudienceDate = (value) => {
  if (!value) return "No snapshot";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "No snapshot" : date.toLocaleDateString();
};
