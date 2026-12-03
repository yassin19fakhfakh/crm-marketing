using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Domain.Entities
{
    public class SmsLog
    {
        public int SmsLogId { get; set; }
        public int ContactId { get; set; }
        public DateTime SentAt { get; set; }

        // "Delivered" | "NotDelivered" | "Unknown"
        public string Status { get; set; } = "Unknown";

        public DateTime? DeliveredAt { get; set; } // NULL si pas livré

        // Navigation
        public Contact Contact { get; set; } = null!;
    }
}
