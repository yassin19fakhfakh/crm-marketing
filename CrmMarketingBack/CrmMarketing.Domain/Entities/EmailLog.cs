using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Domain.Entities
{
    public class EmailLog
    {
        public int EmailLogId { get; set; }
        public int ContactId { get; set; }

        // ✅ NOUVEAU — lien vers la campagne
        public int EmailCampaignId { get; set; }

        // ✅ NOUVEAU — adresse email exacte utilisée
        public string ToEmail { get; set; } = string.Empty;

        // ✅ NOUVEAU — Sent / Failed
        public string Status { get; set; } = "Sent";

        public DateTime SentAt { get; set; }
        public DateTime? OpenedAt { get; set; }
        public DateTime? ClickedAt { get; set; }
        public string? Subject { get; set; }

        // Navigation
        public Contact Contact { get; set; } = null!;
        public EmailCampaign Campaign { get; set; } = null!; // ✅ NOUVEAU
    }
}