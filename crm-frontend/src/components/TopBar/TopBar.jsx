import styles from "./TopBar.module.css";

export default function TopBar({
  count,
  loading,
  totalItems,
  busy,
  savedCount,
  audiencesLoading,
  onPreview,
  onClear,
  onSave,
}) {
  return (
    <div className={styles.topbar}>
      <div className={styles["topbar-left"]}>
        <div className={styles["logo-icon"]}>C</div>
        <span className={styles["logo-name"]}>
          CRM <span className={styles["logo-accent"]}>Marketing</span>
        </span>
        <span className={styles["topbar-sep"]}>Audience Builder</span>
      </div>

      <div className={styles["topbar-right"]}>
        <div className={styles["count-badge"]} title="Saved audiences">
          <div className={styles["count-dot"]} />
          <span>
            {audiencesLoading
              ? "Loading audiences..."
              : `${savedCount.toLocaleString()} saved audiences`}
          </span>
        </div>

        {count !== null && (
          <div className={styles["count-badge"]} title="Estimated contacts">
            <div className={styles["count-dot"]} />
            <span>{loading ? "..." : `${count.toLocaleString()} contacts`}</span>
          </div>
        )}

        <button
          className="btn btn-outline"
          onClick={onPreview}
          disabled={totalItems === 0 || busy}
        >
          Preview
        </button>

        <button
          className="btn btn-ghost"
          onClick={onClear}
          disabled={busy}
        >
          Clear
        </button>

        <button
          className="btn btn-primary"
          onClick={onSave}
          disabled={totalItems === 0 || busy}
        >
          Save
        </button>
      </div>
    </div>
  );
}
