// src/components/EmailCampaign/DraftsList.jsx
import { useCallback, useEffect, useState } from "react";
import {
  deleteDraft,
  duplicateDraft,
  getDraft,
  listDrafts,
} from "../../api/emailDraftApi";
import DraftHistoryTimeline from "./DraftHistoryTimeline";
import styles from "./DraftsList.module.css";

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

export default function DraftsList({ onLoad, refreshToken }) {
  const [drafts, setDrafts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [loadingId, setLoadingId] = useState(null);
  const [duplicatingId, setDuplicatingId] = useState(null);
  const [search, setSearch] = useState("");
  const [deleteCandidate, setDeleteCandidate] = useState(null);
  // id du brouillon dont on affiche la timeline, null = aucun
  const [historyOpenId, setHistoryOpenId] = useState(null);

  const fetchDrafts = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await listDrafts();
      setDrafts(Array.isArray(data) ? data : []);
    } catch {
      setErrorMsg("Could not load saved campaigns.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDrafts();
  }, [fetchDrafts, refreshToken]);

  const handleLoad = async (draftId) => {
    setLoadingId(draftId);
    try {
      const detail = await getDraft(draftId);
      onLoad?.(detail);
    } catch {
      setErrorMsg("Could not load the saved campaign.");
    } finally {
      setLoadingId(null);
    }
  };

  const requestDelete = (e, draft) => {
    e.stopPropagation();
    setErrorMsg("");
    setDeleteCandidate(draft);
  };

  const cancelDelete = () => {
    if (deletingId) return;
    setDeleteCandidate(null);
  };

  const confirmDelete = async () => {
    if (!deleteCandidate) return;

    const draftId = deleteCandidate.emailDraftId;
    setDeletingId(draftId);
    try {
      await deleteDraft(draftId);
      setDrafts((prev) => prev.filter((d) => d.emailDraftId !== draftId));
      if (historyOpenId === draftId) setHistoryOpenId(null);
      setDeleteCandidate(null);
    } catch {
      setDeleteCandidate(null);
      setErrorMsg("Could not delete the saved campaign.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleDuplicate = async (e, draftId) => {
    e.stopPropagation();
    setDuplicatingId(draftId);
    setErrorMsg("");
    try {
      const copy = await duplicateDraft(draftId);
      const data = await listDrafts();
      setDrafts(Array.isArray(data) ? data : []);
      onLoad?.(copy);
    } catch {
      setErrorMsg("Could not duplicate the saved campaign.");
    } finally {
      setDuplicatingId(null);
    }
  };

  const toggleHistory = (e, draftId) => {
    e.stopPropagation();
    setHistoryOpenId((prev) => (prev === draftId ? null : draftId));
  };

  const filtered = drafts.filter(
    (d) =>
      !search.trim() ||
      d.name?.toLowerCase().includes(search.toLowerCase()) ||
      d.subject?.toLowerCase().includes(search.toLowerCase()) ||
      d.description?.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <div>
          <p className={styles.toolbarTitle}>Saved Campaigns</p>
          <p className={styles.toolbarSub}>
            Click a saved campaign to load it back into the builder.
          </p>
        </div>
        {drafts.length > 0 && (
          <input
            className={styles.searchInput}
            type="text"
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        )}
      </div>

      {errorMsg ? <div className={styles.errorMsg}>{errorMsg}</div> : null}

      {loading ? (
        <div className={styles.loading}>Loading...</div>
      ) : filtered.length === 0 && drafts.length === 0 ? (
        <div className={styles.empty}>
          <div className={styles.emptyIcon}>📝</div>
          <p className={styles.emptyTitle}>No saved campaigns yet</p>
          <p className={styles.emptySub}>
            Build your email in the builder, then click &quot;Save&quot; to find it here.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className={styles.empty}>
          <div className={styles.emptyIcon}>🔍</div>
          <p className={styles.emptyTitle}>No results</p>
          <p className={styles.emptySub}>
            Try another search term.
          </p>
        </div>
      ) : (
        <div className={styles.list}>
          {filtered.map((draft) => (
            <div key={draft.emailDraftId} className={styles.cardWrap}>
              {/* ── Card principale ──────────────────────────────────── */}
              <div
                className={`${styles.card} ${historyOpenId === draft.emailDraftId ? styles.cardHistoryOpen : ""}`}
                onClick={() => handleLoad(draft.emailDraftId)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleLoad(draft.emailDraftId);
                }}
              >
                <div className={styles.cardTop}>
                  <span className={styles.cardName}>{draft.name}</span>
                  <div className={styles.cardActions}>
                    {/* Historique */}
                    <button
                      type="button"
                      className={`${styles.btnHistory} ${historyOpenId === draft.emailDraftId ? styles.btnHistoryActive : ""}`}
                      onClick={(e) => toggleHistory(e, draft.emailDraftId)}
                      aria-label="View history"
                      title="Saved campaign history"
                    >
                      📋
                    </button>

                    {/* Charger */}
                    <button
                      type="button"
                      className={styles.btnLoad}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleLoad(draft.emailDraftId);
                      }}
                      disabled={!!loadingId || !!duplicatingId || !!deletingId}
                      title="Load in builder"
                    >
                      {loadingId === draft.emailDraftId ? "..." : "Load"}
                    </button>

                    {/* Dupliquer */}
                    <button
                      type="button"
                      className={styles.btnDuplicate}
                      onClick={(e) => handleDuplicate(e, draft.emailDraftId)}
                      disabled={!!duplicatingId || !!loadingId || !!deletingId}
                      title="Duplicate this saved campaign"
                    >
                      {duplicatingId === draft.emailDraftId ? "..." : "⎘"}
                    </button>

                    {/* Supprimer */}
                    <button
                      type="button"
                      className={styles.btnDelete}
                      onClick={(e) => requestDelete(e, draft)}
                      disabled={!!deletingId || !!loadingId || !!duplicatingId}
                      title="Delete"
                    >
                      {deletingId === draft.emailDraftId ? "..." : "✕"}
                    </button>
                  </div>
                </div>

                {/* Description */}
                {draft.description && (
                  <div className={styles.cardDescription}>
                    {draft.description}
                  </div>
                )}

                {/* Sujet */}
                {draft.subject && (
                  <div className={styles.cardSubject}>
                    Subject: {draft.subject}
                  </div>
                )}

                <div className={styles.cardMeta}>
                  {draft.audienceMode && (
                    <span className={styles.cardBadge}>
                      {draft.audienceMode}
                    </span>
                  )}
                  {draft.filterByOptIn && (
                    <span className={styles.cardBadge}>opt-in</span>
                  )}
                  <span className={styles.cardDate}>
                    Modified {formatDate(draft.updatedAt)}
                  </span>
                </div>
              </div>

              {/* ── Timeline historique (inline sous la card) ─────────── */}
              {historyOpenId === draft.emailDraftId && (
                <div className={styles.timelineWrap}>
                  <DraftHistoryTimeline
                    draftId={draft.emailDraftId}
                    onClose={() => setHistoryOpenId(null)}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {deleteCandidate ? (
        <div
          className={styles.confirmOverlay}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) cancelDelete();
          }}
        >
          <div
            className={styles.confirmDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-draft-title"
            aria-describedby="delete-draft-description"
          >
            <div className={styles.confirmHeader}>
              <span className={styles.confirmIcon} aria-hidden="true">
                !
              </span>
              <div>
                <h3 id="delete-draft-title" className={styles.confirmTitle}>
                  Delete saved campaign
                </h3>
                <p
                  id="delete-draft-description"
                  className={styles.confirmText}
                >
                  This action will permanently delete this saved campaign.
                </p>
              </div>
            </div>

            <div className={styles.confirmDraftName}>
              {deleteCandidate.name || "Untitled saved campaign"}
            </div>

            <div className={styles.confirmActions}>
              <button
                type="button"
                className={styles.confirmCancelBtn}
                onClick={cancelDelete}
                disabled={!!deletingId}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.confirmDeleteBtn}
                onClick={confirmDelete}
                disabled={!!deletingId}
              >
                {deletingId === deleteCandidate.emailDraftId
                  ? "Deleting..."
                  : "Delete"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
