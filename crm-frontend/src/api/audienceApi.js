import axios from "axios";
import api, { getApiBaseUrlHint } from "./axiosConfig";

const unwrap = (response) => response.data;
const AI_REQUEST_TIMEOUT_MS = 90000;
const aiRequestConfig = { timeout: AI_REQUEST_TIMEOUT_MS };

const formatRetryDelay = (rawDelay) => {
  const text = String(rawDelay || "")
    .trim()
    .toLowerCase();
  if (!text) return "";

  const match = text.match(
    /^(?:(\d+(?:\.\d+)?)\s*h)?\s*(?:(\d+(?:\.\d+)?)\s*m)?\s*(?:(\d+(?:\.\d+)?)\s*s)?$/,
  );
  if (!match) return "";

  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);
  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    !Number.isFinite(seconds)
  ) {
    return "";
  }

  const totalSeconds = Math.max(
    1,
    Math.round(hours * 3600 + minutes * 60 + seconds),
  );

  const hh = Math.floor(totalSeconds / 3600);
  const mm = Math.floor((totalSeconds % 3600) / 60);
  const ss = totalSeconds % 60;

  if (hh > 0) return `${hh} h ${mm} min ${ss} s`;
  if (mm > 0) return `${mm} min ${ss} s`;
  return `${ss} s`;
};

