import { resolveAccentColor } from "../utils/styleResolver";
import styles from "../EmailBuilder.module.css";

export default function ButtonBlock({ block, globalStyles }) {
  const wrapStyle = {
    justifyContent:
      block.align === "left"
        ? "flex-start"
        : block.align === "right"
          ? "flex-end"
          : "center",
  };

  const buttonStyle = {
    background: resolveAccentColor(block.backgroundColor, globalStyles),
    color: block.textColor || "#ffffff",
    borderRadius: `${Number(block.radius || 999)}px`,
    fontSize: `${Number(block.fontSize || 16)}px`,
    width: block.widthMode === "full" ? "100%" : "auto",
    padding: `${Number(block.paddingY || 14)}px ${Number(block.paddingX || 28)}px`,
  };

  return (
    <div className={styles.buttonPreviewWrap} style={wrapStyle}>
      <div className={styles.buttonPreview} style={buttonStyle}>
        {block.text || "Bouton CTA"}
      </div>
    </div>
  );
}
