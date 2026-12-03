import { FONT_OPTIONS, FONT_SIZE_OPTIONS, TEXT_ALIGN_OPTIONS } from "../utils/blockDefaults";
import styles from "../EmailBuilder.module.css";

export default function TextProperties({ block, onChange }) {
  return (
    <div className={styles.propertyCard}>
      <div className={styles.sectionTitle}>Text</div>
      <div className={styles.fieldGrid}>
        <div className={styles.fieldGridTwo}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Font</span>
            <select
              className={styles.select}
              value={block.fontFamily || FONT_OPTIONS[0].value}
              onChange={(event) => onChange({ fontFamily: event.target.value })}
            >
              {FONT_OPTIONS.map((font) => (
                <option key={font.value} value={font.value}>
                  {font.label}
                </option>
              ))}
            </select>
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>Size</span>
            <select
              className={styles.select}
              value={block.fontSize || 16}
              onChange={(event) => onChange({ fontSize: Number(event.target.value) })}
            >
              {FONT_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}px
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className={styles.fieldGridTwo}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Color</span>
            <input
              className={styles.colorInput}
              type="color"
              value={block.color || "#1b3046"}
              onChange={(event) => onChange({ color: event.target.value })}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>Line Height</span>
            <input
              className={styles.input}
              type="number"
              step="0.1"
              min="1"
              max="2.4"
              value={block.lineHeight || 1.7}
              onChange={(event) => onChange({ lineHeight: Number(event.target.value) })}
            />
          </label>
        </div>

        <label className={styles.field}>
          <span className={styles.fieldLabel}>Alignment</span>
          <div className={styles.segmented}>
            {TEXT_ALIGN_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`${styles.segmentedButton} ${
                  (block.align || "left") === option.value ? styles.segmentedButtonActive : ""
                }`.trim()}
                onClick={() => onChange({ align: option.value })}
              >
                {option.label}
              </button>
            ))}
          </div>
        </label>

        <div className={styles.hintText}>
          Use the toolbar in the canvas for formatting (bold, italic, links).
          The settings above apply to the entire block.
        </div>
      </div>
    </div>
  );
}
