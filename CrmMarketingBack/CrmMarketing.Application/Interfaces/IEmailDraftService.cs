using System.Collections.Generic;
using System.Threading.Tasks;
using CrmMarketing.Application.DTOs;

namespace CrmMarketing.Application.Interfaces
{
    public interface IEmailDraftService
    {
        Task<DraftDetailDto> CreateAsync(SaveDraftDto request);
        Task<DraftDetailDto?> UpdateAsync(int draftId, SaveDraftDto request);
        Task<List<DraftSummaryDto>> GetAllAsync();
        Task<DraftDetailDto?> GetByIdAsync(int draftId);
        Task<bool> DeleteAsync(int draftId);
        Task<DraftDetailDto?> DuplicateAsync(int draftId);

        // NOUVEAU : historique complet d'un brouillon
        Task<List<DraftHistoryEventDto>> GetHistoryAsync(int draftId);
    }
}
