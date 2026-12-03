import FileUploadControl from "./FileUploadControl";
import styles from "../EmailBuilder.module.css";

const createProduct = () => ({
  id: `product-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  imageSrc: "",
  title: "New Product",
  originalPrice: "99,00 EUR",
  salePrice: "59,00 EUR",
  badgeText: "-40%",
  badgeColor: "#ff6b57",
  buttonText: "Buy Now",
  buttonUrl: "#",
});

const readFileAsDataUrl = (file, callback) => {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (event) => callback(event.target?.result || "");
  reader.readAsDataURL(file);
};

export default function ProductProperties({ block, onChange }) {
  const updateProduct = (productId, updates) => {
    onChange({
      products: (block.products || []).map((product) =>
        product.id === productId ? { ...product, ...updates } : product,
      ),
    });
  };

  const removeProduct = (productId) => {
    onChange({
      products: (block.products || []).filter((product) => product.id !== productId),
    });
  };

  return (
    <div className={styles.propertyCard}>
      <div className={styles.sectionTitle}>Product Grid</div>
      <div className={styles.fieldGrid}>
        <div className={styles.fieldGridTwo}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Section Title</span>
            <input
              className={styles.input}
              type="text"
              value={block.heading || ""}
              onChange={(event) => onChange({ heading: event.target.value })}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>Columns</span>
            <input
              className={styles.input}
              type="number"
              min="1"
              max="4"
              value={block.columns || 2}
              onChange={(event) => onChange({ columns: Number(event.target.value) })}
            />
          </label>
        </div>

        {(block.products || []).map((product, index) => (
          <div key={product.id} className={styles.repeaterCard}>
            <div className={styles.repeaterHeader}>
              <div className={styles.repeaterTitle}>Product {index + 1}</div>
              <button
                type="button"
                className={styles.dangerButton}
                onClick={() => removeProduct(product.id)}
                disabled={(block.products || []).length <= 1}
              >
                Delete
              </button>
            </div>

            <div className={styles.fieldGrid}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Image URL</span>
                <input
                  className={styles.input}
                  type="text"
                  value={product.imageSrc || ""}
                  onChange={(event) => updateProduct(product.id, { imageSrc: event.target.value })}
                />
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Or upload an image</span>
                <FileUploadControl
                  buttonLabel="Choose an image"
                  idleText="No image selected"
                  onFileSelect={(file) =>
                    readFileAsDataUrl(file, (result) =>
                      updateProduct(product.id, { imageSrc: result }),
                    )
                  }
                />
              </label>

              <div className={styles.fieldGridTwo}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Title</span>
                  <input
                    className={styles.input}
                    type="text"
                    value={product.title || ""}
                    onChange={(event) => updateProduct(product.id, { title: event.target.value })}
                  />
                </label>

                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Button Link</span>
                  <input
                    className={styles.input}
                    type="text"
                    value={product.buttonUrl || ""}
                    onChange={(event) =>
                      updateProduct(product.id, { buttonUrl: event.target.value })
                    }
                  />
                </label>
              </div>

              <div className={styles.fieldGridThree}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Original Price</span>
                  <input
                    className={styles.input}
                    type="text"
                    value={product.originalPrice || ""}
                    onChange={(event) =>
                      updateProduct(product.id, { originalPrice: event.target.value })
                    }
                  />
                </label>

                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Sale Price</span>
                  <input
                    className={styles.input}
                    type="text"
                    value={product.salePrice || ""}
                    onChange={(event) =>
                      updateProduct(product.id, { salePrice: event.target.value })
                    }
                  />
                </label>

                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Button Text</span>
                  <input
                    className={styles.input}
                    type="text"
                    value={product.buttonText || ""}
                    onChange={(event) =>
                      updateProduct(product.id, { buttonText: event.target.value })
                    }
                  />
                </label>
              </div>

              <div className={styles.fieldGridTwo}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Promo Badge</span>
                  <input
                    className={styles.input}
                    type="text"
                    value={product.badgeText || ""}
                    onChange={(event) =>
                      updateProduct(product.id, { badgeText: event.target.value })
                    }
                  />
                </label>

                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Badge Color</span>
                  <input
                    className={styles.colorInput}
                    type="color"
                    value={product.badgeColor || "#ff6b57"}
                    onChange={(event) =>
                      updateProduct(product.id, { badgeColor: event.target.value })
                    }
                  />
                </label>
              </div>
            </div>
          </div>
        ))}

        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() =>
            onChange({
              products: [...(block.products || []), createProduct()],
            })
          }
        >
          Add Product
        </button>
      </div>
    </div>
  );
}
