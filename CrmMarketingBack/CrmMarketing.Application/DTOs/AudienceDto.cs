namespace CrmMarketing.Application.DTOs
{
    public class AudienceEstimateDto
    {
        public int Count { get; set; }
    }

    public class AudiencePreviewDto
    {
        public int TotalCount { get; set; }
        public int ReturnedCount { get; set; }
        public List<ContactPreviewDto> Contacts { get; set; } = new();
    }

    public class AudienceIdsDto
    {
        public int TotalCount { get; set; }
        public int Page { get; set; }
        public int PageSize { get; set; }
        public List<int> ContactIds { get; set; } = new();
    }

    public class SaveAudienceRequestDto
    {
        public string Name { get; set; } = string.Empty;
        public SelectionRuleDto Rules { get; set; } = new();
        public string Mode { get; set; } = "snapshot";
        // ✅ Nouveaux
        public string? Description { get; set; }
        public List<string>? Tags { get; set; }
    }

    public class SavedAudienceDto
    {
        public int AudienceId { get; set; }
        public string Name { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        public DateTime? SnapshotDate { get; set; }
        public int ContactCount { get; set; }
        public int MemberCount { get; set; }
        public string Mode { get; set; } = "snapshot";
        public SelectionRuleDto? Rules { get; set; }
        // ✅ Nouveaux
        public string? Description { get; set; }
        public List<string>? Tags { get; set; }
    }
}
