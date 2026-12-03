import { useEffect, useState } from "react";
import styles from "./AiContentReview.module.css";

// ── Block config ──────────────────────────────────────────────────────────────

const BLOCK_META = {
  header: { icon: "🏷️", label: "Header / Logo" },
  image: { icon: "🖼️", label: "Image" },
  text: { icon: "📝", label: "Text Block" },
  button: { icon: "🔘", label: "CTA Button" },
  hero: { icon: "🌟", label: "Hero Banner" },
  imageText: { icon: "🖼️", label: "Image + Text" },
  productGrid: { icon: "🛒", label: "Product Grid" },
  columns: { icon: "📊", label: "Columns" },
  footer: { icon: "📋", label: "Footer" },
  social: { icon: "🔗", label: "Social Links" },
  menu: { icon: "☰", label: "Menu" },
  video: { icon: "▶", label: "Video" },
  countdown: { icon: "⏱️", label: "Countdown" },
  testimonial: { icon: "💬", label: "Testimonial" },
  html: { icon: "</>", label: "Custom HTML" },
};

/**
 * Returns editable fields for a given block type.
 * Each field: { key, label, inputType: 'input'|'textarea'|'html' }
 */
function getBlockFields(type) {
  switch (type) {
    case "header":
      return [
        { key: "logoText", label: "Brand Name", inputType: "input" },
        { key: "tagline", label: "Tagline", inputType: "input" },
      ];
    case "image":
      return [{ key: "alt", label: "Alt Text", inputType: "input" }];
    case "text":
      return [{ key: "html", label: "HTML Content", inputType: "html" }];
    case "button":
      return [{ key: "text", label: "Button Text", inputType: "input" }];
    case "hero":
      return [
        { key: "eyebrow", label: "Eyebrow (uppercase)", inputType: "input" },
        { key: "title", label: "Main Title", inputType: "input" },
        { key: "subtitle", label: "Subtitle", inputType: "textarea" },
        { key: "buttonText", label: "Button Text", inputType: "input" },
      ];
    case "imageText":
      return [
        { key: "title", label: "Title", inputType: "input" },
        { key: "html", label: "HTML Content", inputType: "html" },
        { key: "buttonText", label: "Button Text", inputType: "input" },
      ];
    case "productGrid":
      return [{ key: "heading", label: "Grid Title", inputType: "input" }];
    case "footer":
      return [
        { key: "legalText", label: "Legal Text", inputType: "textarea" },
        { key: "address", label: "Address", inputType: "input" },
      ];
    case "social":
      return [{ key: "title", label: "Social Title", inputType: "input" }];
    case "video":
      return [
        { key: "title", label: "Video Title", inputType: "input" },
        { key: "caption", label: "Caption", inputType: "textarea" },
      ];
    case "countdown":
      return [
        {
          key: "caption",
          label: "Countdown Caption",
          inputType: "input",
        },
      ];
    case "testimonial":
      return [
        { key: "quote", label: "Testimonial", inputType: "textarea" },
        { key: "author", label: "Author", inputType: "input" },
        { key: "role", label: "Job Title", inputType: "input" },
      ];
    case "html":
      return [{ key: "html", label: "HTML Content", inputType: "html" }];
    default:
      return [];
  }
}

const MANDATORY_FIELDS = {
  header: ["logoText"],
  text: ["html"],
  hero: ["subtitle"],
  imageText: ["html"],
  footer: ["legalText"],
};

function isEmptyValue(value) {
  return String(value ?? "").trim() === "";
}

function isMandatoryField(blockType, fieldKey) {
  return (MANDATORY_FIELDS[blockType] || []).includes(fieldKey);
}

function getMissingMandatoryFields(proposal) {
  const requiredFields = MANDATORY_FIELDS[proposal.type] || [];
  return requiredFields.filter((fieldKey) => isEmptyValue(proposal[fieldKey]));
}

function hasMissingMandatoryFields(proposal) {
  return getMissingMandatoryFields(proposal).length > 0;
}

// ── Field editor component ────────────────────────────────────────────────────

