namespace CrmMarketing.Application.DTOs
{
    public class ContactDetailsDto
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
        public ContactConsentDto? Consent { get; set; }
        public List<ContactVisitDto> Visits { get; set; } = new();
        public List<ContactTransactionDto> Transactions { get; set; } = new();
        public List<ContactBookingDto> Bookings { get; set; } = new();
        public List<ContactSurveyDto> Surveys { get; set; } = new();
        public List<ContactAudienceDto> Audiences { get; set; } = new();
    }

    public class ContactConsentDto
    {
        public int ConsentId { get; set; }
        public bool OptInEmail { get; set; }
        public bool OptInSms { get; set; }
        public DateTime? UnsubscribedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class ContactVisitDto
    {
        public int VisitId { get; set; }
        public DateTime VisitDateTime { get; set; }
        public int? DwellMinutes { get; set; }
        public ContactLocationDto? Location { get; set; }
    }

    public class ContactTransactionDto
    {
        public int TransactionId { get; set; }
        public DateTime TransactionDateTime { get; set; }
        public decimal TotalCost { get; set; }
        public bool IsGiftCard { get; set; }
        public ContactProductDto? Product { get; set; }
    }

    public class ContactBookingDto
    {
        public int BookingId { get; set; }
        public DateTime BookingDateTime { get; set; }
        public DateTime? VisitDateTime { get; set; }
        public int? Covers { get; set; }
        public string? BookingType { get; set; }
        public ContactLocationDto? Location { get; set; }
    }

    public class ContactSurveyDto
    {
        public int SurveyId { get; set; }
        public string Status { get; set; } = string.Empty;
        public DateTime SurveyDateTime { get; set; }
    }

    public class ContactAudienceDto
    {
        public int AudienceId { get; set; }
        public string Name { get; set; } = string.Empty;
        public int ContactCount { get; set; }
        public DateTime? SnapshotDate { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
    }

    public class ContactLocationDto
    {
        public int LocationId { get; set; }
        public string LocationName { get; set; } = string.Empty;
        public string? AddressLine1 { get; set; }
        public string? City { get; set; }
        public string? Country { get; set; }
    }

    public class ContactProductDto
    {
        public int ProductId { get; set; }
        public string ProductName { get; set; } = string.Empty;
        public decimal? UnitPrice { get; set; }
        public string? ProductImageUrl { get; set; }
    }
}
