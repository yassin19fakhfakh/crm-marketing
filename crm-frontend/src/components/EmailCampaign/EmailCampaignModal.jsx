import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import EmailBuilder from "./builder/EmailBuilder";
import styles from "./EmailCampaignModal.module.css";
import {
  countRecipients,
  sendSavedCampaign,
  sendUnsavedCampaign,
} from "../../api/emailCampaignApi";
import { createDraft, updateDraft } from "../../api/emailDraftApi";
import { getApiErrorMessage } from "../../api/audienceApi";
import DraftsList from "./DraftsList";
import CampaignHistoryList from "./CampaignHistoryList.jsx";

const DEFAULT_FROM_EMAIL = import.meta.env.VITE_DEFAULT_FROM_EMAIL?.trim() || "";

const htmlToPlainText = (html) => {
  if (!html) return "";
  if (typeof document === "undefined") {
    return String(html)
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  const node = document.createElement("div");
  node.innerHTML = html;
  return (node.textContent || "").replace(/\s+/g, " ").trim();
};

const buildDefaultDraftName = ({ subject, actionName }) => {
  const action = actionName?.trim();
  if (action && action !== "Email") return action;

  const subjectName = subject?.trim();
  if (subjectName) return subjectName;

  return `Email campaign draft ${new Date().toLocaleString("en-US", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })}`;
};

function SidebarToggleIcon({ collapsed = false }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path
        d={collapsed ? "M7 4 L13 10 L7 16" : "M13 4 L7 10 L13 16"}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function AudienceSectionIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <circle
        cx="7"
        cy="7"
        r="2.25"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M3.7 14.2 C3.7 11.9 5.2 10.4 7.6 10.4 C10 10.4 11.6 11.9 11.6 14.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle
        cx="13.5"
        cy="8"
        r="1.7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M11.8 13.8 C12 12.1 13.1 11.1 14.8 11.1 C16.1 11.1 17.2 11.7 17.8 12.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SettingsSectionIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path
        d="M4 5.5 H16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle
        cx="8"
        cy="5.5"
        r="1.8"
        fill="#fff"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M4 10 H16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle
        cx="12.5"
        cy="10"
        r="1.8"
        fill="#fff"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M4 14.5 H16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle
        cx="6.3"
        cy="14.5"
        r="1.8"
        fill="#fff"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

function WarningSectionIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path
        d="M10 3.4 L17.1 15.8 H2.9 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M10 7.4 V10.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="10" cy="13.5" r="0.9" fill="currentColor" />
    </svg>
  );
}

function ResultsSectionIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path
        d="M4 15.2 H16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M6.2 15.2 V10.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M10 15.2 V6.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M13.8 15.2 V8.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ClearCampaignIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path
        d="M5.4 5.4 H14.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M7.1 5.4 L7.7 15.2 H12.3 L12.9 5.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8.4 5.4 V3.9 H11.6 V5.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function EmailCampaignModal({
  isOpen,
  onClose,
  savedAudiences = [],
  currentRules = null,
  currentAudienceGroup = null,
  currentCount = null,
}) {
  // ── Onglets ─────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState("compose"); // "compose"|"drafts"|"history"
  const [draftsRefreshToken, setDraftsRefreshToken] = useState(0);
  const [historyRefreshToken, setHistoryRefreshToken] = useState(0);

  // ── Audience ─────────────────────────────────────────────────────────────
  const [audienceTarget, setAudienceTarget] = useState("current");
  const [selectedAudienceId, setSelectedAudienceId] = useState("");
  const [audienceSendMode, setAudienceSendMode] = useState("snapshot");
  const [filterByOptIn, setFilterByOptIn] = useState(false);
  const [optInCount, setOptInCount] = useState(null);
  const [countLoading, setCountLoading] = useState(false);

  // ── Paramètres ───────────────────────────────────────────────────────────
  const [actionName, setActionName] = useState("Email");
  const [fromName, setFromName] = useState("");
  const [fromEmail, setFromEmail] = useState(DEFAULT_FROM_EMAIL);
  const [subject, setSubject] = useState("");
  const [preHeader, setPreHeader] = useState("");
  // ── NOUVEAU : description de la campagne ─────────────────────────────────
  const [description, setDescription] = useState("");

  // ── Envoi ────────────────────────────────────────────────────────────────
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  // ── Builder ──────────────────────────────────────────────────────────────
  const [builderPayload, setBuilderPayload] = useState({
    documentState: null,
    html: "",
    validation: { warnings: [] },
  });
  const [builderKey, setBuilderKey] = useState(0);
  const [initialDocumentState, setInitialDocumentState] = useState(null);

  // ── Sauvegarde brouillon ─────────────────────────────────────────────────
  const [saving, setSaving] = useState(false);
  const [savedDraftId, setSavedDraftId] = useState(null);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [saveSuccess, setSaveSuccess] = useState(false);
  const saveSuccessTimer = useRef(null);

  // ── UI ───────────────────────────────────────────────────────────────────
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const selectedAudience =
    savedAudiences.find(
      (a) => String(a.audienceId) === String(selectedAudienceId),
    ) || null;

  const recipientEstimate =
    audienceTarget === "current"
      ? currentCount
      : (selectedAudience?.contactCount ?? null);

  const failedCount = Number(result?.failedCount ?? 0);
  const sendSuccess = Boolean(result) && !sending;
  const warningCount = builderPayload.validation?.warnings?.length ?? 0;

  const recipientBadgeLabel = useMemo(() => {
    if (recipientEstimate === null) return null;
    if (!filterByOptIn)
      return `~${recipientEstimate.toLocaleString()} recipients`;
    if (countLoading) return "Calculating opt-in recipients...";
    if (optInCount !== null)
      return `~${optInCount.toLocaleString()} recipients (opt-in)`;
    return `~${recipientEstimate.toLocaleString()} recipients`;
  }, [countLoading, filterByOptIn, optInCount, recipientEstimate]);

  const formatAudienceItemLabel = useCallback((item) => {
    if (!item) return "";
    if (item.ruleType === "savedSelection") {
      return item.label || item.audienceName || "Saved audience";
    }
    if (item.ruleType === "popup") {
      return item.label || item.popupLabel || "Custom filter";
    }
    return item.label || "Filter";
  }, []);

  const buildAudienceGroupSummary = useCallback(
    (rootGroup) => {
      const renderGroup = (groupData) => {
        if (!groupData || typeof groupData !== "object") return "";

        const terms = [];
        (groupData.items || []).forEach((item) => {
          const label = formatAudienceItemLabel(item);
          if (label) terms.push(label);
        });

        (groupData.subGroups || []).forEach((subGroup) => {
          const summary = renderGroup(subGroup);
          if (summary) terms.push(`(${summary})`);
        });

        if (terms.length === 0) return "";

        const logic = String(
          groupData.itemsLogic || groupData.logic || "AND",
        ).toUpperCase();
        return terms.join(` ${logic} `);
      };

      return renderGroup(rootGroup);
    },
    [formatAudienceItemLabel],
  );

  const audienceContext = useMemo(() => {
    const effectiveCount =
      filterByOptIn && optInCount !== null ? optInCount : recipientEstimate;

    if (audienceTarget === "saved") {
      return {
        source: "saved",
        audienceId: selectedAudience?.audienceId ?? null,
        name: selectedAudience?.name || "Saved audience",
        description: selectedAudience?.description || "",
        tags: selectedAudience?.tags || [],
        mode: audienceSendMode,
        count: effectiveCount,
        filterByOptIn,
        rules: selectedAudience?.rules || null,
        summary:
          selectedAudience?.description ||
          selectedAudience?.name ||
          "Selected saved audience",
      };
    }

    return {
      source: "current",
      audienceId: null,
      name: "Current audience",
      description: "",
      tags: [],
      mode: "current",
      count: effectiveCount,
      filterByOptIn,
      rules: currentRules,
      summary: buildAudienceGroupSummary(currentAudienceGroup),
    };
  }, [
    audienceSendMode,
    audienceTarget,
    buildAudienceGroupSummary,
    currentAudienceGroup,
    currentRules,
    filterByOptIn,
    optInCount,
    recipientEstimate,
    selectedAudience,
  ]);

  const collapsedSections = useMemo(() => {
    const sections = [
      { id: "audience", label: "Audience", icon: AudienceSectionIcon },
      { id: "settings", label: "Settings", icon: SettingsSectionIcon },
    ];
    if (warningCount > 0) {
      sections.push({
        id: "compatibility",
        label: "Compatibility",
        icon: WarningSectionIcon,
        tone: "warning",
        badge: warningCount > 9 ? "9+" : String(warningCount),
      });
    }
    if (result) {
      sections.push({
        id: "results",
        label: "Results",
        icon: ResultsSectionIcon,
        tone: "success",
      });
    }
    if (errorMsg) {
      sections.push({
        id: "error",
        label: "Error",
        icon: WarningSectionIcon,
        tone: "danger",
      });
    }
    return sections;
  }, [errorMsg, result, warningCount]);

  const resetCampaignWindow = useCallback(() => {
    if (saveSuccessTimer.current) clearTimeout(saveSuccessTimer.current);
    setActiveTab("compose");
    setAudienceTarget("current");
    setSelectedAudienceId("");
    setAudienceSendMode("snapshot");
    setFilterByOptIn(false);
    setOptInCount(null);
    setCountLoading(false);
    setActionName("Email");
    setFromName("");
    setFromEmail(DEFAULT_FROM_EMAIL);
    setSubject("");
    setPreHeader("");
    setDescription("");
    setSending(false);
    setResult(null);
    setErrorMsg("");
    setBuilderPayload({
      documentState: null,
      html: "",
      validation: { warnings: [] },
    });
    setBuilderKey((v) => v + 1);
    setInitialDocumentState(null);
    setSaving(false);
    setSavedDraftId(null);
    setShowSaveForm(false);
    setDraftName("");
    setSaveSuccess(false);
    setSidebarCollapsed(false);
  }, []);

  // ── Reset à l'ouverture ──────────────────────────────────────────────────
  useEffect(() => {
    if (!isOpen) return;
    resetCampaignWindow();
  }, [isOpen, resetCampaignWindow]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const hasAudience =
      (audienceTarget === "current" && currentRules) ||
      (audienceTarget === "saved" && selectedAudienceId);
    if (!hasAudience) {
      setOptInCount(null);
      return;
    }

    let cancelled = false;
    setCountLoading(true);
    const payload =
      audienceTarget === "saved"
        ? {
            audienceId: parseInt(selectedAudienceId, 10),
            mode: audienceSendMode,
            filterByOptIn: true,
          }
        : { rules: currentRules, filterByOptIn: true };

    countRecipients(payload)
      .then((r) => {
        if (!cancelled) setOptInCount(r?.optInCount ?? null);
      })
      .catch(() => {
        if (!cancelled) setOptInCount(null);
      })
      .finally(() => {
        if (!cancelled) setCountLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    audienceSendMode,
    audienceTarget,
    currentRules,
    isOpen,
    selectedAudienceId,
  ]);

  useEffect(
    () => () => {
      if (saveSuccessTimer.current) clearTimeout(saveSuccessTimer.current);
    },
    [],
  );

  if (!isOpen) return null;

  // ── Charger un brouillon ─────────────────────────────────────────────────
  const handleLoadDraft = (draft) => {
    setActionName(draft.name || "Email");
    setSubject(draft.subject || "");
    setFromName(draft.fromName || "");
    setFromEmail(draft.fromEmail || DEFAULT_FROM_EMAIL);
    setPreHeader(draft.preHeader || "");
    setDescription(draft.description || ""); // NOUVEAU
    setFilterByOptIn(draft.filterByOptIn || false);

    if (draft.audienceId) {
      setAudienceTarget("saved");
      setSelectedAudienceId(String(draft.audienceId));
      setAudienceSendMode(draft.audienceMode || "snapshot");
    } else {
      setAudienceTarget("current");
    }

    let parsedDoc = null;
    if (draft.documentStateJson) {
      try {
        parsedDoc = JSON.parse(draft.documentStateJson);
      } catch {
        parsedDoc = null;
      }
    }
    setInitialDocumentState(parsedDoc);
    setBuilderKey((v) => v + 1);
    setSavedDraftId(draft.emailDraftId);
    setDraftName(draft.name || "");
    setResult(null);
    setErrorMsg("");
    setActiveTab("compose");
  };

  // ── Sauvegarder brouillon ────────────────────────────────────────────────
  const handleSaveDraft = async () => {
    const actionDraftName = actionName.trim();
    const resolvedDraftName =
      actionDraftName && actionDraftName !== "Email"
        ? actionDraftName
        : draftName.trim() || buildDefaultDraftName({ subject, actionName });

    setSaving(true);
    setErrorMsg("");

    const payload = {
      name: resolvedDraftName,
      description: description.trim() || null, // NOUVEAU
      subject: subject.trim(),
      fromName: fromName.trim() || "CRM Marketing",
      fromEmail: fromEmail.trim() || DEFAULT_FROM_EMAIL,
      preHeader: preHeader.trim(),
      htmlContent: builderPayload.html || "",
      documentStateJson: builderPayload.documentState
        ? JSON.stringify(builderPayload.documentState)
        : "",
      audienceId:
        audienceTarget === "saved" && selectedAudienceId
          ? parseInt(selectedAudienceId, 10)
          : null,
      audienceMode: audienceTarget === "saved" ? audienceSendMode : null,
      filterByOptIn,
    };

    try {
      let saved;
      if (savedDraftId) {
        saved = await updateDraft(savedDraftId, payload);
      } else {
        saved = await createDraft(payload);
        setSavedDraftId(saved.emailDraftId);
      }
      setDraftName(saved?.name || resolvedDraftName);
      setShowSaveForm(false);
      setSaveSuccess(true);
      setDraftsRefreshToken((v) => v + 1);
      if (saveSuccessTimer.current) clearTimeout(saveSuccessTimer.current);
      saveSuccessTimer.current = setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, "An error occurred while saving."));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmSaveName = async () => {
    if (!draftName.trim()) return;
    await handleSaveDraft();
  };

  // ── Envoyer la campagne ──────────────────────────────────────────────────
  const handleSend = async () => {
    setErrorMsg("");
    if (!subject.trim()) {
      setErrorMsg("The subject line is required.");
      return;
    }
    if (!fromEmail.trim()) {
      setErrorMsg("The sender email is required.");
      return;
    }
    const htmlContent = builderPayload.html || "";
    if (!htmlToPlainText(htmlContent)) {
      setErrorMsg("The email content is empty.");
      return;
    }
    if (audienceTarget === "saved" && !selectedAudienceId) {
      setErrorMsg("Select a saved audience.");
      return;
    }

    setSending(true);
    setResult(null);

    try {
      const basePayload = {
        subject: subject.trim(),
        fromName: fromName.trim() || "CRM Marketing",
        fromEmail: fromEmail.trim(),
        htmlContent,
        preHeader: preHeader.trim(),
        description: description.trim() || null, // NOUVEAU
        filterByOptIn,
        sourceDraftId: savedDraftId ?? null, // NOUVEAU : lien vers le brouillon source
      };

      if (audienceTarget === "saved") {
        await sendSavedCampaign({
          ...basePayload,
          audienceId: parseInt(selectedAudienceId, 10),
          mode: audienceSendMode,
        });
      } else {
        if (!currentRules) {
          setErrorMsg("No active rule is available for the current audience.");
          return;
        }
        await sendUnsavedCampaign({
          ...basePayload,
          rules: currentRules,
        });
      }
      resetCampaignWindow();
      setHistoryRefreshToken((v) => v + 1);
      setDraftsRefreshToken((v) => v + 1); // rafraîchit l'historique du brouillon aussi
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, "An error occurred while sending."));
    } finally {
      setSending(false);
    }
  };

  const handleClose = () => {
    if (sending || saving) return;
    onClose?.();
  };

  const handleClearCampaign = () => {
    if (sending || saving) return;
    resetCampaignWindow();
  };

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Email Campaign"
    >
      <div className={styles.modal}>
        {/* ── Header ──────────────────────────────────────────────────────── */}
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.mailIconBox}>✉</div>
            <div className={styles.headerTitleWrap}>
              <h2 className={styles.headerTitle}>Email Campaign</h2>
              <span className={styles.headerBadge}>Brevo</span>
            </div>
            <div className={styles.tabsRow}>
              <button
                type="button"
                className={`${styles.tabBtn} ${activeTab === "compose" ? styles.tabBtnActive : ""}`.trim()}
                onClick={() => setActiveTab("compose")}
              >
                New Campaign
              </button>
              <button
                type="button"
                className={`${styles.tabBtn} ${activeTab === "drafts" ? styles.tabBtnActive : ""}`.trim()}
                onClick={() => setActiveTab("drafts")}
              >
                Saved Campaigns
                {savedDraftId ? <span className={styles.tabDot} /> : null}
              </button>
              <button
                type="button"
                className={`${styles.tabBtn} ${activeTab === "history" ? styles.tabBtnActive : ""}`.trim()}
                onClick={() => setActiveTab("history")}
              >
                History
              </button>
            </div>
          </div>
          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.clearBtn}
              onClick={handleClearCampaign}
              disabled={sending || saving}
              title="Clear campaign"
              aria-label="Clear campaign"
            >
              <ClearCampaignIcon />
              <span>Clear</span>
            </button>
            <button
              type="button"
              className={styles.closeBtn}
              onClick={handleClose}
              disabled={sending || saving}
              aria-label="Close"
            >
              ✕
            </button>
          </div>
        </header>

        {/* ── Onglet Brouillons ────────────────────────────────────────────── */}
        {activeTab === "drafts" ? (
          <div className={styles.draftsView}>
            <DraftsList
              onLoad={handleLoadDraft}
              refreshToken={draftsRefreshToken}
            />
          </div>
        ) : activeTab === "history" ? (
          <div className={styles.draftsView}>
            <CampaignHistoryList refreshToken={historyRefreshToken} />
          </div>
        ) : (
          <>
            {/* ── Body ──────────────────────────────────────────────────────── */}
            <div
              className={`${styles.body} ${sidebarCollapsed ? styles.bodyCollapsed : ""}`.trim()}
            >
              <aside
                className={`${styles.leftColumn} ${sidebarCollapsed ? styles.leftColumnCollapsed : ""}`.trim()}
              >
                <div className={styles.sidebarToggleWrap}>
                  <button
                    type="button"
                    className={styles.sidebarToggleBtn}
                    onClick={() => setSidebarCollapsed((v) => !v)}
                    aria-label={
                      sidebarCollapsed
                        ? "Show sidebar"
                        : "Collapse sidebar"
                    }
                    aria-expanded={!sidebarCollapsed}
                  >
                    <SidebarToggleIcon collapsed={sidebarCollapsed} />
                  </button>
                </div>

                {sidebarCollapsed ? (
                  <div
                    className={styles.collapsedRail}
                    role="list"
                    aria-label="Campaign sections"
                  >
                    {collapsedSections.map(
                      ({ id, label, icon, badge, tone }) => (
                        <div
                          key={id}
                          className={`${styles.collapsedItem} ${tone === "warning" ? styles.collapsedItemWarning : tone === "success" ? styles.collapsedItemSuccess : tone === "danger" ? styles.collapsedItemDanger : ""}`.trim()}
                          role="listitem"
                          title={badge ? `${label} (${badge})` : label}
                        >
                          <span className={styles.collapsedIconWrap}>
                            {icon()}
                          </span>
                          {badge ? (
                            <span className={styles.collapsedItemBadge}>
                              {badge}
                            </span>
                          ) : null}
                        </div>
                      ),
                    )}
                  </div>
                ) : (
                  <>
                    {/* Audience */}
                    <section className={styles.leftSection}>
                      <div className={styles.sectionEyebrow}>Audience</div>
                      <div className={styles.audienceToggleRow}>
                        <button
                          type="button"
                          className={`${styles.audienceToggleBtn} ${audienceTarget === "current" ? styles.audienceToggleBtnActive : ""}`.trim()}
                          onClick={() => setAudienceTarget("current")}
                        >
                          Current audience
                        </button>
                        <button
                          type="button"
                          className={`${styles.audienceToggleBtn} ${audienceTarget === "saved" ? styles.audienceToggleBtnActive : ""}`.trim()}
                          onClick={() => setAudienceTarget("saved")}
                        >
                          Saved audience
                        </button>
                      </div>

                      {audienceTarget === "saved" ? (
                        <div className={styles.stack}>
                          <select
                            className={styles.controlInput}
                            value={selectedAudienceId}
                            onChange={(e) =>
                              setSelectedAudienceId(e.target.value)
                            }
                          >
                            <option value="">Select an audience</option>
                            {savedAudiences.map((a) => (
                              <option key={a.audienceId} value={a.audienceId}>
                                {a.name} ({a.contactCount ?? "?"})
                              </option>
                            ))}
                          </select>
                          <select
                            className={styles.controlInput}
                            value={audienceSendMode}
                            onChange={(e) =>
                              setAudienceSendMode(e.target.value)
                            }
                          >
                            <option value="snapshot">snapshot</option>
                            <option value="dynamic">dynamic</option>
                            <option value="both">both</option>
                          </select>
                        </div>
                      ) : null}

                      {recipientBadgeLabel ? (
                        <div className={styles.recipientBadge}>
                          <span className={styles.pulseDot} />
                          {recipientBadgeLabel}
                        </div>
                      ) : null}

                      <div className={styles.optInRow}>
                        <div className={styles.optInLabel}>
                          Filter opt-in email
                        </div>
                        <button
                          type="button"
                          className={`${styles.switchBtn} ${filterByOptIn ? styles.switchBtnOn : ""}`.trim()}
                          onClick={() => setFilterByOptIn((v) => !v)}
                          aria-pressed={filterByOptIn}
                        >
                          <span className={styles.switchKnob} />
                        </button>
                      </div>
                    </section>

                    <div className={styles.separator} />

                    {/* Paramètres */}
                    <section className={styles.leftSection}>
                      <div className={styles.sectionEyebrow}>Settings</div>
                      <label className={styles.fieldLabel} htmlFor="from-name">
                        Sender name
                      </label>
                      <input
                        id="from-name"
                        className={styles.controlInput}
                        type="text"
                        value={fromName}
                        onChange={(e) => setFromName(e.target.value)}
                      />
                      <label className={styles.fieldLabel} htmlFor="from-email">
                        Sender email
                      </label>
                      <input
                        id="from-email"
                        className={styles.controlInput}
                        type="email"
                        value={fromEmail}
                        onChange={(e) => setFromEmail(e.target.value)}
                      />
                      <label className={styles.fieldLabel} htmlFor="subject">
                        Subject <span className={styles.required}>*</span>
                      </label>
                      <input
                        id="subject"
                        className={styles.controlInput}
                        type="text"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                      />
                      <label className={styles.fieldLabel} htmlFor="pre-header">
                        Pre-header
                      </label>
                      <input
                        id="pre-header"
                        className={styles.controlInput}
                        type="text"
                        value={preHeader}
                        onChange={(e) => setPreHeader(e.target.value)}
                        placeholder="Optional preview text"
                      />
                      <p className={styles.fieldHint}>
                        This text appears as preview copy in some email clients.
                      </p>

                    </section>

                    {/* Compatibilité */}
                    {builderPayload.validation?.warnings?.length ? (
                      <>
                        <div className={styles.separator} />
                        <section className={styles.leftSection}>
                          <div className={styles.sectionEyebrow}>
                            Compatibility
                          </div>
                          <div className={styles.warningBox}>
                            {builderPayload.validation.warnings.length} point(s)
                            to review in the builder before sending.
                          </div>
                        </section>
                      </>
                    ) : null}

                    {/* Résultats */}
                    {result ? (
                      <>
                        <div className={styles.separator} />
                        <section className={styles.leftSection}>
                          <div className={styles.sectionEyebrow}>Results</div>
                          <div className={styles.resultCard}>
                            <div className={styles.resultRow}>
                              <span>Status</span>
                              <strong className={styles.resultSuccess}>
                                {result.status || "Done"}
                              </strong>
                            </div>
                            <div className={styles.resultRow}>
                              <span>Sent</span>
                              <strong className={styles.resultSuccess}>
                                {result.sentCount ?? 0}
                              </strong>
                            </div>
                            <div className={styles.resultRow}>
                              <span>Failed</span>
                              <strong
                                className={
                                  failedCount > 0 ? styles.resultDanger : ""
                                }
                              >
                                {result.failedCount ?? 0}
                              </strong>
                            </div>
                            <div className={styles.resultRow}>
                              <span>Skipped</span>
                              <strong>{result.skippedCount ?? 0}</strong>
                            </div>
                          </div>
                          <button
                            type="button"
                            className={styles.viewHistoryBtn}
                            onClick={() => setActiveTab("history")}
                          >
                            View in history →
                          </button>
                        </section>
                      </>
                    ) : null}

                    {/* Erreur */}
                    {errorMsg ? (
                      <div className={styles.errorBox}>{errorMsg}</div>
                    ) : null}
                  </>
                )}
              </aside>

              <section className={styles.rightColumn}>
                <div className={styles.builderHost}>
                  <EmailBuilder
                    key={builderKey}
                    subject={subject}
                    preHeader={preHeader}
                    initialDocumentState={initialDocumentState}
                    audienceContext={audienceContext}
                    campaignInfo={{ actionName, description }}
                    onCampaignInfoChange={(updates) => {
                      if (Object.prototype.hasOwnProperty.call(updates, "actionName")) {
                        setActionName(updates.actionName);
                      }
                      if (Object.prototype.hasOwnProperty.call(updates, "description")) {
                        setDescription(updates.description);
                      }
                    }}
                    onBriefSubmitted={(brief) => {
                      if (!actionName.trim() || actionName === "Email") {
                        setActionName(brief.title || "");
                      }
                      if (!description.trim()) {
                        setDescription(brief.description || "");
                      }
                    }}
                    onChange={setBuilderPayload}
                  />
                </div>
              </section>
            </div>

            {/* ── Footer ────────────────────────────────────────────────────── */}
            <footer className={styles.footer}>
              <div className={styles.footerInfo}>
                Max 300 emails/day - Free Brevo plan
              </div>

              {showSaveForm ? (
                <div className={styles.saveFormRow}>
                  <input
                    className={styles.saveNameInput}
                    type="text"
                    placeholder="Saved campaign name..."
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleConfirmSaveName();
                      if (e.key === "Escape") setShowSaveForm(false);
                    }}
                    autoFocus
                  />
                  <button
                    type="button"
                    className={styles.saveConfirmBtn}
                    onClick={handleConfirmSaveName}
                    disabled={!draftName.trim() || saving}
                  >
                    {saving ? "..." : "OK"}
                  </button>
                  <button
                    type="button"
                    className={styles.saveCancelBtn}
                    onClick={() => setShowSaveForm(false)}
                  >
                    ✕
                  </button>
                </div>
              ) : null}

              <div className={styles.footerActions}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={handleClose}
                  disabled={sending || saving}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className={`btn btn-outline ${styles.saveDraftBtn} ${saveSuccess ? styles.saveDraftBtnSuccess : ""}`.trim()}
                  onClick={handleSaveDraft}
                  disabled={sending || saving}
                  title={
                    savedDraftId
                      ? `Update: ${draftName}`
                      : "Save campaign"
                  }
                >
                  {saving ? (
                    <>
                      <span className={styles.spinner} aria-hidden="true" />{" "}
                      Saving...
                    </>
                  ) : saveSuccess ? (
                    "✓ Saved"
                  ) : savedDraftId ? (
                    "Update"
                  ) : (
                    "Save"
                  )}
                </button>
                <button
                  type="button"
                  className={`btn ${sendSuccess ? styles.sendSuccessBtn : "btn-primary"} ${styles.sendBtn}`}
                  onClick={handleSend}
                  disabled={sending || saving}
                >
                  {sending ? (
                    <>
                      <span className={styles.spinner} aria-hidden="true" />{" "}
                      Sending...
                    </>
                  ) : sendSuccess ? (
                    "Campaign sent"
                  ) : (
                    "Send Campaign"
                  )}
                </button>
              </div>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
