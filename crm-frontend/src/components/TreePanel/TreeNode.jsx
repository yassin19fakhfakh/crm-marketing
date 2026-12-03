import { useState } from "react";
import styles from "./TreeNode.module.css";
import { getRootSymbol } from "./helpers";
import PopupFilterModal from "../PopupFilterModal";

export default function TreeNode({
  node,
  depth = 0,
  forceOpen = false,
  onDroppedPopup,
}) {
  const [open, setOpen] = useState(depth === 0);
  const [popupOpen, setPopupOpen] = useState(false);

  const isLeaf = node.nodeType === "LEAF";
  const isPopup = node.nodeType === "POPUP" || node.isPopupEnabled;
  const hasChildren = node.children?.length > 0;
  const showGroupSymbol = !isLeaf && !isPopup && depth <= 1;
  const isOpen = forceOpen ? true : open;
  const description = String(node.description || "").trim();
  const shortDesc = node.description?.split(".")[0] + ".";
  const hasDescription = description.length > 0;

  // ── Drag d'un nœud POPUP ──────────────────────────────────────────────────
  // On déclenche la popup avant le drag pour récupérer les valeurs.
  // Si l'user annule la popup, pas de drag.
  const handlePopupClick = () => {
    setPopupOpen(true);
  };

  // Appelé quand l'user valide la popup
  const handlePopupConfirm = (condition) => {
    setPopupOpen(false);
    // Si un callback parent existe (pour injection directe sans drag), l'appeler
    if (onDroppedPopup) {
      onDroppedPopup(condition);
    }
  };

  // Drag pour les nœuds LEAF classiques
  const handleLeafDragStart = (e) => {
    e.stopPropagation();
    const payload = JSON.stringify({
      ruleType: "leaf",
      nodeCode: node.nodeCode,
      label: node.label,
      description: node.description,
    });
    e.dataTransfer.setData("application/json", payload);
    e.dataTransfer.setData("text/plain", payload);
    e.dataTransfer.effectAllowed = "copy";
  };

  const rowClass = [
    "tree-row",
    styles["tree-row"],
    isLeaf ? styles["tree-leaf"] : "",
    isPopup ? styles["tree-popup"] : "",
    !isLeaf && !isPopup ? styles["tree-group-row"] : "",
    hasDescription ? "has-description" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div style={{ paddingLeft: depth === 0 ? 0 : 10 }}>
      <div
        draggable={isLeaf}
        onDragStart={isLeaf ? handleLeafDragStart : undefined}
        onClick={() => {
          if (isPopup) {
            handlePopupClick();
            return;
          }
          if (!isLeaf && !forceOpen) setOpen((v) => !v);
        }}
        className={rowClass}
      >
        {isLeaf ? (
          <div className={styles["leaf-dot"]} />
        ) : isPopup ? (
          <div
            className={styles["popup-dot"]}
            title="Cliquer pour saisir une valeur"
          />
        ) : (
          <span className={`${styles.chevron} ${isOpen ? styles.open : ""}`}>
            &gt;
          </span>
        )}

        {showGroupSymbol && (
          <span className={styles["tree-root-symbol"]} aria-hidden="true">
            {getRootSymbol(node.label)}
          </span>
        )}

        <span className={styles["tree-label"]}>{node.label}</span>

        {isPopup && (
          <span
            className={styles["popup-badge"]}
            title="Saisissez votre valeur"
          >
            {node.popupUnit || "…"}
          </span>
        )}

        {hasDescription && (
          <span
            className="description-hint"
            tabIndex={0}
            role="button"
            aria-label="Show description"
          >
            i
          </span>
        )}

        {isLeaf && <span className={styles["drag-hint"]}>drag</span>}
        {isPopup && <span className={styles["drag-hint"]}>click</span>}

        {hasDescription && (
          <span className="description-popover" role="tooltip">
            {shortDesc}
          </span>
        )}
      </div>

      {/* Popup modale pour les nœuds POPUP */}
      {isPopup && popupOpen && (
        <PopupFilterModal
          node={node}
          onConfirm={handlePopupConfirm}
          onCancel={() => setPopupOpen(false)}
        />
      )}

      {!isLeaf && !isPopup && hasChildren && isOpen && (
        <div className={styles["tree-children"]}>
          {node.children.map((child) => (
            <TreeNode
              key={child.nodeCode}
              node={child}
              depth={depth + 1}
              forceOpen={forceOpen}
              onDroppedPopup={onDroppedPopup}
            />
          ))}
        </div>
      )}
    </div>
  );
}
