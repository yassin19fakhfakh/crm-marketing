// =============================================================================
// SegmentNodeEvaluator.cs ? COMPLET avec Campaign Engagement (EmailLogs/SmsLogs)
// =============================================================================
using CrmMarketing.Application.DTOs;
using CrmMarketing.Application.Interfaces;
using CrmMarketing.Domain.Entities;
using CrmMarketing.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;

namespace CrmMarketing.Infrastructure.Services
{
    public class SegmentNodeEvaluator : IAudienceEvaluator
    {
        private readonly CrmDbContext _db;
        private Dictionary<int, List<SegmentNodeRuleCondition>>? _conditionCache;

        public SegmentNodeEvaluator(CrmDbContext db) => _db = db;

        // ---------------------------------------------------------------------
        // PUBLIC
        // ---------------------------------------------------------------------

        public async Task<int> EstimateAsync(SelectionRuleDto rules)
        {
            var ids = await GetContactIdsAsync(rules);
            return ids.Count;
        }

        public async Task<List<int>> GetContactIdsAsync(SelectionRuleDto rules)
        {
            await LoadConditionCacheAsync();
            var ids = await EvaluateRuleAsync(rules);

            if (!IsGdprAuditQuery(rules))
            {
                var blockedIds = await GetGdprBlockedContactIdsAsync();
                if (blockedIds.Count > 0)
                    ids = ids.Except(blockedIds).ToList();
            }

            return ids;
        }

        private static readonly HashSet<int> GdprAuditNodes = new() { 5469, 5470, 5471, 5472 };

        private static bool IsGdprAuditQuery(SelectionRuleDto rule)
        {
            if (rule.Type == "leaf")
                return rule.NodeCode.HasValue && GdprAuditNodes.Contains(rule.NodeCode.Value);
            if (rule.Type == "group" && rule.Rules != null && rule.Rules.Any())
                return rule.Rules.All(IsGdprAuditQuery);
            return false;
        }

        private async Task<List<int>> GetGdprBlockedContactIdsAsync()
        {
            return await _db.Contacts
                .Where(x => x.GdprStatus != null)
                .Select(x => x.ContactId)
                .ToListAsync();
        }

        // ---------------------------------------------------------------------
        // R?CURSION PRINCIPALE
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateRuleAsync(SelectionRuleDto rule)
        {
            return rule.Type switch
            {
                "group" => await EvaluateGroupAsync(rule),
                "leaf" => await EvaluateLeafAsync(rule),
                "popup" => await EvaluatePopupAsync(rule),        // ? POPUP
                "savedSelection" => await EvaluateSavedSelectionAsync(rule),
                _ => new List<int>()
            };
        }

        private async Task<List<int>> EvaluateGroupAsync(SelectionRuleDto group)
        {
            if (group.Rules == null || !group.Rules.Any())
                return new List<int>();

            var logic = group.Logic?.ToUpperInvariant() ?? "AND";
            HashSet<int>? result = null;

            foreach (var child in group.Rules)
            {
                var childIds = await EvaluateRuleAsync(child);

                if (result == null)
                {
                    result = new HashSet<int>(childIds);
                    continue;
                }

                switch (logic)
                {
                    case "AND": result.IntersectWith(childIds); break;
                    case "OR": result.UnionWith(childIds); break;
                    case "EXCLUDE": result.ExceptWith(childIds); break;
                }
            }

            return result?.ToList() ?? new List<int>();
        }

        // ---------------------------------------------------------------------
        // LEAF
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateLeafAsync(SelectionRuleDto leaf)
        {
            if (!leaf.NodeCode.HasValue) return new List<int>();
            if (_conditionCache == null) return new List<int>();
            if (!_conditionCache.TryGetValue(leaf.NodeCode.Value, out var conditions))
                return new List<int>();
            if (!conditions.Any()) return new List<int>();

            var groupLogic = NormalizeLogicToken(conditions.First().GroupLogic, "AND");
            HashSet<int>? result = null;

            foreach (var condition in conditions.OrderBy(c => c.SortOrder))
            {
                var condIds = await EvaluateConditionAsync(condition);

                if (result == null)
                {
                    result = new HashSet<int>(condIds);
                    continue;
                }

                if (groupLogic == "OR")
                    result.UnionWith(condIds);
                else
                    result.IntersectWith(condIds);
            }

            return result?.ToList() ?? new List<int>();
        }

