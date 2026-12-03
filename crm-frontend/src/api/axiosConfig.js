import axios from "axios";

const DEFAULT_API_BASE_URL = "http://localhost:5259";

const stripTrailingSlash = (value) => String(value || "").trim().replace(/\/+$/, "");
const isDev = Boolean(import.meta.env.DEV);
const configuredApiBaseUrl = stripTrailingSlash(import.meta.env.VITE_API_BASE_URL);
const devProxyTarget = stripTrailingSlash(import.meta.env.VITE_DEV_PROXY_TARGET);

// In dev, use relative /api calls and let Vite proxy them to avoid CORS/origin issues.
export const API_BASE_URL = configuredApiBaseUrl || (isDev ? "" : DEFAULT_API_BASE_URL);

export const getApiBaseUrlHint = () => {
  if (API_BASE_URL) return API_BASE_URL;
  return `${devProxyTarget || DEFAULT_API_BASE_URL} (via proxy /api)`;
};

const api = axios.create({
  baseURL: API_BASE_URL || undefined,
  headers: { "Content-Type": "application/json" },
  timeout: 30000,
});

export default api;
