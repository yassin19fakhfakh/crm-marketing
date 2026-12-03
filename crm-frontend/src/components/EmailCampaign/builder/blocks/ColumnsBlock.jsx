import { COLUMN_LAYOUT_PRESETS } from "../utils/blockDefaults";
import { resolveCardBackground } from "../utils/styleResolver";
import styles from "../EmailBuilder.module.css";

export default function ColumnsBlock({ block, globalStyles }) {
  const preset =
    COLUMN_LAYOUT_PRESETS[block.layout] || COLUMN_LAYOUT_PRESETS["2-50-50"];

  return (
    <div
      className={styles.columnsPreviewGrid}
      style={{
        gridTemplateColumns: preset.widths
          .map((w) => `minmax(0, ${w}fr)`)
          .join(" "),
      }}
    >
      {(block.columns || []).map((column) => (
        <div
          key={column.id}
          className={styles.columnPreviewCard}
          style={{ background: resolveCardBackground(column.backgroundColor, globalStyles) }}
        >
          {column.imageSrc ? (
            <img
              className={styles.columnImage}
              src={column.imageSrc}
              alt={column.title || ""}
            />
          ) : (
            <div className={styles.placeholderSmall}>
              Optional image
            </div>
          )}
          <div className={styles.columnPreviewTitle}>
            {column.title || "Title"}
          </div>
          <div className={styles.columnPreviewText}>
            {column.text || "Add content."}
          </div>
          {column.buttonText ? (
            <div className={styles.columnButton}>
              {column.buttonText}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
