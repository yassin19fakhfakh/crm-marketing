using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using CrmMarketing.Application.DTOs;
using CrmMarketing.Application.Interfaces;
using CrmMarketing.Domain.Entities;
using CrmMarketing.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace CrmMarketing.Infrastructure.Services
{
    public class EmailCampaignService : IEmailCampaignService
    {
        private readonly CrmDbContext _db;
        private readonly IEmailProvider _emailProvider;
        private readonly IAudienceEvaluator _evaluator;

        private static readonly JsonSerializerOptions JsonOptions = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };

        public EmailCampaignService(
            CrmDbContext db,
            IEmailProvider emailProvider,
            IAudienceEvaluator evaluator)
        {
            _db = db;
            _emailProvider = emailProvider;
            _evaluator = evaluator;
        }

        // ═══════════════════════════════════════════════════════════════
        // Audience NON sauvegardée
        // ═══════════════════════════════════════════════════════════════
        public async Task<EmailCampaignResultDto> SendToUnsavedAudienceAsync(
            SendToUnsavedAudienceDto request)
        {
            var contactIds = (await _evaluator.GetContactIdsAsync(request.Rules))
                .Distinct()
                .ToList();

            var recipients = await ResolveRecipientsAsync(contactIds, request.FilterByOptIn);

            var campaign = new EmailCampaign
            {
                Subject = request.Subject,
                FromName = request.FromName,
                FromEmail = request.FromEmail,
                HtmlContent = request.HtmlContent,
                PreHeader = request.PreHeader ?? string.Empty,
                FilterByOptIn = request.FilterByOptIn,
                AudienceName = "Audience courante",
                Description = request.Description?.Trim(),      // NOUVEAU
                SourceDraftId = request.SourceDraftId,          // NOUVEAU
                CreatedAt = DateTime.UtcNow,
                Status = "Sending",
                TotalRecipients = recipients.Count,
                AudienceId = null,
                AudienceMode = null
            };

            _db.EmailCampaigns.Add(campaign);
            await _db.SaveChangesAsync();

            var result = await ExecuteSendingAsync(campaign, recipients, contactIds.Count);

            // ── Écrire l'événement historique dans le brouillon source ─────
            await WriteHistoryEventIfDraftAsync(
                sourceDraftId: request.SourceDraftId,
                campaignId: campaign.EmailCampaignId,
                audienceName: "Audience courante",
                audienceMode: null,
                totalRecipients: campaign.TotalRecipients,
                sentCount: campaign.SentCount,
                failedCount: campaign.FailedCount);

            return result;
        }

        // ═══════════════════════════════════════════════════════════════
        // Audience SAUVEGARDÉE (snapshot / dynamic / both)
        // ═══════════════════════════════════════════════════════════════
        public async Task<EmailCampaignResultDto> SendToSavedAudienceAsync(
            SendToSavedAudienceDto request)
        {
            var audience = await _db.Audiences
                .AsNoTracking()
                .FirstOrDefaultAsync(a => a.AudienceId == request.AudienceId);

            if (audience == null)
                throw new ArgumentException($"Audience {request.AudienceId} introuvable.");

            var contactIds = await ResolveContactIdsByModeAsync(audience, request.Mode);
            var recipients = await ResolveRecipientsAsync(contactIds, request.FilterByOptIn);

            var campaign = new EmailCampaign
            {
                Subject = request.Subject,
                FromName = request.FromName,
                FromEmail = request.FromEmail,
                HtmlContent = request.HtmlContent,
                PreHeader = request.PreHeader ?? string.Empty,
                FilterByOptIn = request.FilterByOptIn,
                AudienceName = audience.Name,
                Description = request.Description?.Trim(),      // NOUVEAU
                SourceDraftId = request.SourceDraftId,          // NOUVEAU
                CreatedAt = DateTime.UtcNow,
                Status = "Sending",
                TotalRecipients = recipients.Count,
                AudienceId = request.AudienceId,
                AudienceMode = request.Mode
            };

            _db.EmailCampaigns.Add(campaign);
            await _db.SaveChangesAsync();

            var result = await ExecuteSendingAsync(campaign, recipients, contactIds.Count);

            // ── Écrire l'événement historique dans le brouillon source ─────
            await WriteHistoryEventIfDraftAsync(
                sourceDraftId: request.SourceDraftId,
                campaignId: campaign.EmailCampaignId,
                audienceName: audience.Name,
                audienceMode: request.Mode,
                totalRecipients: campaign.TotalRecipients,
                sentCount: campaign.SentCount,
                failedCount: campaign.FailedCount);

            return result;
        }

        // ═══════════════════════════════════════════════════════════════
        // Compter les destinataires sans envoyer
        // ═══════════════════════════════════════════════════════════════
        public async Task<CountRecipientsResultDto> CountRecipientsAsync(
            CountRecipientsRequestDto request)
        {
            List<int> contactIds;

            if (request.AudienceId.HasValue && request.AudienceId.Value > 0)
            {
                var audience = await _db.Audiences
                    .AsNoTracking()
                    .FirstOrDefaultAsync(a => a.AudienceId == request.AudienceId.Value);

                if (audience == null)
                    return new CountRecipientsResultDto { TotalCount = 0, OptInCount = 0 };

                contactIds = await ResolveContactIdsByModeAsync(audience, request.Mode);
            }
            else if (request.Rules != null)
            {
                contactIds = (await _evaluator.GetContactIdsAsync(request.Rules))
                    .Distinct()
                    .ToList();
            }
            else
            {
                return new CountRecipientsResultDto { TotalCount = 0, OptInCount = 0 };
            }

            var totalRecipients = await ResolveRecipientsAsync(contactIds, filterByOptIn: false);
            var optInRecipients = await ResolveRecipientsAsync(contactIds, filterByOptIn: true);

            return new CountRecipientsResultDto
            {
                TotalCount = totalRecipients.Count,
                OptInCount = optInRecipients.Count
            };
        }

        // ═══════════════════════════════════════════════════════════════
        // Liste toutes les campagnes
        // ═══════════════════════════════════════════════════════════════
        public async Task<List<EmailCampaignSummaryDto>> GetAllAsync()
        {
            return await _db.EmailCampaigns
                .AsNoTracking()
                .OrderByDescending(c => c.CreatedAt)
                .Select(c => new EmailCampaignSummaryDto
                {
                    EmailCampaignId = c.EmailCampaignId,
                    Subject = c.Subject,
                    Description = c.Description,            // NOUVEAU
                    FromName = c.FromName,
                    FromEmail = c.FromEmail,
                    PreHeader = c.PreHeader,
                    FilterByOptIn = c.FilterByOptIn,
                    Status = c.Status,
                    TotalRecipients = c.TotalRecipients,
                    SentCount = c.SentCount,
                    FailedCount = c.FailedCount,
                    CreatedAt = c.CreatedAt,
                    AudienceId = c.AudienceId,
                    AudienceMode = c.AudienceMode,
                    AudienceName = c.AudienceName,
                    SourceDraftId = c.SourceDraftId         // NOUVEAU
                })
                .ToListAsync();
        }

        // ═══════════════════════════════════════════════════════════════
        // Stats d'une campagne
        // ═══════════════════════════════════════════════════════════════
        public async Task<EmailCampaignStatsDto?> GetStatsAsync(int campaignId)
        {
            var campaign = await _db.EmailCampaigns
                .AsNoTracking()
                .Include(c => c.EmailLogs)
                .FirstOrDefaultAsync(c => c.EmailCampaignId == campaignId);

            if (campaign == null) return null;

            var opened = campaign.EmailLogs.Count(l => l.OpenedAt != null);
            var clicked = campaign.EmailLogs.Count(l => l.ClickedAt != null);

            return new EmailCampaignStatsDto
            {
                EmailCampaignId = campaign.EmailCampaignId,
                Subject = campaign.Subject,
                Description = campaign.Description,         // NOUVEAU
                AudienceName = campaign.AudienceName,
                TotalRecipients = campaign.TotalRecipients,
                SentCount = campaign.SentCount,
                FailedCount = campaign.FailedCount,
                OpenedCount = opened,
                ClickedCount = clicked,
                OpenRate = campaign.SentCount > 0
                    ? Math.Round((double)opened / campaign.SentCount * 100, 2) : 0,
                ClickRate = campaign.SentCount > 0
                    ? Math.Round((double)clicked / campaign.SentCount * 100, 2) : 0
            };
        }

        // ═══════════════════════════════════════════════════════════════
        // Destinataires d'une campagne
        // ═══════════════════════════════════════════════════════════════
        public async Task<List<EmailLogSummaryDto>> GetRecipientsAsync(int campaignId)
        {
            return await _db.EmailLogs
                .AsNoTracking()
                .Where(l => l.EmailCampaignId == campaignId)
                .Include(l => l.Contact)
                .OrderByDescending(l => l.SentAt)
                .Select(l => new EmailLogSummaryDto
                {
                    EmailLogId = l.EmailLogId,
                    ContactId = l.ContactId,
                    ContactFirstName = l.Contact.FirstName ?? string.Empty,
                    ContactLastName = l.Contact.LastName ?? string.Empty,
                    ToEmail = l.ToEmail,
                    Status = l.Status,
                    SentAt = l.SentAt,
                    OpenedAt = l.OpenedAt,
                    ClickedAt = l.ClickedAt
                })
                .ToListAsync();
        }

        // ═══════════════════════════════════════════════════════════════
        // Helper privé : écrire l'événement SentToAudience dans l'historique du brouillon
        // ═══════════════════════════════════════════════════════════════
        private async Task WriteHistoryEventIfDraftAsync(
            int? sourceDraftId,
            int campaignId,
            string audienceName,
            string? audienceMode,
            int totalRecipients,
            int sentCount,
            int failedCount)
        {
            if (!sourceDraftId.HasValue) return;

            var draftExists = await _db.EmailDrafts
                .AnyAsync(d => d.EmailDraftId == sourceDraftId.Value);

            if (!draftExists) return;

            _db.DraftHistoryEvents.Add(new DraftHistoryEvent
            {
                EmailDraftId = sourceDraftId.Value,
                EventType = "SentToAudience",
                EventDate = DateTime.UtcNow,
                Description = $"Envoyé à « {audienceName} »",
                AudienceName = audienceName,
                AudienceMode = audienceMode,
                TotalRecipients = totalRecipients,
                SentCount = sentCount,
                FailedCount = failedCount,
                CampaignId = campaignId
            });

            await _db.SaveChangesAsync();
        }

        // ═══════════════════════════════════════════════════════════════
        // Helpers privés
        // ═══════════════════════════════════════════════════════════════

        private async Task<List<int>> ResolveContactIdsByModeAsync(
            Audience audience, string mode)
        {
            var normalized = mode.Trim().ToLowerInvariant();

            if (normalized == "snapshot")
            {
                return await _db.AudienceMembers
                    .AsNoTracking()
                    .Where(m => m.AudienceId == audience.AudienceId)
                    .Select(m => m.ContactId)
                    .ToListAsync();
            }

            if (normalized == "dynamic")
            {
                var rules = DeserializeRules(audience.RulesJson);
                return (await _evaluator.GetContactIdsAsync(rules)).Distinct().ToList();
            }

            if (normalized == "both")
            {
                var snapshotIds = await _db.AudienceMembers
                    .AsNoTracking()
                    .Where(m => m.AudienceId == audience.AudienceId)
                    .Select(m => m.ContactId)
                    .ToListAsync();

                var rules = DeserializeRules(audience.RulesJson);
                var dynamicIds = (await _evaluator.GetContactIdsAsync(rules)).Distinct().ToList();

                return snapshotIds.Union(dynamicIds).Distinct().ToList();
            }

            throw new ArgumentException(
                $"Mode invalide : '{mode}'. Valeurs acceptées : snapshot, dynamic, both.");
        }

        private static string PersonalizeHtml(
            string html, string firstName,
            string lastName, string email)
        {
            return html
                .Replace("{{prenom}}", firstName ?? "",
                    StringComparison.OrdinalIgnoreCase)
                .Replace("{{nom}}", lastName ?? "",
                    StringComparison.OrdinalIgnoreCase)
                .Replace("{{email}}", email ?? "",
                    StringComparison.OrdinalIgnoreCase)
                .Replace("{{nom_complet}}",
                    $"{firstName} {lastName}".Trim(),
                    StringComparison.OrdinalIgnoreCase);
        }

        private async Task<List<(int ContactId, string Email, string FirstName, string LastName, string FullName)>>
            ResolveRecipientsAsync(List<int> contactIds, bool filterByOptIn)
        {
            if (contactIds.Count == 0)
                return new List<(int, string, string, string, string)>();

            var contacts = await _db.Contacts
                .AsNoTracking()
                .Where(c =>
                    contactIds.Contains(c.ContactId)
                    && c.Email != null
                    && c.Email != ""
                    && c.GdprStatus == null
                    && (!filterByOptIn ||
                        _db.Consents.Any(con =>
                            con.ContactId == c.ContactId && con.OptInEmail)))
                .Select(c => new
                {
                    c.ContactId,
                    c.Email,
                    c.FirstName,
                    c.LastName
                })
                .ToListAsync();

            return contacts
                .Select(c => (
                    c.ContactId,
                    c.Email!,
                    c.FirstName ?? "",
                    c.LastName ?? "",
                    $"{c.FirstName} {c.LastName}".Trim()
                ))
                .ToList();
        }

        private async Task<EmailCampaignResultDto> ExecuteSendingAsync(
            EmailCampaign campaign,
            List<(int ContactId, string Email, string FirstName, string LastName, string FullName)> recipients,
            int totalBeforeFilter)
        {
            var sentCount = 0;
            var failedCount = 0;
            var logs = new List<EmailLog>();

            foreach (var (contactId, email, firstName, lastName, fullName) in recipients)
            {
                var personalizedHtml = PersonalizeHtml(
                    campaign.HtmlContent,
                    firstName, lastName, email);

                var result = await _emailProvider.SendAsync(
                    email,
                    fullName,
                    campaign.Subject,
                    campaign.FromName,
                    campaign.FromEmail,
                    personalizedHtml);

                logs.Add(new EmailLog
                {
                    ContactId = contactId,
                    EmailCampaignId = campaign.EmailCampaignId,
                    ToEmail = email,
                    Status = result.Success ? "Sent" : "Failed",
                    SentAt = DateTime.UtcNow,
                    Subject = campaign.Subject
                });

                if (result.Success) sentCount++;
                else failedCount++;
            }

            _db.EmailLogs.AddRange(logs);

            campaign.Status = "Done";
            campaign.SentCount = sentCount;
            campaign.FailedCount = failedCount;

            await _db.SaveChangesAsync();

            var skipped = totalBeforeFilter - recipients.Count;

            return new EmailCampaignResultDto
            {
                CampaignId = campaign.EmailCampaignId,
                Status = campaign.Status,
                TotalRecipients = campaign.TotalRecipients,
                SentCount = sentCount,
                FailedCount = failedCount,
                SkippedCount = skipped,
                CreatedAt = campaign.CreatedAt,
                Message = $"Campagne terminée : {sentCount} envoyés, " +
                          $"{failedCount} échoués, {skipped} ignorés (RGPD / pas d'email / opt-out)."
            };
        }

        private static SelectionRuleDto DeserializeRules(string rulesJson)
        {
            if (string.IsNullOrWhiteSpace(rulesJson))
                throw new InvalidOperationException("Les règles de l'audience sont manquantes.");

            return JsonSerializer.Deserialize<SelectionRuleDto>(rulesJson, JsonOptions)
                ?? throw new InvalidOperationException("Le JSON des règles est invalide.");
        }
    }
}
