import styles from "../EmailBuilder.module.css";

const setNumeric = (value, fallback = 0) => {
  const next = Number(value);
  return Number.isFinite(next) ? next : fallback;
};

export default function CommonProperties({ block, onChange }) {
  const updatePadding = (key, value) =>
    onChange({
      padding: {
        ...block.padding,
        [key]: setNumeric(value, block.padding?.[key] || 0),
      },
    });

  const updateBorder = (key, value) =>
    onChange({
      border: {
        ...block.border,
        [key]:
          key === "width" || key === "radius"
            ? setNumeric(value, block.border?.[key] || 0)
            : value,
      },
    });

  return (
    <div className={styles.propertyCard}>
      <div className={styles.sectionTitle}>Common Properties</div>
      <div className={styles.fieldGrid}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Background Color</span>
          <input
            className={styles.colorInput}
            type="color"
            value={block.backgroundColor || "#ffffff"}
            onChange={(event) => onChange({ backgroundColor: event.target.value })}
          />
        </label>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>Padding (px)</span>
          <div className={styles.fieldGridTwo}>
            <input
              className={styles.input}
              type="number"
              value={block.padding?.top ?? 0}
              onChange={(event) => updatePadding("top", event.target.value)}
              placeholder="Top"
            />
            <input
              className={styles.input}
              type="number"
              value={block.padding?.right ?? 0}
              onChange={(event) => updatePadding("right", event.target.value)}
              placeholder="Right"
            />
            <input
              className={styles.input}
              type="number"
              value={block.padding?.bottom ?? 0}
              onChange={(event) => updatePadding("bottom", event.target.value)}
              placeholder="Bottom"
            />
            <input
              className={styles.input}
              type="number"
              value={block.padding?.left ?? 0}
              onChange={(event) => updatePadding("left", event.target.value)}
              placeholder="Left"
            />
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>Border</span>
          <div className={styles.fieldGridTwo}>
            <input
              className={styles.input}
              type="number"
              value={block.border?.width ?? 0}
              onChange={(event) => updateBorder("width", event.target.value)}
              placeholder="Width"
            />
            <select
              className={styles.select}
              value={block.border?.style || "solid"}
              onChange={(event) => updateBorder("style", event.target.value)}
            >
              <option value="solid">solid</option>
              <option value="dashed">dashed</option>
              <option value="dotted">dotted</option>
            </select>
            <input
              className={styles.colorInput}
              type="color"
              value={block.border?.color || "#d3dfeb"}
              onChange={(event) => updateBorder("color", event.target.value)}
            />
            <input
              className={styles.input}
              type="number"
              value={block.border?.radius ?? 0}
              onChange={(event) => updateBorder("radius", event.target.value)}
              placeholder="Radius"
            />
          </div>
        </div>

        <div className={styles.toggleRow}>
          <div>
            <div className={styles.fieldLabel}>Show on mobile</div>
            <div className={styles.hintText}>
              Hide this block on mobile if needed.
            </div>
          </div>
          <button
            type="button"
            className={`${styles.toggle} ${block.mobileHidden ? "" : styles.toggleOn}`.trim()}
            onClick={() => onChange({ mobileHidden: !block.mobileHidden })}
            aria-pressed={!block.mobileHidden}
          >
            <span className={styles.toggleDot} />
          </button>
        </div>
      </div>
    </div>
  );
}
