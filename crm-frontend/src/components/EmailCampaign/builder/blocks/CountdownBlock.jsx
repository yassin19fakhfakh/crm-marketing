import styles from "../EmailBuilder.module.css";

export default function CountdownBlock({ block }) {
  return (
    <div className={styles.countdownPreview}>
      {block.imageSrc ? (
        <img className={styles.imagePreview} src={block.imageSrc} alt={block.alt} />
      ) : (
        <div className={styles.placeholder}>Placeholder countdown 00:12:34</div>
      )}
      {block.caption ? <div className={styles.priceNew}>{block.caption}</div> : null}
    </div>
  );
}

