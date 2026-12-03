using System;
using System.Collections.Generic;

namespace CrmMarketing.Application.DTOs
{
    // ── Requests ──────────────────────────────────────────────────────────

    public class SendToUnsavedAudienceDto
    {
        public string Subject { get; set; } = string.Empty;
        public string FromName { get; set; } = string.Empty;
        public string FromEmail { get; set; } = string.Empty;
        public string HtmlContent { get; set; } = string.Empty;
        public string PreHeader { get; set; } = string.Empty;
        public string? Description { get; set; }        // NOUVEAU
        public SelectionRuleDto Rules { get; set; } = new();
        public bool FilterByOptIn { get; set; } = true;
        public int? SourceDraftId { get; set; }         // NOUVEAU : brouillon source
    }

    public class SendToSavedAudienceDto
    {
        public string Subject { get; set; } = string.Empty;
        public string FromName { get; set; } = string.Empty;
        public string FromEmail { get; set; } = string.Empty;
        public string HtmlContent { get; set; } = string.Empty;
        public string PreHeader { get; set; } = string.Empty;
        public string? Description { get; set; }        // NOUVEAU
        public int AudienceId { get; set; }
        public string Mode { get; set; } = "snapshot";
        public bool FilterByOptIn { get; set; } = true;
        public int? SourceDraftId { get; set; }         // NOUVEAU : brouillon source
    }

    // ── Comptage avant envoi ──────────────────────────────────────────────

    public class CountRecipientsRequestDto
    {
        public SelectionRuleDto? Rules { get; set; }
        public int? AudienceId { get; set; }
        public string Mode { get; set; } = "snapshot";
        public bool FilterByOptIn { get; set; } = true;
    }

    public class CountRecipientsResultDto
    {
        public int TotalCount { get; set; }
        public int OptInCount { get; set; }
    }

    // ── Responses ─────────────────────────────────────────────────────────

    public class EmailCampaignResultDto
    {
        public int CampaignId { get; set; }
        public string Status { get; set; } = string.Empty;
        public int TotalRecipients { get; set; }
        public int SentCount { get; set; }
        public int FailedCount { get; set; }
        public int SkippedCount { get; set; }
        public DateTime CreatedAt { get; set; }
        public string Message { get; set; } = string.Empty;
    }

    public class EmailCampaignSummaryDto
    {
        public int EmailCampaignId { get; set; }
        public string Subject { get; set; } = string.Empty;
        public string? Description { get; set; }        // NOUVEAU
        public string FromName { get; set; } = string.Empty;
        public string FromEmail { get; set; } = string.Empty;
        public string PreHeader { get; set; } = string.Empty;
        public bool FilterByOptIn { get; set; }
        public string Status { get; set; } = string.Empty;
        public int TotalRecipients { get; set; }
        public int SentCount { get; set; }
        public int FailedCount { get; set; }
        public DateTime CreatedAt { get; set; }
        public int? AudienceId { get; set; }
        public string? AudienceMode { get; set; }
        public string? AudienceName { get; set; }
        public int? SourceDraftId { get; set; }         // NOUVEAU
    }

    public class EmailCampaignStatsDto
    {
        public int EmailCampaignId { get; set; }
        public string Subject { get; set; } = string.Empty;
        public string? Description { get; set; }        // NOUVEAU
        public string? AudienceName { get; set; }
        public int TotalRecipients { get; set; }
        public int SentCount { get; set; }
        public int FailedCount { get; set; }
        public int OpenedCount { get; set; }
        public int ClickedCount { get; set; }
        public double OpenRate { get; set; }
        public double ClickRate { get; set; }
    }

    // ── Destinataires d'une campagne ──────────────────────────────────────

    public class EmailLogSummaryDto
    {
        public int EmailLogId { get; set; }
        public int ContactId { get; set; }
        public string ContactFirstName { get; set; } = string.Empty;
        public string ContactLastName { get; set; } = string.Empty;
        public string ToEmail { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public DateTime SentAt { get; set; }
        public DateTime? OpenedAt { get; set; }
        public DateTime? ClickedAt { get; set; }
    }
}
