const DASH = "-";

const datetimeFormatter = new Intl.DateTimeFormat("en-GB", {
  year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit",
});
const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  year: "numeric", month: "short", day: "2-digit",
});
const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", minimumFractionDigits: 2,
});

export const formatDateTime = (value) => {
  if (!value) return DASH;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? DASH : datetimeFormatter.format(date);
};

export const formatDate = (value) => {
  if (!value) return DASH;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? DASH : dateFormatter.format(date);
};

export const formatMoney = (value) => {
  if (typeof value !== "number" || Number.isNaN(value)) return DASH;
  return currencyFormatter.format(value);
};

export const getText = (value) => {
  if (value === null || value === undefined) return DASH;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : DASH;
  }
  return String(value);
};

export const getFullName = (contact) => {
  const firstName = getText(contact?.firstName);
  const lastName  = getText(contact?.lastName);
  if (firstName === DASH && lastName === DASH) return "Unknown contact";
  return `${firstName === DASH ? "" : firstName} ${lastName === DASH ? "" : lastName}`.trim();
};

export const toArray = (value) => (Array.isArray(value) ? value : []);

export { DASH };
