namespace CrmMarketing.Application.Interfaces;

public interface IAiSessionStore
{
    Task<AiSessionData?> GetAsync(string sessionId);
    Task SaveAsync(string sessionId, AiSessionData session);
    Task DeleteAsync(string sessionId);
    Task CleanupExpiredAsync(TimeSpan maxAge);
}

public class AiSessionData
{
    public string SessionId { get; set; } = "";
    public string Prompt { get; set; } = "";
    public string? PartialBuilderJson { get; set; }
    public string HistoryJson { get; set; } = "[]";
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
}
