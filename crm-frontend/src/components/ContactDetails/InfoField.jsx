import styles from "./ContactDetailsModal.module.css";

export default function InfoField({ label, value }) {
  return (
    <div className={styles["contact-info-field"]}>
      <span className={styles["contact-info-label"]}>{label}</span>
      <span className={styles["contact-info-value"]}>{value}</span>
    </div>
  );
}
