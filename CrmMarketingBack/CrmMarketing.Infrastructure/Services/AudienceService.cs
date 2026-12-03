using System.Text.Json;
using CrmMarketing.Application.DTOs;
using CrmMarketing.Application.Interfaces;
using CrmMarketing.Domain.Entities;
using CrmMarketing.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace CrmMarketing.Infrastructure.Services
{
    public class AudienceService : IAudienceService
    {
        private static readonly JsonSerializerOptions JsonOptions = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };

        private readonly CrmDbContext _db;
        private readonly IAudienceEvaluator _evaluator;

        public AudienceService(CrmDbContext db, IAudienceEvaluator evaluator)
        {
            _db = db;
            _evaluator = evaluator;
        }

        public async Task<AudienceEstimateDto> EstimateAsync(SelectionRuleDto rules)
        {
            ArgumentNullException.ThrowIfNull(rules);

            var count = await _evaluator.EstimateAsync(rules);
            return new AudienceEstimateDto { Count = count };
        }

        public async Task<AudiencePreviewDto> PreviewAsync(SelectionRuleDto rules)
        {
            ArgumentNullException.ThrowIfNull(rules);

            var ids = NormalizeContactIds(await _evaluator.GetContactIdsAsync(rules));
            var contacts = await GetContactPreviewsAsync(ids);

            return new AudiencePreviewDto
            {
                TotalCount = ids.Count,
                ReturnedCount = contacts.Count,
                Contacts = contacts
            };
        }

        public async Task<AudienceIdsDto> GetIdsAsync(SelectionRuleDto rules, int page = 1, int pageSize = 500)
        {
            ArgumentNullException.ThrowIfNull(rules);

            if (page <= 0) page = 1;
            if (pageSize <= 0) pageSize = 500;

            var allIds = NormalizeContactIds(await _evaluator.GetContactIdsAsync(rules));
            var pagedIds = allIds
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToList();

            return new AudienceIdsDto
            {
                TotalCount = allIds.Count,
                Page = page,
                PageSize = pageSize,
                ContactIds = pagedIds
            };
        }

        public async Task<SavedAudienceDto> SaveAsync(SaveAudienceRequestDto request)
        {
            ArgumentNullException.ThrowIfNull(request);

            if (string.IsNullOrWhiteSpace(request.Name))
                throw new ArgumentException("Audience name is required.", nameof(request));

            ArgumentNullException.ThrowIfNull(request.Rules);

            var now = DateTime.UtcNow;
            var rulesJson = JsonSerializer.Serialize(request.Rules, JsonOptions);
            var contactIds = NormalizeContactIds(await _evaluator.GetContactIdsAsync(request.Rules));

            var audience = new Audience
            {
                Name = request.Name.Trim(),
                RulesJson = rulesJson,
                ContactCount = contactIds.Count,
                SnapshotDate = now,
                CreatedAt = now,

                // ✅ Nouveaux champs
                Description = request.Description,
                TagsJson = JsonSerializer.Serialize(request.Tags ?? new List<string>(), JsonOptions),
            };

            if (contactIds.Count > 0)
            {
                foreach (var contactId in contactIds)
                {
                    audience.Members.Add(new AudienceMember
                    {
                        ContactId = contactId
                    });
                }
            }

            var strategy = _db.Database.CreateExecutionStrategy();
            await strategy.ExecuteAsync(async () =>
            {
                await using var transaction = await _db.Database.BeginTransactionAsync();

                try
                {
                    _db.Audiences.Add(audience);
                    await _db.SaveChangesAsync();
                    await transaction.CommitAsync();
                }
                catch
                {
                    await transaction.RollbackAsync();
                    throw;
                }
            });

            return new SavedAudienceDto
            {
                AudienceId = audience.AudienceId,
                Name = audience.Name,
                CreatedAt = audience.CreatedAt,
                UpdatedAt = audience.UpdatedAt,
                SnapshotDate = audience.SnapshotDate,
                ContactCount = audience.ContactCount,
                MemberCount = audience.ContactCount,
                Mode = "snapshot",

                // ✅ Nouveaux champs
                Description = audience.Description,
                Tags = string.IsNullOrEmpty(audience.TagsJson)
                                 ? new List<string>()
                                 : JsonSerializer.Deserialize<List<string>>(audience.TagsJson, JsonOptions),
            };
        }

        public async Task<SavedAudienceDto?> UpdateAsync(int audienceId, SaveAudienceRequestDto request)
        {
            ArgumentNullException.ThrowIfNull(request);

            if (string.IsNullOrWhiteSpace(request.Name))
                throw new ArgumentException("Audience name is required.", nameof(request));

            ArgumentNullException.ThrowIfNull(request.Rules);

            var audience = await _db.Audiences
                .FirstOrDefaultAsync(a => a.AudienceId == audienceId);

            if (audience == null)
                return null;

            var now = DateTime.UtcNow;
            var rulesJson = JsonSerializer.Serialize(request.Rules, JsonOptions);
            var contactIds = NormalizeContactIds(await _evaluator.GetContactIdsAsync(request.Rules));

            var strategy = _db.Database.CreateExecutionStrategy();
            await strategy.ExecuteAsync(async () =>
            {
                await using var transaction = await _db.Database.BeginTransactionAsync();

                try
                {
                    await _db.AudienceMembers
                        .Where(m => m.AudienceId == audienceId)
                        .ExecuteDeleteAsync();

                    if (contactIds.Count > 0)
                    {
                        var members = contactIds.Select(contactId => new AudienceMember
                        {
                            AudienceId = audienceId,
                            ContactId = contactId
                        });

                        _db.AudienceMembers.AddRange(members);
                    }

                    audience.Name = request.Name.Trim();
                    audience.RulesJson = rulesJson;
                    audience.ContactCount = contactIds.Count;
                    audience.SnapshotDate = now;
                    audience.UpdatedAt = now;
                    audience.Description = request.Description;
                    audience.TagsJson = JsonSerializer.Serialize(request.Tags ?? new List<string>(), JsonOptions);

                    await _db.SaveChangesAsync();
                    await transaction.CommitAsync();
                }
                catch
                {
                    await transaction.RollbackAsync();
                    throw;
                }
            });

            return new SavedAudienceDto
            {
                AudienceId = audience.AudienceId,
                Name = audience.Name,
                CreatedAt = audience.CreatedAt,
                UpdatedAt = audience.UpdatedAt,
                SnapshotDate = audience.SnapshotDate,
                ContactCount = audience.ContactCount,
                MemberCount = audience.ContactCount,
                Mode = "snapshot",
                Description = audience.Description,
                Tags = string.IsNullOrEmpty(audience.TagsJson)
                    ? new List<string>()
                    : JsonSerializer.Deserialize<List<string>>(audience.TagsJson, JsonOptions),
            };
        }

        public async Task<List<SavedAudienceDto>> ListAsync()
        {
            var audiences = await _db.Audiences
                .AsNoTracking()
                .OrderByDescending(a => a.CreatedAt)
                .ToListAsync();

            return audiences.Select(a => new SavedAudienceDto
            {
                AudienceId = a.AudienceId,
                Name = a.Name,
                CreatedAt = a.CreatedAt,
                UpdatedAt = a.UpdatedAt,
                SnapshotDate = a.SnapshotDate,
                ContactCount = a.ContactCount,
                MemberCount = a.ContactCount,
                Mode = "snapshot",

                // ✅ Nouveaux champs
                Description = a.Description,
                Tags = string.IsNullOrEmpty(a.TagsJson)
                                 ? new List<string>()
                                 : JsonSerializer.Deserialize<List<string>>(a.TagsJson, JsonOptions),
            }).ToList();
        }

        public async Task<SavedAudienceDto?> GetByIdAsync(int audienceId)
        {
            var audience = await _db.Audiences
                .AsNoTracking()
                .FirstOrDefaultAsync(a => a.AudienceId == audienceId);

            if (audience == null)
                return null;

            SelectionRuleDto? rules = null;
            if (!string.IsNullOrWhiteSpace(audience.RulesJson))
            {
                try
                {
                    rules = JsonSerializer.Deserialize<SelectionRuleDto>(audience.RulesJson, JsonOptions);
                }
                catch (JsonException)
                {
                    rules = null;
                }
            }

            return new SavedAudienceDto
            {
                AudienceId = audience.AudienceId,
                Name = audience.Name,
                CreatedAt = audience.CreatedAt,
                UpdatedAt = audience.UpdatedAt,
                SnapshotDate = audience.SnapshotDate,
                ContactCount = audience.ContactCount,
                MemberCount = audience.ContactCount,
                Mode = "snapshot",
                Rules = rules,

                // ✅ Nouveaux champs
                Description = audience.Description,
                Tags = string.IsNullOrEmpty(audience.TagsJson)
                                 ? new List<string>()
                                 : JsonSerializer.Deserialize<List<string>>(audience.TagsJson, JsonOptions),
            };
        }

        public async Task<bool> DeleteAsync(int audienceId)
        {
            var audience = await _db.Audiences.FindAsync(audienceId);
            if (audience == null)
                return false;

            _db.Audiences.Remove(audience);
            await _db.SaveChangesAsync();
            return true;
        }

        public async Task<AudienceContactsDto?> GetContactsAsync(int audienceId, string mode)
        {
            var normalizedMode = NormalizeMode(mode);

            var audience = await _db.Audiences
                .AsNoTracking()
                .FirstOrDefaultAsync(a => a.AudienceId == audienceId);

            if (audience == null)
                return null;

            if (normalizedMode == "dynamic")
            {
                var rules = DeserializeRulesOrThrow(audience.RulesJson);
                var dynamicIds = NormalizeContactIds(await _evaluator.GetContactIdsAsync(rules));
                var dynamicContacts = await GetContactPreviewsAsync(dynamicIds);

                return new AudienceContactsDto
                {
                    Mode = "dynamic",
                    AudienceId = audience.AudienceId,
                    AudienceName = audience.Name,
                    ContactCount = dynamicIds.Count,
                    SnapshotCount = audience.ContactCount,
                    Difference = dynamicIds.Count - audience.ContactCount,
                    SnapshotDate = audience.SnapshotDate,
                    ContactIds = dynamicIds,
                    Contacts = dynamicContacts,
                    Message = "Contacts recalculated from current database state."
                };
            }

            var snapshotIds = await _db.AudienceMembers
                .AsNoTracking()
                .Where(m => m.AudienceId == audienceId)
                .Select(m => m.ContactId)
                .OrderBy(id => id)
                .ToListAsync();

            var snapshotContacts = await GetContactPreviewsAsync(snapshotIds);

            return new AudienceContactsDto
            {
                Mode = "snapshot",
                AudienceId = audience.AudienceId,
                AudienceName = audience.Name,
                ContactCount = snapshotIds.Count,
                SnapshotCount = audience.ContactCount,
                Difference = snapshotIds.Count - audience.ContactCount,
                SnapshotDate = audience.SnapshotDate,
                ContactIds = snapshotIds,
                Contacts = snapshotContacts,
                Message = "Frozen snapshot contacts."
            };
        }

        public async Task<FreezeSnapshotResultDto?> FreezeSnapshotAsync(int audienceId)
        {
            var audience = await _db.Audiences
                .FirstOrDefaultAsync(a => a.AudienceId == audienceId);

            if (audience == null)
                return null;

            var rules = DeserializeRulesOrThrow(audience.RulesJson);
            var dynamicIds = NormalizeContactIds(await _evaluator.GetContactIdsAsync(rules));

            var oldContactCount = audience.ContactCount;
            var oldSnapshotDate = audience.SnapshotDate;
            var now = DateTime.UtcNow;

            var strategy = _db.Database.CreateExecutionStrategy();
            await strategy.ExecuteAsync(async () =>
            {
                await using var transaction = await _db.Database.BeginTransactionAsync();

                try
                {
                    await _db.AudienceMembers
                        .Where(m => m.AudienceId == audienceId)
                        .ExecuteDeleteAsync();

                    if (dynamicIds.Count > 0)
                    {
                        var newMembers = dynamicIds.Select(contactId => new AudienceMember
                        {
                            AudienceId = audienceId,
                            ContactId = contactId
                        });

                        _db.AudienceMembers.AddRange(newMembers);
                    }

                    audience.ContactCount = dynamicIds.Count;
                    audience.SnapshotDate = now;
                    audience.UpdatedAt = now;

                    await _db.SaveChangesAsync();
                    await transaction.CommitAsync();
                }
                catch
                {
                    await transaction.RollbackAsync();
                    throw;
                }
            });

            return new FreezeSnapshotResultDto
            {
                Message = "Snapshot refreshed successfully.",
                AudienceId = audience.AudienceId,
                AudienceName = audience.Name,
                OldSnapshotDate = oldSnapshotDate,
                NewSnapshotDate = audience.SnapshotDate,
                OldContactCount = oldContactCount,
                NewContactCount = audience.ContactCount,
                Difference = audience.ContactCount - oldContactCount
            };
        }

        public async Task<CompareResultDto?> CompareAsync(int audienceId)
        {
            var audience = await _db.Audiences
                .AsNoTracking()
                .FirstOrDefaultAsync(a => a.AudienceId == audienceId);

            if (audience == null)
                return null;

            var snapshotIds = await _db.AudienceMembers
                .AsNoTracking()
                .Where(m => m.AudienceId == audienceId)
                .Select(m => m.ContactId)
                .OrderBy(id => id)
                .ToListAsync();

            var rules = DeserializeRulesOrThrow(audience.RulesJson);
            var dynamicIds = NormalizeContactIds(await _evaluator.GetContactIdsAsync(rules));

            var snapshotSet = snapshotIds.ToHashSet();
            var dynamicSet = dynamicIds.ToHashSet();

            var addedIds = dynamicSet
                .Except(snapshotSet)
                .OrderBy(id => id)
                .ToList();

            var removedIds = snapshotSet
                .Except(dynamicSet)
                .OrderBy(id => id)
                .ToList();

            return new CompareResultDto
            {
                AudienceId = audience.AudienceId,
                AudienceName = audience.Name,
                SnapshotDate = audience.SnapshotDate,
                SnapshotCount = snapshotIds.Count,
                SnapshotContactIds = snapshotIds,
                DynamicCount = dynamicIds.Count,
                DynamicContactIds = dynamicIds,
                UnchangedCount = snapshotSet.Intersect(dynamicSet).Count(),
                AddedCount = addedIds.Count,
                RemovedCount = removedIds.Count,
                AddedContactIds = addedIds,
                RemovedContactIds = removedIds
            };
        }

        private async Task<List<ContactPreviewDto>> GetContactPreviewsAsync(List<int> contactIds)
        {
            if (contactIds.Count == 0)
                return new List<ContactPreviewDto>();

            return await _db.Contacts
                .AsNoTracking()
                .Where(c => contactIds.Contains(c.ContactId))
                .Select(c => new ContactPreviewDto
                {
                    ContactId = c.ContactId,
                    FirstName = c.FirstName,
                    LastName = c.LastName,
                    Email = c.Email,
                    Mobile = c.Mobile,
                    Gender = c.Gender,
                    City = c.City,
                    BirthDate = c.BirthDate
                })
                .ToListAsync();
        }

        private static List<int> NormalizeContactIds(IEnumerable<int> contactIds)
            => contactIds
                .Distinct()
                .OrderBy(id => id)
                .ToList();

        private static SelectionRuleDto DeserializeRulesOrThrow(string rulesJson)
        {
            if (string.IsNullOrWhiteSpace(rulesJson))
                throw new InvalidOperationException("Audience rules are missing.");

            try
            {
                return JsonSerializer.Deserialize<SelectionRuleDto>(rulesJson, JsonOptions)
                    ?? throw new InvalidOperationException("Audience rules JSON is invalid.");
            }
            catch (JsonException ex)
            {
                throw new InvalidOperationException("Audience rules JSON is invalid.", ex);
            }
        }

        private static string NormalizeMode(string mode)
        {
            var normalized = string.IsNullOrWhiteSpace(mode)
                ? "snapshot"
                : mode.Trim().ToLowerInvariant();

            if (normalized != "snapshot" && normalized != "dynamic")
                throw new ArgumentException("Mode must be 'snapshot' or 'dynamic'.", nameof(mode));

            return normalized;
        }
    }
}
