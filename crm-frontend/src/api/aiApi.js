// src/api/aiApi.js
import api from "./axiosConfig";

const AI_TIMEOUT_MS = 120_000;

/**
 * Recommande un modèle d'email via l'IA en fonction de la conversation.
 *
 * @param {Array<{role: "user"|"assistant", content: string}>} messages
 * @returns {Promise<{status: string, message: string, recommendedTemplateId: string|null}>}
 */
export const recommendTemplate = (messages) =>
  api
    .post(
      "/api/ai/recommend-template",
      { messages },
      { timeout: AI_TIMEOUT_MS },
    )
    .then((r) => r.data);

/**
 * Génère le contenu textuel de tous les blocs d'un email via l'IA.
 *
 * @param {{
 *   templateId: string,
 *   brief: { title: string, description: string, tone: string },
 *   audience?: { source: string, name?: string, description?: string, count?: number, mode?: string, rules?: any, summary?: string },
 *   blocks: Array<{ id: string, type: string, [key: string]: any }>,
 *   history?: Array<{ role: string, content: string }>
 * }} payload
 * @returns {Promise<{
 *   status: "READY" | "CLARIFYING",
 *   message: string,
 *   subjectSuggestion?: string,
 *   preheaderSuggestion?: string,
 *   blocks: Array<{ blockId: string, type: string, [key: string]: any }>,
 *   history?: Array<{ role: string, content: string }>
 * }>}
 */
export const generateEmailContent = (payload) =>
  api
    .post("/api/ai/generate-email-content", payload, { timeout: AI_TIMEOUT_MS })
    .then((r) => r.data);
