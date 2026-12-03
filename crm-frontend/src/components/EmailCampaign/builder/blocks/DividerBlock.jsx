import { resolveAccentLineColor } from "../utils/styleResolver";
import styles from "../EmailBuilder.module.css";

export default function DividerBlock({ block, globalStyles }) {
  return (
    <div
      className={styles.dividerPreview}
      style={{
        borderTopStyle: block.lineStyle || "solid",
        borderTopColor: resolveAccentLineColor(block.color, globalStyles),
        borderTopWidth: `${Math.max(1, Number(block.thickness || 1))}px`,
        marginTop: `${Number(block.spacingTop || 0)}px`,
        marginBottom: `${Number(block.spacingBottom || 0)}px`,
      }}
    />
  );
}
