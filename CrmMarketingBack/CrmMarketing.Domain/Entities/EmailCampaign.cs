using System;
using System.Collections.Generic;

namespace CrmMarketing.Domain.Entities
{
    public class EmailCampaign
    {
        public int EmailCampaignId { get; set; }
        public string Subject { get; set; } = string.Empty;
        public string FromName { get; set; } = string.Empty;
        public string FromEmail { get; set; } = string.Empty;
        public string HtmlContent { get; set; } = string.Empty;
        public string PreHeader { get; set; } = string.Empty;
        public bool FilterByOptIn { get; set; } = false;
        public string? AudienceName { get; set; }

        // ── NOUVEAU ──────────────────────────────────────────────────────
        public string? Description { get; set; }     // description libre
        public int? SourceDraftId { get; set; }      // brouillon source si envoyé depuis un draft
        // ─────────────────────────────────────────────────────────────────

        public DateTime CreatedAt { get; set; }
        public string Status { get; set; } = "Pending";
        public int TotalRecipients { get; set; }
        public int SentCount { get; set; }
        public int FailedCount { get; set; }
        public int? AudienceId { get; set; }
        public string? AudienceMode { get; set; }

        // Navigation
        public ICollection<EmailLog> EmailLogs { get; set; } = new List<EmailLog>();
    }
}