        // ---------------------------------------------------------------------
        // DISPATCHER
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateConditionAsync(SegmentNodeRuleCondition c)
        {
            var calcType = NormalizeLogicToken(c.CalculationType);
            var entity = (c.EntityName ?? string.Empty).Trim().ToLowerInvariant();
            var field = (c.FieldName ?? string.Empty).Trim();

            return (calcType, entity, field) switch
            {
                ("FIELD", "contacts", _) => await EvaluateContactFieldAsync(c),
                ("FIELD", "consents", _) => await EvaluateConsentFieldAsync(c),
                ("FIELD", "transactions", _) => await EvaluateTransactionFieldAsync(c),

                ("DERIVED", "contacts", "Age") => await EvaluateAgeAsync(c),
                ("DERIVED", "contacts", "EmailDomain") => await EvaluateEmailDomainAsync(c),
                ("DERIVED", "visits", "VisitDayOfWeek") => await EvaluateVisitDayOfWeekAsync(c),
                ("DERIVED", "visits", "VisitHour") => await EvaluateVisitHourAsync(c),
                ("DERIVED", "visits", "TypicalVisitDayOfWeek") => await EvaluateTypicalDayAsync(c),
                ("DERIVED", "visits", "TypicalVisitHour") => await EvaluateTypicalHourAsync(c),

                ("SURVEY", "surveys", "Participation") => await EvaluateSurveyParticipationAsync(c),
                ("SURVEY", "surveys", "Recency") => await EvaluateSurveyRecencyAsync(c),
                ("SURVEY", "surveys", "Frequency") => await EvaluateSurveyFrequencyAsync(c),

                ("GIFTCARD", "transactions", "TransactionDateTime") => await EvaluateGiftCardRecencyAsync(c),
                ("GIFTCARD", "transactions", "TotalCost") => await EvaluateGiftCardTotalValueAsync(c),

                ("AGGREGATE_SUM", "transactions", "TotalSpend") => await EvaluateTotalSpendAsync(c),
                ("AGGREGATE_SUM", "transactions", "AvgTransactionValue") => await EvaluateAvgTransactionAsync(c),
                ("AGGREGATE_SUM", "visits", "TotalDwellMinutes") => await EvaluateTotalDwellAsync(c),

                ("AGGREGATE_COUNT", "visits", "VisitCount12Months") => await EvaluateVisitCountAsync(c),
                ("AGGREGATE_COUNT", "visits", "DistinctLocationCount") => await EvaluateDistinctLocationsAsync(c),
                ("AGGREGATE_COUNT", "visits", "VisitCount") => await EvaluateVisitCountAsync(c),
                ("AGGREGATE_COUNT", "visits", "HomeSite") => await EvaluateHomeSiteAsync(c),
                ("AGGREGATE_COUNT", "visits", "FavouriteSite") => await EvaluateFavouriteSiteAsync(c),
                ("AGGREGATE_COUNT", "visits", "PreferredSite") => await EvaluatePreferredSiteAsync(c),
                ("AGGREGATE_COUNT", "visits", "HasVisited") => await EvaluateHasVisitedAsync(c),
                ("AGGREGATE_COUNT", "visits", "HasInteractedWith") => await EvaluateHasInteractedWithAsync(c),
                ("AGGREGATE_COUNT", "locations", "HasInteractedWith") => await EvaluateHasInteractedWithAsync(c),
                ("AGGREGATE_COUNT", "locations", "HasLocationInteraction") => await EvaluateHasInteractedWithAsync(c),
                ("AGGREGATE_COUNT", "visits", "LastSite") => await EvaluateLastSiteAsync(c),

                ("AGGREGATE_MAX", "visits", "DaysSinceLastVisit") => await EvaluateDaysSinceLastVisitAsync(c),
                ("AGGREGATE_MAX", "visits", "AvgDwellMinutes") => await EvaluateAvgDwellAsync(c),
                ("AGGREGATE_MAX", "visits", "LastSite") => await EvaluateLastSiteAsync(c),

                ("AGGREGATE_MAX", "emaillogs", "OpenRecency") => await EvaluateOpenRecencyAsync(c),
                ("AGGREGATE_MAX", "emaillogs", "ClickRecency") => await EvaluateClickRecencyAsync(c),
                ("AGGREGATE_COUNT", "emaillogs", "OpenFrequency") => await EvaluateOpenFrequencyAsync(c),
                ("AGGREGATE_COUNT", "emaillogs", "ClickFrequency") => await EvaluateClickFrequencyAsync(c),
                ("AGGREGATE_COUNT", "emaillogs", "OpenLast6Months") => await EvaluateOpenLast6MonthsAsync(c),

                ("AGGREGATE_MAX", "smslogs", "SmsDeliveredRecency") => await EvaluateSmsRecencyAsync(c, "Delivered"),
                ("AGGREGATE_MAX", "smslogs", "SmsNotDeliveredRecency") => await EvaluateSmsRecencyAsync(c, "NotDelivered"),
                ("AGGREGATE_MAX", "smslogs", "SmsUnknownRecency") => await EvaluateSmsRecencyAsync(c, "Unknown"),

                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // CAMPAIGN ENGAGEMENT ? OPEN RECENCY
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateOpenRecencyAsync(SegmentNodeRuleCondition c)
        {
            var today = DateTime.Today;
            var op = NormalizeOperator(c.Operator);

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                var maxDate = today.AddDays(-range.Min);
                var minDate = today.AddDays(-range.Max);
                return await _db.EmailLogs
                    .Where(e => e.OpenedAt != null)
                    .GroupBy(e => e.ContactId)
                    .Where(g => g.Max(e => e.OpenedAt!.Value) >= minDate
                             && g.Max(e => e.OpenedAt!.Value) <= maxDate)
                    .Select(g => g.Key).ToListAsync();
            }

            var days = ParseInt(c.ValueJson);
            var threshold = today.AddDays(-days);

            return op switch
            {
                "LT" => await _db.EmailLogs
                    .Where(e => e.OpenedAt != null)
                    .GroupBy(e => e.ContactId)
                    .Where(g => g.Max(e => e.OpenedAt!.Value) > threshold)
                    .Select(g => g.Key).ToListAsync(),
                "GTE" => await _db.EmailLogs
                    .Where(e => e.OpenedAt != null)
                    .GroupBy(e => e.ContactId)
                    .Where(g => g.Max(e => e.OpenedAt!.Value) <= threshold)
                    .Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // CAMPAIGN ENGAGEMENT ? CLICK RECENCY
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateClickRecencyAsync(SegmentNodeRuleCondition c)
        {
            var today = DateTime.Today;
            var op = NormalizeOperator(c.Operator);

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                var maxDate = today.AddDays(-range.Min);
                var minDate = today.AddDays(-range.Max);
                return await _db.EmailLogs
                    .Where(e => e.ClickedAt != null)
                    .GroupBy(e => e.ContactId)
                    .Where(g => g.Max(e => e.ClickedAt!.Value) >= minDate
                             && g.Max(e => e.ClickedAt!.Value) <= maxDate)
                    .Select(g => g.Key).ToListAsync();
            }

            var days = ParseInt(c.ValueJson);
            var threshold = today.AddDays(-days);

            return op switch
            {
                "LT" => await _db.EmailLogs
                    .Where(e => e.ClickedAt != null)
                    .GroupBy(e => e.ContactId)
                    .Where(g => g.Max(e => e.ClickedAt!.Value) > threshold)
                    .Select(g => g.Key).ToListAsync(),
                "GTE" => await _db.EmailLogs
                    .Where(e => e.ClickedAt != null)
                    .GroupBy(e => e.ContactId)
                    .Where(g => g.Max(e => e.ClickedAt!.Value) <= threshold)
                    .Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // CAMPAIGN ENGAGEMENT ? OPEN FREQUENCY
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateOpenFrequencyAsync(SegmentNodeRuleCondition c)
        {
            var op = NormalizeOperator(c.Operator);

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                return await _db.EmailLogs
                    .Where(e => e.OpenedAt != null)
                    .GroupBy(e => e.ContactId)
                    .Where(g => g.Count() >= range.Min && g.Count() <= range.Max)
                    .Select(g => g.Key).ToListAsync();
            }

            var count = ParseInt(c.ValueJson);
            return op switch
            {
                "EQ" => await _db.EmailLogs
                    .Where(e => e.OpenedAt != null)
                    .GroupBy(e => e.ContactId)
                    .Where(g => g.Count() == count)
                    .Select(g => g.Key).ToListAsync(),
                "GTE" => await _db.EmailLogs
                    .Where(e => e.OpenedAt != null)
                    .GroupBy(e => e.ContactId)
                    .Where(g => g.Count() >= count)
                    .Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // CAMPAIGN ENGAGEMENT ? CLICK FREQUENCY
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateClickFrequencyAsync(SegmentNodeRuleCondition c)
        {
            var op = NormalizeOperator(c.Operator);

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                return await _db.EmailLogs
                    .Where(e => e.ClickedAt != null)
                    .GroupBy(e => e.ContactId)
                    .Where(g => g.Count() >= range.Min && g.Count() <= range.Max)
                    .Select(g => g.Key).ToListAsync();
            }

            var count = ParseInt(c.ValueJson);
            return op switch
            {
                "EQ" => await _db.EmailLogs
                    .Where(e => e.ClickedAt != null)
                    .GroupBy(e => e.ContactId)
                    .Where(g => g.Count() == count)
                    .Select(g => g.Key).ToListAsync(),
                "GTE" => await _db.EmailLogs
                    .Where(e => e.ClickedAt != null)
                    .GroupBy(e => e.ContactId)
                    .Where(g => g.Count() >= count)
                    .Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // CAMPAIGN ENGAGEMENT ? OPEN EMAILS LAST 6 MONTHS
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateOpenLast6MonthsAsync(SegmentNodeRuleCondition c)
        {
            var since = DateTime.Today.AddMonths(-6);
            var op = NormalizeOperator(c.Operator);

            if (op == "EQ" && ParseInt(c.ValueJson) == 0)
            {
                var contactsWithOpens = await _db.EmailLogs
                    .Where(e => e.OpenedAt != null && e.OpenedAt >= since)
                    .Select(e => e.ContactId)
                    .Distinct()
                    .ToListAsync();

                return await _db.Contacts
                    .Where(x => !contactsWithOpens.Contains(x.ContactId))
                    .Select(x => x.ContactId)
                    .ToListAsync();
            }

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                return await _db.EmailLogs
                    .Where(e => e.OpenedAt != null && e.OpenedAt >= since)
                    .GroupBy(e => e.ContactId)
                    .Where(g => g.Count() >= range.Min && g.Count() <= range.Max)
                    .Select(g => g.Key).ToListAsync();
            }

            var count = ParseInt(c.ValueJson);
            return op switch
            {
                "EQ" => await _db.EmailLogs
                    .Where(e => e.OpenedAt != null && e.OpenedAt >= since)
                    .GroupBy(e => e.ContactId)
                    .Where(g => g.Count() == count)
                    .Select(g => g.Key).ToListAsync(),
                "GTE" => await _db.EmailLogs
                    .Where(e => e.OpenedAt != null && e.OpenedAt >= since)
                    .GroupBy(e => e.ContactId)
                    .Where(g => g.Count() >= count)
                    .Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // CAMPAIGN ENGAGEMENT ? SMS RECENCY
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateSmsRecencyAsync(SegmentNodeRuleCondition c, string status)
        {
            var today = DateTime.Today;
            var op = NormalizeOperator(c.Operator);

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                var maxDate = today.AddDays(-range.Min);
                var minDate = today.AddDays(-range.Max);
                return await _db.SmsLogs
                    .Where(s => s.Status == status)
                    .GroupBy(s => s.ContactId)
                    .Where(g => g.Max(s => s.SentAt) >= minDate
                             && g.Max(s => s.SentAt) <= maxDate)
                    .Select(g => g.Key).ToListAsync();
            }

            var days = ParseInt(c.ValueJson);
            var threshold = today.AddDays(-days);

            return op switch
            {
                "LT" => await _db.SmsLogs
                    .Where(s => s.Status == status)
                    .GroupBy(s => s.ContactId)
                    .Where(g => g.Max(s => s.SentAt) > threshold)
                    .Select(g => g.Key).ToListAsync(),
                "GTE" => await _db.SmsLogs
                    .Where(s => s.Status == status)
                    .GroupBy(s => s.ContactId)
                    .Where(g => g.Max(s => s.SentAt) <= threshold)
                    .Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // FIELD ? CONTACTS
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateContactFieldAsync(SegmentNodeRuleCondition c)
        {
            var op = NormalizeOperator(c.Operator);

            switch (c.FieldName)
            {
                case "Gender":
                    if (op == "IS_NULL")
                        return await _db.Contacts
                            .Where(x => x.Gender == null)
                            .Select(x => x.ContactId).ToListAsync();
                    return await _db.Contacts
                        .Where(x => x.Gender == ParseString(c.ValueJson))
                        .Select(x => x.ContactId).ToListAsync();

                case "City":
                    return await _db.Contacts
                        .Where(x => x.City == ParseString(c.ValueJson))
                        .Select(x => x.ContactId).ToListAsync();

                case "Country":
                    return await _db.Contacts
                        .Where(x => x.Country == ParseString(c.ValueJson))
                        .Select(x => x.ContactId).ToListAsync();

                case "FavouriteLocationId":
                    if (op is "IS_NOT_NULL" or "NOT_NULL")
                        return await _db.Contacts
                            .Where(x => x.FavouriteLocationId != null)
                            .Select(x => x.ContactId).ToListAsync();
                    if (op == "IS_NULL")
                        return await _db.Contacts
                            .Where(x => x.FavouriteLocationId == null)
                            .Select(x => x.ContactId).ToListAsync();
                    if (op == "EQ")
                    {
                        var locationId = ParseInt(c.ValueJson);
                        return await _db.Contacts
                            .Where(x => x.FavouriteLocationId == locationId)
                            .Select(x => x.ContactId).ToListAsync();
                    }
                    break;

                case "PreferredLocationId":
                    if (op is "IS_NOT_NULL" or "NOT_NULL")
                        return await _db.Contacts
                            .Where(x => x.PreferredLocationId != null)
                            .Select(x => x.ContactId).ToListAsync();
                    if (op == "IS_NULL")
                        return await _db.Contacts
                            .Where(x => x.PreferredLocationId == null)
                            .Select(x => x.ContactId).ToListAsync();
                    if (op == "EQ")
                    {
                        var locationId = ParseInt(c.ValueJson);
                        return await _db.Contacts
                            .Where(x => x.PreferredLocationId == locationId)
                            .Select(x => x.ContactId).ToListAsync();
                    }
                    break;

                case "Email":
                    if (op is "IS_NOT_NULL" or "NOT_NULL")
                        return await _db.Contacts
                            .Where(x => x.Email != null && x.Email != "")
                            .Select(x => x.ContactId).ToListAsync();
                    if (op == "IS_NULL")
                        return await _db.Contacts
                            .Where(x => x.Email == null || x.Email == "")
                            .Select(x => x.ContactId).ToListAsync();
                    break;

                case "Mobile":
                    if (op is "IS_NOT_NULL" or "NOT_NULL")
                        return await _db.Contacts
                            .Where(x => x.Mobile != null && x.Mobile != "")
                            .Select(x => x.ContactId).ToListAsync();
                    if (op == "IS_NULL")
                        return await _db.Contacts
                            .Where(x => x.Mobile == null || x.Mobile == "")
                            .Select(x => x.ContactId).ToListAsync();
                    break;

                case "AddressLine1":
                    if (op is "IS_NOT_NULL" or "NOT_NULL")
                        return await _db.Contacts
                            .Where(x => x.AddressLine1 != null && x.AddressLine1 != "")
                            .Select(x => x.ContactId).ToListAsync();
                    if (op == "IS_NULL")
                        return await _db.Contacts
                            .Where(x => x.AddressLine1 == null || x.AddressLine1 == "")
                            .Select(x => x.ContactId).ToListAsync();
                    break;

                case "FirstName":
                    if (op is "IS_NOT_NULL" or "NOT_NULL")
                        return await _db.Contacts
                            .Where(x => x.FirstName != null && x.FirstName != "")
                            .Select(x => x.ContactId).ToListAsync();
                    if (op == "IS_NULL")
                        return await _db.Contacts
                            .Where(x => x.FirstName == null || x.FirstName == "")
                            .Select(x => x.ContactId).ToListAsync();
                    break;

                case "BirthDate":
                    if (op == "IS_NULL")
                        return await _db.Contacts
                            .Where(x => x.BirthDate == null)
                            .Select(x => x.ContactId).ToListAsync();
                    if (op is "IS_NOT_NULL" or "NOT_NULL")
                        return await _db.Contacts
                            .Where(x => x.BirthDate != null)
                            .Select(x => x.ContactId).ToListAsync();
                    break;

                case "GdprStatus":
                    if (op == "IS_NULL")
                        return await _db.Contacts
                            .Where(x => x.GdprStatus == null)
                            .Select(x => x.ContactId).ToListAsync();
                    if (op is "IS_NOT_NULL" or "NOT_NULL")
                        return await _db.Contacts
                            .Where(x => x.GdprStatus != null)
                            .Select(x => x.ContactId).ToListAsync();
                    return await _db.Contacts
                        .Where(x => x.GdprStatus == ParseString(c.ValueJson))
                        .Select(x => x.ContactId).ToListAsync();
            }

            return new List<int>();
        }

        // ---------------------------------------------------------------------
        // FIELD ? CONSENTS
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateConsentFieldAsync(SegmentNodeRuleCondition c)
        {
            var value = ParseBool(c.ValueJson);
            return c.FieldName switch
            {
                "OptInEmail" => await _db.Consents
                    .Where(x => x.OptInEmail == value)
                    .Select(x => x.ContactId).ToListAsync(),
                "OptInSms" => await _db.Consents
                    .Where(x => x.OptInSms == value)
                    .Select(x => x.ContactId).ToListAsync(),
                "OptInMail" => await _db.Consents
                    .Where(x => x.OptInMail == value)
                    .Select(x => x.ContactId).ToListAsync(),
                "OptInPhone" => await _db.Consents
                    .Where(x => x.OptInPhone == value)
                    .Select(x => x.ContactId).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // FIELD ? TRANSACTIONS
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateTransactionFieldAsync(SegmentNodeRuleCondition c)
        {
            if (c.FieldName == "IsGiftCard")
            {
                var value = ParseBool(c.ValueJson);
                return await _db.Transactions
                    .Where(t => t.IsGiftCard == value)
                    .Select(t => t.ContactId)
                    .Distinct()
                    .ToListAsync();
            }

            return new List<int>();
        }

        // ---------------------------------------------------------------------
        // DERIVED ? AGE
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateAgeAsync(SegmentNodeRuleCondition c)
        {
            var today = DateTime.Today;
            var op = NormalizeOperator(c.Operator);

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                var maxBirth = today.AddYears(-range.Min);
                var minBirth = today.AddYears(-range.Max - 1).AddDays(1);
                return await _db.Contacts
                    .Where(x => x.BirthDate != null
                             && x.BirthDate >= minBirth
                             && x.BirthDate <= maxBirth)
                    .Select(x => x.ContactId).ToListAsync();
            }

            var age = ParseInt(c.ValueJson);
            var threshold = today.AddYears(-age);

            return op switch
            {
                "GTE" => await _db.Contacts
                    .Where(x => x.BirthDate != null && x.BirthDate <= threshold)
                    .Select(x => x.ContactId).ToListAsync(),
                "LTE" => await _db.Contacts
                    .Where(x => x.BirthDate != null && x.BirthDate >= threshold)
                    .Select(x => x.ContactId).ToListAsync(),
                "LT" => await _db.Contacts
                    .Where(x => x.BirthDate != null && x.BirthDate > threshold)
                    .Select(x => x.ContactId).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // DERIVED ? EMAIL DOMAIN
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateEmailDomainAsync(SegmentNodeRuleCondition c)
        {
            var op = NormalizeOperator(c.Operator);
            var contacts = await _db.Contacts
                .Where(x => x.Email != null && x.Email.Contains("@"))
                .Select(x => new { x.ContactId, x.Email })
                .ToListAsync();

            return op switch
            {
                "IN" => contacts.Where(x => ParseStringArray(c.ValueJson)
                                .Contains(GetDomain(x.Email!)))
                                .Select(x => x.ContactId).ToList(),
                "NOT_IN" => contacts.Where(x => !ParseStringArray(c.ValueJson)
                                .Contains(GetDomain(x.Email!)))
                                .Select(x => x.ContactId).ToList(),
                "CONTAINS" => contacts.Where(x => GetDomain(x.Email!)
                                .Contains(ParseString(c.ValueJson)))
                                .Select(x => x.ContactId).ToList(),
                _ => new List<int>()
            };
        }

        private static string GetDomain(string email)
        {
            var idx = email.IndexOf('@');
            return idx >= 0 ? email[(idx + 1)..].ToLowerInvariant() : "";
        }

        // ---------------------------------------------------------------------
        // AGGREGATE SUM ? TOTAL SPEND
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateTotalSpendAsync(SegmentNodeRuleCondition c)
        {
            var op = NormalizeOperator(c.Operator);

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                return await _db.Transactions
                    .GroupBy(t => t.ContactId)
                    .Where(g => g.Sum(t => t.TotalCost) >= (decimal)range.Min
                             && g.Sum(t => t.TotalCost) <= (decimal)range.Max)
                    .Select(g => g.Key).ToListAsync();
            }

            var val = ParseDecimal(c.ValueJson);
            return op switch
            {
                "LT" => await _db.Transactions.GroupBy(t => t.ContactId)
                    .Where(g => g.Sum(t => t.TotalCost) < val).Select(g => g.Key).ToListAsync(),
                "GTE" => await _db.Transactions.GroupBy(t => t.ContactId)
                    .Where(g => g.Sum(t => t.TotalCost) >= val).Select(g => g.Key).ToListAsync(),
                "LTE" => await _db.Transactions.GroupBy(t => t.ContactId)
                    .Where(g => g.Sum(t => t.TotalCost) <= val).Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // AGGREGATE ? AVERAGE TRANSACTION VALUE
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateAvgTransactionAsync(SegmentNodeRuleCondition c)
        {
            var op = NormalizeOperator(c.Operator);

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                return await _db.Transactions
                    .GroupBy(t => t.ContactId)
                    .Where(g => g.Average(t => t.TotalCost) >= (decimal)range.Min
                             && g.Average(t => t.TotalCost) <= (decimal)range.Max)
                    .Select(g => g.Key).ToListAsync();
            }

            var val = ParseDecimal(c.ValueJson);
            return op switch
            {
                "LT" => await _db.Transactions.GroupBy(t => t.ContactId)
                    .Where(g => g.Average(t => t.TotalCost) < val).Select(g => g.Key).ToListAsync(),
                "GTE" => await _db.Transactions.GroupBy(t => t.ContactId)
                    .Where(g => g.Average(t => t.TotalCost) >= val).Select(g => g.Key).ToListAsync(),
                "LTE" => await _db.Transactions.GroupBy(t => t.ContactId)
                    .Where(g => g.Average(t => t.TotalCost) <= val).Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // AGGREGATE SUM ? TOTAL DWELL
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateTotalDwellAsync(SegmentNodeRuleCondition c)
        {
            var op = NormalizeOperator(c.Operator);

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                return await _db.Visits.Where(v => v.DwellMinutes != null)
                    .GroupBy(v => v.ContactId)
                    .Where(g => g.Sum(v => v.DwellMinutes!.Value) >= range.Min
                             && g.Sum(v => v.DwellMinutes!.Value) <= range.Max)
                    .Select(g => g.Key).ToListAsync();
            }

            var val = ParseInt(c.ValueJson);
            return op switch
            {
                "LT" => await _db.Visits.Where(v => v.DwellMinutes != null).GroupBy(v => v.ContactId)
                    .Where(g => g.Sum(v => v.DwellMinutes!.Value) < val).Select(g => g.Key).ToListAsync(),
                "LTE" => await _db.Visits.Where(v => v.DwellMinutes != null).GroupBy(v => v.ContactId)
                    .Where(g => g.Sum(v => v.DwellMinutes!.Value) <= val).Select(g => g.Key).ToListAsync(),
                "GTE" => await _db.Visits.Where(v => v.DwellMinutes != null).GroupBy(v => v.ContactId)
                    .Where(g => g.Sum(v => v.DwellMinutes!.Value) >= val).Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // AGGREGATE MAX ? AVG DWELL
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateAvgDwellAsync(SegmentNodeRuleCondition c)
        {
            var op = NormalizeOperator(c.Operator);

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                return await _db.Visits.Where(v => v.DwellMinutes != null)
                    .GroupBy(v => v.ContactId)
                    .Where(g => g.Average(v => v.DwellMinutes!.Value) >= range.Min
                             && g.Average(v => v.DwellMinutes!.Value) <= range.Max)
                    .Select(g => g.Key).ToListAsync();
            }

            var val = ParseInt(c.ValueJson);
            return op switch
            {
                "LT" => await _db.Visits.Where(v => v.DwellMinutes != null).GroupBy(v => v.ContactId)
                    .Where(g => g.Average(v => v.DwellMinutes!.Value) < val).Select(g => g.Key).ToListAsync(),
                "LTE" => await _db.Visits.Where(v => v.DwellMinutes != null).GroupBy(v => v.ContactId)
                    .Where(g => g.Average(v => v.DwellMinutes!.Value) <= val).Select(g => g.Key).ToListAsync(),
                "GTE" => await _db.Visits.Where(v => v.DwellMinutes != null).GroupBy(v => v.ContactId)
                    .Where(g => g.Average(v => v.DwellMinutes!.Value) >= val).Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // AGGREGATE COUNT ? VISIT COUNT
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateVisitCountAsync(SegmentNodeRuleCondition c)
        {
            if (string.Equals(c.FieldName, "VisitCount", StringComparison.Ordinal))
            {
                if (c.NodeCode is 5460 or 5776)
                    return await EvaluateHasInteractedWithAsync(c);

                return await EvaluateVisitCountAllTimeAsync(c);
            }

            return await EvaluateVisitCount12MonthsAsync(c);
        }

        private async Task<List<int>> EvaluateVisitCount12MonthsAsync(SegmentNodeRuleCondition c)
        {
            var since = DateTime.Today.AddYears(-1);

            var countsByContact = await _db.Visits
                .Where(v => v.VisitDateTime >= since)
                .GroupBy(v => v.ContactId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count);

            return await ApplyCountFilterAsync(countsByContact, c);
        }

        private async Task<List<int>> EvaluateVisitCountAllTimeAsync(SegmentNodeRuleCondition c)
        {
            var countsByContact = await _db.Visits
                .GroupBy(v => v.ContactId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count);

            return await ApplyCountFilterAsync(countsByContact, c);
        }

        private async Task<List<int>> ApplyCountFilterAsync(
            Dictionary<int, int> countsByContact,
            SegmentNodeRuleCondition c)
        {
            var op = NormalizeOperator(c.Operator);
            var allContactIds = await _db.Contacts
                .Select(x => x.ContactId)
                .ToListAsync();

            int CountFor(int contactId)
                => countsByContact.TryGetValue(contactId, out var value) ? value : 0;

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                return allContactIds
                    .Where(id =>
                    {
                        var count = CountFor(id);
                        return count >= range.Min && count <= range.Max;
                    })
                    .ToList();
            }

            var target = ParseInt(c.ValueJson);
            return op switch
            {
                "EQ" => allContactIds.Where(id => CountFor(id) == target).ToList(),
                "GTE" => allContactIds.Where(id => CountFor(id) >= target).ToList(),
                "LTE" => allContactIds.Where(id => CountFor(id) <= target).ToList(),
                "LT" => allContactIds.Where(id => CountFor(id) < target).ToList(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // LOCATIONS
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateHomeSiteAsync(SegmentNodeRuleCondition c)
            => await _db.Visits
                .Where(v => v.LocationId != null)
                .GroupBy(v => v.ContactId)
                .Where(g => g.Any())
                .Select(g => g.Key)
                .ToListAsync();

        private async Task<List<int>> EvaluateFavouriteSiteAsync(SegmentNodeRuleCondition c)
            => await _db.Contacts
                .Where(x => x.FavouriteLocationId != null)
                .Select(x => x.ContactId)
                .ToListAsync();

        private async Task<List<int>> EvaluatePreferredSiteAsync(SegmentNodeRuleCondition c)
            => await _db.Contacts
                .Where(x => x.PreferredLocationId != null)
                .Select(x => x.ContactId)
                .ToListAsync();

        private async Task<List<int>> EvaluateLastSiteAsync(SegmentNodeRuleCondition c)
            => await _db.Visits
                .Where(v => v.LocationId != null)
                .GroupBy(v => v.ContactId)
                .Where(g => g.Any())
                .Select(g => g.Key)
                .ToListAsync();

        private async Task<List<int>> EvaluateHasVisitedAsync(SegmentNodeRuleCondition c)
            => await _db.Visits
                .Select(v => v.ContactId)
                .Distinct()
                .ToListAsync();

        private async Task<List<int>> EvaluateHasInteractedWithAsync(SegmentNodeRuleCondition c)
        {
            var visitCounts = await _db.Visits
                .GroupBy(v => v.ContactId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count);

            var bookingCounts = await _db.Bookings
                .GroupBy(b => b.ContactId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count);

            var transactionCounts = await _db.Transactions
                .GroupBy(t => t.ContactId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count);

            var interactionCounts = new Dictionary<int, int>();

            foreach (var kv in visitCounts)
                interactionCounts[kv.Key] = kv.Value;

            foreach (var kv in bookingCounts)
                interactionCounts[kv.Key] = interactionCounts.TryGetValue(kv.Key, out var current)
                    ? current + kv.Value
                    : kv.Value;

            foreach (var kv in transactionCounts)
                interactionCounts[kv.Key] = interactionCounts.TryGetValue(kv.Key, out var current)
                    ? current + kv.Value
                    : kv.Value;

            return await ApplyCountFilterAsync(interactionCounts, c);
        }

        // ---------------------------------------------------------------------
        // AGGREGATE COUNT ? DISTINCT LOCATIONS
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateDistinctLocationsAsync(SegmentNodeRuleCondition c)
        {
            var op = NormalizeOperator(c.Operator);
            var count = ParseInt(c.ValueJson);

            return op switch
            {
                "EQ" => await _db.Visits.Where(v => v.LocationId != null).GroupBy(v => v.ContactId)
                    .Where(g => g.Select(v => v.LocationId).Distinct().Count() == count)
                    .Select(g => g.Key).ToListAsync(),
                "GTE" => await _db.Visits.Where(v => v.LocationId != null).GroupBy(v => v.ContactId)
                    .Where(g => g.Select(v => v.LocationId).Distinct().Count() >= count)
                    .Select(g => g.Key).ToListAsync(),
                "LTE" => await _db.Visits.Where(v => v.LocationId != null).GroupBy(v => v.ContactId)
                    .Where(g => g.Select(v => v.LocationId).Distinct().Count() <= count)
                    .Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // AGGREGATE MAX ? DAYS SINCE LAST VISIT
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateDaysSinceLastVisitAsync(SegmentNodeRuleCondition c)
        {
            var today = DateTime.Today;
            var op = NormalizeOperator(c.Operator);

            if (op == "IS_NULL")
                return await _db.Contacts
                    .Where(x => !_db.Visits.Any(v => v.ContactId == x.ContactId))
                    .Select(x => x.ContactId).ToListAsync();

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                var maxDate = today.AddDays(-range.Min);
                var minDate = today.AddDays(-range.Max);
                return await _db.Visits
                    .GroupBy(v => v.ContactId)
                    .Where(g => g.Max(v => v.VisitDateTime) >= minDate
                             && g.Max(v => v.VisitDateTime) <= maxDate)
                    .Select(g => g.Key).ToListAsync();
            }

            var days = ParseInt(c.ValueJson);
            var threshold = today.AddDays(-days);

            return op switch
            {
                "LTE" => await _db.Visits.GroupBy(v => v.ContactId)
                    .Where(g => g.Max(v => v.VisitDateTime) >= threshold)
                    .Select(g => g.Key).ToListAsync(),
                "GTE" => await _db.Visits.GroupBy(v => v.ContactId)
                    .Where(g => g.Max(v => v.VisitDateTime) <= threshold)
                    .Select(g => g.Key).ToListAsync(),
                "EQ" => await _db.Visits.GroupBy(v => v.ContactId)
                    .Where(g => g.Max(v => v.VisitDateTime).Date == today.AddDays(-days))
                    .Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // DERIVED ? VISIT DAY OF WEEK  ? CORRIG?
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateVisitDayOfWeekAsync(SegmentNodeRuleCondition c)
        {
            var dayName = ParseString(c.ValueJson);
            var dayMap = new Dictionary<string, DayOfWeek>(StringComparer.OrdinalIgnoreCase)
            {
                { "Monday",    DayOfWeek.Monday    },
                { "Tuesday",   DayOfWeek.Tuesday   },
                { "Wednesday", DayOfWeek.Wednesday },
                { "Thursday",  DayOfWeek.Thursday  },
                { "Friday",    DayOfWeek.Friday    },
                { "Saturday",  DayOfWeek.Saturday  },
                { "Sunday",    DayOfWeek.Sunday    },
            };

            if (!dayMap.TryGetValue(dayName, out var dow)) return new List<int>();

            // Chargement en m?moire puis filtre C# pour ?viter l'erreur EF Core
            var visits = await _db.Visits
                .Select(v => new { v.ContactId, v.VisitDateTime })
                .ToListAsync();

            return visits
                .Where(v => v.VisitDateTime.DayOfWeek == dow)
                .Select(v => v.ContactId)
                .Distinct()
                .ToList();
        }

        // ---------------------------------------------------------------------
        // DERIVED ? VISIT HOUR
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateVisitHourAsync(SegmentNodeRuleCondition c)
        {
            var range = ParseMinMax(c.ValueJson);
            return await _db.Visits
                .Where(v => v.VisitDateTime.Hour >= range.Min
                         && v.VisitDateTime.Hour < range.Max)
                .Select(v => v.ContactId).Distinct().ToListAsync();
        }

        // ---------------------------------------------------------------------
        // DERIVED ? TYPICAL DAY
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateTypicalDayAsync(SegmentNodeRuleCondition c)
        {
            var dayName = ParseString(c.ValueJson);
            var dayMap = new Dictionary<string, DayOfWeek>(StringComparer.OrdinalIgnoreCase)
            {
                { "Monday",    DayOfWeek.Monday    },
                { "Tuesday",   DayOfWeek.Tuesday   },
                { "Wednesday", DayOfWeek.Wednesday },
                { "Thursday",  DayOfWeek.Thursday  },
                { "Friday",    DayOfWeek.Friday    },
                { "Saturday",  DayOfWeek.Saturday  },
                { "Sunday",    DayOfWeek.Sunday    },
            };

            if (!dayMap.TryGetValue(dayName, out var targetDow)) return new List<int>();

            var visits = await _db.Visits
                .Select(v => new { v.ContactId, v.VisitDateTime }).ToListAsync();

            return visits
                .GroupBy(v => v.ContactId)
                .Where(g => g.GroupBy(v => v.VisitDateTime.DayOfWeek)
                             .OrderByDescending(d => d.Count()).First().Key == targetDow)
                .Select(g => g.Key).ToList();
        }

        // ---------------------------------------------------------------------
        // DERIVED ? TYPICAL HOUR
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateTypicalHourAsync(SegmentNodeRuleCondition c)
        {
            var range = ParseMinMax(c.ValueJson);
            var visits = await _db.Visits
                .Select(v => new { v.ContactId, v.VisitDateTime }).ToListAsync();

            return visits
                .GroupBy(v => v.ContactId)
                .Where(g =>
                {
                    var h = g.GroupBy(v => v.VisitDateTime.Hour)
                             .OrderByDescending(x => x.Count()).First().Key;
                    return h >= range.Min && h < range.Max;
                })
                .Select(g => g.Key).ToList();
        }

        // ---------------------------------------------------------------------
        // SURVEY ? PARTICIPATION
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateSurveyParticipationAsync(SegmentNodeRuleCondition c)
        {
            var status = ParseString(c.ValueJson);

            if (status.Equals("NotParticipated", StringComparison.OrdinalIgnoreCase))
            {
                var withStatus = await _db.Surveys
                    .Where(s => s.Status == "NotParticipated")
                    .Select(s => s.ContactId).Distinct().ToListAsync();

                if (withStatus.Any()) return withStatus;

                return await _db.Contacts
                    .Where(x => !_db.Surveys.Any(s => s.ContactId == x.ContactId))
                    .Select(x => x.ContactId).ToListAsync();
            }

            return await _db.Surveys
                .Where(s => s.Status == status)
                .Select(s => s.ContactId).Distinct().ToListAsync();
        }

        // ---------------------------------------------------------------------
        // SURVEY ? RECENCY
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateSurveyRecencyAsync(SegmentNodeRuleCondition c)
        {
            var today = DateTime.Today;
            var op = NormalizeOperator(c.Operator);

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                var maxDate = today.AddDays(-range.Min);
                var minDate = today.AddDays(-range.Max);
                return await _db.Surveys
                    .Where(s => s.Status == "Completed")
                    .GroupBy(s => s.ContactId)
                    .Where(g => g.Max(s => s.SurveyDateTime) >= minDate
                             && g.Max(s => s.SurveyDateTime) <= maxDate)
                    .Select(g => g.Key).ToListAsync();
            }

            var days = ParseInt(c.ValueJson);
            var threshold = today.AddDays(-days);

            return op switch
            {
                "LTE" => await _db.Surveys.Where(s => s.Status == "Completed").GroupBy(s => s.ContactId)
                    .Where(g => g.Max(s => s.SurveyDateTime) >= threshold)
                    .Select(g => g.Key).ToListAsync(),
                "GTE" => await _db.Surveys.Where(s => s.Status == "Completed").GroupBy(s => s.ContactId)
                    .Where(g => g.Max(s => s.SurveyDateTime) <= threshold)
                    .Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // SURVEY ? FREQUENCY
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateSurveyFrequencyAsync(SegmentNodeRuleCondition c)
        {
            var op = NormalizeOperator(c.Operator);

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                return await _db.Surveys
                    .Where(s => s.Status == "Completed")
                    .GroupBy(s => s.ContactId)
                    .Where(g => g.Count() >= range.Min && g.Count() <= range.Max)
                    .Select(g => g.Key).ToListAsync();
            }

            var count = ParseInt(c.ValueJson);
            return op switch
            {
                "EQ" => await _db.Surveys.Where(s => s.Status == "Completed").GroupBy(s => s.ContactId)
                    .Where(g => g.Count() == count).Select(g => g.Key).ToListAsync(),
                "GTE" => await _db.Surveys.Where(s => s.Status == "Completed").GroupBy(s => s.ContactId)
                    .Where(g => g.Count() >= count).Select(g => g.Key).ToListAsync(),
                "LTE" => await _db.Surveys.Where(s => s.Status == "Completed").GroupBy(s => s.ContactId)
                    .Where(g => g.Count() <= count).Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // GIFT CARD ? PURCHASE RECENCY
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateGiftCardRecencyAsync(SegmentNodeRuleCondition c)
        {
            var today = DateTime.Today;
            var op = NormalizeOperator(c.Operator);

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                var maxDate = today.AddDays(-range.Min);
                var minDate = today.AddDays(-range.Max);
                return await _db.Transactions
                    .Where(t => t.IsGiftCard)
                    .GroupBy(t => t.ContactId)
                    .Where(g => g.Max(t => t.TransactionDateTime) >= minDate
                             && g.Max(t => t.TransactionDateTime) <= maxDate)
                    .Select(g => g.Key).ToListAsync();
            }

            var days = ParseInt(c.ValueJson);
            var threshold = today.AddDays(-days);

            return op switch
            {
                // LT et LTE : achat effectue dans les derniers X jours
                "LT" or "LTE" => await _db.Transactions.Where(t => t.IsGiftCard).GroupBy(t => t.ContactId)
                    .Where(g => g.Max(t => t.TransactionDateTime) >= threshold)
                    .Select(g => g.Key).ToListAsync(),
                // GT et GTE : achat effectue il y a plus de X jours
                "GT" or "GTE" => await _db.Transactions.Where(t => t.IsGiftCard).GroupBy(t => t.ContactId)
                    .Where(g => g.Max(t => t.TransactionDateTime) <= threshold)
                    .Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // GIFT CARD ? TOTAL VALUE
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateGiftCardTotalValueAsync(SegmentNodeRuleCondition c)
        {
            var op = NormalizeOperator(c.Operator);

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                return await _db.Transactions.Where(t => t.IsGiftCard)
                    .GroupBy(t => t.ContactId)
                    .Where(g => g.Sum(t => t.TotalCost) >= (decimal)range.Min
                             && g.Sum(t => t.TotalCost) <= (decimal)range.Max)
                    .Select(g => g.Key).ToListAsync();
            }

            var val = ParseDecimal(c.ValueJson);
            return op switch
            {
                "LT" => await _db.Transactions.Where(t => t.IsGiftCard).GroupBy(t => t.ContactId)
                    .Where(g => g.Sum(t => t.TotalCost) < val).Select(g => g.Key).ToListAsync(),
                "GTE" => await _db.Transactions.Where(t => t.IsGiftCard).GroupBy(t => t.ContactId)
                    .Where(g => g.Sum(t => t.TotalCost) >= val).Select(g => g.Key).ToListAsync(),
                "LTE" => await _db.Transactions.Where(t => t.IsGiftCard).GroupBy(t => t.ContactId)
                    .Where(g => g.Sum(t => t.TotalCost) <= val).Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // POPUP — condition dynamique saisie par l'utilisateur
        // Construit la requête SQL directement depuis les champs du SelectionRuleDto
        // sans passer par SegmentNodeRuleConditions.
        // ---------------------------------------------------------------------

        // Cache config noeud (PopupDbColumn + PopupDbFilterValue) charge depuis BDD
        private Dictionary<int, (string? DbColumn, string? DbFilter)>? _nodeConfigCache;

        private async Task<(string? DbColumn, string? DbFilter)> GetNodeConfigAsync(int nodeCode)
        {
            if (_nodeConfigCache == null)
            {
                var nodes = await _db.SegmentNodes.AsNoTracking()
                    .Where(n => n.IsPopupEnabled && n.IsActive)
                    .ToListAsync();
                _nodeConfigCache = nodes.ToDictionary(
                    n => n.NodeCode,
                    n => (n.PopupDbColumn, n.PopupDbFilterValue));
            }
            return _nodeConfigCache.TryGetValue(nodeCode, out var cfg) ? cfg : (null, null);
        }

        // MOTEUR POPUP DYNAMIQUE
        // Dispatch sur (calcType, entity) uniquement.
        // dbColumn et dbFilter sont lus depuis la BDD — zero code pour un nouveau POPUP.
        private async Task<List<int>> EvaluatePopupAsync(SelectionRuleDto popup)
        {
            if (string.IsNullOrWhiteSpace(popup.PopupEntityName) ||
                string.IsNullOrWhiteSpace(popup.PopupFieldName) ||
                string.IsNullOrWhiteSpace(popup.PopupOperator))
                return new List<int>();

            var condition = BuildConditionFromPopup(popup);
            var entity = (popup.PopupEntityName ?? "").Trim().ToLowerInvariant();
            var field = (popup.PopupFieldName ?? "").Trim();
            var calcType = (popup.PopupCalculationType ?? "").Trim().ToUpperInvariant();

            // Charger dbColumn et dbFilter depuis la BDD (cache apres premier appel)
            var (dbColumn, dbFilter) = popup.NodeCode.HasValue
                ? await GetNodeConfigAsync(popup.NodeCode.Value)
                : (null, null);

            // Fallback si PopupDbColumn pas encore en BDD
            dbColumn ??= DeriveDbColumn(entity, field);
            dbFilter ??= DeriveDbFilter(entity, field);

            return (calcType, entity) switch
            {
                // EmailLogs DYNAMIQUE par dbColumn — nouveau POPUP = zero code
                ("AGGREGATE_MAX", "emaillogs") => await EvaluateEmailLogsMaxAsync(dbColumn ?? "OpenedAt", condition),
                ("AGGREGATE_COUNT", "emaillogs") when field == "OpenLast6Months"
                                                 => await EvaluateOpenLast6MonthsAsync(condition),
                ("AGGREGATE_COUNT", "emaillogs") => await EvaluateEmailLogsCountAsync(dbColumn ?? "OpenedAt", condition),

                // SmsLogs DYNAMIQUE par dbFilter (statut) — nouveau statut = zero code
                ("AGGREGATE_MAX", "smslogs") => await EvaluateSmsRecencyAsync(condition, dbFilter ?? "Delivered"),

                // Visits
                ("AGGREGATE_MAX", "visits") when field == "DaysSinceLastVisit"
                                                 => await EvaluateDaysSinceLastVisitAsync(condition),
                ("AGGREGATE_MAX", "visits") => await EvaluateAvgDwellAsync(condition),
                ("AGGREGATE_COUNT", "visits") when field == "VisitCount12Months"
                                                 => await EvaluateVisitCountPopupAsync(condition, popup.PopupPeriodDays),
                ("AGGREGATE_COUNT", "visits") => await EvaluateDistinctLocationsAsync(condition),
                ("AGGREGATE_SUM", "visits") => await EvaluateTotalDwellAsync(condition),
                ("DERIVED", "visits") when field == "VisitHour"
                                                 => await EvaluateVisitHourAsync(condition),
                ("DERIVED", "visits") => await EvaluateTypicalHourAsync(condition),

                // Transactions
                ("AGGREGATE_SUM", "transactions") when field == "TotalSpend"
                                                    => await EvaluateTotalSpendPopupAsync(condition, popup.PopupPeriodDays),
                ("AGGREGATE_SUM", "transactions") => await EvaluateAvgTransactionAsync(condition),
                ("GIFTCARD", "transactions") when field == "TransactionDateTime"
                                                    => await EvaluateGiftCardRecencyAsync(condition),
                ("GIFTCARD", "transactions") => await EvaluateGiftCardTotalValueAsync(condition),

                // Contacts
                ("DERIVED", "contacts") => await EvaluateAgePopupAsync(condition),

                // Surveys
                ("SURVEY", "surveys") when field == "Recency"
                                                 => await EvaluateSurveyRecencyAsync(condition),
                ("SURVEY", "surveys") => await EvaluateSurveyFrequencyAsync(condition),

                _ => new List<int>()
            };
        }

        // Generique EmailLogs — dispatch par colonne DB (reuse les methodes existantes)
        private async Task<List<int>> EvaluateEmailLogsMaxAsync(string dbColumn, SegmentNodeRuleCondition c)
        {
            return dbColumn.ToLowerInvariant() switch
            {
                "clickedat" => await EvaluateClickRecencyAsync(c),
                _ => await EvaluateOpenRecencyAsync(c)
            };
        }

        private async Task<List<int>> EvaluateEmailLogsCountAsync(string dbColumn, SegmentNodeRuleCondition c)
        {
            return dbColumn.ToLowerInvariant() switch
            {
                "clickedat" => await EvaluateClickFrequencyAsync(c),
                _ => await EvaluateOpenFrequencyAsync(c)
            };
        }

        // Fallback si PopupDbColumn non encore rempli en BDD
        private static string? DeriveDbColumn(string entity, string field) => (entity, field) switch
        {
            ("emaillogs", var f) when f.StartsWith("Click") => "ClickedAt",
            ("emaillogs", _) => "OpenedAt",
            ("smslogs", _) => "SentAt",
            ("visits", _) => "VisitDateTime",
            ("transactions", _) => "TotalCost",
            ("contacts", _) => "BirthDate",
            ("surveys", _) => "SurveyDateTime",
            _ => null
        };

        private static string? DeriveDbFilter(string entity, string field) => (entity, field) switch
        {
            ("smslogs", "SmsDeliveredRecency") => "Delivered",
            ("smslogs", "SmsNotDeliveredRecency") => "NotDelivered",
            ("smslogs", "SmsUnknownRecency") => "Unknown",
            _ => null
        };

        /// <summary>
        /// Construit une SegmentNodeRuleCondition temporaire depuis un SelectionRuleDto popup.
        /// Permet de réutiliser toutes les méthodes d'évaluation existantes sans les dupliquer.
        /// </summary>
        private static SegmentNodeRuleCondition BuildConditionFromPopup(SelectionRuleDto popup)
        {
            var op = (popup.PopupOperator ?? "GT").Trim().ToUpperInvariant();
            var value = popup.PopupValue ?? 0;
            var valueMax = popup.PopupValueMax ?? 0;

            string valueJson = op switch
            {
                "BETWEEN" => $"{{\"min\":{value},\"max\":{valueMax}}}",
                "IS_NULL" or "IS_NOT_NULL" or "NOT_NULL" => string.Empty,
                _ => value.ToString("F0")
            };

            return new SegmentNodeRuleCondition
            {
                EntityName = popup.PopupEntityName ?? "",
                FieldName = popup.PopupFieldName ?? "",
                CalculationType = popup.PopupCalculationType ?? "",
                GroupLogic = "AND",
                Operator = op,
                ValueJson = valueJson,
                SortOrder = 1
            };
        }

        /// <summary>
        /// TotalSpend avec filtre de période optionnel.
        /// Si periodDays est null ? toutes les transactions.
        /// Si periodDays = 30 ? seulement les 30 derniers jours.
        /// </summary>
        private async Task<List<int>> EvaluateTotalSpendPopupAsync(
            SegmentNodeRuleCondition c, int? periodDays)
        {
            var op = NormalizeOperator(c.Operator);
            var since = periodDays.HasValue
                ? (DateTime?)DateTime.Today.AddDays(-periodDays.Value)
                : null;

            var query = since.HasValue
                ? _db.Transactions.Where(t => t.TransactionDateTime >= since.Value)
                : _db.Transactions.AsQueryable();

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                return await query.GroupBy(t => t.ContactId)
                    .Where(g => g.Sum(t => t.TotalCost) >= (decimal)range.Min
                             && g.Sum(t => t.TotalCost) <= (decimal)range.Max)
                    .Select(g => g.Key).ToListAsync();
            }

            var val = ParseDecimal(c.ValueJson);
            return op switch
            {
                "GT" => await query.GroupBy(t => t.ContactId)
                    .Where(g => g.Sum(t => t.TotalCost) > val).Select(g => g.Key).ToListAsync(),
                "GTE" => await query.GroupBy(t => t.ContactId)
                    .Where(g => g.Sum(t => t.TotalCost) >= val).Select(g => g.Key).ToListAsync(),
                "LT" => await query.GroupBy(t => t.ContactId)
                    .Where(g => g.Sum(t => t.TotalCost) < val).Select(g => g.Key).ToListAsync(),
                "LTE" => await query.GroupBy(t => t.ContactId)
                    .Where(g => g.Sum(t => t.TotalCost) <= val).Select(g => g.Key).ToListAsync(),
                _ => new List<int>()
            };
        }

        /// <summary>
        /// VisitCount avec filtre de période optionnel.
        /// Si periodDays est null ? 12 mois (comportement existant).
        /// Si periodDays = 30 ? 30 derniers jours.
        /// </summary>
        private async Task<List<int>> EvaluateVisitCountPopupAsync(
            SegmentNodeRuleCondition c, int? periodDays)
        {
            var since = periodDays.HasValue
                ? DateTime.Today.AddDays(-periodDays.Value)
                : DateTime.Today.AddYears(-1);

            var countsByContact = await _db.Visits
                .Where(v => v.VisitDateTime >= since)
                .GroupBy(v => v.ContactId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count);

            return await ApplyCountFilterAsync(countsByContact, c);
        }

        /// <summary>
        /// Age avec opérateur libre (GT, LT, GTE, LTE, BETWEEN, EQ).
        /// </summary>
        private async Task<List<int>> EvaluateAgePopupAsync(SegmentNodeRuleCondition c)
        {
            var op = NormalizeOperator(c.Operator);
            var today = DateTime.Today;

            if (op == "IS_NULL")
            {
                return await _db.Contacts
                    .Where(x => x.BirthDate == null)
                    .Select(x => x.ContactId).ToListAsync();
            }

            if (op is "IS_NOT_NULL" or "NOT_NULL")
            {
                return await _db.Contacts
                    .Where(x => x.BirthDate != null)
                    .Select(x => x.ContactId).ToListAsync();
            }

            if (op == "BETWEEN")
            {
                var range = ParseMinMax(c.ValueJson);
                var minDate = today.AddYears(-(range.Max + 1)).AddDays(1);
                var maxDate = today.AddYears(-range.Min);
                return await _db.Contacts
                    .Where(x => x.BirthDate != null
                             && x.BirthDate.Value >= minDate
                             && x.BirthDate.Value <= maxDate)
                    .Select(x => x.ContactId).ToListAsync();
            }

            var age = ParseInt(c.ValueJson);
            var ageDate = today.AddYears(-age);
            return op switch
            {
                "EQ" => await _db.Contacts
                    .Where(x => x.BirthDate != null
                             && x.BirthDate.Value >= ageDate.AddYears(-1).AddDays(1)
                             && x.BirthDate.Value <= ageDate)
                    .Select(x => x.ContactId).ToListAsync(),
                "GTE" => await _db.Contacts
                    .Where(x => x.BirthDate != null && x.BirthDate.Value <= ageDate)
                    .Select(x => x.ContactId).ToListAsync(),
                "GT" => await _db.Contacts
                    .Where(x => x.BirthDate != null && x.BirthDate.Value < ageDate)
                    .Select(x => x.ContactId).ToListAsync(),
                "LTE" => await _db.Contacts
                    .Where(x => x.BirthDate != null && x.BirthDate.Value >= ageDate)
                    .Select(x => x.ContactId).ToListAsync(),
                "LT" => await _db.Contacts
                    .Where(x => x.BirthDate != null && x.BirthDate.Value > ageDate)
                    .Select(x => x.ContactId).ToListAsync(),
                _ => new List<int>()
            };
        }

        // ---------------------------------------------------------------------
        // SAVED SELECTION
        // ---------------------------------------------------------------------

        private async Task<List<int>> EvaluateSavedSelectionAsync(SelectionRuleDto saved)
        {
            if (!saved.AudienceId.HasValue) return new List<int>();

            var audience = await _db.Audiences.AsNoTracking()
                .FirstOrDefaultAsync(a => a.AudienceId == saved.AudienceId.Value);
            if (audience == null) return new List<int>();

            if (saved.Mode?.ToLowerInvariant() == "snapshot")
                return await _db.AudienceMembers
                    .Where(m => m.AudienceId == saved.AudienceId.Value)
                    .Select(m => m.ContactId).ToListAsync();

            var rules = JsonSerializer.Deserialize<SelectionRuleDto>(
                audience.RulesJson,
                new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase });

            return rules == null ? new List<int>() : await EvaluateRuleAsync(rules);
        }

        // ---------------------------------------------------------------------
        // CACHE
        // ---------------------------------------------------------------------

        private async Task LoadConditionCacheAsync()
        {
            if (_conditionCache != null) return;
            var conditions = await _db.SegmentNodeRuleConditions.AsNoTracking().ToListAsync();
            _conditionCache = conditions
                .GroupBy(c => c.NodeCode)
                .ToDictionary(g => g.Key, g => g.ToList());
        }

        // ---------------------------------------------------------------------
        // PARSERS
        // ---------------------------------------------------------------------

        private static string NormalizeLogicToken(string? value, string fallback = "")
        {
            if (string.IsNullOrWhiteSpace(value))
                return fallback;

            return value.Trim().ToUpperInvariant();
        }

        private static string NormalizeOperator(string? value)
            => NormalizeLogicToken(value);
        private static string ParseString(string? json)
        {
            if (string.IsNullOrEmpty(json)) return string.Empty;
            try { return JsonDocument.Parse(json).RootElement.GetString() ?? string.Empty; }
            catch { return json.Trim('"'); }
        }

        private static int ParseInt(string? json)
        {
            if (string.IsNullOrEmpty(json)) return 0;
            try
            {
                var el = JsonDocument.Parse(json).RootElement;
                return el.ValueKind == JsonValueKind.Number ? el.GetInt32() : 0;
            }
            catch { return int.TryParse(json, out var i) ? i : 0; }
        }

        private static decimal ParseDecimal(string? json)
        {
            if (string.IsNullOrEmpty(json)) return 0;
            try
            {
                var el = JsonDocument.Parse(json).RootElement;
                return el.ValueKind == JsonValueKind.Number ? el.GetDecimal() : 0;
            }
            catch { return 0; }
        }

        private static bool ParseBool(string? json)
        {
            if (string.IsNullOrEmpty(json)) return false;
            return json.Trim().ToLower() is "true" or "1";
        }

        private static (int Min, int Max) ParseMinMax(string? json)
        {
            if (string.IsNullOrEmpty(json)) return (0, 0);
            try
            {
                using var doc = JsonDocument.Parse(json);
                var root = doc.RootElement;
                var min = root.TryGetProperty("min", out var minEl) ? minEl.GetInt32() : 0;
                var max = root.TryGetProperty("max", out var maxEl) ? maxEl.GetInt32() : int.MaxValue;
                return (min, max);
            }
            catch { return (0, 0); }
        }

        private static List<string> ParseStringArray(string? json)
        {
            if (string.IsNullOrEmpty(json)) return new List<string>();
            try
            {
                return JsonSerializer.Deserialize<List<string>>(json) ?? new List<string>();
            }
            catch { return new List<string>(); }
        }
    }
}
