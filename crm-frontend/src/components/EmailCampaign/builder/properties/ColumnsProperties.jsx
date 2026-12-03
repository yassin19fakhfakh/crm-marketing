import {
  COLUMN_LAYOUT_OPTIONS,
  createColumnItems,
} from "../utils/blockDefaults";
import FileUploadControl from "./FileUploadControl";
import styles from "../EmailBuilder.module.css";

const readFileAsDataUrl = (file, callback) => {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (event) => callback(event.target?.result || "");
  reader.readAsDataURL(file);
};

export default function ColumnsProperties({ block, onChange }) {
  const columnCount = Math.max(1, block.columns?.length || 1);
  const layoutOptions = COLUMN_LAYOUT_OPTIONS.filter(
    (option) => option.widths.length === columnCount,
  );

  const updateColumn = (columnId, updates) => {
    onChange({
      columns: (block.columns || []).map((column) =>
        column.id === columnId ? { ...column, ...updates } : column,
      ),
    });
  };

  return (
    <div className={styles.propertyCard}>
      <div className={styles.sectionTitle}>Columns Section</div>
      <div className={styles.fieldGrid}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Layout</span>
          <select
            className={styles.select}
            value={block.layout || "2-50-50"}
            onChange={(event) =>
              onChange({
                layout: event.target.value,
                columns: createColumnItems(event.target.value, block.columns || []),
              })
            }
          >
            {layoutOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <span className={styles.hintText}>
            {columnCount === 2
              ? "Customize the ratio of your two columns here."
              : "Manage this block structure from this section."}
          </span>
        </label>

        {(block.columns || []).map((column, index) => (
          <div key={column.id} className={styles.repeaterCard}>
            <div className={styles.repeaterHeader}>
              <div className={styles.repeaterTitle}>Column {index + 1}</div>
              <div className={styles.hintText}>{Math.round(column.width)}%</div>
            </div>

            <div className={styles.fieldGrid}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Title</span>
                <input
                  className={styles.input}
                  type="text"
                  value={column.title || ""}
                  onChange={(event) => updateColumn(column.id, { title: event.target.value })}
                />
              </label>

              <div className={styles.imageSourceCard}>
                <div className={styles.imageSourceHeader}>
                  <div className={styles.fieldGrid}>
                    <span className={styles.imageSourceTitle}>Column Image</span>
                    <span className={styles.hintText}>
                      Add a visual using a URL or a local file.
                    </span>
                  </div>
                  <span className={styles.imageSourceBadge}>Optional</span>
                </div>

                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Image URL</span>
                  <input
                    className={styles.input}
                    type="text"
                    value={column.imageSrc || ""}
                    onChange={(event) =>
                      updateColumn(column.id, { imageSrc: event.target.value })
                    }
                    placeholder="https://..."
                  />
                  <span className={styles.hintText}>
                    Paste a URL if your image is already online.
                  </span>
                </label>

                <div className={styles.imageSourceDivider} />

                <div className={styles.field}>
                  <span className={styles.fieldLabel}>Upload from your computer</span>
                  <FileUploadControl
                    buttonLabel="Choose an image"
                    idleText="No image selected"
                    onFileSelect={(file) =>
                      readFileAsDataUrl(file, (result) =>
                        updateColumn(column.id, { imageSrc: result }),
                      )
                    }
                  />
                  <span className={styles.hintText}>
                    You can use either an image URL or a local file.
                  </span>
                </div>

                {column.imageSrc ? (
                  <>
                    <div className={styles.imageSourceDivider} />
                    <div className={styles.imagePreviewPanel}>
                      <img
                        className={styles.imagePreview}
                        src={column.imageSrc}
                        alt={column.title || `Colonne ${index + 1}`}
                      />
                      <div className={styles.imagePreviewActions}>
                        <span className={styles.filePickerMeta}>
                          Active preview in the builder and generated HTML.
                        </span>
                        <button
                          type="button"
                          className={styles.tertiaryButton}
                          onClick={() => updateColumn(column.id, { imageSrc: "" })}
                        >
                          Remove Image
                        </button>
                      </div>
                    </div>
                  </>
                ) : null}
              </div>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Text</span>
                <textarea
                  className={styles.textarea}
                  value={column.text || ""}
                  onChange={(event) => updateColumn(column.id, { text: event.target.value })}
                />
              </label>

              <div className={styles.fieldGridThree}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Button Text</span>
                  <input
                    className={styles.input}
                    type="text"
                    value={column.buttonText || ""}
                    onChange={(event) =>
                      updateColumn(column.id, { buttonText: event.target.value })
                    }
                  />
                </label>

                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Button URL</span>
                  <input
                    className={styles.input}
                    type="text"
                    value={column.buttonUrl || ""}
                    onChange={(event) =>
                      updateColumn(column.id, { buttonUrl: event.target.value })
                    }
                  />
                </label>

                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Card Background</span>
                  <input
                    className={styles.colorInput}
                    type="color"
                    value={column.backgroundColor || "#f7fbff"}
                    onChange={(event) =>
                      updateColumn(column.id, { backgroundColor: event.target.value })
                    }
                  />
                </label>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
