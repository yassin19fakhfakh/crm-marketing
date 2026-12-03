import styles from "./ContactDetailsModal.module.css";

export default function EmptyState({ message }) {
  return <div className={styles["contact-details-empty"]}>{message}</div>;
}
