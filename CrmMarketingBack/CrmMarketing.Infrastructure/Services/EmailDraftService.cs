using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using CrmMarketing.Application.DTOs;
using CrmMarketing.Application.Interfaces;
using CrmMarketing.Domain.Entities;
using CrmMarketing.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace CrmMarketing.Infrastructure.Services
{
    public class EmailDraftService : IEmailDraftService
    {
        private readonly CrmDbContext _db;

        public EmailDraftService(CrmDbContext db)
        {
            _db = db;
        }

        // ── Créer un nouveau brouillon ────────────────────────────────────
        public async Task<DraftDetailDto> CreateAsync(SaveDraftDto request)
        {
            var now = DateTime.UtcNow;

            var draft = new EmailDraft
            {
                Name = Clean(request.Name),
                Description = request.Description?.Trim(),
                Subject = Clean(request.Subject),
                FromName = Clean(request.FromName),
                FromEmail = Clean(request.FromEmail),
                PreHeader = Clean(request.PreHeader),
                HtmlContent = request.HtmlContent ?? string.Empty,
                DocumentStateJson = request.DocumentStateJson ?? string.Empty,
                AudienceId = request.AudienceId,
                AudienceMode = request.AudienceMode?.Trim(),
                FilterByOptIn = request.FilterByOptIn,
                CreatedAt = now,
                UpdatedAt = now
            };

            _db.EmailDrafts.Add(draft);
            await _db.SaveChangesAsync();

            // ── Événement historique : Created ────────────────────────────
            _db.DraftHistoryEvents.Add(new DraftHistoryEvent
            {
                EmailDraftId = draft.EmailDraftId,
                EventType = "Created",
                EventDate = now,
                Description = $"Brouillon « {draft.Name} » créé"
            });
            await _db.SaveChangesAsync();

            return ToDetail(draft);
        }

        // ── Modifier un brouillon existant ────────────────────────────────
        public async Task<DraftDetailDto?> UpdateAsync(int draftId, SaveDraftDto request)
        {
            var draft = await _db.EmailDrafts.FindAsync(draftId);
            if (draft == null) return null;

            // Détecter ce qui a changé pour la description de l'événement
            var changes = new List<string>();
            if (draft.Subject != Clean(request.Subject)) changes.Add("sujet");
            if (draft.Name != Clean(request.Name)) changes.Add("nom");
            if ((draft.Description ?? "") != (request.Description?.Trim() ?? "")) changes.Add("description");
            if (draft.FromName != Clean(request.FromName)) changes.Add("expéditeur");
            if (draft.AudienceId != request.AudienceId) changes.Add("audience");
            if (draft.FilterByOptIn != request.FilterByOptIn) changes.Add("filtre opt-in");

            draft.Name = Clean(request.Name);
            draft.Description = request.Description?.Trim();
            draft.Subject = Clean(request.Subject);
            draft.FromName = Clean(request.FromName);
            draft.FromEmail = Clean(request.FromEmail);
            draft.PreHeader = Clean(request.PreHeader);
            draft.HtmlContent = request.HtmlContent ?? string.Empty;
            draft.DocumentStateJson = request.DocumentStateJson ?? string.Empty;
            draft.AudienceId = request.AudienceId;
            draft.AudienceMode = request.AudienceMode?.Trim();
            draft.FilterByOptIn = request.FilterByOptIn;
            draft.UpdatedAt = DateTime.UtcNow;

            // ── Événement historique : Modified ───────────────────────────
            var changeDesc = changes.Count > 0
                ? $"Modifié : {string.Join(", ", changes)}"
                : "Contenu mis à jour";

            _db.DraftHistoryEvents.Add(new DraftHistoryEvent
            {
                EmailDraftId = draftId,
                EventType = "Modified",
                EventDate = draft.UpdatedAt,
                Description = changeDesc
            });

            await _db.SaveChangesAsync();

            return ToDetail(draft);
        }

        // ── Lister tous les brouillons (résumé) ───────────────────────────
        public async Task<List<DraftSummaryDto>> GetAllAsync()
        {
            return await _db.EmailDrafts
                .AsNoTracking()
                .OrderByDescending(d => d.UpdatedAt)
                .Select(d => new DraftSummaryDto
                {
                    EmailDraftId = d.EmailDraftId,
                    Name = d.Name,
                    Description = d.Description,
                    Subject = d.Subject,
                    FromName = d.FromName,
                    FromEmail = d.FromEmail,
                    AudienceId = d.AudienceId,
                    AudienceMode = d.AudienceMode,
                    FilterByOptIn = d.FilterByOptIn,
                    CreatedAt = d.CreatedAt,
                    UpdatedAt = d.UpdatedAt
                })
                .ToListAsync();
        }

        // ── Charger un brouillon complet ──────────────────────────────────
        public async Task<DraftDetailDto?> GetByIdAsync(int draftId)
        {
            var draft = await _db.EmailDrafts
                .AsNoTracking()
                .FirstOrDefaultAsync(d => d.EmailDraftId == draftId);

            return draft == null ? null : ToDetail(draft);
        }

        // ── Supprimer un brouillon ────────────────────────────────────────
        public async Task<bool> DeleteAsync(int draftId)
        {
            var draft = await _db.EmailDrafts.FindAsync(draftId);
            if (draft == null) return false;

            // Les DraftHistoryEvents seront supprimés en cascade (FK Cascade)
            _db.EmailDrafts.Remove(draft);
            await _db.SaveChangesAsync();
            return true;
        }

        // ── Dupliquer un brouillon ────────────────────────────────────────
        public async Task<DraftDetailDto?> DuplicateAsync(int draftId)
        {
            var original = await _db.EmailDrafts
                .AsNoTracking()
                .FirstOrDefaultAsync(d => d.EmailDraftId == draftId);

            if (original == null) return null;

            var now = DateTime.UtcNow;

            var copy = new EmailDraft
            {
                Name = $"Copie de {original.Name}",
                Description = original.Description,
                Subject = original.Subject,
                FromName = original.FromName,
                FromEmail = original.FromEmail,
                PreHeader = original.PreHeader,
                HtmlContent = original.HtmlContent,
                DocumentStateJson = original.DocumentStateJson,
                AudienceId = original.AudienceId,
                AudienceMode = original.AudienceMode,
                FilterByOptIn = original.FilterByOptIn,
                CreatedAt = now,
                UpdatedAt = now
            };

            _db.EmailDrafts.Add(copy);
            await _db.SaveChangesAsync();

            // ── Événement historique : Created (pour la copie) ────────────
            _db.DraftHistoryEvents.Add(new DraftHistoryEvent
            {
                EmailDraftId = copy.EmailDraftId,
                EventType = "Duplicated",
                EventDate = now,
                Description = $"Dupliqué depuis « {original.Name} »"
            });
            await _db.SaveChangesAsync();

            return ToDetail(copy);
        }

        // ── NOUVEAU : Historique d'un brouillon ───────────────────────────
        public async Task<List<DraftHistoryEventDto>> GetHistoryAsync(int draftId)
        {
            return await _db.DraftHistoryEvents
                .AsNoTracking()
                .Where(e => e.EmailDraftId == draftId)
                .OrderByDescending(e => e.EventDate)
                .Select(e => new DraftHistoryEventDto
                {
                    DraftHistoryEventId = e.DraftHistoryEventId,
                    EventType = e.EventType,
                    EventDate = e.EventDate,
                    Description = e.Description,
                    AudienceName = e.AudienceName,
                    AudienceMode = e.AudienceMode,
                    TotalRecipients = e.TotalRecipients,
                    SentCount = e.SentCount,
                    FailedCount = e.FailedCount,
                    CampaignId = e.CampaignId
                })
                .ToListAsync();
        }

        // ── Helpers ───────────────────────────────────────────────────────
        private static string Clean(string? value) => value?.Trim() ?? string.Empty;

        private static DraftDetailDto ToDetail(EmailDraft d) => new()
        {
            EmailDraftId = d.EmailDraftId,
            Name = d.Name,
            Description = d.Description,
            Subject = d.Subject,
            FromName = d.FromName,
            FromEmail = d.FromEmail,
            PreHeader = d.PreHeader,
            HtmlContent = d.HtmlContent,
            DocumentStateJson = d.DocumentStateJson,
            AudienceId = d.AudienceId,
            AudienceMode = d.AudienceMode,
            FilterByOptIn = d.FilterByOptIn,
            CreatedAt = d.CreatedAt,
            UpdatedAt = d.UpdatedAt
        };
    }
}
