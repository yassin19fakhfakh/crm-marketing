import styles from "../EmailBuilder.module.css";

export default function TestimonialBlock({ block }) {
  return (
    <div className={styles.testimonialPreview}>
      <div className={styles.quoteText}>"{block.quote || "Add a customer quote."}"</div>
      {block.avatarSrc ? (
        <img className={styles.avatarPreview} src={block.avatarSrc} alt={block.author} />
      ) : (
        <div className={styles.avatarPreview}>
          {String(block.author || "T").slice(0, 1).toUpperCase()}
        </div>
      )}
      <div className={styles.quoteAuthor}>{block.author || "Customer"}</div>
      {block.role ? <div className={styles.quoteRole}>{block.role}</div> : null}
    </div>
  );
}
