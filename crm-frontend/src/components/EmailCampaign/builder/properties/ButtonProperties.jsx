import { BUTTON_WIDTH_OPTIONS, TEXT_ALIGN_OPTIONS } from "../utils/blockDefaults";
import styles from "../EmailBuilder.module.css";

export default function ButtonProperties({ block, onChange }) {
  const hrefValue = block.href || "";

  return (
    <div className={styles.propertyCard}>
      <div className={styles.sectionTitle}>Bouton CTA</div>
      <div className={styles.fieldGrid}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Destination URL *</span>
          <input
            className={styles.input}
            type="text"
            placeholder="https://your-site.com/page"
            value={hrefValue}
            onChange={(event) => onChange({ href: event.target.value })}
          />
          {!hrefValue.trim() ? (
            <span style={{ fontSize: 11, color: "#ef4444" }}>
              ⚠ Missing link — this button will not work
            </span>
          ) : null}
        </label>

        <label className={styles.field}>
          <span className={styles.fieldLabel}>Text</span>
          <input
            className={styles.input}
            type="text"
            value={block.text || ""}
            onChange={(event) => onChange({ text: event.target.value })}
          />
        </label>

        <div className={styles.fieldGridTwo}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Background Color</span>
            <input
              className={styles.colorInput}
              type="color"
              value={block.backgroundColor || "#0f6abf"}
              onChange={(event) => onChange({ backgroundColor: event.target.value })}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>Text Color</span>
            <input
              className={styles.colorInput}
              type="color"
              value={block.textColor || "#ffffff"}
              onChange={(event) => onChange({ textColor: event.target.value })}
            />
          </label>
        </div>

        <div className={styles.fieldGridThree}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Text Size</span>
            <input
              className={styles.input}
              type="number"
              value={block.fontSize || 16}
              onChange={(event) => onChange({ fontSize: Number(event.target.value) })}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>Radius</span>
            <input
              className={styles.input}
              type="number"
              value={block.radius || 999}
              onChange={(event) => onChange({ radius: Number(event.target.value) })}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>Width</span>
            <select
              className={styles.select}
              value={block.widthMode || "auto"}
              onChange={(event) => onChange({ widthMode: event.target.value })}
            >
              {BUTTON_WIDTH_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className={styles.fieldGridThree}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Padding Y</span>
            <input
              className={styles.input}
              type="number"
              value={block.paddingY || 14}
              onChange={(event) => onChange({ paddingY: Number(event.target.value) })}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>Padding X</span>
            <input
              className={styles.input}
              type="number"
              value={block.paddingX || 28}
              onChange={(event) => onChange({ paddingX: Number(event.target.value) })}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>Alignment</span>
            <select
              className={styles.select}
              value={block.align || "center"}
              onChange={(event) => onChange({ align: event.target.value })}
            >
              {TEXT_ALIGN_OPTIONS.slice(0, 3).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}
