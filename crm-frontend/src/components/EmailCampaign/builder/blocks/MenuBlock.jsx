import { resolveLinkColor } from "../utils/styleResolver";
import styles from "../EmailBuilder.module.css";

export default function MenuBlock({ block, globalStyles }) {
  const items = block.items || [];

  return (
    <div
      className={styles.menuPreview}
      style={{
        justifyContent:
          block.align === "left"
            ? "flex-start"
            : block.align === "right"
              ? "flex-end"
              : "center",
        color: resolveLinkColor(block.textColor, globalStyles),
      }}
    >
      {items.map((item, index) => (
        <span key={item.id} className={styles.menuItem}>
          {item.label || "Link"}
          {index < items.length - 1 && (
            <span className={styles.menuSep}>·</span>
          )}
        </span>
      ))}
      {!items.length && (
        <span className={styles.menuEmpty}>Add navigation links</span>
      )}
    </div>
  );
}
