import { IMAGE_WIDTH_OPTIONS, TEXT_ALIGN_OPTIONS } from "../utils/blockDefaults";
import FileUploadControl from "./FileUploadControl";
import styles from "../EmailBuilder.module.css";

const readFileAsDataUrl = (file, callback) => {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (event) => callback(event.target?.result || "");
  reader.readAsDataURL(file);
};

export default function ImageProperties({ block, onChange }) {
  return (
    <div className={styles.propertyCard}>
      <div className={styles.sectionTitle}>Image</div>
      <div className={styles.fieldGrid}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Image URL</span>
          <input
            className={styles.input}
            type="text"
            value={block.src || ""}
            onChange={(event) => onChange({ src: event.target.value })}
            placeholder="https://..."
          />
        </label>

        <label className={styles.field}>
          <span className={styles.fieldLabel}>Or upload a file</span>
          <FileUploadControl
            buttonLabel="Choose an image"
            idleText="No image selected"
            onFileSelect={(file) =>
              readFileAsDataUrl(file, (result) => onChange({ src: result }))
            }
          />
        </label>

        <div className={styles.fieldGridTwo}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Alt Text</span>
            <input
              className={styles.input}
              type="text"
              value={block.alt || ""}
              onChange={(event) => onChange({ alt: event.target.value })}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>Link</span>
            <input
              className={styles.input}
              type="text"
              value={block.href || ""}
              onChange={(event) => onChange({ href: event.target.value })}
              placeholder="https://..."
            />
          </label>
        </div>

        <div className={styles.fieldGridTwo}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Width</span>
            <select
              className={styles.select}
              value={block.widthMode || "full"}
              onChange={(event) => onChange({ widthMode: event.target.value })}
            >
              {IMAGE_WIDTH_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>Custom Width (px)</span>
            <input
              className={styles.input}
              type="number"
              value={block.width || 320}
              onChange={(event) => onChange({ width: Number(event.target.value) })}
              disabled={block.widthMode !== "custom"}
            />
          </label>
        </div>

        <div className={styles.fieldGridTwo}>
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

          <label className={styles.field}>
            <span className={styles.fieldLabel}>Border radius</span>
            <input
              className={styles.input}
              type="number"
              value={block.radius || 0}
              onChange={(event) => onChange({ radius: Number(event.target.value) })}
            />
          </label>
        </div>
      </div>
    </div>
  );
}
