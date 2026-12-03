namespace CrmMarketing.Domain.Entities;

public class AiSession
{
    public string SessionId { get; set; } = "";
    public string Prompt { get; set; } = "";
    public string? PartialBuilderJson { get; set; }
    public string HistoryJson { get; set; } = "[]";
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;

}
