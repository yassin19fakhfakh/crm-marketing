// src/components/EmailCampaign/CampaignHistoryList.jsx
import { useCallback, useEffect, useState } from "react";
import { getAllCampaigns } from "../../api/emailCampaignApi";
import CampaignDetailPanel from "./CampaignDetailPanel";
import styles from "./CampaignHistoryList.module.css";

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

function StatusBadge({ status }) {
  const map = {
    Done: { label: "Sent", cls: styles.badgeSuccess },
    Sending: { label: "Sending", cls: styles.badgeSending },
    Failed: { label: "Failed", cls: styles.badgeDanger },
    Pending: { label: "Pending", cls: styles.badgePending },
  };
  const { label, cls } = map[status] ?? {
    label: status,
    cls: styles.badgePending,
  };
  return <span className={`${styles.badge} ${cls}`}>{label}</span>;
}

function ModeBadge({ mode }) {
  if (!mode) return null;
  const labels = { snapshot: "snapshot", dynamic: "dynamic", both: "both" };
  return (
    <span className={`${styles.badge} ${styles.badgeMode}`}>
      {labels[mode] ?? mode}
    </span>
  );
}

export default function CampaignHistoryList({ refreshToken }) {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(null);

  const fetchCampaigns = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await getAllCampaigns();
      setCampaigns(Array.isArray(data) ? data : []);
    } catch {
      setErrorMsg("Could not load campaign history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns, refreshToken]);

  const filtered = campaigns.filter(
    (c) =>
      !search.trim() ||
      c.subject?.toLowerCase().includes(search.toLowerCase()) ||
      c.audienceName?.toLowerCase().includes(search.toLowerCase()) ||
      c.fromName?.toLowerCase().includes(search.toLowerCase()),
  );

  if (selectedId !== null) {
    return (
      <CampaignDetailPanel
        campaignId={selectedId}
        onBack={() => setSelectedId(null)}
      />
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <div>
          <p className={styles.toolbarTitle}>Campaign History</p>
          <p className={styles.toolbarSub}>
            Review sent campaigns and their performance statistics.
          </p>
        </div>
        <input
          className={styles.searchInput}
          type="text"
          placeholder="Search by subject or audience..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {errorMsg ? <div className={styles.errorMsg}>{errorMsg}</div> : null}

      {loading ? (
        <div className={styles.loading}>Loading...</div>
      ) : filtered.length === 0 ? (
        <div className={styles.empty}>
          <div className={styles.emptyIcon}>📊</div>
          <p className={styles.emptyTitle}>
            {search ? "No results" : "No campaigns sent yet"}
          </p>
          <p className={styles.emptySub}>
            {search
              ? "Try another search term."
              : "Sent campaigns will appear here."}
          </p>
        </div>
      ) : (
        <div className={styles.list}>
          {filtered.map((c) => {
            const openRate =
              c.sentCount > 0
                ? Math.round(((c.openedCount ?? 0) / c.sentCount) * 100)
                : 0;
            const failRate =
              c.totalRecipients > 0
                ? Math.round((c.failedCount / c.totalRecipients) * 100)
                : 0;

            return (
              <div
                key={c.emailCampaignId}
                className={styles.card}
                onClick={() => setSelectedId(c.emailCampaignId)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter") setSelectedId(c.emailCampaignId);
                }}
              >
                {/* En-tête card */}
                <div className={styles.cardTop}>
                  <div className={styles.cardLeft}>
                    <span className={styles.cardSubject}>{c.subject}</span>
                    <div className={styles.cardBadges}>
                      <StatusBadge status={c.status} />
                      <ModeBadge mode={c.audienceMode} />
                      {c.filterByOptIn && (
                        <span
                          className={`${styles.badge} ${styles.badgeOptIn}`}
                        >
                          opt-in
                        </span>
                      )}
                    </div>
                  </div>
                  <div className={styles.cardRight}>
                    <span className={styles.cardDate}>
                      {formatDate(c.createdAt)}
                    </span>
                    <span className={styles.cardArrow}>›</span>
                  </div>
                </div>

                {/* Infos audience */}
                {c.audienceName && (
                  <div className={styles.cardAudience}>
                    <span className={styles.cardAudienceIcon}>👥</span>
                    {c.audienceName}
                  </div>
                )}

                {/* KPIs */}
                <div className={styles.kpiRow}>
                  <div className={styles.kpi}>
                    <span className={styles.kpiValue}>
                      {c.totalRecipients ?? 0}
                    </span>
                    <span className={styles.kpiLabel}>Recipients</span>
                  </div>
                  <div className={styles.kpiDivider} />
                  <div className={styles.kpi}>
                    <span className={`${styles.kpiValue} ${styles.kpiSuccess}`}>
                      {c.sentCount ?? 0}
                    </span>
                    <span className={styles.kpiLabel}>Sent</span>
                  </div>
                  <div className={styles.kpiDivider} />
                  <div className={styles.kpi}>
                    <span
                      className={`${styles.kpiValue} ${
                        c.failedCount > 0 ? styles.kpiDanger : ""
                      }`}
                    >
                      {c.failedCount ?? 0}
                      {c.failedCount > 0 && (
                        <span className={styles.kpiPercent}>
                          {" "}
                          ({failRate}%)
                        </span>
                      )}
                    </span>
                    <span className={styles.kpiLabel}>Failed</span>
                  </div>
                  <div className={styles.kpiDivider} />
                  <div className={styles.kpi}>
                    <span className={styles.kpiValue}>
                      {c.sentCount - (c.totalRecipients ?? 0) > 0
                        ? 0
                        : (c.totalRecipients ?? 0) -
                          (c.sentCount ?? 0) -
                          (c.failedCount ?? 0)}
                    </span>
                    <span className={styles.kpiLabel}>Skipped</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