function FieldEditor({ field, value, onChange, isMandatory = false }) {
  const isHtml = field.inputType === "html";
  const isTextarea = field.inputType === "textarea" || isHtml;
  const hasEmptyWarning = isMandatory && isEmptyValue(value);
  const inputClassName = `${styles.fieldInput} ${
    hasEmptyWarning ? styles.fieldInputWarning : ""
  }`;

  return (
    <div className={styles.fieldRow}>
      <label className={styles.fieldLabel}>
        {field.label}
        {isHtml && <span className={styles.htmlBadge}>HTML</span>}
        {hasEmptyWarning && (
          <span className={styles.emptyWarning}>⚠️ Empty — fill required</span>
        )}
      </label>
      {isTextarea ? (
        <textarea
          className={`${inputClassName} ${isHtml ? styles.fieldHtml : ""}`}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          rows={isHtml ? 4 : 2}
        />
      ) : (
        <input
          className={inputClassName}
          type="text"
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

// ── Block card component ──────────────────────────────────────────────────────

function BlockCard({ proposal, blockIndex, totalBlocks, onChange }) {
  const meta = BLOCK_META[proposal.type] || {
    icon: "📦",
    label: proposal.type,
  };
  const fields = getBlockFields(proposal.type);
  const hasMandatoryWarning = hasMissingMandatoryFields(proposal);
  const blockCardClassName = `${styles.blockCard} ${
    hasMandatoryWarning ? styles.blockCardWarning : ""
  }`;
  const warningBadge = hasMandatoryWarning ? (
    <span className={styles.blockWarningBadge}>Needs attention</span>
  ) : null;

  // Columns special case
  if (proposal.type === "columns") {
    return (
      <div className={blockCardClassName}>
        <div className={styles.blockHeader}>
          <span className={styles.blockIcon}>{meta.icon}</span>
          <div className={styles.blockInfo}>
            <span className={styles.blockLabel}>{meta.label}</span>
            {warningBadge}
            <span className={styles.blockPos}>
              {blockIndex + 1} / {totalBlocks}
            </span>
          </div>
        </div>
        <div className={styles.columnsGrid}>
          {(proposal.columns || []).map((col, ci) => (
            <div key={col.id} className={styles.columnCard}>
              <div className={styles.columnTitle}>Column {ci + 1}</div>
              <div className={styles.columnFields}>
                <FieldEditor
                  field={{ key: "title", label: "Title", inputType: "input" }}
                  value={col.title}
                  onChange={(v) => {
                    const updated = proposal.columns.map((c) =>
                      c.id === col.id ? { ...c, title: v } : c,
                    );
                    onChange("columns", updated);
                  }}
                />
                <FieldEditor
                  field={{ key: "text", label: "Text", inputType: "textarea" }}
                  value={col.text}
                  onChange={(v) => {
                    const updated = proposal.columns.map((c) =>
                      c.id === col.id ? { ...c, text: v } : c,
                    );
                    onChange("columns", updated);
                  }}
                />
                <FieldEditor
                  field={{
                    key: "buttonText",
                    label: "Button",
                    inputType: "input",
                  }}
                  value={col.buttonText}
                  onChange={(v) => {
                    const updated = proposal.columns.map((c) =>
                      c.id === col.id ? { ...c, buttonText: v } : c,
                    );
                    onChange("columns", updated);
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Product grid special case
  if (proposal.type === "productGrid") {
    return (
      <div className={blockCardClassName}>
        <div className={styles.blockHeader}>
          <span className={styles.blockIcon}>{meta.icon}</span>
          <div className={styles.blockInfo}>
            <span className={styles.blockLabel}>{meta.label}</span>
            {warningBadge}
            <span className={styles.blockPos}>
              {blockIndex + 1} / {totalBlocks}
            </span>
          </div>
        </div>
        <div className={styles.blockFields}>
          <FieldEditor
            field={{ key: "heading", label: "Grid Title", inputType: "input" }}
            value={proposal.heading}
            onChange={(v) => onChange("heading", v)}
          />
        </div>
        <div className={styles.columnsGrid}>
          {(proposal.products || []).map((product, pi) => (
            <div key={product.id} className={styles.columnCard}>
              <div className={styles.columnTitle}>Product {pi + 1}</div>
              <div className={styles.columnFields}>
                <FieldEditor
                  field={{ key: "title", label: "Name", inputType: "input" }}
                  value={product.title}
                  onChange={(v) => {
                    const updated = proposal.products.map((p) =>
                      p.id === product.id ? { ...p, title: v } : p,
                    );
                    onChange("products", updated);
                  }}
                />
                <FieldEditor
                  field={{
                    key: "originalPrice",
                    label: "Original Price",
                    inputType: "input",
                  }}
                  value={product.originalPrice}
                  onChange={(v) => {
                    const updated = proposal.products.map((p) =>
                      p.id === product.id ? { ...p, originalPrice: v } : p,
                    );
                    onChange("products", updated);
                  }}
                />
                <FieldEditor
                  field={{
                    key: "salePrice",
                    label: "Sale Price",
                    inputType: "input",
                  }}
                  value={product.salePrice}
                  onChange={(v) => {
                    const updated = proposal.products.map((p) =>
                      p.id === product.id ? { ...p, salePrice: v } : p,
                    );
                    onChange("products", updated);
                  }}
                />
                <FieldEditor
                  field={{
                    key: "badgeText",
                    label: "Badge",
                    inputType: "input",
                  }}
                  value={product.badgeText}
                  onChange={(v) => {
                    const updated = proposal.products.map((p) =>
                      p.id === product.id ? { ...p, badgeText: v } : p,
                    );
                    onChange("products", updated);
                  }}
                />
                <FieldEditor
                  field={{
                    key: "buttonText",
                    label: "Button",
                    inputType: "input",
                  }}
                  value={product.buttonText}
                  onChange={(v) => {
                    const updated = proposal.products.map((p) =>
                      p.id === product.id ? { ...p, buttonText: v } : p,
                    );
                    onChange("products", updated);
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Menu and social links (label lists)
  if (proposal.type === "menu" || proposal.type === "social") {
    const listKey = proposal.type === "menu" ? "items" : "links";
    const list = proposal[listKey] || [];

    return (
      <div className={blockCardClassName}>
        <div className={styles.blockHeader}>
          <span className={styles.blockIcon}>{meta.icon}</span>
          <div className={styles.blockInfo}>
            <span className={styles.blockLabel}>{meta.label}</span>
            {warningBadge}
            <span className={styles.blockPos}>
              {blockIndex + 1} / {totalBlocks}
            </span>
          </div>
        </div>
        {proposal.type === "social" ? (
          <div className={styles.blockFields}>
            <FieldEditor
              field={{
                key: "title",
                label: "Social Title",
                inputType: "input",
              }}
              value={proposal.title}
              onChange={(v) => onChange("title", v)}
            />
          </div>
        ) : null}
        <div className={styles.columnsGrid}>
          {list.map((item, ii) => (
            <div key={item.id} className={styles.columnCard}>
              <div className={styles.columnTitle}>
                {proposal.type === "menu" ? "Link" : item.network || "Network"}{" "}
                {ii + 1}
              </div>
              <div className={styles.columnFields}>
                <FieldEditor
                  field={{ key: "label", label: "Label", inputType: "input" }}
                  value={item.label}
                  onChange={(v) => {
                    const updated = list.map((entry) =>
                      entry.id === item.id ? { ...entry, label: v } : entry,
                    );
                    onChange(listKey, updated);
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Standard blocks
  if (fields.length === 0) return null;

  return (
    <div className={blockCardClassName}>
      <div className={styles.blockHeader}>
        <span className={styles.blockIcon}>{meta.icon}</span>
        <div className={styles.blockInfo}>
          <span className={styles.blockLabel}>{meta.label}</span>
          {warningBadge}
          <span className={styles.blockPos}>
            {blockIndex + 1} / {totalBlocks}
          </span>
        </div>
      </div>
      <div className={styles.blockFields}>
        {fields.map((field) => (
          <FieldEditor
            key={field.key}
            field={field}
            value={proposal[field.key]}
            isMandatory={isMandatoryField(proposal.type, field.key)}
            onChange={(v) => onChange(field.key, v)}
          />
        ))}
      </div>
    </div>
  );
}

// ── CTA Suggestions section ──────────────────────────────────────────────────

function CtaSuggestionsPanel({ suggestions, onApplyCtaToAll }) {
  const [selected, setSelected] = useState(null);
  const [customCta, setCustomCta] = useState("");
  const [applied, setApplied] = useState(false);

  if (!suggestions || suggestions.length === 0) return null;

  const handleSelect = (cta) => {
    setSelected(cta);
    setCustomCta("");
  };

  const handleApply = () => {
    const ctaText = customCta.trim() || selected;
    if (!ctaText) return;
    onApplyCtaToAll(ctaText);
    setApplied(true);
    setTimeout(() => setApplied(false), 2000);
  };

  const activeValue = customCta.trim() || selected;

  return (
    <div className={styles.ctaPanel}>
      <div className={styles.ctaPanelTitle}>
        🎯 CTA Suggestions
        <span className={styles.ctaPanelSub}>
          — Click a suggestion or type your own, then apply to all buttons
        </span>
      </div>
      <div className={styles.ctaChips}>
        {suggestions.map((cta) => (
          <button
            key={cta}
            type="button"
            className={`${styles.ctaChip} ${selected === cta && !customCta ? styles.ctaChipActive : ""}`}
            onClick={() => handleSelect(cta)}
          >
            {cta}
          </button>
        ))}
      </div>
      <div className={styles.ctaCustomRow}>
        <input
          className={styles.ctaCustomInput}
          type="text"
          placeholder="Or type your own CTA…"
          value={customCta}
          onChange={(e) => {
            setCustomCta(e.target.value);
            setSelected(null);
          }}
          maxLength={50}
        />
        <button
          type="button"
          className={`${styles.ctaApplyBtn} ${applied ? styles.ctaApplyBtnDone : ""}`}
          onClick={handleApply}
          disabled={!activeValue || applied}
        >
          {applied ? "✓ Applied!" : "Apply to all buttons"}
        </button>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function AiContentReview({
  isOpen,
  reviewData,
  documentBlocks,
  onClose,
  onApplyBlockUpdate,
}) {
  // Local state for editing (copy of AI proposal)
  const [editData, setEditData] = useState(null);
  const [applied, setApplied] = useState(false);

  // Initialize edit state from AI proposal
  useEffect(() => {
    if (isOpen && reviewData) {
      setEditData({
        subject: reviewData.subjectSuggestion || "",
        preheader: reviewData.preheaderSuggestion || "",
        ctaSuggestions: reviewData.ctaSuggestions || [],
        blocks: (reviewData.blocks || []).map((b) => ({ ...b })),
      });
      setApplied(false);
    }
  }, [isOpen, reviewData]);

  if (!isOpen || !editData) return null;

  // ── Handlers ────────────────────────────────────────────────────────────

  const updateBlockField = (blockId, field, value) => {
    setEditData((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.blockId === blockId ? { ...b, [field]: value } : b,
      ),
    }));
  };

  /**
   * Apply a single CTA text to ALL button-type fields across all blocks.
   * Replaces: button.text, hero.buttonText, imageText.buttonText,
   * columns[*].buttonText, productGrid.products[*].buttonText
   */
  const handleApplyCtaToAll = (ctaText) => {
    setEditData((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) => {
        switch (b.type) {
          case "button":
            return { ...b, text: ctaText };
          case "hero":
          case "imageText":
            return { ...b, buttonText: ctaText };
          case "columns":
            return {
              ...b,
              columns: (b.columns || []).map((col) => ({
                ...col,
                buttonText: ctaText,
              })),
            };
          case "productGrid":
            return {
              ...b,
              products: (b.products || []).map((p) => ({
                ...p,
                buttonText: ctaText,
              })),
            };
          default:
            return b;
        }
      }),
    }));
  };

  const handleApplyAll = () => {
    editData.blocks.forEach((proposal) => {
      // Find the original block in the document
      const original = (documentBlocks || []).find(
        (b) => b.id === proposal.blockId,
      );
      if (!original) return;

      const updates = {};

      const SIMPLE_FIELDS = [
        "logoText",
        "tagline",
        "alt",
        "imageAlt",
        "html",
        "text",
        "eyebrow",
        "title",
        "subtitle",
        "buttonText",
        "heading",
        "legalText",
        "address",
        "caption",
        "quote",
        "author",
        "role",
      ];

      SIMPLE_FIELDS.forEach((field) => {
        if (proposal[field] != null && proposal[field] !== "") {
          updates[field] = proposal[field];
        }
      });

      // Columns — merge with original data (preserve width, colors, etc.)
      if (proposal.type === "columns" && proposal.columns && original.columns) {
        updates.columns = original.columns.map((col) => {
          const colProposal = proposal.columns.find((c) => c.id === col.id);
          if (!colProposal) return col;
          return {
            ...col,
            ...(colProposal.title != null && colProposal.title !== ""
              ? { title: colProposal.title }
              : {}),
            ...(colProposal.text != null && colProposal.text !== ""
              ? { text: colProposal.text }
              : {}),
            ...(colProposal.buttonText != null && colProposal.buttonText !== ""
              ? { buttonText: colProposal.buttonText }
              : {}),
          };
        });
      }

      // Products — merge with original data (preserve images, urls, styles)
      if (
        proposal.type === "productGrid" &&
        proposal.products &&
        original.products
      ) {
        updates.products = original.products.map((product) => {
          const productProposal = proposal.products.find(
            (p) => p.id === product.id,
          );
          if (!productProposal) return product;
          return {
            ...product,
            ...(productProposal.title != null && productProposal.title !== ""
              ? { title: productProposal.title }
              : {}),
            ...(productProposal.originalPrice != null &&
            productProposal.originalPrice !== ""
              ? { originalPrice: productProposal.originalPrice }
              : {}),
            ...(productProposal.salePrice != null &&
            productProposal.salePrice !== ""
              ? { salePrice: productProposal.salePrice }
              : {}),
            ...(productProposal.badgeText != null &&
            productProposal.badgeText !== ""
              ? { badgeText: productProposal.badgeText }
              : {}),
            ...(productProposal.buttonText != null &&
            productProposal.buttonText !== ""
              ? { buttonText: productProposal.buttonText }
              : {}),
          };
        });
      }

      // Menu — merge labels only
      if (proposal.type === "menu" && proposal.items && original.items) {
        updates.items = original.items.map((item) => {
          const itemProposal = proposal.items.find((i) => i.id === item.id);
          if (!itemProposal) return item;
          return {
            ...item,
            ...(itemProposal.label != null && itemProposal.label !== ""
              ? { label: itemProposal.label }
              : {}),
          };
        });
      }

      // Social — merge labels only
      if (proposal.type === "social" && proposal.links && original.links) {
        updates.links = original.links.map((link) => {
          const linkProposal = proposal.links.find((l) => l.id === link.id);
          if (!linkProposal) return link;
          return {
            ...link,
            ...(linkProposal.label != null && linkProposal.label !== ""
              ? { label: linkProposal.label }
              : {}),
          };
        });
      }

      if (Object.keys(updates).length > 0) {
        onApplyBlockUpdate(proposal.blockId, updates);
      }
    });

    setApplied(true);
    setTimeout(() => {
      onClose();
    }, 800);
  };

  // ── Render ────────────────────────────────────────────────────────────────

  const editableBlocks = editData.blocks.filter(
    (b) =>
      getBlockFields(b.type).length > 0 ||
      b.type === "columns" ||
      b.type === "menu",
  );
  const emptyMandatoryBlockCount = editableBlocks.filter(
    hasMissingMandatoryFields,
  ).length;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label="Review Generated Content"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header ─────────────────────────────────────────── */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.headerIcon}>📝</div>
            <div>
              <div className={styles.headerTitle}>AI-Generated Content</div>
              <div className={styles.headerSub}>
                Review and edit the content before applying it to your email
              </div>
            </div>
          </div>
          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className={`${styles.applyBtn} ${applied ? styles.applyBtnDone : ""}`}
              onClick={handleApplyAll}
              disabled={applied}
            >
              {applied ? (
                <>✓ Applied!</>
              ) : (
                <>
                  <svg viewBox="0 0 20 20" fill="none">
                    <path
                      d="M4 10 L8 14 L16 6"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  Apply All
                </>
              )}
            </button>
          </div>
        </div>

        {/* ── Scrollable body ────────────────────────────────── */}
        <div className={styles.body}>
          {emptyMandatoryBlockCount > 0 && (
            <div className={styles.warningBanner}>
              ⚠️ {emptyMandatoryBlockCount} block(s) have empty required fields.
            </div>
          )}

          {/* Email meta suggestions */}
          <div className={styles.emailMeta}>
            <div className={styles.emailMetaTitle}>
              💌 Email parameter suggestions
            </div>
            <div className={styles.emailMetaGrid}>
              <div className={styles.fieldRow}>
                <label className={styles.fieldLabel}>
                  Suggested subject line
                  <span className={styles.copyHint}>
                    — Paste into &quot;Subject&quot; in email settings
                  </span>
                </label>
                <div className={styles.copyRow}>
                  <input
                    className={styles.fieldInput}
                    type="text"
                    value={editData.subject}
                    onChange={(e) =>
                      setEditData((p) => ({ ...p, subject: e.target.value }))
                    }
                  />
                  <button
                    type="button"
                    className={styles.copyBtn}
                    onClick={() =>
                      navigator.clipboard?.writeText(editData.subject)
                    }
                    title="Copy"
                  >
                    📋
                  </button>
                </div>
              </div>
              <div className={styles.fieldRow}>
                <label className={styles.fieldLabel}>
                  Suggested preheader
                  <span className={styles.copyHint}>
                    — Paste into &quot;Pre-header&quot; in email settings
                  </span>
                </label>
                <div className={styles.copyRow}>
                  <input
                    className={styles.fieldInput}
                    type="text"
                    value={editData.preheader}
                    onChange={(e) =>
                      setEditData((p) => ({ ...p, preheader: e.target.value }))
                    }
                  />
                  <button
                    type="button"
                    className={styles.copyBtn}
                    onClick={() =>
                      navigator.clipboard?.writeText(editData.preheader)
                    }
                    title="Copy"
                  >
                    📋
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* CTA Suggestions */}
          <CtaSuggestionsPanel
            suggestions={editData.ctaSuggestions}
            onApplyCtaToAll={handleApplyCtaToAll}
          />

          {/* Info bar */}
          <div className={styles.infoBar}>
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle
                cx="10"
                cy="10"
                r="8"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path
                d="M10 9 V14"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <circle cx="10" cy="6.5" r="1" fill="currentColor" />
            </svg>
            {editableBlocks.length} block(s) to fill — Edit the text if needed,
            then click <strong>&quot;Apply All&quot;</strong>
          </div>

          {/* Blocks */}
          <div className={styles.blockList}>
            {editableBlocks.map((proposal, idx) => (
              <BlockCard
                key={proposal.blockId}
                proposal={proposal}
                blockIndex={idx}
                totalBlocks={editableBlocks.length}
                onChange={(field, value) =>
                  updateBlockField(proposal.blockId, field, value)
                }
              />
            ))}
          </div>
        </div>

        {/* ── Sticky footer ───────────────────────────────────── */}
        <div className={styles.footer}>
          <button type="button" className={styles.cancelBtn} onClick={onClose}>
            Cancel — go back to builder
          </button>
          <button
            type="button"
            className={`${styles.applyBtn} ${applied ? styles.applyBtnDone : ""}`}
            onClick={handleApplyAll}
            disabled={applied}
          >
            {applied ? (
              <>✓ Content applied to builder!</>
            ) : (
              <>
                <svg viewBox="0 0 20 20" fill="none">
                  <path
                    d="M4 10 L8 14 L16 6"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                Apply All to Builder
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
