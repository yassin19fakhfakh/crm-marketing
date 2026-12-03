using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Domain.Entities
{
    public class Consent
    {
        public int ConsentId { get; set; }
        public int ContactId { get; set; }
        public bool OptInEmail { get; set; }
        public bool OptInSms { get; set; }
        public bool OptInMail { get; set; }
        public bool OptInPhone { get; set; }
        public DateTime? UnsubscribedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        // Navigation
        public Contact Contact { get; set; } = null!;
    }
}