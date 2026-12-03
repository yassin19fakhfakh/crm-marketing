namespace CrmMarketing.Application.DTOs
{
    public class AudienceContactsDto
    {
        public string Mode { get; set; } = string.Empty;
        public int AudienceId { get; set; }
        public string AudienceName { get; set; } = string.Empty;
        public int ContactCount { get; set; }
        public int? SnapshotCount { get; set; }
        public int? Difference { get; set; }
        public DateTime? SnapshotDate { get; set; }
        public List<int> ContactIds { get; set; } = new();
        public List<ContactPreviewDto> Contacts { get; set; } = new();
        public string Message { get; set; } = string.Empty;
    }
}
