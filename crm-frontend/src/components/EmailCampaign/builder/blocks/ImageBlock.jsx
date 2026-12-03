import styles from "../EmailBuilder.module.css";

export default function ImageBlock({ block }) {
  if (!block.src) {
    return <div className={styles.placeholder}>Add an image or URL</div>;
  }

  const wrapperStyle = {
    display: "flex",
    justifyContent:
      block.align === "left"
        ? "flex-start"
        : block.align === "right"
          ? "flex-end"
          : "center",
  };

  const imageStyle = {
    width:
      block.widthMode === "full"
        ? "100%"
        : block.widthMode === "custom"
          ? `${Math.max(60, Number(block.width || 320))}px`
          : "auto",
    maxWidth: "100%",
    borderRadius: `${Number(block.radius || 0)}px`,
  };

  return (
    <div style={wrapperStyle}>
      <img className={styles.imagePreview} src={block.src} alt={block.alt} style={imageStyle} />
    </div>
  );
}
