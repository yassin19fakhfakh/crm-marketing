using System;
using System.Collections.Generic;

namespace CrmMarketing.Domain.Entities
{
    public class EmailDraft
    {
        public int EmailDraftId { get; set; }
        public string Name { get; set; } = string.Empty;

        // ── NOUVEAU ──────────────────────────────────────────────────────
        public string? Description { get; set; }     // description libre
        // ─────────────────────────────────────────────────────────────────

        public string Subject { get; set; } = string.Empty;
        public string FromName { get; set; } = string.Empty;
        public string FromEmail { get; set; } = string.Empty;
        public string PreHeader { get; set; } = string.Empty;
        public string HtmlContent { get; set; } = string.Empty;
        public string DocumentStateJson { get; set; } = string.Empty;
        public int? AudienceId { get; set; }
        public string? AudienceMode { get; set; }
        public bool FilterByOptIn { get; set; } = false;
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        // Navigation — historique des événements liés à ce brouillon
        public ICollection<DraftHistoryEvent> HistoryEvents { get; set; } = new List<DraftHistoryEvent>();
    }
}
