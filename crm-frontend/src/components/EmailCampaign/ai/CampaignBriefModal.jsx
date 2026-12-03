import { useEffect, useRef, useState } from "react";
import { generateEmailContent } from "../../../api/aiApi";
import styles from "./CampaignBriefModal.module.css";

// ── Utilities ─────────────────────────────────────────────────────────────────

function stripHtml(html) {
  if (!html) return "";
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

/**
 * Extracts editable fields from each block to send to the AI.
 * Only blocks with textual content are included.
 */
function extractBlocksForAI(blocks) {
  const EDITABLE = new Set([
    "header",
    "image",
    "text",
    "button",
    "hero",
    "imageText",
    "productGrid",
    "columns",
    "footer",
    "social",
    "menu",
    "video",
    "countdown",
    "testimonial",
    "html",
  ]);

  return blocks
    .filter((b) => EDITABLE.has(b.type))
    .map((b) => {
      switch (b.type) {
        case "header":
          return {
            id: b.id,
            type: "header",
            logoText: b.logoText || "",
            tagline: b.tagline || "",
          };
        case "image":
          return {
            id: b.id,
            type: "image",
            alt: b.alt || "",
          };
        case "text":
          return {
            id: b.id,
            type: "text",
            currentContent: stripHtml(b.html),
          };
        case "button":
          return { id: b.id, type: "button", currentText: b.text || "" };
        case "hero":
          return {
            id: b.id,
            type: "hero",
            eyebrow: b.eyebrow || "",
            title: b.title || "",
            subtitle: b.subtitle || "",
            buttonText: b.buttonText || "",
          };
        case "imageText":
          return {
            id: b.id,
            type: "imageText",
            title: b.title || "",
            currentContent: stripHtml(b.html),
            buttonText: b.buttonText || "",
          };
        case "productGrid":
          return {
            id: b.id,
            type: "productGrid",
            heading: b.heading || "",
            products: (b.products || []).map((p) => ({
              id: p.id,
              title: p.title || "",
              originalPrice: p.originalPrice || "",
              salePrice: p.salePrice || "",
              badgeText: p.badgeText || "",
              buttonText: p.buttonText || "",
            })),
          };
        case "columns":
          return {
            id: b.id,
            type: "columns",
            columns: (b.columns || []).map((c) => ({
              id: c.id,
              title: c.title || "",
              text: c.text || "",
              buttonText: c.buttonText || "",
            })),
          };
        case "footer":
          return {
            id: b.id,
            type: "footer",
            legalText: b.legalText || "",
            address: b.address || "",
          };
        case "social":
          return {
            id: b.id,
            type: "social",
            title: b.title || "",
            links: (b.links || []).map((link) => ({
              id: link.id,
              network: link.network || "",
              label: link.label || "",
            })),
          };
        case "menu":
          return {
            id: b.id,
            type: "menu",
            items: (b.items || []).map((item) => ({
              id: item.id,
              label: item.label || "",
            })),
          };
        case "video":
          return {
            id: b.id,
            type: "video",
            title: b.title || "",
            caption: b.caption || "",
          };
        case "countdown":
          return { id: b.id, type: "countdown", caption: b.caption || "" };
        case "testimonial":
          return {
            id: b.id,
            type: "testimonial",
            quote: b.quote || "",
            author: b.author || "",
            role: b.role || "",
          };
        case "html":
          return {
            id: b.id,
            type: "html",
            currentContent: stripHtml(b.html),
          };
        default:
          return { id: b.id, type: b.type };
      }
    });
}

const TONE_OPTIONS = [
  { value: "professional", label: "Professional" },
  { value: "casual", label: "Casual" },
  { value: "urgent", label: "Urgent / Impactful" },
  { value: "inspiring", label: "Inspiring / Emotional" },
];

// ── Main component ────────────────────────────────────────────────────────────

export default function CampaignBriefModal({
  isOpen,
  templateId,
  documentBlocks,
  audienceContext,
  onClose,
  onGenerated,
  onBriefSubmitted,
}) {
  // Form state
  const [brief, setBrief] = useState({
    title: "",
    brandName: "",
    description: "",
    tone: "professional",
  });
  const [errors, setErrors] = useState({});

  // Steps: 'form' | 'loading' | 'clarifying' | 'error'
  const [step, setStep] = useState("form");
  const [aiMessage, setAiMessage] = useState("");
  const [clarifyInput, setClarifyInput] = useState("");
  const [history, setHistory] = useState([]);
  const [errorMsg, setErrorMsg] = useState("");

  const descRef = useRef(null);
  const clarifyRef = useRef(null);

  // Reset on open
  useEffect(() => {
    if (isOpen) {
      setBrief({
        title: "",
        brandName: "",
        description: "",
        tone: "professional",
      });
      setErrors({});
      setStep("form");
      setAiMessage("");
      setClarifyInput("");
      setHistory([]);
      setErrorMsg("");
    }
  }, [isOpen]);

  useEffect(() => {
    if (step === "clarifying") {
      setTimeout(() => clarifyRef.current?.focus(), 100);
    }
  }, [step]);

  if (!isOpen) return null;

  // ── Validation ────────────────────────────────────────────────────────────

  const validate = () => {
    const errs = {};
    if (!brief.title.trim()) errs.title = "Campaign title is required.";
    if (!brief.description.trim())
      errs.description = "Campaign description is required.";
    else if (brief.description.trim().length < 20)
      errs.description =
        "Please describe your campaign in more detail (min. 20 characters).";
    return errs;
  };

  // ── API call ──────────────────────────────────────────────────────────────

  const callApi = async (currentHistory) => {
    setStep("loading");
    setErrorMsg("");

    const blocks = extractBlocksForAI(documentBlocks || []);

    try {
      if (onBriefSubmitted) onBriefSubmitted(brief);

      const response = await generateEmailContent({
        templateId,
        brief: { ...brief, brandName: brief.brandName.trim() },
        audience: audienceContext || null,
        blocks,
        history: currentHistory,
      });

      if (response.status === "CLARIFYING") {
        setAiMessage(
          response.message ||
            "Could you give more details about your campaign?",
        );
        const newHistory = [
          ...currentHistory,
          { role: "assistant", content: response.message },
        ];
        setHistory(newHistory);
        setStep("clarifying");
      } else {
        // READY — content generated
        onGenerated(response);
      }
    } catch {
      setErrorMsg(
        "An error occurred. Please check your connection and try again.",
      );
      setStep("error");
    }
  };

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleSubmit = () => {
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    callApi([]);
  };

  const handleSendClarification = () => {
    if (!clarifyInput.trim()) return;
    const newHistory = [
      ...history,
      { role: "user", content: clarifyInput.trim() },
    ];
    setHistory(newHistory);
    setClarifyInput("");
    callApi(newHistory);
  };

  const handleClarifyKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendClarification();
    }
  };

  const handleBriefChange = (field, value) => {
    setBrief((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const audienceName =
    audienceContext?.name ||
    (audienceContext?.source === "saved"
      ? "Saved Audience"
      : "Current Audience");
  const audienceCount =
    typeof audienceContext?.count === "number"
      ? `~${audienceContext.count.toLocaleString()} recipients${
          audienceContext.filterByOptIn ? " (opt-in)" : ""
        }`
      : "";
  const audienceSummary =
    audienceContext?.summary ||
    audienceContext?.description ||
    "The audience selected in the campaign will be automatically sent to the AI.";

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label="AI-Assisted Writing"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header ──────────────────────────────────────────── */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.headerIcon}>✨</div>
            <div>
              <div className={styles.headerTitle}>AI-Assisted Writing</div>
              <div className={styles.headerSub}>
                AI will write the content for all blocks in your email
              </div>
            </div>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close"
          >
            <svg viewBox="0 0 20 20" fill="none">
              <path
                d="M5 5 L15 15 M15 5 L5 15"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        {/* ── Step indicator ───────────────────────────────────── */}
        <div className={styles.steps}>
          <div className={`${styles.step} ${styles.stepDone}`}>
            <div className={styles.stepDot}>✓</div>
            <span>Template chosen</span>
          </div>
          <div className={styles.stepLine} />
          <div
            className={`${styles.step} ${
              step !== "form" ? styles.stepDone : styles.stepActive
            }`}
          >
            <div className={styles.stepDot}>2</div>
            <span>Brief</span>
          </div>
          <div className={styles.stepLine} />
          <div
            className={`${styles.step} ${
              step === "loading" || step === "clarifying"
                ? styles.stepActive
                : ""
            }`}
          >
            <div className={styles.stepDot}>3</div>
            <span>Generation</span>
          </div>
          <div className={styles.stepLine} />
          <div className={styles.step}>
            <div className={styles.stepDot}>4</div>
            <span>Review</span>
          </div>
        </div>

        {/* ── Content by step ──────────────────────────────────── */}
        <div className={styles.body}>
          {/* Brief form */}
          {step === "form" && (
            <div className={styles.form}>
              <p className={styles.formIntro}>
                Just describe your campaign objective. The audience selected in
                the left panel is automatically sent to the AI.
              </p>

              <div className={styles.audienceContextCard}>
                <div className={styles.audienceContextTop}>
                  <span className={styles.audienceContextBadge}>
                    AUTOMATIC AUDIENCE
                  </span>
                  {audienceCount ? (
                    <span className={styles.audienceContextCount}>
                      {audienceCount}
                    </span>
                  ) : null}
                </div>
                <div className={styles.audienceContextName}>{audienceName}</div>
                <p className={styles.audienceContextSummary}>
                  {audienceSummary}
                </p>
              </div>

              {/* Title */}
              <div className={styles.field}>
                <label className={styles.label}>
                  Campaign title <span className={styles.required}>*</span>
                </label>
                <input
                  className={`${styles.input} ${errors.title ? styles.inputError : ""}`}
                  type="text"
                  placeholder="e.g. Summer Sale — Collection 2025"
                  value={brief.title}
                  onChange={(e) => handleBriefChange("title", e.target.value)}
                  maxLength={120}
                  autoFocus
                />
                {errors.title && (
                  <p className={styles.errorMsg}>{errors.title}</p>
                )}
              </div>

              {/* Brand name */}
              <div className={styles.field}>
                <label className={styles.label}>
                  Brand / Company name{" "}
                  <span className={styles.optionalBadge}>optional</span>
                </label>
                <input
                  className={styles.input}
                  type="text"
                  placeholder="e.g. Acme Studio"
                  value={brief.brandName}
                  onChange={(e) =>
                    handleBriefChange("brandName", e.target.value)
                  }
                  maxLength={80}
                />
                <p className={styles.fieldHint}>
                  The AI will use this name in the header. Leave empty to let
                  the AI infer it.
                </p>
              </div>

              {/* Description */}
              <div className={styles.field}>
                <label className={styles.label}>
                  Objective / Description{" "}
                  <span className={styles.required}>*</span>
                </label>
                <textarea
                  ref={descRef}
                  className={`${styles.textarea} ${errors.description ? styles.inputError : ""}`}
                  placeholder="Describe the purpose of this email: what do you want to communicate? What action do you expect from your readers?"
                  value={brief.description}
                  onChange={(e) =>
                    handleBriefChange("description", e.target.value)
                  }
                  rows={3}
                  maxLength={800}
                />
                {errors.description && (
                  <p className={styles.errorMsg}>{errors.description}</p>
                )}
              </div>

              {/* Tone */}
              <div className={styles.field}>
                <label className={styles.label}>Communication tone</label>
                <div className={styles.toneGrid}>
                  {TONE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`${styles.toneBtn} ${
                        brief.tone === opt.value ? styles.toneBtnActive : ""
                      }`}
                      onClick={() => handleBriefChange("tone", opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                className={styles.primaryBtn}
                onClick={handleSubmit}
              >
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <circle
                    cx="10"
                    cy="10"
                    r="8"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M7 10 L9.5 12.5 L13 8"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                Generate Content
              </button>
            </div>
          )}

          {/* Loading */}
          {step === "loading" && (
            <div className={styles.loadingState}>
              <div className={styles.spinner} />
              <p className={styles.loadingTitle}>AI is writing your email…</p>
              <p className={styles.loadingSubtitle}>
                Analyzing your brief and generating content for each block
              </p>
            </div>
          )}

          {/* Clarification */}
          {step === "clarifying" && (
            <div className={styles.clarifyState}>
              <div className={styles.aiBubble}>
                <div className={styles.aiBubbleAvatar}>✨</div>
                <div className={styles.aiBubbleContent}>
                  <p className={styles.aiBubbleLabel}>
                    AI needs a clarification
                  </p>
                  <p className={styles.aiBubbleText}>{aiMessage}</p>
                </div>
              </div>

              <div className={styles.clarifyInputRow}>
                <textarea
                  ref={clarifyRef}
                  className={styles.clarifyTextarea}
                  placeholder="Your answer…"
                  value={clarifyInput}
                  onChange={(e) => setClarifyInput(e.target.value)}
                  onKeyDown={handleClarifyKeyDown}
                  rows={2}
                />
                <button
                  type="button"
                  className={styles.sendBtn}
                  onClick={handleSendClarification}
                  disabled={!clarifyInput.trim()}
                  aria-label="Send"
                >
                  <svg viewBox="0 0 20 20" fill="none">
                    <path d="M3 10 L17 3 L14 10 L17 17 Z" fill="currentColor" />
                  </svg>
                </button>
              </div>
              <p className={styles.clarifyHint}>
                Press <kbd>Enter</kbd> to send
              </p>
            </div>
          )}

          {/* Error */}
          {step === "error" && (
            <div className={styles.errorState}>
              <div className={styles.errorIcon}>⚠️</div>
              <p className={styles.errorTitle}>An error occurred</p>
              <p className={styles.errorSubtitle}>{errorMsg}</p>
              <div className={styles.errorActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setStep("form")}
                >
                  Edit brief
                </button>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => callApi(history)}
                >
                  Retry
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
