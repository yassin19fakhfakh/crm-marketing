using System.Collections.Generic;
using System.Threading.Tasks;
using CrmMarketing.Application.DTOs;

namespace CrmMarketing.Application.Interfaces
{
    public interface IEmailCampaignService
    {
        Task<EmailCampaignResultDto> SendToUnsavedAudienceAsync(SendToUnsavedAudienceDto request);
        Task<EmailCampaignResultDto> SendToSavedAudienceAsync(SendToSavedAudienceDto request);
        Task<List<EmailCampaignSummaryDto>> GetAllAsync();
        Task<EmailCampaignStatsDto?> GetStatsAsync(int campaignId);
        Task<CountRecipientsResultDto> CountRecipientsAsync(CountRecipientsRequestDto request);
        Task<List<EmailLogSummaryDto>> GetRecipientsAsync(int campaignId);
    }
}
