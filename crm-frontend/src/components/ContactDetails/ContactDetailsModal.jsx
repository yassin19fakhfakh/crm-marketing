import { useEffect } from "react";
import styles from "./ContactDetailsModal.module.css";
import InfoField from "./InfoField";
import EmptyState from "./EmptyState";
import { formatDateTime, formatDate, formatMoney, getText, getFullName, toArray, DASH } from "./formatters";

export default function ContactDetailsModal({
  open, loading, details, previewContact, errorMessage, onRetry, onClose,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => { if (e.key === "Escape") onClose?.(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const source       = details || previewContact || {};
  const fullName     = getFullName(source);
  const consent      = details?.consent || null;
  const visits       = toArray(details?.visits);
  const bookings     = toArray(details?.bookings);
  const transactions = toArray(details?.transactions);
  const surveys      = toArray(details?.surveys);
  const audiences    = toArray(details?.audiences);

  return (
    <div
      className={styles["contact-details-overlay"]}
      onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <div className={styles["contact-details-modal"]}>
        {/* ── Header ─────────────────────────────────────────────── */}
        <div className={styles["contact-details-header"]}>
          <div>
            <div className={styles["contact-details-kicker"]}>Contact profile</div>
            <h3 className={styles["contact-details-title"]}>{fullName}</h3>
            <div className={styles["contact-details-subtitle"]}>
              Contact #{source?.contactId ?? DASH}
            </div>
          </div>
          <button className={styles["contact-details-close"]} onClick={onClose} type="button">
            Close
          </button>
        </div>

        {/* ── Content ────────────────────────────────────────────── */}
        <div className={styles["contact-details-content"]}>
          {loading && (
            <div className={styles["contact-details-loading"]}>
              Loading full contact details...
            </div>
          )}

          {errorMessage && (
            <div className={styles["contact-details-error"]}>
              <span>{errorMessage}</span>
              <button className={styles["contact-details-retry"]} onClick={onRetry} type="button">
                Retry
              </button>
            </div>
          )}

          {!loading && details && (
            <>
              {/* Identity */}
              <section className={styles["contact-details-card"]}>
                <div className={styles["contact-details-card-head"]}>Identity</div>
                <div className={styles["contact-info-grid"]}>
                  <InfoField label="Email"      value={getText(details.email)} />
                  <InfoField label="Mobile"     value={getText(details.mobile)} />
                  <InfoField label="Gender"     value={getText(details.gender)} />
                  <InfoField label="Birth date" value={formatDate(details.birthDate)} />
                  <InfoField label="Address"    value={getText(details.addressLine1)} />
                  <InfoField label="City"       value={getText(details.city)} />
                  <InfoField label="Country"    value={getText(details.country)} />
                  <InfoField label="Created at" value={formatDateTime(details.createdAt)} />
                </div>
              </section>

              {/* Consent */}
              <section className={styles["contact-details-card"]}>
                <div className={styles["contact-details-card-head"]}>Consent</div>
                {consent ? (
                  <div className={styles["contact-info-grid"]}>
                    <InfoField label="Email opt-in"    value={consent.optInEmail ? "Yes" : "No"} />
                    <InfoField label="SMS opt-in"      value={consent.optInSms   ? "Yes" : "No"} />
                    <InfoField label="Unsubscribed at" value={formatDateTime(consent.unsubscribedAt)} />
                    <InfoField label="Updated at"      value={formatDateTime(consent.updatedAt)} />
                  </div>
                ) : (
                  <EmptyState message="No consent record for this contact." />
                )}
              </section>

              {/* Visits */}
              <section className={styles["contact-details-card"]}>
                <div className={styles["contact-details-card-head"]}>Visits ({visits.length})</div>
                {visits.length > 0 ? (
                  <div className={styles["contact-details-table-wrap"]}>
                    <table className={styles["contact-details-table"]}>
                      <thead><tr><th>Date</th><th>Dwell</th><th>Location</th><th>City</th></tr></thead>
                      <tbody>
                        {visits.map((v) => (
                          <tr key={`visit-${v.visitId}`}>
                            <td>{formatDateTime(v.visitDateTime)}</td>
                            <td>{typeof v.dwellMinutes === "number" ? `${v.dwellMinutes} min` : DASH}</td>
                            <td>{getText(v.location?.locationName)}</td>
                            <td>{getText(v.location?.city)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <EmptyState message="No visits found." />}
              </section>

              {/* Bookings */}
              <section className={styles["contact-details-card"]}>
                <div className={styles["contact-details-card-head"]}>Bookings ({bookings.length})</div>
                {bookings.length > 0 ? (
                  <div className={styles["contact-details-table-wrap"]}>
                    <table className={styles["contact-details-table"]}>
                      <thead><tr><th>Booking date</th><th>Visit date</th><th>Covers</th><th>Type</th><th>Location</th></tr></thead>
                      <tbody>
                        {bookings.map((b) => (
                          <tr key={`booking-${b.bookingId}`}>
                            <td>{formatDateTime(b.bookingDateTime)}</td>
                            <td>{formatDateTime(b.visitDateTime)}</td>
                            <td>{getText(b.covers)}</td>
                            <td>{getText(b.bookingType)}</td>
                            <td>{getText(b.location?.locationName)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <EmptyState message="No bookings found." />}
              </section>

              {/* Transactions */}
              <section className={styles["contact-details-card"]}>
                <div className={styles["contact-details-card-head"]}>Transactions ({transactions.length})</div>
                {transactions.length > 0 ? (
                  <div className={styles["contact-details-table-wrap"]}>
                    <table className={styles["contact-details-table"]}>
                      <thead><tr><th>Date</th><th>Amount</th><th>Type</th><th>Product</th></tr></thead>
                      <tbody>
                        {transactions.map((t) => (
                          <tr key={`transaction-${t.transactionId}`}>
                            <td>{formatDateTime(t.transactionDateTime)}</td>
                            <td>{formatMoney(t.totalCost)}</td>
                            <td>{t.isGiftCard ? "Gift card" : "Transaction"}</td>
                            <td>{getText(t.product?.productName)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <EmptyState message="No transactions found." />}
              </section>

              {/* Surveys */}
              <section className={styles["contact-details-card"]}>
                <div className={styles["contact-details-card-head"]}>Surveys ({surveys.length})</div>
                {surveys.length > 0 ? (
                  <div className={styles["contact-details-table-wrap"]}>
                    <table className={styles["contact-details-table"]}>
                      <thead><tr><th>Date</th><th>Status</th></tr></thead>
                      <tbody>
                        {surveys.map((s) => (
                          <tr key={`survey-${s.surveyId}`}>
                            <td>{formatDateTime(s.surveyDateTime)}</td>
                            <td>{getText(s.status)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <EmptyState message="No surveys found." />}
              </section>

              {/* Audiences */}
              <section className={styles["contact-details-card"]}>
                <div className={styles["contact-details-card-head"]}>Audiences ({audiences.length})</div>
                {audiences.length > 0 ? (
                  <div className={styles["contact-details-table-wrap"]}>
                    <table className={styles["contact-details-table"]}>
                      <thead><tr><th>Name</th><th>Contact count</th><th>Snapshot date</th><th>Updated at</th></tr></thead>
                      <tbody>
                        {audiences.map((a) => (
                          <tr key={`audience-${a.audienceId}`}>
                            <td>{getText(a.name)}</td>
                            <td>{getText(a.contactCount)}</td>
                            <td>{formatDateTime(a.snapshotDate)}</td>
                            <td>{formatDateTime(a.updatedAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <EmptyState message="No audience membership found." />}
              </section>
            </>
          )}

          {!loading && !details && !errorMessage && (
            <EmptyState message="Contact details are not available yet." />
          )}
        </div>
      </div>
    </div>
  );
}
