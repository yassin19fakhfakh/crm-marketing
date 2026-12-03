import styles from "../EmailBuilder.module.css";

export default function SpacerBlock({ block, selected, onChange }) {
  const height = Math.max(10, Math.min(120, Number(block.height || 32)));

  return (
    <div className={styles.spacerBlockWrap}>
      <div
        className={styles.spacerPreview}
        style={{ minHeight: `${height}px` }}
      />
      <div className={styles.spacerLabel}>{height}px</div>
      {selected && (
        <input
          type="range"
          className={styles.spacerSlider}
          min="10"
          max="120"
          value={height}
          onChange={(e) => onChange?.({ height: Number(e.target.value) })}
        />
      )}
    </div>
  );
}
