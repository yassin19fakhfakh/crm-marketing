// src/api/emailCampaignApi.js
import api from "./axiosConfig";

const TIMEOUT_5MIN = 5 * 60 * 1000;

const unwrap = (r) => r.data;

/**
 * Envoyer à une audience NON sauvegardée (règles live)
 */
export const sendUnsavedCampaign = (payload) =>
  api
    .post("/api/email-campaigns/send-unsaved", payload, {
      timeout: TIMEOUT_5MIN,
    })
    .then(unwrap);

/**
 * Envoyer à une audience SAUVEGARDÉE
 */
export const sendSavedCampaign = (payload) =>
  api
    .post("/api/email-campaigns/send-saved", payload, { timeout: TIMEOUT_5MIN })
    .then(unwrap);

/**
 * Compter les destinataires avant envoi
 */
export const countRecipients = (payload) =>
  api.post("/api/email-campaigns/count-recipients", payload).then(unwrap);

/**
 * NOUVEAU : Lister toutes les campagnes envoyées (onglet Historique)
 */
export const getAllCampaigns = () =>
  api.get("/api/email-campaigns").then(unwrap);

/**
 * NOUVEAU : Stats d'une campagne (open rate, click rate...)
 */
export const getCampaignStats = (campaignId) =>
  api.get(`/api/email-campaigns/${campaignId}/stats`).then(unwrap);

/**
 * NOUVEAU : Liste des destinataires d'une campagne avec détails contact
 */
export const getCampaignRecipients = (campaignId) =>
  api.get(`/api/email-campaigns/${campaignId}/recipients`).then(unwrap);
