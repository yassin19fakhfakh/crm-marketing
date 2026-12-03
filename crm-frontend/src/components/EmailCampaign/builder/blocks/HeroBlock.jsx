import { resolveAccentColor } from "../utils/styleResolver";
import styles from "../EmailBuilder.module.css";

export default function HeroBlock({ block, globalStyles }) {
  const overlayColor = resolveAccentColor(block.overlayColor, globalStyles);

  return (
    <div
      className={styles.heroPreview}
      style={{
        backgroundColor: overlayColor,
        backgroundImage: block.imageSrc ? `url(${block.imageSrc})` : undefined,
      }}
    >
      <div
        className={styles.heroOverlay}
        style={{ textAlign: block.textAlign || "center" }}
      >
        {block.eyebrow ? <div className={styles.heroEyebrow}>{block.eyebrow}</div> : null}
        <div className={styles.heroTitle}>{block.title || "Hero Banner"}</div>
        <div className={styles.heroBody}>{block.subtitle || ""}</div>
        {block.buttonText ? (
          <div
            className={styles.buttonPreview}
            style={{
              alignSelf:
                block.textAlign === "left"
                  ? "flex-start"
                  : block.textAlign === "right"
                    ? "flex-end"
                    : "center",
              background: "#ffffff",
              color: overlayColor,
            }}
          >
            {block.buttonText}
          </div>
        ) : null}
      </div>
    </div>
  );
}
