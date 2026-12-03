import { useState, useRef, useEffect } from "react";
import { recommendTemplate } from "../../../../api/aiApi";
import { BUILDER_TEMPLATES } from "./builderTemplates";
import styles from "./AITemplateSelector.module.css";

// Mapping label lisible pour chaque template
const TEMPLATE_LABELS = Object.fromEntries(
  BUILDER_TEMPLATES.map((t) => [t.id, { label: t.label, icon: t.icon }]),
);

// Message de bienvenue affiché au démarrage
const WELCOME_MESSAGE = {
  role: "assistant",
  content:
    'Hello! I am your email marketing advisor. Describe the goal of your campaign and I will recommend the best template.\n\nFor example: "I want to send an urgent promotional offer" or "I am launching a new product".',
};

export default function AITemplateSelector({ onSelect, onClose }) {
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [recommendedId, setRecommendedId] = useState(null);
  const [error, setError] = useState(null);

  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  // Auto-scroll vers le bas à chaque nouveau message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Focus sur le champ de saisie à l'ouverture
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || isLoading) return;

    setInput("");
    setError(null);

    // Ajouter le message utilisateur à l'historique
    const newUserMsg = { role: "user", content: text };
    const updatedMessages = [...messages, newUserMsg];
    setMessages(updatedMessages);
    setIsLoading(true);

    try {
      // Envoyer UNIQUEMENT les messages user + assistant (pas le message de bienvenue interne)
      const apiMessages = updatedMessages
        .filter((m) => !(m.role === "assistant" && m === WELCOME_MESSAGE))
        .map((m) => ({ role: m.role, content: m.content }));

      const response = await recommendTemplate(apiMessages);

      const assistantMsg = {
        role: "assistant",
        content: response.message,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (response.status === "RECOMMENDED" && response.recommendedTemplateId) {
        setRecommendedId(response.recommendedTemplateId);
      }
    } catch (err) {
      setError("Something went wrong. Please try again.");
      console.error("AI recommend error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleReset = () => {
    setMessages([WELCOME_MESSAGE]);
    setInput("");
    setRecommendedId(null);
    setError(null);
    inputRef.current?.focus();
  };

  const recommendedTemplate = recommendedId
    ? BUILDER_TEMPLATES.find((t) => t.id === recommendedId)
    : null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label="AI template selector"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── En-tête ─────────────────────────────────────────── */}
        <div className={styles.header}>
          <button
            type="button"
            className={styles.backBtn}
            onClick={onClose}
            aria-label="Back to gallery"
          >
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M12 5 L7 10 L12 15"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Back
          </button>

          <div className={styles.headerCenter}>
            <div className={styles.aiAvatar}>
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  fill="#eff6ff"
                  stroke="#bfdbfe"
                  strokeWidth="1.5"
                />
                <path
                  d="M9 12 C9 9 12 7.5 12 7.5 C12 7.5 15 9 15 12 C15 14.2 13.3 15.8 12 16.3 C10.7 15.8 9 14.2 9 12Z"
                  fill="#2563eb"
                  opacity="0.25"
                />
                <circle cx="12" cy="12" r="2.5" fill="#2563eb" />
                <circle cx="8.5" cy="9.5" r="1" fill="#93c5fd" />
                <circle cx="15.5" cy="9.5" r="1" fill="#93c5fd" />
              </svg>
            </div>
            <div>
              <div className={styles.headerTitle}>AI Advisor</div>
              <div className={styles.headerSub}>
                Finds the best template for you
              </div>
            </div>
          </div>

          <button
            type="button"
            className={styles.resetBtn}
            onClick={handleReset}
            title="Restart conversation"
          >
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M4 10 C4 6.7 6.7 4 10 4 C12.2 4 14.1 5.1 15.2 6.8"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M16 10 C16 13.3 13.3 16 10 16 C7.8 16 5.9 14.9 4.8 13.2"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M15 4 L15.2 6.8 L13 6.5"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M5 16 L4.8 13.2 L7 13.5"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>

        {/* ── Zone de conversation ─────────────────────────────── */}
        <div className={styles.chatArea}>
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`${styles.bubble} ${
                msg.role === "user" ? styles.bubbleUser : styles.bubbleAI
              }`}
            >
              {msg.role === "assistant" && (
                <div className={styles.bubbleAvatar}>
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <circle cx="10" cy="10" r="9" fill="#dbeafe" />
                    <circle cx="10" cy="10" r="2.5" fill="#2563eb" />
                  </svg>
                </div>
              )}
              <div className={styles.bubbleContent}>
                {msg.content.split("\n").map((line, j) => (
                  <p key={j} className={styles.bubbleLine}>
                    {line || "\u00A0"}
                  </p>
                ))}
              </div>
            </div>
          ))}

          {/* ── Indicateur de chargement ─────────────────────── */}
          {isLoading && (
            <div className={`${styles.bubble} ${styles.bubbleAI}`}>
              <div className={styles.bubbleAvatar}>
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <circle cx="10" cy="10" r="9" fill="#dbeafe" />
                  <circle cx="10" cy="10" r="2.5" fill="#2563eb" />
                </svg>
              </div>
              <div className={`${styles.bubbleContent} ${styles.typingBubble}`}>
                <span className={styles.dot} />
                <span className={styles.dot} />
                <span className={styles.dot} />
              </div>
            </div>
          )}

          {/* ── Erreur ───────────────────────────────────────── */}
          {error && (
            <div className={styles.errorBanner}>
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <circle
                  cx="10"
                  cy="10"
                  r="8"
                  stroke="#ef4444"
                  strokeWidth="1.5"
                />
                <path
                  d="M10 6 V11"
                  stroke="#ef4444"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <circle cx="10" cy="14" r="1" fill="#ef4444" />
              </svg>
              {error}
            </div>
          )}

          {/* ── Carte de recommandation ──────────────────────── */}
          {recommendedTemplate && (
            <div className={styles.recommendCard}>
              <div className={styles.recommendBadge}>
                <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M3 8 L6 11 L13 4"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                Recommended Template
              </div>

              <div className={styles.recommendBody}>
                <span className={styles.recommendIcon}>
                  {recommendedTemplate.icon}
                </span>
                <div className={styles.recommendInfo}>
                  <div className={styles.recommendName}>
                    {recommendedTemplate.label}
                  </div>
                  <div className={styles.recommendDesc}>
                    {recommendedTemplate.description}
                  </div>
                </div>
              </div>

              <div className={styles.recommendActions}>
                <button
                  type="button"
                  className={styles.useTemplateBtn}
                  onClick={() => onSelect(recommendedTemplate.id)}
                >
                  Use this Template →
                </button>
                <button
                  type="button"
                  className={styles.continueBtn}
                  onClick={handleReset}
                >
                  Restart
                </button>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* ── Zone de saisie ───────────────────────────────────── */}
        <div className={styles.inputArea}>
          <textarea
            ref={inputRef}
            className={styles.textarea}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe the goal of your campaign..."
            rows={2}
            disabled={isLoading}
            aria-label="Your message"
          />
          <button
            type="button"
            className={styles.sendBtn}
            onClick={sendMessage}
            disabled={!input.trim() || isLoading}
            aria-label="Send"
          >
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M3 10 L17 3 L14 10 L17 17 Z"
                fill="currentColor"
                stroke="none"
              />
            </svg>
          </button>
        </div>

        <p className={styles.hint}>
          Press <kbd>Enter</kbd> to send · <kbd>Shift+Enter</kbd>{" "}
          for a new line
        </p>
      </div>
    </div>
  );
}
