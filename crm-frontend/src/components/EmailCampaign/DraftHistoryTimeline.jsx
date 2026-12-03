// src/components/EmailCampaign/DraftHistoryTimeline.jsx
import { useEffect, useState } from "react";
import { getDraftHistory } from "../../api/emailDraftApi";
import styles from "./DraftHistoryTimeline.module.css";

function formatDate(dateStr) {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const EVENT_CONFIG = {
  Created: {
    icon: "🟢",
    label: "Created",
    colorClass: "dotCreated",
  },
  Modified: {
    icon: "✏️",
    label: "Modified",
    colorClass: "dotModified",
  },
  Duplicated: {
    icon: "⎘",
    label: "Duplicated",
    colorClass: "dotDuplicated",
  },
  SentToAudience: {
    icon: "📤",
    label: "Sent",
    colorClass: "dotSent",
  },
};

function EventDot({ type }) {
  const cfg = EVENT_CONFIG[type] ?? { icon: "•", colorClass: "dotModified" };
  return (
    <div className={`${styles.dot} ${styles[cfg.colorClass]}`}>
      <span className={styles.dotIcon}>{cfg.icon}</span>
    </div>
  );
}

export default function DraftHistoryTimeline({ draftId, onClose }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!draftId) return;
    setLoading(true);
    setError("");
    getDraftHistory(draftId)
      .then((data) => setEvents(Array.isArray(data) ? data : []))
      .catch(() => setError("Could not load history."))
      .finally(() => setLoading(false));
  }, [draftId]);

  return (
    <div className={styles.panel}>
      {/* Header */}
      <div className={styles.panelHeader}>
        <span className={styles.panelTitle}>History</span>
        <button
          type="button"
          className={styles.closeBtn}
          onClick={onClose}
          aria-label="Close history"
        >
          ✕
        </button>
      </div>

      {/* Body */}
      <div className={styles.panelBody}>
        {error && <div className={styles.error}>{error}</div>}

        {loading ? (
          <div className={styles.loading}>Loading...</div>
        ) : events.length === 0 ? (
          <div className={styles.empty}>
            <span className={styles.emptyIcon}>📋</span>
            <p>No events recorded.</p>
          </div>
        ) : (
          <div className={styles.timeline}>
            {events.map((ev, idx) => {
              const cfg = EVENT_CONFIG[ev.eventType] ?? {
                icon: "•",
                label: ev.eventType,
                colorClass: "dotModified",
              };
              const isLast = idx === events.length - 1;

              return (
                <div
                  key={ev.draftHistoryEventId}
                  className={`${styles.item} ${isLast ? styles.itemLast : ""}`}
                >
                  {/* Ligne verticale + point */}
                  <div className={styles.spine}>
                    <EventDot type={ev.eventType} />
                    {!isLast && <div className={styles.line} />}
                  </div>

                  {/* Contenu */}
                  <div className={styles.content}>
                    <div className={styles.contentTop}>
                      <span
                        className={`${styles.eventLabel} ${styles[`label_${ev.eventType}`]}`}
                      >
                        {cfg.label}
                      </span>
                      <span className={styles.eventDate}>
                        {formatDate(ev.eventDate)}
                      </span>
                    </div>

                    {ev.description && (
                      <p className={styles.eventDesc}>{ev.description}</p>
                    )}

                    {/* Détails envoi */}
                    {ev.eventType === "SentToAudience" && (
                      <div className={styles.sendDetails}>
                        {ev.audienceName && (
                          <div className={styles.sendAudience}>
                            <span className={styles.sendAudienceIcon}>👥</span>
                            {ev.audienceName}
                            {ev.audienceMode && (
                              <span className={styles.modeBadge}>
                                {ev.audienceMode}
                              </span>
                            )}
                          </div>
                        )}
                        <div className={styles.sendKpis}>
                          <span className={styles.kpi}>
                            <strong>{ev.totalRecipients ?? 0}</strong>
                            <span>recipients</span>
                          </span>
                          <span className={styles.kpiSep}>·</span>
                          <span
                            className={`${styles.kpi} ${styles.kpiSuccess}`}
                          >
                            <strong>{ev.sentCount ?? 0}</strong>
                            <span>sent</span>
                          </span>
                          {(ev.failedCount ?? 0) > 0 && (
                            <>
                              <span className={styles.kpiSep}>·</span>
                              <span
                                className={`${styles.kpi} ${styles.kpiDanger}`}
                              >
                                <strong>{ev.failedCount}</strong>
                                <span>failed</span>
                              </span>
                            </>
                          )}
                        </div>
                        {ev.campaignId && (
                          <div className={styles.campaignRef}>
                            Campaign #{ev.campaignId}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
