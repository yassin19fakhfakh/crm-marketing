import { resolveLinkColor, resolveTextColor } from "../utils/styleResolver";
import styles from "../EmailBuilder.module.css";

export default function HeaderBlock({ block, globalStyles }) {
  return (
    <div className={styles.headerPreview}>
      {block.logoSrc ? (
        <img
          className={styles.imagePreview}
          src={block.logoSrc}
          alt={block.logoText || "Logo"}
          style={{ maxWidth: 180 }}
        />
      ) : (
        <div
          className={styles.headerLogoText}
          style={{ color: resolveLinkColor(block.logoColor, globalStyles) }}
        >
          {block.logoText || "CRM Marketing"}
        </div>
      )}
      {block.tagline ? (
        <div
          className={styles.headerTagline}
          style={{ color: resolveTextColor(null, globalStyles) }}
        >
          {block.tagline}
        </div>
      ) : null}
    </div>
  );
}
