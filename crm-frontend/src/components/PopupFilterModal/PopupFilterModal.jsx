import { useState } from "react";
import styles from "./PopupFilterModal.module.css";

const DEFAULT_OPERATORS = ["GT", "LT", "BETWEEN"];

const OPERATOR_LABELS = {
  GT: "greater than",
  GTE: "greater than or equal to",
  LT: "less than",
  LTE: "less than or equal to",
  BETWEEN: "between",
  EQ: "equal to",
  IS_NULL: "is unknown",
};

const PERIOD_OPTIONS = [
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
  { label: "3 months", days: 90 },
  { label: "6 months", days: 180 },
  { label: "1 year", days: 365 },
  { label: "All", days: null },
];

const PERIOD_SUPPORTED_FIELDS = [
  "TotalSpend",
  "AvgTransactionValue",
  "VisitCount12Months",
];

const EXAMPLE_PRESETS_BY_NODE_CODE = {
  3: [
    { label: "18-24", operator: "BETWEEN", value1: 18, value2: 24 },
    { label: "25-34", operator: "BETWEEN", value1: 25, value2: 34 },
    { label: "35-44", operator: "BETWEEN", value1: 35, value2: 44 },
    { label: "45-54", operator: "BETWEEN", value1: 45, value2: 54 },
    { label: "55-64", operator: "BETWEEN", value1: 55, value2: 64 },
    { label: "65+", operator: "GTE", value1: 65 },
    { label: "Unknown", operator: "IS_NULL" },
  ],
  5187: [
    { label: "1", operator: "EQ", value1: 1, periodDays: 365 },
    { label: "2", operator: "EQ", value1: 2, periodDays: 365 },
    { label: "3", operator: "EQ", value1: 3, periodDays: 365 },
    { label: "4", operator: "EQ", value1: 4, periodDays: 365 },
    { label: "5", operator: "EQ", value1: 5, periodDays: 365 },
    { label: "6", operator: "EQ", value1: 6, periodDays: 365 },
    { label: "7", operator: "EQ", value1: 7, periodDays: 365 },
    { label: "8", operator: "EQ", value1: 8, periodDays: 365 },
    { label: "9", operator: "EQ", value1: 9, periodDays: 365 },
    { label: "10+", operator: "GTE", value1: 10, periodDays: 365 },
  ],
  5200: [
    { label: "Less than 10 mins", operator: "LT", value1: 10 },
    { label: "11-30 mins", operator: "BETWEEN", value1: 11, value2: 30 },
    { label: "31-60 mins", operator: "BETWEEN", value1: 31, value2: 60 },
    { label: "61-120 mins", operator: "BETWEEN", value1: 61, value2: 120 },
    { label: "120+ mins", operator: "GTE", value1: 120 },
  ],
  5206: [
    { label: "Less than 10 mins", operator: "LT", value1: 10 },
    { label: "11-30 mins", operator: "BETWEEN", value1: 11, value2: 30 },
    { label: "31-60 mins", operator: "BETWEEN", value1: 31, value2: 60 },
    { label: "61-120 mins", operator: "BETWEEN", value1: 61, value2: 120 },
    { label: "120+ mins", operator: "GTE", value1: 120 },
  ],
  5348: [
    { label: "Yesterday", operator: "EQ", value1: 1 },
    { label: "<= 7 days", operator: "LTE", value1: 7 },
    { label: "8-14 days", operator: "BETWEEN", value1: 8, value2: 14 },
    { label: "15-31 days", operator: "BETWEEN", value1: 15, value2: 31 },
    { label: "1-2 months", operator: "BETWEEN", value1: 30, value2: 60 },
    { label: "2-3 months", operator: "BETWEEN", value1: 60, value2: 90 },
    { label: "3-4 months", operator: "BETWEEN", value1: 90, value2: 120 },
    { label: "4+ months", operator: "GTE", value1: 120 },
  ],
  5359: [
    { label: "Under 10 GBP", operator: "LT", value1: 10 },
    { label: "10-20 GBP", operator: "BETWEEN", value1: 10, value2: 20 },
    { label: "20-30 GBP", operator: "BETWEEN", value1: 20, value2: 30 },
    { label: "30-40 GBP", operator: "BETWEEN", value1: 30, value2: 40 },
    { label: "40-50 GBP", operator: "BETWEEN", value1: 40, value2: 50 },
    { label: "50-60 GBP", operator: "BETWEEN", value1: 50, value2: 60 },
    { label: "60-70 GBP", operator: "BETWEEN", value1: 60, value2: 70 },
    { label: "70-80 GBP", operator: "BETWEEN", value1: 70, value2: 80 },
    { label: "80-90 GBP", operator: "BETWEEN", value1: 80, value2: 90 },
    { label: "90+ GBP", operator: "GTE", value1: 90 },
  ],
  5370: [
    { label: "Under 10 GBP", operator: "LT", value1: 10 },
    { label: "10-20 GBP", operator: "BETWEEN", value1: 10, value2: 20 },
    { label: "20-30 GBP", operator: "BETWEEN", value1: 20, value2: 30 },
    { label: "30-40 GBP", operator: "BETWEEN", value1: 30, value2: 40 },
    { label: "40-50 GBP", operator: "BETWEEN", value1: 40, value2: 50 },
    { label: "50-75 GBP", operator: "BETWEEN", value1: 50, value2: 75 },
    { label: "75-100 GBP", operator: "BETWEEN", value1: 75, value2: 100 },
    { label: "100-150 GBP", operator: "BETWEEN", value1: 100, value2: 150 },
    { label: "150-200 GBP", operator: "BETWEEN", value1: 150, value2: 200 },
    { label: "200-400 GBP", operator: "BETWEEN", value1: 200, value2: 400 },
    { label: "400-600 GBP", operator: "BETWEEN", value1: 400, value2: 600 },
    { label: "600+ GBP", operator: "GTE", value1: 600 },
  ],
  5789: [
    { label: "1", operator: "EQ", value1: 1 },
    { label: "2", operator: "EQ", value1: 2 },
    { label: "3", operator: "EQ", value1: 3 },
    { label: "4", operator: "EQ", value1: 4 },
    { label: "5", operator: "EQ", value1: 5 },
    { label: "6", operator: "EQ", value1: 6 },
    { label: "7", operator: "EQ", value1: 7 },
    { label: "8", operator: "EQ", value1: 8 },
    { label: "9", operator: "EQ", value1: 9 },
    { label: "10 or more", operator: "GTE", value1: 10 },
  ],
  5804: [
    { label: "< 7 days", operator: "LT", value1: 7 },
    { label: "7-30 days", operator: "BETWEEN", value1: 7, value2: 30 },
    { label: "1-3 months", operator: "BETWEEN", value1: 30, value2: 90 },
    { label: "3-6 months", operator: "BETWEEN", value1: 90, value2: 180 },
    { label: "6+ months", operator: "GTE", value1: 180 },
  ],
  5810: [
    { label: "1", operator: "EQ", value1: 1 },
    { label: "2-3", operator: "BETWEEN", value1: 2, value2: 3 },
    { label: "4-5", operator: "BETWEEN", value1: 4, value2: 5 },
    { label: "6+", operator: "GTE", value1: 6 },
  ],

  // ── Campaign Engagement — Recency (jours) ─────────────────────────────────
  // Open Recency (5384), Click Recency (5395),
  // SMS Delivered (5426), SMS Not Delivered (5437), SMS Unknown (5448)
  5384: [
    { label: "< 7 Days Ago", operator: "LT", value1: 7 },
    { label: "7-14 Days Ago", operator: "BETWEEN", value1: 7, value2: 14 },
    { label: "15-30 Days Ago", operator: "BETWEEN", value1: 15, value2: 30 },
    { label: "31-60 Days Ago", operator: "BETWEEN", value1: 31, value2: 60 },
    { label: "61-90 Days Ago", operator: "BETWEEN", value1: 61, value2: 90 },
    { label: "91-180 Days Ago", operator: "BETWEEN", value1: 91, value2: 180 },
    {
      label: "181-365 Days Ago",
      operator: "BETWEEN",
      value1: 181,
      value2: 365,
    },
    { label: "1-2 Years", operator: "BETWEEN", value1: 366, value2: 730 },
    { label: "2-3 Years", operator: "BETWEEN", value1: 731, value2: 1095 },
    { label: "3+ Years", operator: "GTE", value1: 1096 },
  ],
  5395: [
    { label: "< 7 Days Ago", operator: "LT", value1: 7 },
    { label: "7-14 Days Ago", operator: "BETWEEN", value1: 7, value2: 14 },
    { label: "15-30 Days Ago", operator: "BETWEEN", value1: 15, value2: 30 },
    { label: "31-60 Days Ago", operator: "BETWEEN", value1: 31, value2: 60 },
    { label: "61-90 Days Ago", operator: "BETWEEN", value1: 61, value2: 90 },
    { label: "91-180 Days Ago", operator: "BETWEEN", value1: 91, value2: 180 },
    {
      label: "181-365 Days Ago",
      operator: "BETWEEN",
      value1: 181,
      value2: 365,
    },
    { label: "1-2 Years", operator: "BETWEEN", value1: 366, value2: 730 },
    { label: "2-3 Years", operator: "BETWEEN", value1: 731, value2: 1095 },
    { label: "3+ Years", operator: "GTE", value1: 1096 },
  ],
  5426: [
    { label: "< 7 Days Ago", operator: "LT", value1: 7 },
    { label: "7-14 Days Ago", operator: "BETWEEN", value1: 7, value2: 14 },
    { label: "15-30 Days Ago", operator: "BETWEEN", value1: 15, value2: 30 },
    { label: "31-60 Days Ago", operator: "BETWEEN", value1: 31, value2: 60 },
    { label: "61-90 Days Ago", operator: "BETWEEN", value1: 61, value2: 90 },
    { label: "91-180 Days Ago", operator: "BETWEEN", value1: 91, value2: 180 },
    {
      label: "181-365 Days Ago",
      operator: "BETWEEN",
      value1: 181,
      value2: 365,
    },
    { label: "1-2 Years", operator: "BETWEEN", value1: 366, value2: 730 },
    { label: "2-3 Years", operator: "BETWEEN", value1: 731, value2: 1095 },
    { label: "3+ Years", operator: "GTE", value1: 1096 },
  ],
  5437: [
    { label: "< 7 Days Ago", operator: "LT", value1: 7 },
    { label: "7-14 Days Ago", operator: "BETWEEN", value1: 7, value2: 14 },
    { label: "15-30 Days Ago", operator: "BETWEEN", value1: 15, value2: 30 },
    { label: "31-60 Days Ago", operator: "BETWEEN", value1: 31, value2: 60 },
    { label: "61-90 Days Ago", operator: "BETWEEN", value1: 61, value2: 90 },
    { label: "91-180 Days Ago", operator: "BETWEEN", value1: 91, value2: 180 },
    {
      label: "181-365 Days Ago",
      operator: "BETWEEN",
      value1: 181,
      value2: 365,
    },
    { label: "1-2 Years", operator: "BETWEEN", value1: 366, value2: 730 },
    { label: "2-3 Years", operator: "BETWEEN", value1: 731, value2: 1095 },
    { label: "3+ Years", operator: "GTE", value1: 1096 },
  ],
  5448: [
    { label: "< 7 Days Ago", operator: "LT", value1: 7 },
    { label: "7-14 Days Ago", operator: "BETWEEN", value1: 7, value2: 14 },
    { label: "15-30 Days Ago", operator: "BETWEEN", value1: 15, value2: 30 },
    { label: "31-60 Days Ago", operator: "BETWEEN", value1: 31, value2: 60 },
    { label: "61-90 Days Ago", operator: "BETWEEN", value1: 61, value2: 90 },
    { label: "91-180 Days Ago", operator: "BETWEEN", value1: 91, value2: 180 },
    {
      label: "181-365 Days Ago",
      operator: "BETWEEN",
      value1: 181,
      value2: 365,
    },
    { label: "1-2 Years", operator: "BETWEEN", value1: 366, value2: 730 },
    { label: "2-3 Years", operator: "BETWEEN", value1: 731, value2: 1095 },
    { label: "3+ Years", operator: "GTE", value1: 1096 },
  ],

  // ── Campaign Engagement — Frequency (count) ────────────────────────────────
  // Open Frequency (5406), Click Frequency (5415)
  5406: [
    { label: "Once", operator: "EQ", value1: 1 },
    { label: "Twice", operator: "EQ", value1: 2 },
    { label: "3-5 Times", operator: "BETWEEN", value1: 3, value2: 5 },
    { label: "6-10 Times", operator: "BETWEEN", value1: 6, value2: 10 },
    { label: "11-15", operator: "BETWEEN", value1: 11, value2: 15 },
    { label: "16-25", operator: "BETWEEN", value1: 16, value2: 25 },
    { label: "26-50", operator: "BETWEEN", value1: 26, value2: 50 },
    { label: "51+", operator: "GTE", value1: 51 },
  ],
  5415: [
    { label: "Once", operator: "EQ", value1: 1 },
    { label: "Twice", operator: "EQ", value1: 2 },
    { label: "3-5 Times", operator: "BETWEEN", value1: 3, value2: 5 },
    { label: "6-10 Times", operator: "BETWEEN", value1: 6, value2: 10 },
    { label: "11-15", operator: "BETWEEN", value1: 11, value2: 15 },
    { label: "16-25", operator: "BETWEEN", value1: 16, value2: 25 },
    { label: "26-50", operator: "BETWEEN", value1: 26, value2: 50 },
    { label: "51+", operator: "GTE", value1: 51 },
  ],

  // ── Campaign Engagement — Open Last 6 Months (5425) ───────────────────────
  5425: [
    { label: "0", operator: "EQ", value1: 0 },
    { label: "1-2", operator: "BETWEEN", value1: 1, value2: 2 },
    { label: "3-5", operator: "BETWEEN", value1: 3, value2: 5 },
    { label: "6-10", operator: "BETWEEN", value1: 6, value2: 10 },
    { label: "11-20", operator: "BETWEEN", value1: 11, value2: 20 },
    { label: "21+", operator: "GTE", value1: 21 },
  ],

  // ── Gift Card ──────────────────────────────────────────────────────────────
  // Purchase Recency (5824) — en jours
  5824: [
    { label: "< 30 days", operator: "LT", value1: 30 },
    { label: "1-3 months", operator: "BETWEEN", value1: 30, value2: 90 },
    { label: "3-6 months", operator: "BETWEEN", value1: 90, value2: 180 },
    { label: "6+ months", operator: "GTE", value1: 180 },
  ],
  // Total Gift Card Value (5829) — en £
  5829: [
    { label: "< £25", operator: "LT", value1: 25 },
    { label: "£25-£50", operator: "BETWEEN", value1: 25, value2: 50 },
    { label: "£50-£100", operator: "BETWEEN", value1: 50, value2: 100 },
    { label: "£100+", operator: "GTE", value1: 100 },
  ],

  // ── Day and Time — Time of day (5482) ─────────────────────────────────────
  // Heures en format 0-24, BETWEEN uniquement
  5482: [
    { label: "12:00-15:00", operator: "BETWEEN", value1: 12, value2: 15 },
    { label: "15:00-18:00", operator: "BETWEEN", value1: 15, value2: 18 },
    { label: "18:00-21:00", operator: "BETWEEN", value1: 18, value2: 21 },
    { label: "21:00-24:00", operator: "BETWEEN", value1: 21, value2: 24 },
  ],
  // Typical time of day (5496)
  5496: [
    { label: "10:00-12:00", operator: "BETWEEN", value1: 10, value2: 12 },
    { label: "12:00-15:00", operator: "BETWEEN", value1: 12, value2: 15 },
    { label: "15:00-18:00", operator: "BETWEEN", value1: 15, value2: 18 },
    { label: "18:00-21:00", operator: "BETWEEN", value1: 18, value2: 21 },
    { label: "21:00-24:00", operator: "BETWEEN", value1: 21, value2: 24 },
  ],
};

