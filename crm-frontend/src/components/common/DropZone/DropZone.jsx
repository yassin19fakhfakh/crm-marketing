import { useState } from "react";
import styles from "./DropZone.module.css";

export default function DropZone({
  onDrop,
  label = "Drop a filter here",
  activeLabel = "Release to add filter",
  className = "",
}) {
  const [over, setOver] = useState(false);

  const handleDragOver = (e) => { e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = e.dataTransfer.effectAllowed === "move" ? "move" : "copy"; setOver(true); };
  const handleDragEnter = (e) => { e.preventDefault(); e.stopPropagation(); setOver(true); };
  const handleDragLeave = (e) => { e.preventDefault(); e.stopPropagation(); setOver(false); };

  const handleDrop = (e) => {
    e.preventDefault(); e.stopPropagation();
    setOver(false);
    try {
      const raw = e.dataTransfer.getData("application/json");
      if (raw) onDrop(JSON.parse(raw));
    } catch (err) { console.error("Drop error:", err); }
  };

  const classNames = [
    styles["drop-zone"],
    over ? styles.over : "",
    className ? styles[className] || className : "",
  ].filter(Boolean).join(" ");

  return (
    <div
      onDragOver={handleDragOver}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={classNames}
    >
      <span className={styles["drop-plus"]}>+</span>
      <span>{over ? activeLabel : label}</span>
    </div>
  );
}
