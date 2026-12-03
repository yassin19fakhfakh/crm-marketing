// src/api/emailDraftApi.js
import api from "./axiosConfig";

const unwrap = (r) => r.data;

export const createDraft = (payload) =>
  api.post("/api/email-drafts", payload).then(unwrap);

export const updateDraft = (draftId, payload) =>
  api.put(`/api/email-drafts/${draftId}`, payload).then(unwrap);

export const listDrafts = () => api.get("/api/email-drafts").then(unwrap);

export const getDraft = (draftId) =>
  api.get(`/api/email-drafts/${draftId}`).then(unwrap);

export const deleteDraft = (draftId) =>
  api.delete(`/api/email-drafts/${draftId}`);

export const duplicateDraft = (draftId) =>
  api.post(`/api/email-drafts/${draftId}/duplicate`).then(unwrap);

/**
 * NOUVEAU : Historique complet d'un brouillon
 * Retourne un tableau de DraftHistoryEventDto trié par date décroissante
 */
export const getDraftHistory = (draftId) =>
  api.get(`/api/email-drafts/${draftId}/history`).then(unwrap);
