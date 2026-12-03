import { resolveAccentColor } from "../utils/styleResolver";
import styles from "../EmailBuilder.module.css";

export default function ImageTextBlock({ block, globalStyles }) {
  const image = block.imageSrc ? (
    <img className={styles.imagePreview} src={block.imageSrc} alt={block.imageAlt} />
  ) : (
    <div className={styles.placeholder}>Add an image</div>
  );

  const text = (
    <div className={styles.fieldGrid}>
      <div className={styles.columnPreviewTitle}>{block.title || "Section Title"}</div>
      <div
        className={styles.columnPreviewText}
        dangerouslySetInnerHTML={{ __html: block.html || "<p style=\"margin:0;\">Add text.</p>" }}
      />
      {block.buttonText ? (
        <div
          className={styles.buttonPreview}
          style={{
            background: resolveAccentColor(null, globalStyles),
            color: "#fff",
          }}
        >
          {block.buttonText}
        </div>
      ) : null}
    </div>
  );

  return (
    <div
      className={styles.imageTextGrid}
      style={{ gridTemplateColumns: "minmax(0, 0.9fr) minmax(0, 1.1fr)" }}
    >
      {block.layout === "image-right" ? text : image}
      {block.layout === "image-right" ? image : text}
    </div>
  );
}
