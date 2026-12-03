import styles from "../EmailBuilder.module.css";

export default function EmailPreview({ html, deviceMode }) {
  const isMobile = deviceMode === "mobile";
  const previewWidth = isMobile ? 360 : 640;

  return (
    <div className={styles.previewShell}>
      <div className={styles.previewScroller}>
        <div
          className={`${styles.previewViewport} ${
            isMobile
              ? styles.previewViewportMobile
              : styles.previewViewportDesktop
          }`.trim()}
        >
          <div
            className={styles.previewFrameWrap}
            style={{ width: `${previewWidth}px` }}
          >
            <iframe
              title="Email preview"
              className={styles.previewFrame}
              style={{ width: `${previewWidth}px` }}
              srcDoc={html}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
