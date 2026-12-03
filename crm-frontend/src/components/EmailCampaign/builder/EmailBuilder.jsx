import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import BlockCanvas from "./BlockCanvas";
import BlockPalette from "./BlockPalette";
import BlockProperties from "./BlockProperties";
import styles from "./EmailBuilder.module.css";
import EmailPreview from "./preview/EmailPreview";
import {
  instantiateTemplate,
  BUILDER_TEMPLATES,
} from "./templates/builderTemplates";
import TemplateGallery from "./templates/TemplateGallery";
import CampaignBriefModal from "../ai/CampaignBriefModal";
import AiContentReview from "../ai/AiContentReview";
import {
  createDefaultBlock,
  duplicateBlockInDocument,
  getBlockById,
  insertBlockAt,
  moveBlockInDocument,
  removeBlockFromDocument,
  updateBlockInDocument,
  updateDocumentGlobalStyles,
} from "./utils/blockDefaults";
import { validateEmailDocument } from "./utils/emailValidation";
import { generateEmailHtml } from "./utils/htmlGenerator";

const documentsEqual = (left, right) =>
  JSON.stringify(left) === JSON.stringify(right);

function HistoryArrowIcon({ direction = "left" }) {
  const rotate = direction === "right" ? "scale(-1, 1)" : undefined;

  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      style={rotate ? { transform: rotate } : undefined}
    >
      <path
        d="M9 7 L4 12 L9 17"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 12 H13.5 C17.1 12 20 9.9 20 7.2 C20 5.8 19.2 4.6 18 3.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ReplaceTemplateModal({ templateLabel, onCancel, onConfirm }) {
  return (
    <div className={styles.confirmOverlay} onClick={onCancel}>
      <div
        className={styles.confirmModal}
        role="dialog"
        aria-modal="true"
        aria-label="Template replacement confirmation"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.confirmBadge}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M12 7v6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="12" cy="16.5" r="1" fill="currentColor" />
            <path
              d="M10.3 4.9 L4.2 15.2 C3.5 16.4 4.4 18 5.8 18 H18.2 C19.6 18 20.5 16.4 19.8 15.2 L13.7 4.9 C13 3.7 11 3.7 10.3 4.9 Z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <div className={styles.confirmCopy}>
          <h3 className={styles.confirmTitle}>Replace current content?</h3>
          <p className={styles.confirmText}>
            You are about to load the{" "}
            <strong>{templateLabel || "selected"}</strong> template. The content
            already built in your email will be replaced, but you can still
            customize every block, text and color afterward.
          </p>
          <p className={styles.confirmHint}>
            This is useful when you want to restart from a more polished base.
          </p>
        </div>

        <div className={styles.confirmActions}>
          <button
            type="button"
            className={styles.confirmSecondary}
            onClick={onCancel}
          >
            Keep my content
          </button>
          <button
            type="button"
            className={styles.confirmPrimary}
            onClick={onConfirm}
          >
            Replace with this template
          </button>
        </div>
      </div>
    </div>
  );
}

