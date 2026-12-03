import styles from "../EmailBuilder.module.css";

export default function VideoBlock({ block }) {
  return (
    <div className={styles.videoPreview}>
      <div className={styles.videoThumb}>
        {block.thumbnailSrc ? (
          <img className={styles.imagePreview} src={block.thumbnailSrc} alt={block.title} />
        ) : (
          <div className={styles.videoPlaceholder}>Miniature video</div>
        )}
        <div className={styles.videoPlay}>
          <div className={styles.videoPlayDot}>▶</div>
        </div>
      </div>
      {block.title ? <div className={styles.columnPreviewTitle}>{block.title}</div> : null}
      {block.caption ? <div className={styles.columnPreviewText}>{block.caption}</div> : null}
    </div>
  );
}

