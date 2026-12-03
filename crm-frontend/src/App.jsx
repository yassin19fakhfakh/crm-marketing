import { useState } from "react";
import TopBar from "./components/TopBar";
import TreePanel from "./components/TreePanel";
import QueryBuilder from "./components/QueryBuilder";
import EmailCampaignModal from "./components/EmailCampaign";
import useAudienceBuilder from "./hooks/useAudienceBuilder";
import { buildGroupRule } from "./utils/groupHelpers";
import modalStyles from "./components/Modals/Modals.module.css";
import "./assets/styles/globals.css";

export default function App() {
  const {
    // Tree
    tree,
    treeLoading,
    savedAudiences,
    audiencesLoading,
    busyAudienceId,
    // Builder
    group,
    count,
    loading,
    busy,
    totalItems,
    previewData,
    errorMessage,
    audienceMode,
    compareResult,
    compareDetails,
    pendingPopupRule,
    // Handlers
    handleDrop,
    handleDroppedPopup, // ✅ AJOUT
    handleClearPendingPopup,
    handleRemoveItem,
    handleChangeAudienceMode,
    handleChangeLogic,
    handleAddSubGroup,
    handleAddNestedSubGroup,
    handleRemoveSubGroup,
    handleMoveSubGroup,
    handleMoveSelfBlock,
    handleMoveOuterGroup,
    handlePreview,
    handleSave,
    handleCloseSaveModal,
    handleSubmitSave,
    handleLoadAudienceFormula,
    handleUseAudienceInRule,
    handleLoadSavedAudience,
    handleCompareAudience,
    handleFreezeAudience,
    handleDeleteAudience,
    handleClear,
    handleApplyGeneratedRules,
    handleCloseCompare,
    handleConfirmAudienceAction,
    handleCloseConfirmModal,
    setPreview,
    // Save modal
    isSaveModalOpen,
    saveAudienceName,
    saveAudienceDescription,
    saveSubmissionMode,
    canUpdateOpenedAudience,
    openedAudienceDisplayName,
    saveDescriptionLoading,
    saveModalError,
    saveNotice,
    handleSaveAudienceNameChange,
    handleSaveAudienceDescriptionChange,
    handleSaveSubmissionModeChange,
    handleGenerateSaveSuggestion,
    // Confirm modal
    confirmModal,
    isConfirmDelete,
    isConfirmBusy,
    confirmActionLabel,
    confirmWorkingLabel,
    confirmTitle,
    confirmBadge,
    confirmMessage,
  } = useAudienceBuilder();

  // ── Email Campaign modal ─────────────────────────────────────────────────
  const [isCampaignOpen, setIsCampaignOpen] = useState(false);

  const builtRules = buildGroupRule(group) || {
    type: "group",
    logic: group.logic || "AND",
    rules: [],
  };

  return (
    <div className="app">
      <TopBar
        count={count}
        loading={loading}
        totalItems={totalItems}
        busy={busy}
        savedCount={savedAudiences.length}
        audiencesLoading={audiencesLoading}
        onPreview={handlePreview}
        onClear={handleClear}
        onSave={handleSave}
      />

      {saveNotice && <div className="save-notice-banner">{saveNotice}</div>}

      <div className="main-layout">
        <TreePanel
          tree={tree}
          loading={treeLoading}
          savedAudiences={savedAudiences}
          audiencesLoading={audiencesLoading}
          busyAudienceId={busyAudienceId}
          onLoadAudienceFormula={handleLoadAudienceFormula}
          onUseAudienceInRule={handleUseAudienceInRule}
          onLoadSavedAudience={handleLoadSavedAudience}
          onCompareAudience={handleCompareAudience}
          onFreezeAudience={handleFreezeAudience}
          onDeleteAudience={handleDeleteAudience}
          onDroppedPopup={handleDroppedPopup}
        />

        <QueryBuilder
          tree={tree}
          group={group}
          count={count}
          loading={loading}
          busy={busy}
          audienceMode={audienceMode}
          previewData={previewData}
          errorMessage={errorMessage}
          compareResult={compareResult}
          compareDetails={compareDetails}
          pendingPopupRule={pendingPopupRule}
          onDrop={handleDrop}
          onRemoveItem={handleRemoveItem}
          onChangeAudienceMode={handleChangeAudienceMode}
          onChangeLogic={handleChangeLogic}
          onAddSubGroup={handleAddSubGroup}
          onAddNestedSubGroup={handleAddNestedSubGroup}
          onRemoveSubGroup={handleRemoveSubGroup}
          onMoveSubGroup={handleMoveSubGroup}
          onMoveSelfBlock={handleMoveSelfBlock}
          onMoveOuterGroup={handleMoveOuterGroup}
          onOpenCampaign={() => setIsCampaignOpen(true)}
          onApplyGeneratedRules={handleApplyGeneratedRules}
          onClearPendingPopup={handleClearPendingPopup}
          onClosePreview={() => setPreview(null)}
          onCloseCompare={handleCloseCompare}
        />
      </div>

      {/* ── Save Modal ──────────────────────────────────────────────────── */}
      {isSaveModalOpen && (
        <div
          className={modalStyles["save-modal-overlay"]}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseSaveModal();
          }}
        >
          <form
            className={modalStyles["save-modal-card"]}
            onSubmit={handleSubmitSave}
          >
            <div className={modalStyles["save-modal-title"]}>Save Audience</div>
            <p className={modalStyles["save-modal-subtitle"]}>
              Give your segment a clear and memorable name.
            </p>

            {canUpdateOpenedAudience && (
              <div className={modalStyles["save-modal-mode-group"]}>
                <div className={modalStyles["save-modal-mode-title"]}>
                  Save target
                </div>
                <label className={modalStyles["save-modal-mode-option"]}>
                  <input
                    type="radio"
                    name="save-target"
                    checked={saveSubmissionMode === "update"}
                    onChange={() => handleSaveSubmissionModeChange("update")}
                    disabled={busy || saveDescriptionLoading}
                  />
                  <span>
                    Update current audience ({openedAudienceDisplayName})
                  </span>
                </label>
                <label className={modalStyles["save-modal-mode-option"]}>
                  <input
                    type="radio"
                    name="save-target"
                    checked={saveSubmissionMode === "copy"}
                    onChange={() => handleSaveSubmissionModeChange("copy")}
                    disabled={busy || saveDescriptionLoading}
                  />
                  <span>Save as a new audience</span>
                </label>
              </div>
            )}

            <button
              className={modalStyles["save-modal-ai-button"]}
              onClick={handleGenerateSaveSuggestion}
              disabled={busy || saveDescriptionLoading}
              type="button"
            >
              {saveDescriptionLoading
                ? "\u2726 Generating with AI..."
                : "\u2726 Generate with AI"}
            </button>

            {saveDescriptionLoading && (
              <div className={modalStyles["save-modal-ai-loading"]}>
                <span
                  className={modalStyles["save-modal-ai-loading-dot"]}
                  aria-hidden="true"
                />
                <div>
                  <div className={modalStyles["save-modal-ai-loading-title"]}>
                    {"\u2726 Generating with AI..."}
                  </div>
                  <div className={modalStyles["save-modal-ai-loading-text"]}>
                    Preparing a suggested name and description from current
                    rules.
                  </div>
                </div>
              </div>
            )}

            <label
              className={modalStyles["save-modal-label"]}
              htmlFor="audience-save-name"
            >
              Audience name
            </label>
            <input
              id="audience-save-name"
              className={modalStyles["save-modal-input"]}
              value={saveAudienceName}
              onChange={(e) => handleSaveAudienceNameChange(e.target.value)}
              maxLength={120}
              autoFocus
              placeholder="Example: Women 25-35 - Manchester"
            />

            <label
              className={modalStyles["save-modal-label"]}
              htmlFor="audience-save-description"
            >
              Description
            </label>
            <textarea
              id="audience-save-description"
              className={modalStyles["save-modal-textarea"]}
              value={saveAudienceDescription}
              onChange={(e) =>
                handleSaveAudienceDescriptionChange(e.target.value)
              }
              rows={4}
              maxLength={420}
              placeholder="Example: Audience of women aged 25-35 living in Manchester."
            />

            {saveModalError && (
              <div className={modalStyles["save-modal-error"]}>
                {saveModalError}
              </div>
            )}

            <div className={modalStyles["save-modal-actions"]}>
              <button
                className={`${modalStyles["save-modal-btn"]} ${modalStyles["save-modal-btn-cancel"]}`}
                onClick={handleCloseSaveModal}
                disabled={busy}
                type="button"
              >
                Cancel
              </button>
              <button
                className={`${modalStyles["save-modal-btn"]} ${modalStyles["save-modal-btn-primary"]}`}
                disabled={busy || saveDescriptionLoading}
                type="submit"
              >
                {busy
                  ? saveSubmissionMode === "update"
                    ? "Updating..."
                    : "Saving..."
                  : saveSubmissionMode === "update"
                    ? "Update audience"
                    : "Save audience"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Confirm Modal ───────────────────────────────────────────────── */}
      {confirmModal && (
        <div
          className={modalStyles["save-modal-overlay"]}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseConfirmModal();
          }}
        >
          <div
            className={`${modalStyles["save-modal-card"]} ${modalStyles["confirm-modal-card"]} ${isConfirmDelete ? modalStyles["confirm-modal-danger"] : ""}`}
          >
            <div className={modalStyles["confirm-modal-badge"]}>
              {confirmBadge}
            </div>
            <div className={modalStyles["save-modal-title"]}>
              {confirmTitle}
            </div>
            <p className={modalStyles["save-modal-subtitle"]}>
              {confirmMessage}
            </p>

            <div className={modalStyles["save-modal-actions"]}>
              <button
                className={`${modalStyles["save-modal-btn"]} ${modalStyles["save-modal-btn-cancel"]}`}
                onClick={handleCloseConfirmModal}
                disabled={isConfirmBusy}
                type="button"
              >
                Cancel
              </button>
              <button
                className={`${modalStyles["save-modal-btn"]} ${isConfirmDelete ? modalStyles["confirm-modal-btn-danger"] : modalStyles["save-modal-btn-primary"]}`}
                onClick={handleConfirmAudienceAction}
                disabled={isConfirmBusy}
                type="button"
              >
                {isConfirmBusy ? confirmWorkingLabel : confirmActionLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Email Campaign Modal ─────────────────────────────────────────── */}
      <EmailCampaignModal
        isOpen={isCampaignOpen}
        onClose={() => setIsCampaignOpen(false)}
        savedAudiences={savedAudiences}
        currentRules={builtRules}
        currentAudienceGroup={group}
        currentCount={count}
      />
    </div>
  );
}
