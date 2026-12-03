using System;
using System.Collections.Generic;

namespace CrmMarketing.Application.DTOs
{
    // ── Request : Sauvegarder / Modifier un brouillon ─────────────────────

    public class SaveDraftDto
    {
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }          // NOUVEAU
        public string Subject { get; set; } = string.Empty;
        public string FromName { get; set; } = string.Empty;
        public string FromEmail { get; set; } = string.Empty;
        public string PreHeader { get; set; } = string.Empty;
        public string HtmlContent { get; set; } = string.Empty;
        public string DocumentStateJson { get; set; } = string.Empty;
        public int? AudienceId { get; set; }
        public string? AudienceMode { get; set; }
        public bool FilterByOptIn { get; set; } = false;
    }

    // ── Response : Résumé dans la liste ──────────────────────────────────

    public class DraftSummaryDto
    {
        public int EmailDraftId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }          // NOUVEAU
        public string Subject { get; set; } = string.Empty;
        public string FromName { get; set; } = string.Empty;
        public string FromEmail { get; set; } = string.Empty;
        public int? AudienceId { get; set; }
        public string? AudienceMode { get; set; }
        public bool FilterByOptIn { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    // ── Response : Détail complet pour recharger dans le builder ─────────

    public class DraftDetailDto
    {
        public int EmailDraftId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }          // NOUVEAU
        public string Subject { get; set; } = string.Empty;
        public string FromName { get; set; } = string.Empty;
        public string FromEmail { get; set; } = string.Empty;
        public string PreHeader { get; set; } = string.Empty;
        public string HtmlContent { get; set; } = string.Empty;
        public string DocumentStateJson { get; set; } = string.Empty;
        public int? AudienceId { get; set; }
        public string? AudienceMode { get; set; }
        public bool FilterByOptIn { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    // ── NOUVEAU : Événement d'historique d'un brouillon ──────────────────

    public class DraftHistoryEventDto
    {
        public int DraftHistoryEventId { get; set; }
        public string EventType { get; set; } = string.Empty;  // Created/Modified/Duplicated/SentToAudience
        public DateTime EventDate { get; set; }
        public string? Description { get; set; }

        // Champs envoi (SentToAudience uniquement)
        public string? AudienceName { get; set; }
        public string? AudienceMode { get; set; }
        public int? TotalRecipients { get; set; }
        public int? SentCount { get; set; }
        public int? FailedCount { get; set; }
        public int? CampaignId { get; set; }
    }
}
