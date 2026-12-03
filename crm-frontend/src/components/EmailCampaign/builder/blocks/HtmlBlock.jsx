import { useState } from "react";
import styles from "../EmailBuilder.module.css";

export default function HtmlBlock({ block, selected, onChange }) {
  const [showPreview, setShowPreview] = useState(false);
  const html = block.html || "";

  if (selected) {
    return (
      <div className={styles.htmlBlockWrap}>
        <div className={styles.htmlBlockTabs}>
          <button
            type="button"
            className={`${styles.richButton} ${!showPreview ? styles.richButtonActive : ""}`.trim()}
            onClick={() => setShowPreview(false)}
          >
            Code
          </button>
          <button
            type="button"
            className={`${styles.richButton} ${showPreview ? styles.richButtonActive : ""}`.trim()}
            onClick={() => setShowPreview(true)}
          >
            Preview
          </button>
        </div>
        {showPreview ? (
          <div
            className={styles.htmlPreviewRendered}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <textarea
            className={styles.htmlEditor}
            value={html}
            onChange={(e) => onChange?.({ html: e.target.value })}
            spellCheck={false}
            placeholder="Paste your email HTML code here..."
          />
        )}
      </div>
    );
  }

  if (!html.trim()) {
    return (
      <div className={styles.placeholder}>
        Custom HTML block — click to edit
      </div>
    );
  }

  return (
    <pre className={styles.htmlPreview}>
      {html.length > 300 ? `${html.slice(0, 300)}...` : html}
    </pre>
  );
}
