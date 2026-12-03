// src/components/EmailCampaign/CampaignDetailPanel.jsx
import { useEffect, useState } from "react";
import {
  getCampaignRecipients,
  getCampaignStats,
} from "../../api/emailCampaignApi";
import styles from "./CampaignDetailPanel.module.css";

function formatDate(dateStr) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function KpiCard({ value, label, color }) {
  return (
    <div className={styles.kpiCard}>
      <span className={styles.kpiValue} style={{ color }}>
        {value}
      </span>
      <span className={styles.kpiLabel}>{label}</span>
    </div>
  );
}

export default function CampaignDetailPanel({ campaignId, onBack }) {
  const [stats, setStats] = useState(null);
  const [recipients, setRecipients] = useState([]);
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingRec, setLoadingRec] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [recSearch, setRecSearch] = useState("");
  const [recFilter, setRecFilter] = useState("all"); // all | sent | failed

  useEffect(() => {
    setLoadingStats(true);
    setLoadingRec(true);
    setErrorMsg("");

    getCampaignStats(campaignId)
      .then(setStats)
      .catch(() => setErrorMsg("Could not load campaign statistics."))
      .finally(() => setLoadingStats(false));

    getCampaignRecipients(campaignId)
      .then((data) => setRecipients(Array.isArray(data) ? data : []))
      .catch(() => setErrorMsg("Could not load recipients."))
      .finally(() => setLoadingRec(false));
  }, [campaignId]);

  const filteredRec = recipients.filter((r) => {
    const matchSearch =
      !recSearch.trim() ||
      r.toEmail?.toLowerCase().includes(recSearch.toLowerCase()) ||
      r.contactFirstName?.toLowerCase().includes(recSearch.toLowerCase()) ||
      r.contactLastName?.toLowerCase().includes(recSearch.toLowerCase());

    const matchFilter =
      recFilter === "all" ||
      (recFilter === "sent" && r.status === "Sent") ||
      (recFilter === "failed" && r.status === "Failed");

    return matchSearch && matchFilter;
  });

  const openRate = stats?.openRate ?? 0;
  const clickRate = stats?.clickRate ?? 0;

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <button
          type="button"
          className={styles.backBtn}
          onClick={onBack}
          aria-label="Back to history"
        >
          ← Back
        </button>
        <div className={styles.headerText}>
          <h3 className={styles.headerTitle}>
            {loadingStats ? "Loading..." : (stats?.subject ?? "Campaign")}
          </h3>
          {stats?.audienceName && (
            <span className={styles.headerAudience}>
              👥 {stats.audienceName}
            </span>
          )}
        </div>
      </div>

      {errorMsg && <div className={styles.errorMsg}>{errorMsg}</div>}

      {/* KPIs */}
      {!loadingStats && stats && (
        <div className={styles.kpiSection}>
          <div className={styles.kpiGrid}>
            <KpiCard
              value={stats.totalRecipients}
              label="Recipients"
              color="#374151"
            />
            <KpiCard value={stats.sentCount} label="Sent" color="#059669" />
            <KpiCard
              value={stats.failedCount}
              label="Failed"
              color={stats.failedCount > 0 ? "#dc2626" : "#374151"}
            />
            <KpiCard
              value={`${openRate}%`}
              label="Open Rate"
              color="#4f46e5"
            />
            <KpiCard
              value={`${clickRate}%`}
              label="Click Rate"
              color="#0369a1"
            />
          </div>
          {/* Barre de progression envois */}
          {stats.totalRecipients > 0 && (
            <div className={styles.progressSection}>
              <div className={styles.progressBar}>
                <div
                  className={styles.progressFill}
                  style={{
                    width: `${(stats.sentCount / stats.totalRecipients) * 100}%`,
                  }}
                />
                <div
                  className={styles.progressFillFailed}
                  style={{
                    width: `${(stats.failedCount / stats.totalRecipients) * 100}%`,
                  }}
                />
              </div>
              <p className={styles.progressLabel}>
                {stats.sentCount}/{stats.totalRecipients} sent
                {stats.failedCount > 0 && ` · ${stats.failedCount} failed`}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Destinataires */}
      <div className={styles.recipientsSection}>
        <div className={styles.recipientsHeader}>
          <p className={styles.recipientsTitle}>
            Recipients
            {!loadingRec && (
              <span className={styles.recipientsCount}>
                {" "}
                ({filteredRec.length}/{recipients.length})
              </span>
            )}
          </p>
          <div className={styles.recipientsControls}>
            <div className={styles.filterTabs}>
              {["all", "sent", "failed"].map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`${styles.filterTab} ${
                    recFilter === f ? styles.filterTabActive : ""
                  }`}
                  onClick={() => setRecFilter(f)}
                >
                  {f === "all" ? "All" : f === "sent" ? "Sent" : "Failed"}
                </button>
              ))}
            </div>
            <input
              className={styles.recSearch}
              type="text"
              placeholder="Search email or name..."
              value={recSearch}
              onChange={(e) => setRecSearch(e.target.value)}
            />
          </div>
        </div>

        {loadingRec ? (
          <div className={styles.loading}>Loading recipients...</div>
        ) : filteredRec.length === 0 ? (
          <div className={styles.emptyRec}>No recipients found.</div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Contact</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th>Sent At</th>
                  <th>Opened</th>
                  <th>Clicked</th>
                </tr>
              </thead>
              <tbody>
                {filteredRec.map((r) => (
                  <tr key={r.emailLogId}>
                    <td className={styles.tdContact}>
                      {[r.contactFirstName, r.contactLastName]
                        .filter(Boolean)
                        .join(" ") || <span className={styles.noName}>—</span>}
                    </td>
                    <td className={styles.tdEmail}>{r.toEmail}</td>
                    <td>
                      <span
                        className={`${styles.statusDot} ${
                          r.status === "Sent"
                            ? styles.statusSent
                            : styles.statusFailed
                        }`}
                      >
                        {r.status === "Sent" ? "✓ Sent" : "✗ Failed"}
                      </span>
                    </td>
                    <td className={styles.tdDate}>{formatDate(r.sentAt)}</td>
                    <td className={styles.tdDate}>
                      {r.openedAt ? (
                        <span className={styles.yesIcon}>✓</span>
                      ) : (
                        <span className={styles.noIcon}>—</span>
                      )}
                    </td>
                    <td className={styles.tdDate}>
                      {r.clickedAt ? (
                        <span className={styles.yesIcon}>✓</span>
                      ) : (
                        <span className={styles.noIcon}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
