import { useState } from "react";
import styles from "./QueryTag.module.css";

export default function QueryTag({
  item,
  onRemove,
  onChangeAudienceMode,
  groupPath,
  index,
}) {
  const [dragging, setDragging] = useState(false);

  const handleDragStart = (e) => {
    const payload = JSON.stringify({
      dragType: "moveItem",
      item,
      sourcePath: groupPath,
      sourceIndex: index,
    });
    e.dataTransfer.setData("application/json", payload);
    e.dataTransfer.effectAllowed = "move";
    setDragging(true);
  };

  const handleDragEnd = () => setDragging(false);

  const isAudience = item?.ruleType === "savedSelection";
  const isPopup = item?.ruleType === "popup";
  const mode = item?.mode === "dynamic" ? "dynamic" : "snapshot";

  // ── Label selon le type ───────────────────────────────────────────────────
  let label;
  if (isAudience) {
    label = String(item?.label || "Saved audience");
  } else if (isPopup) {
    // Le label est construit par PopupFilterModal et stocké dans item.label
    label = String(item?.label || item?.popupLabel || "Filtre personnalisé");
  } else {
    label = String(item?.label || "Filter");
  }

  // ── Description ───────────────────────────────────────────────────────────
  const rawDescription = String(item?.description || "").trim();
  const description = rawDescription
    .replace(/Keywords?:\s*[^.]*\./gi, "")
    .replace(/Technical rule:\s*[^.]*\./gi, "")
    .replace(/Use this node for:\s*[^.]*\./gi, "")
    .replace(/NOT for\s*[^.]*\./gi, "")
    .replace(/^Group:\s*/i, "")
    .replace(/Children:\s*[^.]*\./gi, "")
    .replace(/Contains:\s*[^.]*\./gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\.{2,}/g, ".")
    .trim();
  const shortDesc = (description.split(".")[0] || "").trim() + ".";
  const hasDescription = description.length > 0 && !isPopup; // pas de tooltip pour popup
  const showDescription = hasDescription && !isAudience;

  const itemClass = [
    "rule-item",
    styles["rule-item"],
    isAudience ? styles["rule-item-audience"] : "",
    isPopup ? styles["rule-item-popup"] : "",
    !isAudience && !isPopup ? styles["rule-item-filter"] : "",
    showDescription ? "has-description" : "",
    dragging ? styles["rule-item-dragging"] : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={itemClass}
      draggable
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div
        className={`${styles["rule-item-dot"]}
        ${isAudience ? styles["dot-audience"] : ""}
        ${isPopup ? styles["dot-popup"] : ""}
        ${!isAudience && !isPopup ? styles["dot-filter"] : ""}`}
      />

      <div className={styles["rule-item-content"]}>
        {isAudience ? (
          <div className={styles["rule-item-label-row"]}>
            <span className={styles["rule-item-label-wrap"]}>
              <span className={styles["rule-item-label"]}>{label}</span>
              <span className={styles["audience-name-tooltip"]} role="tooltip">
                {label}
              </span>
            </span>
            <span className={styles["saved-flag"]}>Saved</span>
          </div>
        ) : (
          <span className={styles["rule-item-label"]}>{label}</span>
        )}
      </div>

      {showDescription && (
        <span
          className="description-hint"
          tabIndex={0}
          role="button"
          aria-label="Show description"
        >
          i
        </span>
      )}

      {isAudience && (
        <div
          className={styles["audience-mode-switch"]}
          role="group"
          aria-label="Audience mode"
        >
          {["snapshot", "dynamic"].map((m) => (
            <button
              key={m}
              className={`${styles["mode-toggle"]} ${mode === m ? styles["mode-toggle-active"] : ""}`}
              onClick={() => onChangeAudienceMode?.(m)}
              type="button"
            >
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
      )}

      {/* Badge type pour les nœuds normaux et popup */}
      {!isAudience && !isPopup && (
        <span className={styles["rule-item-kind"]}>Filter</span>
      )}
      {isPopup && (
        <span className={styles["rule-item-kind-popup"]}>Custom</span>
      )}

      <button
        className={styles["rule-item-remove"]}
        onClick={onRemove}
        type="button"
        aria-label="Remove filter"
      >
        x
      </button>

      {showDescription && (
        <span className="description-popover" role="tooltip">
          {shortDesc}
        </span>
      )}
    </div>
  );
}
