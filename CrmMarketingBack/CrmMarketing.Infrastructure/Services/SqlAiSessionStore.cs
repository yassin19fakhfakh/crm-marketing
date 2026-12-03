using CrmMarketing.Application.Interfaces;
using CrmMarketing.Domain.Entities;
using CrmMarketing.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace CrmMarketing.Infrastructure.Services;

public class SqlAiSessionStore : IAiSessionStore
{
    private readonly CrmDbContext _db;

    public SqlAiSessionStore(CrmDbContext db) => _db = db;

    public async Task<AiSessionData?> GetAsync(string sessionId)
    {
        if (string.IsNullOrWhiteSpace(sessionId)) return null;

        var entity = await _db.AiSessions
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.SessionId == sessionId);

        if (entity is null) return null;

        return new AiSessionData
        {
            SessionId = entity.SessionId,
            Prompt = entity.Prompt,
            PartialBuilderJson = entity.PartialBuilderJson,
            HistoryJson = entity.HistoryJson,
            UpdatedAtUtc = entity.UpdatedAtUtc
        };
    }

    public async Task SaveAsync(string sessionId, AiSessionData session)
    {
        if (string.IsNullOrWhiteSpace(sessionId)) return;

        var existing = await _db.AiSessions
            .FirstOrDefaultAsync(s => s.SessionId == sessionId);

        if (existing is null)
        {
            _db.AiSessions.Add(new AiSession
            {
                SessionId = sessionId,
                Prompt = session.Prompt,
                PartialBuilderJson = session.PartialBuilderJson,
                HistoryJson = session.HistoryJson,
                UpdatedAtUtc = session.UpdatedAtUtc
            });
        }
        else
        {
            existing.Prompt = session.Prompt;
            existing.PartialBuilderJson = session.PartialBuilderJson;
            existing.HistoryJson = session.HistoryJson;
            existing.UpdatedAtUtc = session.UpdatedAtUtc;
        }

        await _db.SaveChangesAsync();
    }

    public async Task DeleteAsync(string sessionId)
    {
        if (string.IsNullOrWhiteSpace(sessionId)) return;

        var entity = await _db.AiSessions
            .FirstOrDefaultAsync(s => s.SessionId == sessionId);

        if (entity is not null)
        {
            _db.AiSessions.Remove(entity);
            await _db.SaveChangesAsync();
        }
    }

    public async Task CleanupExpiredAsync(TimeSpan maxAge)
    {
        var cutoff = DateTimeOffset.UtcNow - maxAge;
        var expired = await _db.AiSessions
            .Where(s => s.UpdatedAtUtc < cutoff)
            .ToListAsync();

        if (expired.Count > 0)
        {
            _db.AiSessions.RemoveRange(expired);
            await _db.SaveChangesAsync();
        }
    }
}
