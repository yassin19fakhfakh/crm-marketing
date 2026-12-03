using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using System.Transactions;



namespace CrmMarketing.Domain.Entities
{
    public class Contact
    {
        public int ContactId { get; set; }
        public string? FirstName { get; set; }
        public string? LastName { get; set; }
        public string? Email { get; set; }
        public string? Mobile { get; set; }
        public string? Gender { get; set; }
        public DateTime? BirthDate { get; set; }
        public string? AddressLine1 { get; set; }
        public string? City { get; set; }
        public string? Country { get; set; }
        public DateTime CreatedAt { get; set; }
        public int? FavouriteLocationId { get; set; }
        public int? PreferredLocationId { get; set; }
        /// <summary>
        /// NULL = contact actif (pas de restriction RGPD).
        /// Valeurs possibles : "CustomerErasure" | "StopProcessing" | "ManualErasure" | "DataRetention"
        /// Ce champ est le verrou central du principe RGPD : tout contact avec une valeur non-NULL
        /// est automatiquement exclu de toutes les audiences marketing.
        /// </summary>
        public string? GdprStatus { get; set; }

        // Navigation
        public Consent? Consent { get; set; }
        public ICollection<Visit> Visits { get; set; } = new List<Visit>();
        public ICollection<Transaction> Transactions { get; set; } = new List<Transaction>();
        public ICollection<Booking> Bookings  { get; set; } = new List<Booking>();
        public ICollection<AudienceMember> AudienceMembers { get; set; } = new List<AudienceMember>();
        public ICollection<Survey> Surveys { get; set; } = new List<Survey>();
        public ICollection<EmailLog> EmailLogs { get; set; } = new List<EmailLog>();
        public ICollection<SmsLog> SmsLogs { get; set; } = new List<SmsLog>();

    }
}
