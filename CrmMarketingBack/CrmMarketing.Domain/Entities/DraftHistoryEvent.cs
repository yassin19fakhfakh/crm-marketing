using System;

namespace CrmMarketing.Domain.Entities
{
    /// <summary>
    /// Enregistre chaque événement lié à un brouillon :
    /// Created / Modified / Duplicated / SentToAudience
    /// </summary>
    public class DraftHistoryEvent
    {
        public int DraftHistoryEventId { get; set; }

        // Lien vers le brouillon parent
        public int EmailDraftId { get; set; }

        // Type : "Created" | "Modified" | "Duplicated" | "SentToAudience"
        public string EventType { get; set; } = string.Empty;

        // Date de l'événement
        public DateTime EventDate { get; set; }

        // Description textuelle optionnelle (ex: "Sujet mis à jour")
        public string? Description { get; set; }

        // ── Champs spécifiques à SentToAudience ──────────────────────────
        public string? AudienceName { get; set; }
        public string? AudienceMode { get; set; }     // snapshot/dynamic/both
        public int? TotalRecipients { get; set; }
        public int? SentCount { get; set; }
        public int? FailedCount { get; set; }
        public int? CampaignId { get; set; }          // lien vers EmailCampaign
        // ─────────────────────────────────────────────────────────────────

        // Navigation
        public EmailDraft Draft { get; set; } = null!;
    }
}