export default function EmailBuilder({
  subject,
  preHeader,
  initialTemplateId = "blank",
  // NOUVEAU : permet de charger un documentState depuis un brouillon sauvegardé
  initialDocumentState = null,
  audienceContext = null,
  campaignInfo = {},
  onCampaignInfoChange,
  onBriefSubmitted,
  onChange,
}) {
  const [builderState, setBuilderState] = useState(() => ({
    documentState:
      initialDocumentState || instantiateTemplate(initialTemplateId),
    past: [],
    future: [],
  }));
  const [selectedBlockId, setSelectedBlockId] = useState(null);
  const [canvasMode, setCanvasMode] = useState("builder");
  const [deviceMode, setDeviceMode] = useState("desktop");
  const [showTemplateGallery, setShowTemplateGallery] = useState(false);
  const [pendingTemplateId, setPendingTemplateId] = useState(null);
  const [templateAppliedToast, setTemplateAppliedToast] = useState(null);
  const templateToastTimeoutRef = useRef(null);

  // ── États IA rédaction ──────────────────────────────────────────────────
  const [showBriefModal, setShowBriefModal] = useState(false);
  const [aiReviewData, setAiReviewData] = useState(null);
  const [showAiReview, setShowAiReview] = useState(false);

  const documentState = builderState.documentState;
  const selectedBlock = getBlockById(documentState, selectedBlockId);
  const pendingTemplateLabel = BUILDER_TEMPLATES.find(
    (template) => template.id === pendingTemplateId,
  )?.label;

  const applyDocumentChange = useCallback((updater, options = {}) => {
    setBuilderState((previous) => {
      const nextDocument =
        typeof updater === "function"
          ? updater(previous.documentState)
          : updater;

      if (
        !nextDocument ||
        documentsEqual(previous.documentState, nextDocument)
      ) {
        return previous;
      }

      return {
        documentState: nextDocument,
        past: options.resetHistory
          ? []
          : [...previous.past, previous.documentState],
        future: [],
      };
    });
  }, []);

  const applyTemplate = useCallback(
    (templateId) => {
      const nextDocument = instantiateTemplate(templateId);
      setBuilderState({
        documentState: nextDocument,
        past: [],
        future: [],
      });
      setSelectedBlockId(nextDocument.blocks[0]?.id || null);
      setCanvasMode("builder");

      const templateInfo = BUILDER_TEMPLATES.find(
        (template) => template.id === templateId,
      );
      if (templateToastTimeoutRef.current) {
        clearTimeout(templateToastTimeoutRef.current);
      }

      if (templateInfo && templateId !== "blank") {
        setTemplateAppliedToast(templateInfo.label);
        templateToastTimeoutRef.current = setTimeout(() => {
          setTemplateAppliedToast(null);
          templateToastTimeoutRef.current = null;
        }, 3000);
        // ── Ouvrir le modal de brief IA après chargement du template ──
        setShowBriefModal(true);
      } else {
        setTemplateAppliedToast(null);
        templateToastTimeoutRef.current = null;
      }
    },
    [setBuilderState],
  );

  const handleApplyTemplate = useCallback(
    (templateId) => {
      const hasContent = documentState.blocks.length > 0;
      const isChangingTemplate =
        templateId !== (documentState.templateId || "blank");

      if (hasContent && isChangingTemplate) {
        setPendingTemplateId(templateId);
        return;
      }

      applyTemplate(templateId);
    },
    [applyTemplate, documentState.blocks.length, documentState.templateId],
  );

  const handleUndo = useCallback(() => {
    setBuilderState((previous) => {
      if (!previous.past.length) return previous;
      const nextDocument = previous.past[previous.past.length - 1];

      return {
        documentState: nextDocument,
        past: previous.past.slice(0, -1),
        future: [previous.documentState, ...previous.future],
      };
    });
  }, []);

  const handleRedo = useCallback(() => {
    setBuilderState((previous) => {
      if (!previous.future.length) return previous;
      const nextDocument = previous.future[0];

      return {
        documentState: nextDocument,
        past: [...previous.past, previous.documentState],
        future: previous.future.slice(1),
      };
    });
  }, []);

  const handleAddBlock = useCallback(
    (paletteItem, index = documentState.blocks.length) => {
      const newBlock = createDefaultBlock(
        paletteItem.type,
        paletteItem.variant,
      );
      applyDocumentChange((current) => insertBlockAt(current, newBlock, index));
      setSelectedBlockId(newBlock.id);
      setCanvasMode("builder");
    },
    [applyDocumentChange, documentState.blocks.length],
  );

  const handleMoveBlock = useCallback(
    (blockId, index) => {
      const currentIndex = documentState.blocks.findIndex(
        (block) => block.id === blockId,
      );
      if (currentIndex === -1) return;
      const adjustedIndex = currentIndex < index ? index - 1 : index;

      applyDocumentChange((current) =>
        moveBlockInDocument(current, blockId, adjustedIndex),
      );
      setSelectedBlockId(blockId);
    },
    [applyDocumentChange, documentState.blocks],
  );

  const handleUpdateBlock = useCallback(
    (blockId, updates) => {
      applyDocumentChange((current) =>
        updateBlockInDocument(current, blockId, (block) => ({
          ...block,
          ...updates,
        })),
      );
    },
    [applyDocumentChange],
  );

  const handleDeleteBlock = useCallback(
    (blockId) => {
      const index = documentState.blocks.findIndex(
        (block) => block.id === blockId,
      );
      applyDocumentChange((current) =>
        removeBlockFromDocument(current, blockId),
      );

      const nextBlock =
        documentState.blocks[index + 1] ||
        documentState.blocks[index - 1] ||
        null;

      setSelectedBlockId(nextBlock?.id || null);
    },
    [applyDocumentChange, documentState.blocks],
  );

  const handleDuplicateBlock = useCallback(
    (blockId) => {
      const { nextDocument, duplicatedId } = duplicateBlockInDocument(
        documentState,
        blockId,
      );

      applyDocumentChange(nextDocument);
      setSelectedBlockId(duplicatedId);
    },
    [applyDocumentChange, documentState],
  );

  const handleUpdateGlobalStyles = useCallback(
    (updates) => {
      applyDocumentChange((current) =>
        updateDocumentGlobalStyles(current, updates),
      );
    },
    [applyDocumentChange],
  );

  const compiledHtml = useMemo(
    () =>
      generateEmailHtml(documentState, {
        subject,
        preHeader,
      }),
    [documentState, preHeader, subject],
  );

  const validation = useMemo(
    () => validateEmailDocument(documentState, compiledHtml),
    [compiledHtml, documentState],
  );

  useEffect(() => {
    onChange?.({
      documentState,
      html: compiledHtml,
      validation,
    });
  }, [compiledHtml, documentState, onChange, validation]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (pendingTemplateId && event.key === "Escape") {
        event.preventDefault();
        setPendingTemplateId(null);
        return;
      }

      if (!(event.ctrlKey || event.metaKey)) return;

      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        handleUndo();
      }

      if (key === "y" || (event.shiftKey && key === "z")) {
        event.preventDefault();
        handleRedo();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleRedo, handleUndo, pendingTemplateId]);

  useEffect(
    () => () => {
      if (templateToastTimeoutRef.current) {
        clearTimeout(templateToastTimeoutRef.current);
      }
    },
    [],
  );

  return (
    <div className={styles.root}>
      <div className={styles.topbar}>
        <div className={styles.topbarGroup}>
          <span className={styles.topbarLabel}>Template</span>
          <span className={styles.topbarTemplateName}>
            {BUILDER_TEMPLATES.find(
              (template) =>
                template.id === (documentState.templateId || "blank"),
            )?.label || "Blank"}
          </span>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => setShowTemplateGallery(true)}
          >
            Change Template
          </button>
        </div>

        <div className={styles.topbarGroup}>
          <div className={styles.historyControls}>
            <button
              type="button"
              className={styles.historyButton}
              onClick={handleUndo}
              disabled={!builderState.past.length}
              aria-label="Undo"
              title="Undo"
            >
              <HistoryArrowIcon direction="left" />
            </button>
            <button
              type="button"
              className={styles.historyButton}
              onClick={handleRedo}
              disabled={!builderState.future.length}
              aria-label="Redo"
              title="Redo"
            >
              <HistoryArrowIcon direction="right" />
            </button>
          </div>

          <div className={styles.modeSwitch}>
            <button
              type="button"
              className={`${styles.modeButton} ${
                canvasMode === "builder" ? styles.modeButtonActive : ""
              }`.trim()}
              onClick={() => setCanvasMode("builder")}
            >
              Builder
            </button>
            <button
              type="button"
              className={`${styles.modeButton} ${
                canvasMode === "preview" ? styles.modeButtonActive : ""
              }`.trim()}
              onClick={() => setCanvasMode("preview")}
            >
              HTML Preview
            </button>
          </div>

          <div className={styles.modeSwitch}>
            <button
              type="button"
              className={`${styles.modeButton} ${
                deviceMode === "desktop" ? styles.modeButtonActive : ""
              }`.trim()}
              onClick={() => setDeviceMode("desktop")}
            >
              Desktop
            </button>
            <button
              type="button"
              className={`${styles.modeButton} ${
                deviceMode === "mobile" ? styles.modeButtonActive : ""
              }`.trim()}
              onClick={() => setDeviceMode("mobile")}
            >
              Mobile
            </button>
          </div>
        </div>

        {validation.warnings.length ? (
          <div className={styles.statusPill}>
            {validation.warnings.length} issue(s) to review
          </div>
        ) : null}
      </div>

      {canvasMode === "builder" ? (
        <div className={styles.layout}>
          <BlockPalette
            onAddBlock={(item) => handleAddBlock(item)}
            onOpenTemplates={() => setShowTemplateGallery(true)}
          />
          <BlockCanvas
            blocks={documentState.blocks}
            globalStyles={documentState.globalStyles}
            selectedBlockId={selectedBlockId}
            deviceMode={deviceMode}
            onOpenTemplates={() => setShowTemplateGallery(true)}
            onSelectBlock={setSelectedBlockId}
            onInsertBlock={handleAddBlock}
            onMoveBlock={handleMoveBlock}
            onUpdateBlock={handleUpdateBlock}
            onDuplicateBlock={handleDuplicateBlock}
            onDeleteBlock={handleDeleteBlock}
          />
          <BlockProperties
            documentState={documentState}
            selectedBlock={selectedBlock}
            campaignInfo={campaignInfo}
            onCampaignInfoChange={onCampaignInfoChange}
            onUpdateBlock={handleUpdateBlock}
            onUpdateGlobalStyles={handleUpdateGlobalStyles}
            validation={validation}
          />
        </div>
      ) : (
        <EmailPreview html={compiledHtml} deviceMode={deviceMode} />
      )}

      {showTemplateGallery ? (
        <TemplateGallery
          onSelect={handleApplyTemplate}
          onClose={() => setShowTemplateGallery(false)}
        />
      ) : null}

      {pendingTemplateId ? (
        <ReplaceTemplateModal
          templateLabel={pendingTemplateLabel}
          onCancel={() => setPendingTemplateId(null)}
          onConfirm={() => {
            applyTemplate(pendingTemplateId);
            setPendingTemplateId(null);
          }}
        />
      ) : null}

      {templateAppliedToast ? (
        <div className={styles.toast}>
          <span className={styles.toastIcon}>✓</span>
          <span>
            Template <strong>{templateAppliedToast}</strong> applied successfully
          </span>
        </div>
      ) : null}

      {/* ── Modal brief IA ──────────────────────────────────────────────── */}
      <CampaignBriefModal
        isOpen={showBriefModal}
        templateId={documentState.templateId || "blank"}
        documentBlocks={documentState.blocks}
        audienceContext={audienceContext}
        onClose={() => setShowBriefModal(false)}
        onBriefSubmitted={onBriefSubmitted}
        onGenerated={(proposal) => {
          setAiReviewData(proposal);
          setShowBriefModal(false);
          setShowAiReview(true);
        }}
      />

      {/* ── Panneau de révision IA ──────────────────────────────────────── */}
      <AiContentReview
        isOpen={showAiReview}
        reviewData={aiReviewData}
        documentBlocks={documentState.blocks}
        onClose={() => {
          setShowAiReview(false);
          setAiReviewData(null);
        }}
        onApplyBlockUpdate={handleUpdateBlock}
      />
    </div>
  );
}