const normalizeRateLimitMessage = (rawMessage) => {
  const text = String(rawMessage || "").trim();
  if (!text) return "";

  const isGroqRateLimit =
    /groq\s*429/i.test(text) || /rate limit reached for model/i.test(text);
  if (!isGroqRateLimit) return text;

  const retryMatch = text.match(/please try again in\s+([0-9hms.\s]+)/i);
  const retryAfter = retryMatch?.[1]?.replace(/[.\s"]+$/g, "").trim();
  const prettyRetryDelay = formatRetryDelay(retryAfter);

  if (prettyRetryDelay) {
    return `Le service IA est momentanement surcharge. Merci de reessayer dans ${prettyRetryDelay}.`;
  }

  if (retryAfter) {
    return `Le service IA est momentanement surcharge. Merci de reessayer dans quelques minutes.`;
  }

  return "Le service IA est momentanement surcharge. Merci de reessayer dans quelques minutes.";
};

const normalizeAiProviderMessage = (rawMessage) => {
  const text = normalizeRateLimitMessage(rawMessage);
  if (!text) return "";

  if (/timeout|timed out|request was canceled/i.test(text)) {
    return "La reponse IA prend trop de temps. Le backend est joignable, mais le service IA externe peut etre lent ou indisponible.";
  }

  if (/apikey|api key|cle .*api|clé .*api/i.test(text) && /missing|manquante|manquant/i.test(text)) {
    return "Cle API IA manquante. Configurez Groq:ApiKey, OpenRouter:ApiKey ou Nvidia:ApiKey dans les user-secrets du backend.";
  }

  return text;
};

const STACK_TRACE_MARKERS = [
  " at ",
  "System.",
  "Microsoft.",
  "SqlException",
  "ClientConnectionId:",
  "<!DOCTYPE html",
  "<html",
];

const sanitizeServerMessage = (rawMessage) => {
  const text = String(rawMessage || "").trim();
  if (!text) return "";

  const looksLikeStackTrace =
    text.length > 350 ||
    STACK_TRACE_MARKERS.some((marker) => text.includes(marker));

  if (looksLikeStackTrace) {
    if (/sql|database|connection/i.test(text)) {
      return "La base de donnees est indisponible. Verifiez SQL Server et la configuration DefaultConnection.";
    }
    return "";
  }

  return text
    .split(/\r?\n/)[0]
    .replace(/\s+/g, " ")
    .trim();
};

export const getApiErrorMessage = (error, fallback = "API request failed.") => {
  if (axios.isAxiosError(error)) {
    const isTimeout =
      error.code === "ECONNABORTED" || /timeout/i.test(error.message || "");
    if (isTimeout) {
      return "La reponse IA prend trop de temps. Le backend est joignable, mais le service IA externe peut etre lent ou mal configure. Verifiez les cles Groq/OpenRouter/Nvidia si le probleme continue.";
    }

    if (!error.response) {
      return `Impossible de contacter le backend. Verifiez que l API tourne sur ${getApiBaseUrlHint()}.`;
    }

    if (error.response.status === 503) {
      return "Le backend ne peut pas joindre SQL Server. Verifiez que l instance SQL est demarree.";
    }

    const payload = error.response?.data;
    const candidates = [
      payload?.error?.message,
      payload?.detail,
      payload?.title,
      typeof payload === "string" ? payload : "",
      error.message,
    ];

    for (const candidate of candidates) {
      const message = normalizeAiProviderMessage(
        sanitizeServerMessage(candidate),
      );
      if (message) return message;
    }

    if (error.response?.status === 429) {
      return "Le service est temporairement limite. Merci de reessayer dans quelques minutes.";
    }
  }
  return fallback;
};

export const getTree = () => api.get("/api/segments/tree").then(unwrap);
export const estimateAudience = (rules) =>
  api.post("/api/audience/estimate", { rules }).then(unwrap);
export const previewAudience = (rules) =>
  api.post("/api/audience/preview", { rules }).then(unwrap);
export const getAudienceIds = (rules, page = 1, pageSize = 500) =>
  api.post("/api/audience/ids", { rules, page, pageSize }).then(unwrap);
export const describeAudience = (builderJson) =>
  api.post("/api/ai/describe", { builderJson }, aiRequestConfig).then(unwrap);
export const explainAudience = (builderJson) =>
  api.post("/api/ai/explain", { builderJson }, aiRequestConfig).then(unwrap);
export const validateAudience = (
  builderJson,
  question,
  partialBuilderJson = null,
) =>
  api
    .post(
      "/api/ai/validate",
      { builderJson, question, partialBuilderJson },
      aiRequestConfig,
    )
    .then(unwrap);
export const generateAudience = (prompt) =>
  api.post("/api/ai/generate", { prompt }, aiRequestConfig).then(unwrap);
export const modifyAudience = ({
  existingFormula = null,
  instruction = "",
} = {}) =>
  api
    .post(
      "/api/ai/modify",
      {
        existingFormula,
        instruction,
      },
      aiRequestConfig,
    )
    .then(unwrap);
export const confirmGeneratedAudience = ({
  sessionId = "",
  userResponse = "",
  conversationHistory = [],
  selectedNodeCodes = [],
  prompt = "",
} = {}) =>
  api
    .post(
      "/api/ai/generate/confirm",
      {
        sessionId,
        userResponse,
        conversationHistory,
        selectedNodeCodes,
        prompt,
      },
      aiRequestConfig,
    )
    .then(unwrap);
export const confirmModifiedAudience = ({
  existingFormula = null,
  instruction = "",
  selectedNodeCodes = [],
} = {}) =>
  api
    .post(
      "/api/ai/modify/confirm",
      {
        existingFormula,
        instruction,
        selectedNodeCodes,
      },
      aiRequestConfig,
    )
    .then(unwrap);
export const saveAudience = (
  name,
  rules,
  mode = "snapshot",
  description = "",
  tags = [],
) =>
  api
    .post("/api/audiences", { name, rules, mode, description, tags })
    .then(unwrap);
export const updateAudience = (
  audienceId,
  name,
  rules,
  mode = "snapshot",
  description = "",
  tags = [],
) =>
  api
    .put(`/api/audiences/${audienceId}`, { name, rules, mode, description, tags })
    .then(unwrap);
export const listAudiences = () => api.get("/api/audiences").then(unwrap);
export const getAudienceById = (audienceId) =>
  api.get(`/api/audiences/${audienceId}`).then(unwrap);
export const getContactDetails = (contactId) =>
  api.get(`/api/contacts/${contactId}/details`).then(unwrap);
export const getAudienceContacts = (audienceId, mode = "snapshot") =>
  api
    .get(`/api/audience/${audienceId}/contacts`, { params: { mode } })
    .then(unwrap);
export const freezeAudienceSnapshot = (audienceId) =>
  api.post(`/api/audience/${audienceId}/freeze-snapshot`).then(unwrap);
export const compareAudience = (audienceId) =>
  api.get(`/api/audience/${audienceId}/compare`).then(unwrap);
export const deleteAudience = (audienceId) =>
  api.delete(`/api/audience/${audienceId}`).then(unwrap);
