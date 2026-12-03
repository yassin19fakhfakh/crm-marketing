using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Domain.Entities
{
    public class Booking
    {
        public int BookingId { get; set; }
        public int ContactId { get; set; }
        public DateTime BookingDateTime { get; set; }
        public DateTime? VisitDateTime { get; set; }
        public int? LocationId { get; set; }
        public int? Covers { get; set; }
        public string? BookingType { get; set; }

        // Navigation
        public Contact Contact { get; set; } = null!;
        public Location? Location { get; set; }
    }
}