export default function PopupFilterModal({ node, onConfirm, onCancel }) {
  const operators = parseOperators(node.popupOperators, node.nodeCode);
  const operatorRows = getOperatorRows(operators);
  const [selectedOp, setSelectedOp] = useState(operators[0] || "GT");
  const [value1, setValue1] = useState("");
  const [value2, setValue2] = useState("");
  const [selectedPeriod, setSelectedPeriod] = useState(null);

  const isBetween = selectedOp === "BETWEEN";
  const isNullOperator = selectedOp === "IS_NULL";
  const showPeriod = PERIOD_SUPPORTED_FIELDS.includes(node.popupFieldName);
  const unit = node.popupUnit || "";
  const canConfirm =
    isNullOperator || (value1 !== "" && (!isBetween || value2 !== ""));
  const examplePresets = getCompatibleExamplePresets(node.nodeCode, operators);

  const buildLabel = () => {
    const opLabel = OPERATOR_LABELS[selectedOp] || selectedOp;
    const periodLabel =
      selectedPeriod === null
        ? ""
        : PERIOD_OPTIONS.find((period) => period.days === selectedPeriod)
            ?.label || "";

    if (isNullOperator) {
      return `${node.label} is unknown`;
    }

    if (isBetween) {
      return `${node.label} between ${value1}${unit} and ${value2}${unit}${periodLabel ? ` - ${periodLabel}` : ""}`;
    }

    return `${node.label} ${opLabel} ${value1}${unit}${periodLabel ? ` - ${periodLabel}` : ""}`;
  };

  const applyExamplePreset = (preset) => {
    if (!preset || preset.disabled) return;

    setSelectedOp(preset.operator);
    setValue1(String(preset.value1 ?? ""));
    setValue2(preset.operator === "BETWEEN" ? String(preset.value2 ?? "") : "");

    if (showPeriod) {
      setSelectedPeriod(preset.periodDays ?? null);
    }
  };

  const isExamplePresetActive = (preset) => {
    if (!preset || preset.disabled) return false;

    return (
      selectedOp === preset.operator &&
      value1 === String(preset.value1 ?? "") &&
      value2 === String(preset.value2 ?? "") &&
      (selectedPeriod ?? null) === (preset.periodDays ?? null)
    );
  };

  const handleConfirm = () => {
    if (!canConfirm) return;

    onConfirm({
      ruleType: "popup",
      nodeCode: node.nodeCode,
      label: buildLabel(),
      popupEntityName: node.popupEntityName,
      popupFieldName: node.popupFieldName,
      popupCalculationType: node.popupCalculationType,
      popupOperator: selectedOp,
      popupValue: isNullOperator ? undefined : parseFloat(value1),
      popupValueMax:
        isNullOperator || !isBetween ? undefined : parseFloat(value2),
      popupPeriodDays: selectedPeriod,
      popupLabel: buildLabel(),
    });
  };

  return (
    <div
      className={styles.overlay}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div className={styles.modal} role="dialog" aria-modal="true">
        <div className={styles.header}>
          <div className={styles.titleWrap}>
            <span className={styles.titleDot} />
            <span className={styles.title}>{node.label}</span>
          </div>
          <button
            className={styles.closeBtn}
            onClick={onCancel}
            type="button"
            aria-label="Close"
          >
            {"\u00D7"}
          </button>
        </div>

        <div className={styles.section}>
          <p className={styles.label}>Condition</p>
          <div className={styles.optRows}>
            {operatorRows.map((row, rowIndex) => (
              <div
                key={`operator-row-${rowIndex}`}
                className={`${styles.optRow} ${rowIndex < 2 ? styles.optRowFixed : ""}`}
              >
                {row.map((op) => (
                  <button
                    key={op}
                    type="button"
                    className={`${styles.optBtn} ${selectedOp === op ? styles.optBtnActive : ""}`}
                    onClick={() => setSelectedOp(op)}
                  >
                    {OPERATOR_LABELS[op] || op}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>

        {!isNullOperator && (
          <div className={styles.section}>
            <p className={styles.label}>Value {unit ? `(${unit})` : ""}</p>
            <div className={styles.valueRow}>
              <input
                type="number"
                className={styles.valueInput}
                placeholder={isBetween ? "min" : "e.g. 30"}
                value={value1}
                onChange={(event) => setValue1(event.target.value)}
                min="0"
              />
              {isBetween && (
                <>
                  <span className={styles.valueAnd}>and</span>
                  <input
                    type="number"
                    className={styles.valueInput}
                    placeholder="max"
                    value={value2}
                    onChange={(event) => setValue2(event.target.value)}
                    min="0"
                  />
                </>
              )}
            </div>
          </div>
        )}

        {examplePresets.length > 0 && (
          <div className={styles.section}>
            <p className={styles.label}>Examples from previous tree</p>
            <p className={styles.helpText}>
              Click an old option to prefill this popup, or type any custom
              values you want.
            </p>
            <div className={styles.exampleGroup}>
              {examplePresets.map((preset) => (
                <button
                  key={`${node.nodeCode}-${preset.label}`}
                  type="button"
                  className={`${styles.exampleBtn} ${isExamplePresetActive(preset) ? styles.exampleBtnActive : ""}`}
                  onClick={() => applyExamplePreset(preset)}
                  disabled={preset.disabled}
                  aria-disabled={preset.disabled ? "true" : "false"}
                  title={
                    preset.disabled
                      ? "This old option is shown for reference only."
                      : `Use the old option "${preset.label}" as a starting point`
                  }
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {showPeriod && (
          <div className={styles.section}>
            <p className={styles.label}>Period</p>
            <div className={styles.optGroup}>
              {PERIOD_OPTIONS.map((period) => (
                <button
                  key={period.days ?? "all"}
                  type="button"
                  className={`${styles.optBtn} ${selectedPeriod === period.days ? styles.optBtnActive : ""}`}
                  onClick={() => setSelectedPeriod(period.days)}
                >
                  {period.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {canConfirm && <div className={styles.preview}>{buildLabel()}</div>}

        <div className={styles.footer}>
          <button type="button" className={styles.cancelBtn} onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={styles.confirmBtn}
            onClick={handleConfirm}
            disabled={!canConfirm}
          >
            Apply filter
          </button>
        </div>
      </div>
    </div>
  );
}

function getCompatibleExamplePresets(nodeCode, operators) {
  const presets = EXAMPLE_PRESETS_BY_NODE_CODE[Number(nodeCode)] || [];
  return presets.filter((preset) => operators.includes(preset.operator));
}

function parseOperators(json, nodeCode) {
  const fallbackOperators =
    Number(nodeCode) === 3
      ? [...DEFAULT_OPERATORS, "IS_NULL"]
      : DEFAULT_OPERATORS;

  if (!json) return fallbackOperators;

  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed) || parsed.length === 0) return fallbackOperators;

    const normalized = [...parsed];
    if (Number(nodeCode) === 3 && !normalized.includes("IS_NULL")) {
      normalized.push("IS_NULL");
    }

    return normalized;
  } catch {
    return fallbackOperators;
  }
}

function getOperatorRows(operators) {
  const available = Array.isArray(operators) ? operators : [];
  const firstRowPriority = ["GT", "LT", "BETWEEN"];
  const secondRowPriority = ["GTE", "LTE"];
  const extraPriority = ["EQ", "IS_NULL", "IS_NOT_NULL", "NOT_NULL"];

  const firstRow = firstRowPriority.filter((op) => available.includes(op));
  const secondRow = secondRowPriority.filter((op) => available.includes(op));
  const extras = extraPriority.filter(
    (op) =>
      available.includes(op) &&
      !firstRow.includes(op) &&
      !secondRow.includes(op),
  );
  const unknownExtras = available.filter(
    (op) =>
      !firstRowPriority.includes(op) &&
      !secondRowPriority.includes(op) &&
      !extraPriority.includes(op),
  );

  return [firstRow, secondRow, [...extras, ...unknownExtras]].filter(
    (row) => row.length > 0,
  );
}
