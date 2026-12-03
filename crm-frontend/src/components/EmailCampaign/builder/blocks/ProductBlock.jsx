import {
  resolveAccentColor,
  resolveCardBackground,
  resolveLinkColor,
} from "../utils/styleResolver";
import styles from "../EmailBuilder.module.css";

export default function ProductBlock({ block, globalStyles }) {
  const columnCount = Math.max(1, Math.min(4, Number(block.columns || 2)));

  return (
    <div className={styles.fieldGrid}>
      {block.heading ? <div className={styles.columnPreviewTitle}>{block.heading}</div> : null}
      <div
        className={styles.productPreviewGrid}
        style={{ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }}
      >
        {(block.products || []).map((product) => (
          <div
            key={product.id}
            className={styles.productPreviewCard}
            style={{ background: resolveCardBackground(block.cardBackground, globalStyles) }}
          >
            {product.imageSrc ? (
              <img className={styles.imagePreview} src={product.imageSrc} alt={product.title} />
            ) : (
              <div className={styles.productImagePlaceholder}>Product image</div>
            )}
            <div
              className={styles.badgePreview}
              style={{ background: resolveAccentColor(product.badgeColor, globalStyles) }}
            >
              {product.badgeText || "-30%"}
            </div>
            <div className={styles.productPreviewTitle}>{product.title || "Product"}</div>
            <div className={styles.priceRow}>
              <span className={styles.priceOld}>{product.originalPrice || ""}</span>
              <span
                className={styles.priceNew}
                style={{ color: resolveLinkColor(null, globalStyles) }}
              >
                {product.salePrice || ""}
              </span>
            </div>
            <div
              className={styles.buttonPreview}
              style={{
                background: resolveAccentColor(null, globalStyles),
                color: "#fff",
              }}
            >
              {product.buttonText || "Buy Now"}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
