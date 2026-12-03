using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Domain.Entities
{
    public class Visit
    {
        public int VisitId { get; set; }
        public int ContactId { get; set; }
        public int? LocationId { get; set; }
        public DateTime VisitDateTime { get; set; }
        public int? DwellMinutes { get; set; }

        // Navigation
        public Contact Contact { get; set; } = null!;
        public Location? Location { get; set; }
    }
}