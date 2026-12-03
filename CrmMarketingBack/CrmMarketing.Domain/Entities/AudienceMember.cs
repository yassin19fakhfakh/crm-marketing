using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Domain.Entities
{
    public class AudienceMember
    {
        public int AudienceId { get; set; }
        public int ContactId { get; set; }

        // Navigation
        public Audience Audience { get; set; } = null!;
        public Contact Contact { get; set; } = null!;
    }
}