import { useId, useState } from "react";
import styles from "../EmailBuilder.module.css";

export default function FileUploadControl({
  accept = "image/png, image/jpeg, image/webp, image/gif",
  buttonLabel = "Choose a file",
  idleText = "No file selected",
  helperText = "PNG, JPG, WebP ou GIF",
  onFileSelect,
}) {
  const inputId = useId();
  const [fileName, setFileName] = useState("");

  const handleChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    onFileSelect?.(file);
    event.target.value = "";
  };

  return (
    <div className={styles.fileUploadControl}>
      <input
        id={inputId}
        className={styles.filePickerInput}
        type="file"
        accept={accept}
        onChange={handleChange}
      />
      <div className={styles.fileUploadCard}>
        <label htmlFor={inputId} className={styles.fileUploadButton}>
          <span className={styles.fileUploadIcon} aria-hidden="true">
            <svg viewBox="0 0 24 24" focusable="false">
              <path
                d="M12 15V4"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="2"
              />
              <path
                d="M8 8l4-4 4 4"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
              />
              <path
                d="M5 14v4c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2v-4"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="2"
              />
            </svg>
          </span>
          {buttonLabel}
        </label>
        <div className={styles.fileUploadInfo}>
          <span className={styles.fileUploadName}>
            {fileName || idleText}
          </span>
          <span className={styles.fileUploadMeta}>{helperText}</span>
        </div>
      </div>
    </div>
  );
}
