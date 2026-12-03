import { useMemo, useRef, useState } from "react";
import styles from "./TreePanel.module.css";
import TreeNode from "./TreeNode";
import { buildSavedAudienceRule, formatAudienceDate } from "./helpers";

const TABS = { FILTERS: "filters", AUDIENCES: "audiences" };

export default function TreePanel({
  tree,
  loading = false,
  savedAudiences = [],
  audiencesLoading = false,
  busyAudienceId = null,
  onLoadAudienceFormula,
  onUseAudienceInRule,
  onLoadSavedAudience,
  onCompareAudience,
  onFreezeAudience,
  onDeleteAudience,
  onDroppedPopup,
}) {
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState(TABS.FILTERS);
  const suppressQuickAddRef = useRef(false);
  const searchInputRef = useRef(null);
  const normalizedSearch = search.trim().toLowerCase();

  const filterNode = (node, query) => {
    if (!query) return node;
    const match =
      String(node.label || "")
        .toLowerCase()
        .includes(query) ||
      String(node.description || "")
        .toLowerCase()
        .includes(query);
    if (match) return node;
    const filteredChildren = (node.children || [])
      .map((c) => filterNode(c, query))
      .filter(Boolean);
    return filteredChildren.length > 0
      ? { ...node, children: filteredChildren }
      : null;
  };

  const roots = Array.isArray(tree) ? tree : tree ? [tree] : [];
  const filteredRoots =
    normalizedSearch && activeTab === TABS.FILTERS
      ? roots.map((r) => filterNode(r, normalizedSearch)).filter(Boolean)
      : roots;

  const filteredAudiences = useMemo(() => {
    if (activeTab !== TABS.AUDIENCES || !search) return savedAudiences;
    const q = search.toLowerCase();
    return savedAudiences.filter(
      (a) =>
        String(a?.name || "")
          .toLowerCase()
          .includes(q) || String(a?.audienceId || "").includes(q),
    );
  }, [activeTab, savedAudiences, search]);

  const handleDragStart = (e, audience, mode) => {
    suppressQuickAddRef.current = true;
    const payload = JSON.stringify(buildSavedAudienceRule(audience, mode));
    e.dataTransfer.setData("application/json", payload);
    e.dataTransfer.setData("text/plain", payload);
    e.dataTransfer.effectAllowed = "copy";
  };

  const handleDragEnd = () => {
    window.setTimeout(() => {
      suppressQuickAddRef.current = false;
    }, 0);
  };

  const handleQuickAdd = (audience, mode) => {
    if (suppressQuickAddRef.current) return;
    onUseAudienceInRule?.(audience, mode);
  };

  return (
    <div className={styles["tree-panel"]}>
      {/* Header */}
      <div className={styles["tree-header"]}>
        <p className={styles["section-label"]}>Filter Library</p>

        <div className={styles["search-wrap"]}>
          <span className={styles["search-icon"]}>&#128269;</span>
          <input
            ref={searchInputRef}
            className={`${styles["search-input"]} ${search ? styles["search-input-with-clear"] : ""}`}
            placeholder={
              activeTab === TABS.FILTERS
                ? "Search filters..."
                : "Search saved audiences..."
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              className={styles["search-clear-btn"]}
              onClick={() => {
                setSearch("");
                searchInputRef.current?.focus();
              }}
              type="button"
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>

        <div className={styles["tree-tabs"]} role="tablist">
          {[TABS.FILTERS, TABS.AUDIENCES].map((tab) => (
            <button
              key={tab}
              className={`${styles["tree-tab-btn"]} ${activeTab === tab ? styles.active : ""}`}
              onClick={() => setActiveTab(tab)}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
            >
              {tab === TABS.FILTERS ? "Filters" : "Saved Audiences"}
            </button>
          ))}
        </div>
      </div>

      {/* Scroll */}
      <div className={styles["tree-scroll"]}>
        {activeTab === TABS.FILTERS && (
          <>
            {loading && (
              <div className={styles["tree-loading"]}>Loading filters...</div>
            )}
            {!loading && filteredRoots.length === 0 && (
              <div className={styles["tree-loading"]}>No filters found.</div>
            )}
            {!loading &&
              filteredRoots.map((node, i) => (
                <TreeNode
                  key={node.nodeCode ?? `${node.label}-${i}`}
                  node={node}
                  depth={0}
                  forceOpen={Boolean(normalizedSearch)}
                  onDroppedPopup={onDroppedPopup}
                />
              ))}
          </>
        )}

        {activeTab === TABS.AUDIENCES && (
          <div className={styles["tree-saved-audiences"]}>
            <div className={styles["saved-audiences-header"]}>
              <span
                className={`${styles["section-label"]} ${styles["tree-saved-label"]}`}
              >
                Saved Audiences
              </span>
              <span className={styles["saved-audiences-count"]}>
                {audiencesLoading
                  ? "Loading..."
                  : `${savedAudiences.length.toLocaleString()} total`}
              </span>
            </div>

            {audiencesLoading && (
              <div className={styles["saved-audiences-empty"]}>
                Loading saved audiences...
              </div>
            )}

            {!audiencesLoading && filteredAudiences.length === 0 && (
              <div className={styles["saved-audiences-empty"]}>
                {search
                  ? "No saved audiences match your search."
                  : "No saved audiences yet."}
              </div>
            )}

            {!audiencesLoading && filteredAudiences.length > 0 && (
              <div
                className={`${styles["saved-audiences-list"]} ${styles["tree-saved-list"]}`}
              >
                {filteredAudiences.map((audience) => {
                  const isBusy = busyAudienceId === audience.audienceId;
                  const lockActions = busyAudienceId !== null;
                  const audienceDescription = String(
                    audience?.description || "",
                  ).trim();

                  return (
                    <div
                      key={audience.audienceId}
                      className={styles["saved-audience-card"]}
                    >
                      <div className={styles["saved-audience-main"]}>
                        <div className={styles["saved-audience-name-wrap"]}>
                          <button
                            className={styles["saved-audience-name"]}
                            onClick={() =>
                              onLoadAudienceFormula?.(audience.audienceId)
                            }
                            disabled={lockActions}
                            type="button"
                            aria-describedby={`audience-tip-${audience.audienceId}`}
                          >
                            {audience.name}
                          </button>
                          <span
                            id={`audience-tip-${audience.audienceId}`}
                            className={styles["saved-audience-tooltip"]}
                            role="tooltip"
                          >
                            {audienceDescription ||
                              "No description available for this audience."}
                          </span>
                        </div>
                        <div className={styles["saved-audience-meta"]}>
                          <span>
                            {(audience.contactCount ?? 0).toLocaleString()}{" "}
                            contacts
                          </span>
                          <span>
                            Snapshot:{" "}
                            {formatAudienceDate(
                              audience.snapshotDate || audience.createdAt,
                            )}
                          </span>
                        </div>
                      </div>

                      <div className={styles["saved-audience-drag-row"]}>
                        <span className={styles["saved-audience-drag-label"]}>
                          Use in rule:
                        </span>
                        {["snapshot", "dynamic"].map((mode) => (
                          <button
                            key={mode}
                            className={styles["saved-drag-pill"]}
                            onClick={() => handleQuickAdd(audience, mode)}
                            onDragStart={(e) =>
                              handleDragStart(e, audience, mode)
                            }
                            onDragEnd={handleDragEnd}
                            draggable
                            type="button"
                          >
                            {mode.charAt(0).toUpperCase() + mode.slice(1)}
                          </button>
                        ))}
                      </div>

                      <div className={styles["saved-audience-actions"]}>
                        {["snapshot", "dynamic"].map((mode) => (
                          <button
                            key={mode}
                            className={styles["saved-btn"]}
                            onClick={() =>
                              onLoadSavedAudience?.(audience.audienceId, mode)
                            }
                            disabled={lockActions}
                            type="button"
                          >
                            {isBusy
                              ? "Working..."
                              : mode.charAt(0).toUpperCase() + mode.slice(1)}
                          </button>
                        ))}
                        <button
                          className={styles["saved-btn"]}
                          onClick={() =>
                            onCompareAudience?.(audience.audienceId)
                          }
                          disabled={lockActions}
                          type="button"
                        >
                          Compare
                        </button>
                        <button
                          className={styles["saved-btn"]}
                          onClick={() =>
                            onFreezeAudience?.(audience.audienceId)
                          }
                          disabled={lockActions}
                          type="button"
                        >
                          Freeze
                        </button>
                        <button
                          className={`${styles["saved-btn"]} ${styles["saved-btn-danger"]}`}
                          onClick={() =>
                            onDeleteAudience?.(audience.audienceId)
                          }
                          disabled={lockActions}
                          type="button"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
