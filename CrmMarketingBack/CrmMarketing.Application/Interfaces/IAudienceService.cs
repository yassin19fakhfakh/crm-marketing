using CrmMarketing.Application.DTOs;

namespace CrmMarketing.Application.Interfaces
{
    public interface IAudienceService
    {
        // ═════════════════════════════════════════════════════════════════════
        // EVALUATION — Calculate without saving
        // ═════════════════════════════════════════════════════════════════════

        /// <summary>
        /// Estimate contact count for given rules (no save)
        /// </summary>
        Task<AudienceEstimateDto> EstimateAsync(SelectionRuleDto rules);

        /// <summary>
        /// Get preview of contacts matching rules (no save)
        /// </summary>
        Task<AudiencePreviewDto> PreviewAsync(SelectionRuleDto rules);

        /// <summary>
        /// Get paginated contact IDs (no save)
        /// </summary>
        Task<AudienceIdsDto> GetIdsAsync(SelectionRuleDto rules, int page = 1, int pageSize = 500);

        // ═════════════════════════════════════════════════════════════════════
        // CRUD — Audience management
        // ═════════════════════════════════════════════════════════════════════

        /// <summary>
        /// Save audience with INITIAL SNAPSHOT
        /// ✅ CHANGEMENT : Toujours stocke snapshot à la création
        /// </summary>
        Task<SavedAudienceDto> SaveAsync(SaveAudienceRequestDto request);

        /// <summary>
        /// Update an existing audience and refresh its snapshot
        /// </summary>
        Task<SavedAudienceDto?> UpdateAsync(int audienceId, SaveAudienceRequestDto request);

        /// <summary>
        /// List all saved audiences
        /// </summary>
        Task<List<SavedAudienceDto>> ListAsync();

        /// <summary>
        /// Get audience by ID
        /// </summary>
        Task<SavedAudienceDto?> GetByIdAsync(int audienceId);

        /// <summary>
        /// Delete audience
        /// </summary>
        Task<bool> DeleteAsync(int audienceId);

        // ═════════════════════════════════════════════════════════════════════
        // SNAPSHOT vs DYNAMIC — New methods
        // ✅ NOUVEAU
        // ═════════════════════════════════════════════════════════════════════

        /// <summary>
        /// Get contacts in SNAPSHOT (frozen) or DYNAMIC (current) mode
        /// </summary>
        Task<AudienceContactsDto?> GetContactsAsync(int audienceId, string mode);

        /// <summary>
        /// Recalculate and update snapshot
        /// </summary>
        Task<FreezeSnapshotResultDto?> FreezeSnapshotAsync(int audienceId);

        /// <summary>
        /// Compare snapshot vs dynamic contacts
        /// </summary>
        Task<CompareResultDto?> CompareAsync(int audienceId);
    }
}
