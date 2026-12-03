import { resolveGlobalStyles } from "../utils/styleResolver";
import styles from "../EmailBuilder.module.css";

export default function FooterBlock({ block, globalStyles }) {
  const resolvedGlobalStyles = resolveGlobalStyles(globalStyles);

  return (
    <div
      className={styles.footerPreview}
      style={{
        "--email-text-color": resolvedGlobalStyles.defaultTextColor,
        "--email-muted-color": resolvedGlobalStyles.defaultTextColor,
        "--email-link-color": resolvedGlobalStyles.linkColor,
      }}
    >
      {block.legalText ? (
        <div className={styles.footerLegal}>{block.legalText}</div>
      ) : null}
      {block.address ? (
        <div className={styles.footerAddress}>{block.address}</div>
      ) : null}
      <div className={styles.footerUnsubscribe}>
        {block.unsubscribeText || "Unsubscribe"}
      </div>
      <div className={styles.footerCopyright}>
        &copy; {new Date().getFullYear()} Your Company
      </div>
    </div>
  );
}
