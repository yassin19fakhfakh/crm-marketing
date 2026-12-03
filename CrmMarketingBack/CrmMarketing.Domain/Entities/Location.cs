using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Domain.Entities
{
    public class Location
    {
        public int LocationId { get; set; }
        public string LocationName { get; set; } = string.Empty;
        public string? AddressLine1 { get; set; }
        public string? City { get; set; }
        public string? Country { get; set; }

        // Navigation
        public ICollection<Visit> Visits { get; set; } = new List<Visit>();
        public ICollection<Booking> Bookings { get; set; } = new List<Booking>();
    }
}