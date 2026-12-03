using System.Text.Json;
using System.Text;
using System.Globalization;
using System.Text.RegularExpressions;
using CrmMarketing.Application.DTOs;
using CrmMarketing.Application.Interfaces;
using CrmMarketing.Infrastructure.Services;
using Microsoft.Data.SqlClient;
using Microsoft.AspNetCore.Mvc;

namespace CrmMarketing.API.Controllers;

[ApiController]
[Route("api/ai")]
public class AiController : ControllerBase
{
    private sealed class DescribeSegmentMeta
    {
        public int NodeCode { get; set; }
        public int? ParentNodeCode { get; set; }
        public string ParentLabel { get; set; } = "";
        public string Label { get; set; } = "";
        public string Path { get; set; } = "";
        public string Description { get; set; } = "";
    }

    private sealed class SegmentNodeMeta
    {
        public int NodeCode { get; init; }
        public int? ParentNodeCode { get; init; }
        public string Label { get; init; } = "";
        public string Description { get; init; } = "";
        public string NodeType { get; init; } = "GROUP";
        public string Path { get; init; } = "";
        public List<int> PathCodes { get; init; } = [];
        public int SortOrder { get; init; }
        public List<int> Children { get; } = [];

        // ── Champs POPUP ──────────────────────────────────────────────────────
        public bool IsPopupEnabled { get; init; }
        public string? PopupEntityName { get; init; }
        public string? PopupFieldName { get; init; }
        public string? PopupCalculationType { get; init; }
        public string? PopupOperators { get; init; }
        public string? PopupUnit { get; init; }
    }

    private sealed class ConjunctionFacts
    {
        public HashSet<string> Genders { get; } = new(StringComparer.OrdinalIgnoreCase);
        public HashSet<string> AgeBuckets { get; } = new(StringComparer.OrdinalIgnoreCase);
        public HashSet<string> SegmentStatuses { get; } = new(StringComparer.OrdinalIgnoreCase);

        public ConjunctionFacts Clone()
        {
            var clone = new ConjunctionFacts();
            foreach (var value in Genders)
                clone.Genders.Add(value);
            foreach (var value in AgeBuckets)
                clone.AgeBuckets.Add(value);
            foreach (var value in SegmentStatuses)
                clone.SegmentStatuses.Add(value);
            return clone;
        }
    }

    // ── C# extrait uniquement les POPUP numériques — le LLM gère les LEAFs ──
    private sealed class PreResolutionResult
    {
        // Règles POPUP résolues par le module numérique C# (age, visits, spend...)
        public List<SelectionRuleDto> LockedPopupRules { get; } = new();
        // True si au moins une règle POPUP est résolue
        public bool HasAnyResolved => LockedPopupRules.Count > 0;
    }

    // Mots vides à ignorer lors de la pré-résolution
    private static readonly HashSet<string> FillerWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "customers", "customer", "contacts", "contact", "people", "persons", "person",
        "users", "user", "clients", "client",
        "who", "are", "is", "the", "a", "an", "in", "on", "at", "for", "with",
        "and", "or", "but", "not", "my", "our", "their", "all", "every", "each",
        "give", "me", "show", "find", "get", "list", "want", "need", "looking",
        "search", "i", "that", "these", "those", "them", "they", "we", "to", "of",
        "from", "by", "has", "have", "been", "do", "does", "did", "would", "could",
        "should", "please", "can", "you", "help", "it", "its", "this", "be", "was",
        "were", "being", "had", "having", "what", "which", "there", "then", "than",
        "so", "if", "about", "up", "out", "no", "yes", "also", "just", "only",
        "des", "les", "les", "une", "un", "le", "la", "du", "de", "et", "ou",
        "qui", "sont", "est", "dans", "pour", "avec", "pas", "mon", "mes", "nos",
        "je", "tu", "il", "elle", "nous", "vous", "ils", "elles", "ce", "cette"
    };

    private sealed class GenerateConversationSession
    {
        public string Prompt { get; init; } = "";
        public SelectionRuleDto? PartialBuilderJson { get; set; }
        public List<ConversationTurn> History { get; set; } = [];
        public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    }

    private readonly ILlmService _llm;
    private readonly ISegmentTreeService _segments;
    private readonly IAiSessionStore _sessions;
    private static readonly TimeSpan GenerateSessionTtl = TimeSpan.FromHours(4);

    private static readonly Regex RootPathRegex = new(
        @"\s*\(\s*Root\s*>\s*[^)]*\)",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private static readonly Regex MultiSpaceRegex = new(
        @"\s{2,}",
        RegexOptions.Compiled);

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true
    };

    private static readonly Regex CompleteRuleRegex = new(
        @"\bComplete\s+rule\s*:.*$",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private static readonly Regex TechnicalRuleSeparatorRegex = new(
        @"\bTechnical\s*rule\s*:",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private static readonly Regex SentenceSplitRegex = new(
        @"[.;]+",
        RegexOptions.Compiled);

    private static readonly Regex ComparisonMarkerRegex = new(
        @"\b(different from|different than|unlike|as opposed to|compared to|versus|vs\.?|instead of)\b",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);



    // ── Regex et constantes nécessaires au feature Describe ────────────────────
    private static readonly Regex AgeLabelRegex = new(
        @"^\s*(\d{1,2}\s*-\s*\d{1,2}|\d{2}\+)\s*$",
        RegexOptions.Compiled);

    private static readonly Regex TimeRangeLabelRegex = new(
        @"^\s*\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}\s*$",
        RegexOptions.Compiled);

    private static readonly Regex NumericRangeLabelRegex = new(
        @"^\s*(\d+)\s*-\s*(\d+)\s*$",
        RegexOptions.Compiled);

    private static readonly Regex NumericPlusLabelRegex = new(
        @"^\s*(\d+)\s*\+\s*$",
        RegexOptions.Compiled);

    private static readonly Regex CurrencyRangeLabelRegex = new(
        @"^\s*([£$€])?\s*(\d+)\s*-\s*([£$€])?\s*(\d+)\s*$",
        RegexOptions.Compiled);

    private static readonly Regex CurrencyPlusLabelRegex = new(
        @"^\s*([£$€])?\s*(\d+)\s*\+\s*$",
        RegexOptions.Compiled);

    private static readonly Regex CurrencyLessThanLabelRegex = new(
        @"^\s*<\s*([£$€])?\s*(\d+)\s*$",
        RegexOptions.Compiled);


    private static readonly HashSet<string> ObviousNodeLabels =
        new(StringComparer.OrdinalIgnoreCase)
        {
            "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
            "Male", "Female", "Unknown",
            "Gmail", "Yahoo", "Hotmail", "Outlook", "AOL"
        };

    private static readonly HashSet<string> ComplexNodeLabels =
        new(StringComparer.OrdinalIgnoreCase)
        {
            "Loyal",
            "Frequent",
            "Infrequent",
            "Occasional",
            "Lapsed",
            "Long-term lapsed",
            "Long term lapsed",
            "Never",
            "Emailable",
            "Smsable",
            "Mailable",
            "Phoneable",
            "Started not completed",
            "Has Visited",
            "Has Interacted With"
        };



    private static readonly HashSet<string> CustomerStatusLabels =
        new(StringComparer.OrdinalIgnoreCase)
        {
            "Loyal",
            "Frequent",
            "Infrequent",
            "Occasional",
            "Lapsed",
            "Long-term lapsed",
            "Long term lapsed"
        };


    private static readonly string[] MarketingNoiseMarkers =
    [
        "rfm segment",
        "high-value",
        "high value",
        "highly engaged",
        "to be rewarded",
        "maximum engagement",
        "ready for campaigns",
        "ready for campaign",
        "ready for email marketing campaigns",
        "ready for marketing campaigns",
        "ideal for campaigns",
        "recommended for campaigns",
        "best for campaigns"
    ];

    private static readonly string[] TechnicalDefinitionMarkers =
    [
        "visit",
        "visits",
        "month",
        "months",
        "week",
        "weeks",
        "day",
        "days",
        "year",
        "years",
        "valid",
        "opt-in",
        "opt in",
        "consent",
        "email",
        "sms",
        "phone",
        "mobile",
        "postal",
        "address",
        "started",
        "completed",
        "interacted",
        "between",
        "at least",
        "at most",
        ">=",
        "<="
    ];

    private static readonly HashSet<string> GenericAudienceNames =
        new(StringComparer.OrdinalIgnoreCase)
        {
            "audience",
            "segmented audience",
            "target audience",
            "generated audience",
            "customer audience",
            "contacts audience"
        };

    private static readonly Dictionary<string, string> ChannelNameAliases =
        new(StringComparer.OrdinalIgnoreCase)
        {
            ["Emailable"] = "Email",
            ["Smsable"] = "SMS",
            ["Mailable"] = "Mail",
            ["Phoneable"] = "Phone",
            ["Email"] = "Email",
            ["SMS"] = "SMS",
            ["Mail"] = "Mail",
            ["Phone"] = "Phone"
        };

    private static readonly Dictionary<string, string> CanonicalContactabilityDefinitions =
        new(StringComparer.OrdinalIgnoreCase)
        {
            ["Emailable"] = "a valid email address with active opt-in consent",
            ["Smsable"] = "a valid mobile number with active SMS opt-in consent",
            ["Mailable"] = "a valid postal address with active mail opt-in consent",
            ["Phoneable"] = "a valid phone number with active phone opt-in consent"
        };

    public AiController(ILlmService llm, ISegmentTreeService segments, IAiSessionStore sessions)
    {
        _llm = llm;
        _segments = segments;
        _sessions = sessions;
    }

    // ── POST /api/ai/describe ─────────────────────────────────────────────────
    [HttpPost("describe")]
    public async Task<IActionResult> Describe([FromBody] DescribeRequest req)
    {
        if (req.BuilderJson is null)
            return BadRequest("builderJson est requis.");

        try
        {
            var usedCodes = ExtractNodeCodes(req.BuilderJson);
            var catalog = await BuildFilteredCatalogAsync(usedCodes);
            var segmentMetaByCode = await BuildDescribeSegmentLookupAsync(usedCodes);
            var labelByCode = segmentMetaByCode.ToDictionary(kv => kv.Key, kv => kv.Value.Label);
            var fullLabelByCode = segmentMetaByCode.ToDictionary(
                kv => kv.Key,
                kv => $"{kv.Value.Label} ({kv.Value.Path})");
            var fullRuleExpression = BuildRuleExpression(req.BuilderJson, fullLabelByCode);
            var popupDescriptions = BuildPopupRuleDescriptions(req.BuilderJson);

            var userMessage = $"""
                Used segments (full path included to disambiguate similar segment names):
                {catalog}

                Full audience rule expression (each segment is identified with its full path):
                {fullRuleExpression}

                Segment definitions (prefer these concrete meanings over generic wording):
                {BuildSegmentDefinitionHints(segmentMetaByCode)}
                {popupDescriptions}

                Audience JSON:
                {JsonSerializer.Serialize(req.BuilderJson, JsonOpts)}
                """;

            var raw = await _llm.CompleteAsync(AiPrompts.DescribeSystem, userMessage);
            var parsed = JsonSerializer.Deserialize<DescribeResponse>(raw, JsonOpts);
            var result = EnsureCompleteRuleCoverage(
                parsed,
                req.BuilderJson,
                labelByCode,
                segmentMetaByCode,
                fullRuleExpression);
            return Ok(result);
        }
        catch (SqlException)
        {
            return StatusCode(503,
                "Database connection error while loading segment definitions. Verify SQL Server instance and DefaultConnection.");
        }
        catch (Exception ex)
        {
            var safeMsg = ex.Message.Length > 250 ? ex.Message[..250] + "…" : ex.Message;
            return StatusCode(500, $"Erreur IA : {safeMsg}");
        }
    }

    // ── POST /api/ai/explain ─────────────────────────────────────────────────
    // Generates a detailed, structured explanation of an existing selection.
    // More verbose and pedagogical than /describe — designed for comprehension.
    [HttpPost("explain")]
    public async Task<IActionResult> Explain([FromBody] ExplainRequest req)
    {
        if (req.BuilderJson is null)
            return BadRequest("builderJson is required.");

        try
        {
            var usedCodes = ExtractNodeCodes(req.BuilderJson);
            var popupRules = ExtractPopupRules(req.BuilderJson);

            // Guard: empty only if truly no rules at all (neither LEAFs nor popups)
            if (usedCodes.Count == 0 && popupRules.Count == 0)
                return BadRequest("The selection is empty — nothing to explain.");

            var catalog = await BuildFilteredCatalogAsync(usedCodes);
            var segmentMetaByCode = await BuildDescribeSegmentLookupAsync(usedCodes);
            var labelByCode = segmentMetaByCode.ToDictionary(kv => kv.Key, kv => kv.Value.Label);
            var fullLabelByCode = segmentMetaByCode.ToDictionary(
                kv => kv.Key,
                kv => $"{kv.Value.Label} ({kv.Value.Path})");
            var fullRuleExpression = BuildRuleExpression(req.BuilderJson, fullLabelByCode);
            var popupDescriptions = BuildPopupRuleDescriptions(req.BuilderJson);

            var userMessage = $"""
                Used segments (full path included to disambiguate similar segment names):
                {catalog}

                Full audience rule expression (each segment is identified with its full path):
                {fullRuleExpression}

                Segment definitions (prefer these concrete meanings over generic wording):
                {BuildSegmentDefinitionHints(segmentMetaByCode)}
                {popupDescriptions}

                Audience JSON:
                {JsonSerializer.Serialize(req.BuilderJson, JsonOpts)}
                """;

            var raw = await _llm.CompleteAsync(AiPrompts.ExplainSystem, userMessage);
            var parsed = JsonSerializer.Deserialize<ExplainResponse>(raw, JsonOpts);
            parsed ??= new ExplainResponse();

            // Ensure totalFilters counts both LEAFs and popup rules
            parsed.TotalFilters = usedCodes.Count + popupRules.Count;

            // Fallback: if LLM returned empty summary, build one from the rule expression
            if (string.IsNullOrWhiteSpace(parsed.Summary))
                parsed.Summary = $"This selection targets contacts matching: {BuildRuleExpression(req.BuilderJson, labelByCode)}.";

            // Fallback: if LLM returned empty conditions, build rich descriptions from segment meta
            if (parsed.Conditions.Count == 0)
            {
                // LEAF-based conditions
                var leafConditions = segmentMetaByCode.Values
                    .OrderBy(m => m.NodeCode)
                    .Select(m =>
                    {
                        var label = CleanDescribeText(m.Label);
                        var narrativeClause = BuildLeafNarrativeClause(m);
                        var cleanedClause = string.IsNullOrWhiteSpace(narrativeClause)
                            ? SanitizeSegmentDescription(m.Description, label)
                            : narrativeClause.StartsWith("who ", StringComparison.OrdinalIgnoreCase)
                                ? $"Contacts {narrativeClause}"
                                : narrativeClause;
                        return $"{label}: {cleanedClause}";
                    })
                    .ToList();

                // Popup-based conditions (dynamic numeric filters)
                var popupConditions = popupRules.Select(r =>
                {
                    var label = !string.IsNullOrWhiteSpace(r.PopupLabel)
                        ? r.PopupLabel
                        : r.PopupFieldName ?? "Dynamic filter";
                    var op = r.PopupOperator?.ToUpperInvariant() ?? "";
                    var unit = r.PopupUnit ?? "";
                    string meaning = op switch
                    {
                        "BETWEEN" => $"Contacts whose {r.PopupFieldName} is between {r.PopupValue} and {r.PopupValueMax}{(string.IsNullOrEmpty(unit) ? "" : " " + unit)}.",
                        "GT" => $"Contacts whose {r.PopupFieldName} is greater than {r.PopupValue}{(string.IsNullOrEmpty(unit) ? "" : " " + unit)}.",
                        "GTE" => $"Contacts whose {r.PopupFieldName} is at least {r.PopupValue}{(string.IsNullOrEmpty(unit) ? "" : " " + unit)}.",
                        "LT" => $"Contacts whose {r.PopupFieldName} is less than {r.PopupValue}{(string.IsNullOrEmpty(unit) ? "" : " " + unit)}.",
                        "LTE" => $"Contacts whose {r.PopupFieldName} is at most {r.PopupValue}{(string.IsNullOrEmpty(unit) ? "" : " " + unit)}.",
                        "EQ" => $"Contacts whose {r.PopupFieldName} is exactly {r.PopupValue}{(string.IsNullOrEmpty(unit) ? "" : " " + unit)}.",
                        "IS_NULL" => $"Contacts whose {r.PopupFieldName} is unknown or not set.",
                        "IS_NOT_NULL" or "NOT_NULL" => $"Contacts whose {r.PopupFieldName} is known.",
                        _ => $"Contacts with custom {r.PopupFieldName} filter."
                    };
                    return $"{label}: {meaning}";
                }).ToList();

                parsed.Conditions = leafConditions.Concat(popupConditions).ToList();
            }

            return Ok(parsed);
        }
        catch (SqlException)
        {
            return StatusCode(503,
                "Database connection error while loading segment definitions.");
        }
        catch (Exception ex)
        {
            return StatusCode(500, $"AI Error: {ex.Message}");
        }
    }

    // ── POST /api/ai/validate ────────────────────────────────────────────────
    // Validates whether a selection matches a user's stated objective.
    // User submits the selection + a question like "Does this target loyal females?"
    // The system answers with a verdict, matching/missing conditions, and suggestions.
    [HttpPost("validate")]
    public async Task<IActionResult> Validate([FromBody] ValidateRequest req)
    {
        if (req.BuilderJson is null)
            return BadRequest("builderJson is required.");
        if (string.IsNullOrWhiteSpace(req.Question))
            return BadRequest("question is required.");

        try
        {
            // If PartialBuilderJson is provided, validate only that part
            var targetJson = req.PartialBuilderJson ?? req.BuilderJson;

            var usedCodes = ExtractNodeCodes(targetJson);
            var popupRules = ExtractPopupRules(targetJson);

            if (usedCodes.Count == 0 && popupRules.Count == 0)
            {
                return Ok(new ValidateResponse
                {
                    IsValid = false,
                    Verdict = "The selection is empty — there are no conditions to validate against your objective.",
                    MissingConditions = ["The selection contains no filters at all."],
                    Suggestions = ["Start by adding conditions to your selection before validating."]
                });
            }

            var catalog = await BuildFilteredCatalogAsync(usedCodes);
            var segmentMetaByCode = await BuildDescribeSegmentLookupAsync(usedCodes);
            var labelByCode = segmentMetaByCode.ToDictionary(kv => kv.Key, kv => kv.Value.Label);
            var fullLabelByCode = segmentMetaByCode.ToDictionary(
                kv => kv.Key,
                kv => $"{kv.Value.Label} ({kv.Value.Path})");
            var fullRuleExpression = BuildRuleExpression(targetJson, fullLabelByCode);
            var popupDescriptions = BuildPopupRuleDescriptions(targetJson);

            var scopeNote = req.PartialBuilderJson is not null
                ? "\n\nIMPORTANT: The user is validating only a SPECIFIC PART of their full selection (a group or sub-group), not the entire formula. Validate ONLY the provided part."
                : "";

            var userMessage = $"""
                Used segments (full path included to disambiguate similar segment names):
                {catalog}

                Full audience rule expression (each segment is identified with its full path):
                {fullRuleExpression}

                Segment definitions (prefer these concrete meanings over generic wording):
                {BuildSegmentDefinitionHints(segmentMetaByCode)}
                {popupDescriptions}

                Audience JSON:
                {JsonSerializer.Serialize(targetJson, JsonOpts)}

                User's question / objective:
                "{req.Question.Trim()}"
                {scopeNote}
                """;

            var raw = await _llm.CompleteAsync(AiPrompts.ValidateSystem, userMessage);
            var parsed = JsonSerializer.Deserialize<ValidateResponse>(raw, JsonOpts);
            parsed ??= new ValidateResponse();

            // Fallback: if LLM returned empty verdict
            if (string.IsNullOrWhiteSpace(parsed.Verdict))
                parsed.Verdict = "Unable to determine if the selection matches the stated objective.";

            return Ok(parsed);
        }
        catch (SqlException)
        {
            return StatusCode(503,
                "Database connection error while loading segment definitions.");
        }
        catch (Exception ex)
        {
            return StatusCode(500, $"AI Error: {ex.Message}");
        }
    }

    // ── POST /api/ai/router-test ──────────────────────────────────────────────
    // Endpoint de test pour le premier appel LLM (routeur) uniquement.
    // Permet de mesurer la performance et la pertinence du routeur sans déclencher
    // le deuxième appel. Visible dans Swagger pour les tests manuels.
    [HttpPost("router-test")]
    public async Task<IActionResult> RouterTest([FromBody] RouterTestRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Prompt))
            return BadRequest("Le prompt est requis.");

        try
        {
            var (_, nodeLookup) = await BuildHierarchicalCatalogAsync();
            var phase1Catalog = BuildPhase1RouterCatalog(nodeLookup);
            var sw = System.Diagnostics.Stopwatch.StartNew();

            // ── Phase 1 : top-level groups ────────────────────────────────────
            var (topLevelCodes, abstractIntent) = await CallLlmRouterPhase1Async(
                phase1Catalog, req.Prompt.Trim());

            var swPhase2 = System.Diagnostics.Stopwatch.StartNew();

            // ── Phase 2 : exclusion des sous-groupes non pertinents ───────────
            var excludedSubGroupCodes = topLevelCodes.Count > 0
                ? await CallLlmSubGroupExcluderAsync(topLevelCodes, nodeLookup, abstractIntent, req.Prompt.Trim())
                : new HashSet<int>();

            swPhase2.Stop();
            sw.Stop();

            // Résoudre les labels Phase 1
            var phase1Groups = topLevelCodes
                .Where(nodeLookup.ContainsKey)
                .Select(code => new { nodeCode = code, label = nodeLookup[code].Label, path = nodeLookup[code].Path })
                .ToList();

            // Résoudre les labels Phase 2 exclus
            var excludedGroups = excludedSubGroupCodes
                .Where(nodeLookup.ContainsKey)
                .Select(code => new { nodeCode = code, label = nodeLookup[code].Label, path = nodeLookup[code].Path })
                .ToList();

            // Calculer les nœuds finaux après les 2 phases
            var allExcluded = new HashSet<int>(excludedSubGroupCodes);
            foreach (var ec in excludedSubGroupCodes)
                foreach (var d in GetAllDescendantCodes(ec, nodeLookup))
                    allExcluded.Add(d);

            var promptLower = req.Prompt.ToLowerInvariant();
            var cityToRegion2 = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase)
            {
                ["london"] = 5221,
                ["manchester"] = 5264,
                ["birmingham"] = 5230,
                ["scotland"] = 5279,
                ["wales"] = 5342,
                ["edinburgh"] = 5279,
                ["glasgow"] = 5279,
                ["bristol"] = 5328,
                ["leeds"] = 5248,
                ["liverpool"] = 5264,
                ["sheffield"] = 5248,
                ["cambridge"] = 5216,
                ["oxford"] = 5296,
                ["belfast"] = 5246,
                ["cardiff"] = 5342,
            };
            var matchedRegions2 = cityToRegion2
                .Where(kv => promptLower.Contains(kv.Key))
                .Select(kv => kv.Value).ToHashSet();
            if (matchedRegions2.Count == 0)
            {
                allExcluded.Add(16); allExcluded.Add(17);
                foreach (var d in GetAllDescendantCodes(16, nodeLookup)) allExcluded.Add(d);
            }
            else
            {
                var allRegions2 = new HashSet<int> { 5216, 5221, 5230, 5246, 5248, 5264, 5279, 5296, 5328, 5342 };
                foreach (var rc in allRegions2)
                    if (!matchedRegions2.Contains(rc))
                    {
                        allExcluded.Add(rc);
                        foreach (var d in GetAllDescendantCodes(rc, nodeLookup)) allExcluded.Add(d);
                    }
            }

            var totalNodes = new HashSet<int>();
            foreach (var code in topLevelCodes)
            {
                if (!nodeLookup.ContainsKey(code)) continue;
                totalNodes.Add(code);
                foreach (var desc in GetAllDescendantCodes(code, nodeLookup))
                    if (!allExcluded.Contains(desc)) totalNodes.Add(desc);
                var cur = code;
                for (var d = 0; d < 12; d++)
                {
                    if (!nodeLookup.TryGetValue(cur, out var m) || !m.ParentNodeCode.HasValue) break;
                    totalNodes.Add(m.ParentNodeCode.Value);
                    cur = m.ParentNodeCode.Value;
                }
            }

            return Ok(new
            {
                prompt = req.Prompt.Trim(),
                abstractIntent,
                phase1ElapsedMs = sw.ElapsedMilliseconds - swPhase2.ElapsedMilliseconds,
                phase2ElapsedMs = swPhase2.ElapsedMilliseconds,
                totalElapsedMs = sw.ElapsedMilliseconds,
                phase1Groups,
                phase1GroupCount = phase1Groups.Count,
                phase2ExcludedSubGroups = excludedGroups,
                phase2ExcludedCount = excludedGroups.Count,
                estimatedNodesForCall2 = totalNodes.Count,
                fullTreeSize = nodeLookup.Count,
                reductionPercent = nodeLookup.Count > 0
                    ? Math.Round(100.0 - (totalNodes.Count * 100.0 / nodeLookup.Count), 1)
                    : 0,
                phase1Catalog = req.ShowCatalog ? phase1Catalog : null
            });
        }
        catch (Exception ex)
        {
            return StatusCode(500, $"Router error: {ex.Message}");
        }
    }

    // ── POST /api/ai/generate ─────────────────────────────────────────────────
    // Démarre une conversation de clarification multi-tours si nécessaire
    [HttpPost("generate")]
    public async Task<IActionResult> Generate([FromBody] GenerateRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Prompt))
            return BadRequest("Le prompt est requis.");

        try
        {
            var (fullCatalog, nodeLookup) = await BuildHierarchicalCatalogAsync();
            var normalizedPrompt = req.Prompt.Trim();

            // ── Étape 1 : C# extrait les POPUP numériques (instantané) ──────
            // IMPORTANT: doit être AVANT le check déterministe pour que TryBuildDeterministicGenerateResponse
            // puisse combiner LEAFs exacts + POPUP en un seul résultat READY sans passer par le LLM.
            var preResolved = await ExtractPopupRulesFromPromptAsync(normalizedPrompt, nodeLookup);

            // ── Étape 1b : Résolution déterministe (LEAFs + POPUP combinés) ──
            var deterministicResult = TryBuildDeterministicGenerateResponse(normalizedPrompt, nodeLookup, preResolved);
            if (deterministicResult is not null)
                return Ok(deterministicResult);

            // ── Étape 2 : Court-circuit POPUP-only ──────────────────────────
            // Si le C# a pré-résolu TOUS les critères du prompt (POPUP uniquement,
            // aucun mot LEAF restant), on retourne directement sans appeler le LLM.
            // Cela évite un appel LLM inutile qui pourrait échouer (token overflow).
            if (preResolved.HasAnyResolved && IsPromptFullyResolvedByPopup(normalizedPrompt, nodeLookup))
            {
                var popupBuilder = preResolved.LockedPopupRules.Count == 1
                    ? preResolved.LockedPopupRules[0]
                    : new SelectionRuleDto { Type = "group", Logic = "AND", Rules = new List<SelectionRuleDto>(preResolved.LockedPopupRules) };

                var popupLabels = preResolved.LockedPopupRules
                    .Select(r => r.PopupLabel ?? r.PopupFieldName ?? "criteria")
                    .ToList();

                return Ok(new GenerateWithClarificationResponse
                {
                    Status = "READY",
                    Message = $"Audience generated for: {string.Join(" and ", popupLabels)}",
                    BuilderJson = popupBuilder,
                    Clarifications = null,
                    ConversationHistory = null
                });
            }

            // ── Étape 3 : Appel 1 LLM Routeur ────────────────────────────────
            string filteredCatalog;
            try
            {
                filteredCatalog = await FilterCatalogViaLlmRouterAsync(fullCatalog, nodeLookup, normalizedPrompt);
            }
            catch (Exception routerEx)
            {
                // ── Fallback gracieux : si le routeur LLM échoue mais qu'on a
                // des POPUP pré-résolus, on retourne le résultat POPUP seul.
                // Sinon on remonte l'erreur.
                if (preResolved.HasAnyResolved)
                {
                    var fallbackBuilder = preResolved.LockedPopupRules.Count == 1
                        ? preResolved.LockedPopupRules[0]
                        : new SelectionRuleDto { Type = "group", Logic = "AND", Rules = new List<SelectionRuleDto>(preResolved.LockedPopupRules) };

                    var fallbackLabels = preResolved.LockedPopupRules
                        .Select(r => r.PopupLabel ?? r.PopupFieldName ?? "criteria")
                        .ToList();

                    return Ok(new GenerateWithClarificationResponse
                    {
                        Status = "READY",
                        Message = $"Audience generated for: {string.Join(" and ", fallbackLabels)} (partial — AI service temporarily unavailable)",
                        BuilderJson = fallbackBuilder,
                        Clarifications = null,
                        ConversationHistory = null
                    });
                }
                throw; // Pas de POPUP → remonter l'erreur originale
            }

            // ── Case : router ne comprend rien ──────────────────────────────────
            // Si le router ne trouve aucune branche ET qu'on a des POPUP pré-résolus :
            //   → Tenter le retour READY immédiat (évite un appel LLM inutile)
            //   → Si le prompt contient encore des concepts LEAF → continuer avec catalog complet
            // Si aucun POPUP et aucune branche → demander de reformuler (jamais afficher l'arbre)
            if (string.IsNullOrEmpty(filteredCatalog))
            {
                if (preResolved.HasAnyResolved)
                {
                    // Vérifier si le prompt est purement POPUP (aucun concept LEAF restant)
                    if (IsPromptFullyResolvedByPopup(normalizedPrompt, nodeLookup))
                        return Ok(BuildReadyResponseFromPreResolved(preResolved));

                    // Sinon : le prompt a probablement des LEAF + POPUP → utiliser catalog complet
                    filteredCatalog = fullCatalog;
                }
                else
                {
                    return Ok(BuildFallbackClarificationResponse(normalizedPrompt, nodeLookup));
                }
            }

            // Passer les POPUP déjà résolus au LLM pour qu'il ne les ré-analyse pas
            SelectionRuleDto? preResolvedBuilder = null;
            if (preResolved.HasAnyResolved)
            {
                var prRules = new List<SelectionRuleDto>(preResolved.LockedPopupRules);
                preResolvedBuilder = prRules.Count == 1
                    ? prRules[0]
                    : new SelectionRuleDto { Type = "group", Logic = "AND", Rules = prRules };
            }

            var history = new List<ConversationTurn>
            {
                new()
                {
                    Role = "user",
                    Content = normalizedPrompt
                }
            };

            // ── Étape 3 : Appel 2 LLM LEAF ───────────────────────────────────
            var userMessage = BuildGenerateConversationTurnMessage(
                filteredCatalog,
                normalizedPrompt,
                history,
                currentBuilderJson: preResolvedBuilder,
                latestUserResponse: normalizedPrompt,
                preResolved: preResolved,
                nodeLookup: nodeLookup);

            var raw = await _llm.CompleteAsync(
                AiPrompts.GenerateWithClarificationCompactSystem, userMessage);
            var result = ParseGenerateWithClarificationResponse(raw, normalizedPrompt, nodeLookup);

            // ── Fusionner les codes pré-résolus C# avec la réponse du LLM ──
            if (preResolved.HasAnyResolved)
            {
                result.BuilderJson = MergePreResolvedIntoBuilderJson(
                    preResolved, result.BuilderJson, nodeLookup);
            }

            // ── FILET DE SÉCURITÉ PRINCIPE : POPUP-only universel ─────────────────
            // Si le LLM retourne NEEDS_CLARIFICATION mais n'a trouvé AUCUN LEAF réel,
            // ET qu'on a des POPUP pré-résolus → le prompt est purement POPUP.
            // Ce filet couvre TOUS les cas non prévus : langues, formes verbales,
            // keywords manquants, etc. Il est indépendant de toute liste de mots.
            if (preResolved.HasAnyResolved
                && string.Equals(result.Status, "NEEDS_CLARIFICATION", StringComparison.OrdinalIgnoreCase)
                && !HasAnyLeafOnlyRule(result.BuilderJson))
            {
                return Ok(BuildReadyResponseFromPreResolved(preResolved));
            }

            // ── Fix doublon multi-tour : dédupliquer les LEAFs par label ──
            if (result.BuilderJson is not null)
                result.BuilderJson = DeduplicateLeafsByLabel(result.BuilderJson, nodeLookup);

            if (string.Equals(result.Status, "NEEDS_CLARIFICATION", StringComparison.OrdinalIgnoreCase))
            {
                var partialBuilderForSession = CoalescePartialBuilder(
                    result.BuilderJson,
                    fallback: null);

                // ── Fix : builderJson ne doit JAMAIS être null dans NEEDS_CLARIFICATION ──
                // Si rien n'est résolu → groupe vide plutôt que null
                // Le frontend peut ainsi toujours lire builderJson sans crash
                result.BuilderJson = partialBuilderForSession ?? new SelectionRuleDto
                {
                    Type = "group",
                    Logic = "AND",
                    Rules = []
                };

                // ── Fix v2 : déduplication finale après CoalescePartialBuilder ──
                result.BuilderJson = DeduplicateLeafsByLabel(result.BuilderJson, nodeLookup);

                var assistantTurn = BuildAssistantClarificationTurn(result);
                if (!string.IsNullOrWhiteSpace(assistantTurn.Content))
                {
                    history.Add(assistantTurn);
                }

                var sessionId = await CreateOrUpdateGenerateSessionAsync(
                    sessionId: null,
                    prompt: normalizedPrompt,
                    partialBuilderJson: result.BuilderJson,
                    history: history);

                result.SessionId = sessionId;
                result.ConversationHistory = CloneConversationHistory(history);
            }

            return Ok(result);
        }
        catch (Exception ex)
        {
            var safeMsg = ex.Message.Length > 250 ? ex.Message[..250] + "…" : ex.Message;
            return StatusCode(500, $"Erreur IA : {safeMsg}");
        }
    }

    // ── POST /api/ai/generate/confirm ─────────────────────────────────────────
    // Continue la conversation jusqu'à résolution certaine d'un leaf set
    [HttpPost("generate/confirm")]
    public async Task<IActionResult> GenerateConfirm([FromBody] GenerateConfirmRequest req)
    {
        // Compatibilité avec l'ancien flux checkbox
        if (req.SelectedNodeCodes.Count > 0)
            return await GenerateConfirmLegacyAsync(req);

        if (string.IsNullOrWhiteSpace(req.SessionId))
            return BadRequest("sessionId is required.");
        if (string.IsNullOrWhiteSpace(req.UserResponse))
            return BadRequest("userResponse is required.");

        var sessionId = req.SessionId.Trim();

        try
        {
            var session = await GetGenerateSessionAsync(sessionId);
            if (session is null)
            {
                return BadRequest("Unknown or expired sessionId. Restart with /api/ai/generate.");
            }

            var (fullCatalog, nodeLookup) = await BuildHierarchicalCatalogAsync();
            var history = NormalizeConversationHistory(req.ConversationHistory);
            if (history.Count == 0)
                history = CloneConversationHistory(session.History);
            if (history.Count == 0 && !string.IsNullOrWhiteSpace(session.Prompt))
            {
                history.Add(new ConversationTurn
                {
                    Role = "user",
                    Content = session.Prompt
                });
            }

            AppendConversationTurn(history, "user", req.UserResponse);

            // Accumuler tout le contexte utilisateur (prompt + réponses de clarification)
            // pour que le routeur identifie les bonnes branches même en multi-tours.
            var accumulatedUserContext = string.Join(" ",
                history
                    .Where(t => string.Equals(t.Role, "user", StringComparison.OrdinalIgnoreCase))
                    .Select(t => t.Content ?? "")
                    .Where(c => !string.IsNullOrWhiteSpace(c)));
            if (string.IsNullOrWhiteSpace(accumulatedUserContext))
                accumulatedUserContext = session.Prompt;

            var filteredCatalog = await FilterCatalogViaLlmRouterAsync(fullCatalog, nodeLookup, accumulatedUserContext);

            // C# extrait uniquement les POPUP numériques
            var preResolved = await ExtractPopupRulesFromPromptAsync(accumulatedUserContext, nodeLookup);

            // ── Case 3 : router ne comprend rien ET aucun POPUP pré-résolu ──
            // Si le user a tapé un texte vague comme "give me good ones" en
            // réponse à une clarification, on garde la session active mais on
            // demande de reformuler — sans dumper la liste des catégories.
            if (string.IsNullOrEmpty(filteredCatalog)
                && !preResolved.HasAnyResolved
                && session.PartialBuilderJson is null)
            {
                var rephrase = BuildFallbackClarificationResponse(session.Prompt, nodeLookup);
                rephrase.SessionId = sessionId;
                rephrase.ConversationHistory = CloneConversationHistory(history);
                return Ok(rephrase);
            }

            if (string.IsNullOrEmpty(filteredCatalog))
                filteredCatalog = fullCatalog;

            // Fusionner les POPUP avec le partialBuilderJson de la session
            var enrichedPartialBuilder = session.PartialBuilderJson;
            if (preResolved.HasAnyResolved)
            {
                enrichedPartialBuilder = MergePreResolvedIntoBuilderJson(
                    preResolved, session.PartialBuilderJson, nodeLookup);
            }

            if (enrichedPartialBuilder is not null)
                enrichedPartialBuilder = DeduplicateLeafsByLabel(enrichedPartialBuilder, nodeLookup);

            var userMessage = BuildGenerateConversationTurnMessage(
                filteredCatalog,
                session.Prompt,
                history,
                enrichedPartialBuilder,
                req.UserResponse,
                preResolved: preResolved,
                nodeLookup: nodeLookup);

            var raw = await _llm.CompleteAsync(AiPrompts.GenerateWithClarificationCompactSystem, userMessage);
            var userEvidence = string.Join(
                " ",
                history
                    .Where(t => string.Equals(t.Role, "user", StringComparison.OrdinalIgnoreCase))
                    .Select(t => t.Content)
                    .Where(content => !string.IsNullOrWhiteSpace(content)));
            if (string.IsNullOrWhiteSpace(userEvidence))
                userEvidence = session.Prompt;

            var result = ParseGenerateWithClarificationResponse(raw, userEvidence, nodeLookup);
            result.SessionId = sessionId;

            // ── Fusionner les codes pré-résolus C# avec la réponse du LLM ──
            if (preResolved.HasAnyResolved)
            {
                result.BuilderJson = MergePreResolvedIntoBuilderJson(
                    preResolved, result.BuilderJson, nodeLookup);
            }

            // ── FILET DE SÉCURITÉ PRINCIPE : POPUP-only universel (multi-tour) ──
            // Même logique que dans Generate : si pas de LEAF trouvé + POPUP existants → READY.
            if (preResolved.HasAnyResolved
                && string.Equals(result.Status, "NEEDS_CLARIFICATION", StringComparison.OrdinalIgnoreCase)
                && !HasAnyLeafOnlyRule(result.BuilderJson))
            {
                await _sessions.DeleteAsync(sessionId);
                var readyResult = BuildReadyResponseFromPreResolved(preResolved);
                readyResult.ConversationHistory = CloneConversationHistory(history);
                return Ok(readyResult);
            }

            // ── Fix doublon multi-tour : dédupliquer les LEAFs par label ──
            // Critique ici car c'est le merge session(Tour 1) + LLM(Tour 2)
            // Ex: session={182 Email} + LLM={5175 Email} → garde 5175 seulement
            if (result.BuilderJson is not null)
                result.BuilderJson = DeduplicateLeafsByLabel(result.BuilderJson, nodeLookup);

            if (string.Equals(result.Status, "NEEDS_CLARIFICATION", StringComparison.OrdinalIgnoreCase))
            {
                // ── Fix v2 : nettoyer session.PartialBuilderJson des codes remplacés ──
                // Si le LLM a retourné {5175 Email}, supprimer {182 Email} de la session
                // AVANT CoalescePartialBuilder pour éviter de réinjecter l'ancien code.
                var cleanedSessionPartial = DeduplicateAgainst(
                    session.PartialBuilderJson, result.BuilderJson, nodeLookup);

                var partialBuilderForSession = CoalescePartialBuilder(
                    result.BuilderJson,
                    cleanedSessionPartial);

                // ── Fix : builderJson ne doit JAMAIS être null dans NEEDS_CLARIFICATION ──
                // Si rien n'est résolu → groupe vide plutôt que null
                result.BuilderJson = partialBuilderForSession ?? new SelectionRuleDto
                {
                    Type = "group",
                    Logic = "AND",
                    Rules = []
                };

                // ── Fix v2 : déduplication finale après CoalescePartialBuilder ──
                result.BuilderJson = DeduplicateLeafsByLabel(result.BuilderJson, nodeLookup);

                var assistantTurn = BuildAssistantClarificationTurn(result);
                if (!string.IsNullOrWhiteSpace(assistantTurn.Content))
                {
                    history.Add(assistantTurn);
                }

                await CreateOrUpdateGenerateSessionAsync(
                    sessionId,
                    session.Prompt,
                    result.BuilderJson,
                    history);

                result.ConversationHistory = CloneConversationHistory(history);
                return Ok(result);
            }

            await _sessions.DeleteAsync(sessionId);
            result.ConversationHistory = CloneConversationHistory(history);
            return Ok(result);
        }
        catch (Exception ex)
        {
            return StatusCode(500, $"AI Error: {ex.Message}");
        }
    }

    private async Task<IActionResult> GenerateConfirmLegacyAsync(GenerateConfirmRequest req)
    {
        if (req.SelectedNodeCodes.Count == 0)
            return BadRequest("At least one nodeCode must be selected.");

        try
        {
            var (_, nodeLookup) = await BuildHierarchicalCatalogAsync();
            var selectedLeafCodes = req.SelectedNodeCodes
                .Where(code => nodeLookup.TryGetValue(code, out var node) && IsLeafNode(node))
                .ToHashSet();
            var selectedGroupCodes = req.SelectedNodeCodes
                .Where(code => nodeLookup.TryGetValue(code, out var node) && !IsLeafNode(node))
                .ToHashSet();
            var hasExplicitGroupSelection = selectedGroupCodes.Count > 0;

            // In legacy checkbox flow, explicit user selection is the source of truth.
            // If this turn selects only group nodes, drop only carry-over leaves under
            // those selected groups to avoid stale LLM guesses while preserving other branches.
            var alreadyResolvedCodes = await GetAlreadyResolvedCodesAsync(req.SessionId, nodeLookup);

            // ── FIX Bug 3 : récupérer aussi les règles POPUP de la session ──────────────
            // Les POPUP (TotalSpend > 500, Age > 30, etc.) doivent survivre à tout le flux
            // checkbox multi-tour, car GetAlreadyResolvedCodesAsync n'extrait que les LEAFs.
            var sessionPopupRules = await GetAlreadyResolvedPopupRulesAsync(req.SessionId);

            if (selectedLeafCodes.Count == 0 && hasExplicitGroupSelection)
            {
                var descendants = selectedGroupCodes
                    .SelectMany(groupCode => GetAllDescendantCodes(groupCode, nodeLookup))
                    .ToHashSet();
                alreadyResolvedCodes.RemoveWhere(code => descendants.Contains(code));
            }

            var mergedResolvedCodes = new HashSet<int>(alreadyResolvedCodes);
            foreach (var code in selectedLeafCodes)
                mergedResolvedCodes.Add(code);

            // ── Étape 1 : résoudre les groupes non-terminaux ───────────────
            var unresolvedGroups = GetUnresolvedSelectedGroups(req.SelectedNodeCodes, nodeLookup);
            if (unresolvedGroups.Count > 0)
            {
                // Fix : dédupliquer par label avant de sauvegarder en session
                var cleanedForSession = DeduplicateCodesByLabel(mergedResolvedCodes, selectedLeafCodes, nodeLookup);
                SelectionRuleDto? partialBuilder = cleanedForSession.Count > 0
                    ? BuildAndGroupFromLeafCodes(
                        SortNodeCodesByTreeOrder(cleanedForSession, nodeLookup).ToList(),
                        nodeLookup)
                    : null;

                // ── FIX : Préserver les POPUP dans le partialBuilder de la session ──
                // Sans ce merge, les POPUP disparaissent quand on sauvegarde le partial builder
                if (sessionPopupRules.Count > 0)
                {
                    partialBuilder = partialBuilder is not null
                        ? MergePopupRulesIntoExistingBuilder(partialBuilder, sessionPopupRules)
                        : new SelectionRuleDto { Type = "group", Logic = "AND", Rules = new List<SelectionRuleDto>(sessionPopupRules) };
                }

                await UpdateLegacySessionPartialBuilderAsync(req.SessionId, partialBuilder);

                return Ok(new GenerateWithClarificationResponse
                {
                    Status = "NEEDS_CLARIFICATION",
                    Message = "Please choose the next level details for selected groups.",
                    BuilderJson = partialBuilder,
                    SessionId = req.SessionId,
                    Clarifications = BuildClarificationsForSelectedGroups(unresolvedGroups, nodeLookup)
                });
            }

            if (selectedLeafCodes.Count == 0)
                return BadRequest("At least one specific leaf nodeCode must be selected.");

            // ── Étape 3 : fusionner avec les codes déjà résolus en session ─
            // C'est le point clé : Female + Under18 (déjà résolus) + LondonE (nouveau)
            var allLeafCodes = mergedResolvedCodes;

            // ── Fix : dédupliquer par label ──
            // session={182 Email} + selection={5175 Email} → même label → garde 5175
            allLeafCodes = DeduplicateCodesByLabel(allLeafCodes, selectedLeafCodes, nodeLookup);

            // ── Étape 4 : construire le builderJson final en C# — 0 tokens LLM ─
            var sortedFinalCodes = SortNodeCodesByTreeOrder(allLeafCodes, nodeLookup).ToList();
            var finalBuilderJson = BuildAndGroupFromLeafCodes(sortedFinalCodes, nodeLookup);

            // ── FIX : Fusionner les POPUP de la session dans le résultat final ──
            // Sans ce merge, TotalSpend > 500, Age > 30, etc. sont perdus dans le résultat READY
            if (sessionPopupRules.Count > 0)
            {
                finalBuilderJson = MergePopupRulesIntoExistingBuilder(finalBuilderJson, sessionPopupRules);
            }

            // Nettoyer la session — résolu
            if (!string.IsNullOrWhiteSpace(req.SessionId))
                await _sessions.DeleteAsync(req.SessionId.Trim());

            var totalFilterCount = allLeafCodes.Count + sessionPopupRules.Count;

            return Ok(new GenerateWithClarificationResponse
            {
                Status = "READY",
                Message = $"Audience generated with {totalFilterCount} filter(s).",
                BuilderJson = finalBuilderJson,
                Clarifications = null,
                SessionId = null
            });
        }
        catch (Exception ex)
        {
            return StatusCode(500, $"AI Error: {ex.Message}");
        }
    }

    private async Task UpdateLegacySessionPartialBuilderAsync(string? sessionId, SelectionRuleDto? partialBuilder)
    {
        if (string.IsNullOrWhiteSpace(sessionId))
            return;

        var session = await GetGenerateSessionAsync(sessionId.Trim());
        if (session is null) return;

        await CreateOrUpdateGenerateSessionAsync(
            sessionId.Trim(),
            session.Prompt,
            partialBuilder,
            session.History);
    }

    /// <summary>
    /// Retourne les leaf codes déjà résolus dans la session (PartialBuilderJson).
    /// Universel : fonctionne pour n'importe quel prompt.
    /// </summary>
    private async Task<HashSet<int>> GetAlreadyResolvedCodesAsync(string? sessionId, IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        var result = new HashSet<int>();
        if (string.IsNullOrWhiteSpace(sessionId)) return result;
        var session = await GetGenerateSessionAsync(sessionId.Trim());
        if (session is null) return result;
        if (!HasAnyLeafRule(session.PartialBuilderJson)) return result;

        foreach (var code in ExtractNodeCodes(session.PartialBuilderJson!))
        {
            if (nodeLookup.TryGetValue(code, out var node) && IsLeafNode(node))
                result.Add(code);
        }
        return result;
    }

    /// <summary>
    /// Retourne les règles POPUP déjà résolues dans la session (PartialBuilderJson).
    /// Permet de préserver les règles POPUP numériques pendant le flux checkbox multi-tour.
    /// </summary>
    private async Task<List<SelectionRuleDto>> GetAlreadyResolvedPopupRulesAsync(string? sessionId)
    {
        if (string.IsNullOrWhiteSpace(sessionId)) return [];
        var session = await GetGenerateSessionAsync(sessionId.Trim());
        if (session?.PartialBuilderJson is null) return [];
        return ExtractPopupRules(session.PartialBuilderJson);
    }


    // ── POST /api/ai/modify ───────────────────────────────────────────────────
    // Modifier une audience existante : Add / Remove / Exclude
    // Si instruction vague → retourne NEEDS_CLARIFICATION avec checkboxes
    [HttpPost("modify")]
    public async Task<IActionResult> Modify([FromBody] ModifyRequest req)
    {
        if (req.ExistingFormula is null)
            return BadRequest("existingFormula is required.");

        if (string.IsNullOrWhiteSpace(req.Instruction))
            return BadRequest("instruction is required.");

        try
        {
            var (_, nodeLookup) = await BuildHierarchicalCatalogAsync();
            var allCodes = await GetAllLeafCodesAsync();
            var catalog = await BuildFilteredCatalogAsync(allCodes);

            var userMessage = $"""
                Available segments:
                {catalog}

                Existing audience formula:
                {JsonSerializer.Serialize(req.ExistingFormula, JsonOpts)}

                Modification instruction: "{req.Instruction}"
                """;

            var raw = await _llm.CompleteAsync(AiPrompts.ModifySystem, userMessage);
            var result = JsonSerializer.Deserialize<ModifyResponse>(raw, JsonOpts);
            var normalized = NormalizeModifyResponse(result, req.ExistingFormula, nodeLookup);
            return Ok(normalized);
        }
        catch (Exception ex)
        {
            return StatusCode(500, $"AI Error: {ex.Message}");
        }
    }

    // ── POST /api/ai/modify/confirm ───────────────────────────────────────────
    // Appelé après que l'utilisateur a coché ses choix dans les checkboxes modify
    [HttpPost("modify/confirm")]
    public async Task<IActionResult> ModifyConfirm([FromBody] ModifyConfirmRequest req)
    {
        if (req.ExistingFormula is null)
            return BadRequest("existingFormula is required.");

        if (string.IsNullOrWhiteSpace(req.Instruction))
            return BadRequest("instruction is required.");

        if (req.SelectedNodeCodes.Count == 0)
            return BadRequest("At least one nodeCode must be selected.");

        try
        {
            var (_, nodeLookup) = await BuildHierarchicalCatalogAsync();
            var selectedCodes = req.SelectedNodeCodes.ToHashSet();
            var catalog = await BuildFilteredCatalogAsync(selectedCodes);

            var userMessage = $"""
                Available segments (selected by user):
                {catalog}

                Existing audience formula:
                {JsonSerializer.Serialize(req.ExistingFormula, JsonOpts)}

                Modification instruction: "{req.Instruction}"
                User selected these specific nodeCodes: {string.Join(", ", req.SelectedNodeCodes)}

                Apply the modification using ONLY these nodeCodes.
                Respond ONLY in JSON with status READY.
                """;

            var raw = await _llm.CompleteAsync(AiPrompts.ModifySystem, userMessage);
            var result = JsonSerializer.Deserialize<ModifyResponse>(raw, JsonOpts);
            var normalized = NormalizeModifyResponse(result, req.ExistingFormula, nodeLookup);
            return Ok(normalized);
        }
        catch (Exception ex)
        {
            return StatusCode(500, $"AI Error: {ex.Message}");
        }
    }

    private static ModifyResponse NormalizeModifyResponse(
        ModifyResponse? rawResult,
        SelectionRuleDto existingFormula,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        var result = rawResult ?? new ModifyResponse();
        var normalizedStatus = (result.Status ?? "").Trim().ToUpperInvariant();
        result.Status = string.Equals(
            normalizedStatus,
            "NEEDS_CLARIFICATION",
            StringComparison.OrdinalIgnoreCase)
            ? "NEEDS_CLARIFICATION"
            : "READY";

        result.Formula = NormalizeBuilderJsonToLeafRules(result.Formula, nodeLookup);
        result.PartialFormula = NormalizeBuilderJsonToLeafRules(
            result.PartialFormula ?? existingFormula,
            nodeLookup);
        result.Clarifications = BuildHierarchicalClarifications(
            result.Clarifications,
            nodeLookup,
            maxLevelsPerBranch: 1);

        if (string.Equals(result.Status, "NEEDS_CLARIFICATION", StringComparison.OrdinalIgnoreCase))
        {
            if (!HasAnyLeafRule(result.PartialFormula))
                result.PartialFormula = NormalizeBuilderJsonToLeafRules(existingFormula, nodeLookup);

            if (result.Clarifications is null || result.Clarifications.Count == 0)
            {
                result.Clarifications = [];
                if (string.IsNullOrWhiteSpace(result.Message))
                    result.Message = "Please clarify the numeric value or range to apply this modification.";
                return result;
            }

            if (string.IsNullOrWhiteSpace(result.Message))
                result.Message = "I need more details to apply this modification.";

            return result;
        }

        result.Clarifications = null;
        if (!HasAnyLeafRule(result.Formula))
            result.Formula = NormalizeBuilderJsonToLeafRules(existingFormula, nodeLookup);
        if (string.IsNullOrWhiteSpace(result.Message))
            result.Message = "Modification prepared.";

        return result;
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private static GenerateWithClarificationResponse ParseGenerateWithClarificationResponse(
        string raw,
        string prompt,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        using var doc = JsonDocument.Parse(raw);
        var root = doc.RootElement;
        var status = root.TryGetProperty("status", out var s)
            ? s.GetString() ?? "READY"
            : "READY";

        if (string.Equals(status, "NEEDS_CLARIFICATION", StringComparison.OrdinalIgnoreCase))
        {
            var clarificationResult = JsonSerializer
                .Deserialize<GenerateWithClarificationResponse>(raw, JsonOpts)
                ?? new GenerateWithClarificationResponse
                {
                    Status = "NEEDS_CLARIFICATION",
                    Message = "Please clarify:"
                };

            clarificationResult.Status = "NEEDS_CLARIFICATION";
            clarificationResult.BuilderJson =
                NormalizeBuilderJsonToLeafRules(clarificationResult.BuilderJson, nodeLookup);
            clarificationResult.Clarifications =
                BuildHierarchicalClarifications(
                    clarificationResult.Clarifications,
                    nodeLookup,
                    maxLevelsPerBranch: 1);

            // ── Anti tree-dump guard ──────────────────────────────────────────
            // Si le LLM a renvoyé des clarifications qui couvrent trop de
            // branches racines différentes (Demographics + Communications +
            // Surveys + Visits + ...) c'est qu'il "ne comprend rien" et
            // essaie de montrer la structure de l'arbre. Ce comportement viole
            // le principe du système : on doit demander de reformuler à la
            // place, jamais afficher la liste des catégories internes.
            // Seuil : > 2 branches racines distinctes ET aucune règle déjà
            // résolue → on traite comme "case 3" et on demande de reformuler.
            if (clarificationResult.Clarifications is not null
                && clarificationResult.Clarifications.Count > 0
                && !HasAnyLeafRule(clarificationResult.BuilderJson))
            {
                var spannedRoots = CountDistinctRootBranches(
                    clarificationResult.Clarifications, nodeLookup);
                if (spannedRoots > 2)
                {
                    return BuildFallbackClarificationResponse(prompt, nodeLookup);
                }
            }

            // ── Hydrater les clarifications popup_input avec le PopupNode complet ──
            // Le LLM retourne {type:"popup_input", nodeCode:3} dans les clarifications.
            // On enrichit ces items avec les métadonnées POPUP depuis le nodeLookup
            // pour que le frontend puisse ouvrir la PopupFilterModal correctement.
            if (clarificationResult.Clarifications is not null)
            {
                foreach (var clarif in clarificationResult.Clarifications)
                {
                    if (!string.Equals(clarif.Type, "popup_input", StringComparison.OrdinalIgnoreCase))
                        continue;

                    // Chercher le nodeCode dans les options (le LLM met souvent nodeCode dans options[0])
                    var popupNodeCode = clarif.Options.FirstOrDefault()?.NodeCode ?? 0;
                    if (popupNodeCode > 0 && nodeLookup.TryGetValue(popupNodeCode, out var popupMeta)
                        && IsPopupNode(popupMeta))
                    {
                        clarif.PopupNode = new PopupNodeRef
                        {
                            NodeCode = popupMeta.NodeCode,
                            Label = popupMeta.Label,
                            PopupEntityName = popupMeta.PopupEntityName,
                            PopupFieldName = popupMeta.PopupFieldName,
                            PopupCalculationType = popupMeta.PopupCalculationType,
                            PopupOperators = popupMeta.PopupOperators,
                            PopupUnit = popupMeta.PopupUnit,
                            IsPopupEnabled = true
                        };
                        clarif.Options = []; // Plus besoin des options checkbox
                    }
                }
            }

            // ── Principe TOUJOURS des cases à cocher ─────────────────────────────
            // Le LLM peut retourner clarifications:[] dans 2 cas :
            //   1. POPUP sans valeur numérique → l'utilisateur tape un nombre
            //   2. Demande vague / ambiguïté géographique → on injecte des checkboxes
            //
            // On détecte le cas POPUP si le message demande explicitement une valeur numérique.
            // Dans tous les autres cas on injecte BuildFallbackClarificationResponse
            // pour que l'utilisateur ait TOUJOURS quelque chose à cliquer.

            if ((clarificationResult.Clarifications?.Count ?? 0) == 0)
            {
                var msgText = clarificationResult.Message ?? "";
                var isNumericPopup = Regex.IsMatch(
                    msgText,
                    @"(how many|how much|what (number|value|amount|age)|specify.*number|enter.*value|type.*value|provide.*value|how (old|long|far|often)|number of|value of|amount of|quantity)",
                    RegexOptions.IgnoreCase);

                if (!isNumericPopup)
                {
                    // Cas non-POPUP : toujours injecter des checkboxes top-level
                    // pour que l'utilisateur puisse naviguer dans l'arbre.
                    var fallback = BuildFallbackClarificationResponse(prompt, nodeLookup);
                    clarificationResult.Clarifications = fallback.Clarifications;
                    if (string.IsNullOrWhiteSpace(clarificationResult.Message))
                        clarificationResult.Message = fallback.Message;
                }
                else
                {
                    // Cas POPUP : garder vide, l'utilisateur tape la valeur dans le champ
                    if (string.IsNullOrWhiteSpace(clarificationResult.Message))
                        clarificationResult.Message = "Please enter the numeric value or range you want.";
                }

                return clarificationResult;
            }

            if (string.IsNullOrWhiteSpace(clarificationResult.Message))
                clarificationResult.Message = "Please clarify:";

            return clarificationResult;
        }

        SelectionRuleDto? builder = null;
        if (root.TryGetProperty("builderJson", out var builderJson))
        {
            builder = JsonSerializer.Deserialize<SelectionRuleDto>(
                builderJson.GetRawText(), JsonOpts);
        }

        var readyResult = new GenerateWithClarificationResponse
        {
            Status = "READY",
            Message = root.TryGetProperty("message", out var msg)
                            ? msg.GetString() ?? ""
                            : "",
            BuilderJson = NormalizeBuilderJsonToLeafRules(builder, nodeLookup),
            Clarifications = null
        };

        if (!HasAnyLeafRule(readyResult.BuilderJson))
        {
            // L'Appel 2 a retourné READY mais sans aucune règle valide.
            // Selon le principe du système : si le LLM ne comprend pas →
            // il doit poser UNE question ciblée (NEEDS_CLARIFICATION),
            // pas afficher toutes les catégories de l'arbre.
            // On retourne donc une clarification libre (champ texte)
            // pour que l'utilisateur puisse reformuler.
            return new GenerateWithClarificationResponse
            {
                Status = "NEEDS_CLARIFICATION",
                Message = "I couldn't map your request to specific filters. Could you rephrase or be more specific about the type of contacts you're looking for?",
                BuilderJson = new SelectionRuleDto
                {
                    Type = "group",
                    Logic = "AND",
                    Rules = []
                },
                Clarifications = []
            };
        }

        return readyResult;
    }

    // ── Helper : réponse de reformulation pour le "case 3" ────────────────────
    // Quand le système ne comprend rien (router vide OU LLM 2 dump l'arbre),
    // on retourne une NEEDS_CLARIFICATION avec :
    //   - clarifications: []  → pas de checkboxes / pas de catégories
    //   - builderJson vide    → rien n'est résolu
    //   - message court       → explique au user de reformuler
    // Le frontend détecte clarifications.length === 0 et affiche le champ
    // texte libre "Please type your answer in the input below to continue."
    private static GenerateWithClarificationResponse BuildRephraseClarificationResponse()
    {
        return new GenerateWithClarificationResponse
        {
            Status = "NEEDS_CLARIFICATION",
            Message = "I couldn't understand your request. Could you rephrase it with more specific details about the contacts you want? For example: \"Female customers in London\" or \"Loyal contacts who opted in to email\".",
            BuilderJson = new SelectionRuleDto
            {
                Type = "group",
                Logic = "AND",
                Rules = []
            },
            Clarifications = []
        };
    }

    // ── Helper : compte les branches racines couvertes par une clarification ─
    // Un nodeCode appartient à la branche racine = PathCodes[1] (PathCodes[0]
    // est toujours Root code 1). Si > 2 branches racines distinctes sont
    // touchées, la clarification est un "tree dump" → on doit reformuler.
    private static int CountDistinctRootBranches(
        IEnumerable<ClarificationItem> clarifications,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        var roots = new HashSet<int>();
        foreach (var clarif in clarifications)
        {
            if (clarif.Options is null) continue;
            foreach (var opt in clarif.Options)
            {
                if (!nodeLookup.TryGetValue(opt.NodeCode, out var meta))
                    continue;
                if (meta.PathCodes.Count >= 2)
                    roots.Add(meta.PathCodes[1]);
                else if (meta.PathCodes.Count == 1)
                    roots.Add(meta.PathCodes[0]);
            }
        }
        return roots.Count;
    }

    private static GenerateWithClarificationResponse? TryBuildDeterministicGenerateResponse(
        string prompt,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup,
        PreResolutionResult? preResolved = null)
    {
        var normalizedPrompt = NormalizeWordMatchText(prompt);
        if (string.IsNullOrWhiteSpace(normalizedPrompt))
            return null;

        if (ContainsNegationWord(normalizedPrompt))
            return null;

        // Anciennement : si digits → return null. Maintenant : on autorise les digits
        // si les POPUP pré-résolus les expliquent (ex: "female customers who spent more than £500")
        var hasDigits = Regex.IsMatch(normalizedPrompt, @"\d");
        var hasPreResolvedPopups = preResolved is not null && preResolved.HasAnyResolved;
        if (hasDigits && !hasPreResolvedPopups)
            return null;

        var aliases = BuildDeterministicLeafAliases(nodeLookup);
        if (aliases.Count == 0 && !hasPreResolvedPopups)
            return null;

        var matchedCodes = new HashSet<int>();
        var matchedTerms = new List<string>();

        foreach (var entry in aliases.OrderByDescending(kv => kv.Key.Length))
        {
            if (!ContainsNormalizedPhrase(normalizedPrompt, entry.Key))
                continue;

            matchedCodes.Add(entry.Value);
            matchedTerms.Add(entry.Key);
        }

        var remaining = RemoveMatchedPhrases(normalizedPrompt, matchedTerms);

        // Si des POPUP sont pré-résolus, supprimer les termes numériques et mots-clés POPUP
        // pour vérifier qu'il ne reste aucun concept non résolu
        if (hasPreResolvedPopups)
        {
            // Supprimer chiffres et symboles monétaires
            remaining = Regex.Replace(remaining, @"[\d\+\-\.\,\£\$\€\%\>\<\=]+", " ");

            // Supprimer les mots-clés POPUP (spend, spent, age, visit, visited, etc.)
            // \b{kw}\w* : matche le mot-clé + suffixes verbaux (visited, visiting, spending...)
            var popupKeywords = PopupFieldKeywordsMap.Values
                .SelectMany(kws => kws)
                .OrderByDescending(kw => kw.Length)
                .ToList();
            foreach (var kw in popupKeywords)
                remaining = Regex.Replace(remaining, $@"\b{Regex.Escape(kw)}\w*", " ", RegexOptions.IgnoreCase);

            // Supprimer les opérateurs textuels numériques
            var numericOps = new[]
            {
                "over", "older than", "younger than", "more than", "less than",
                "at least", "at most", "between", "under", "below", "above",
                "exactly", "greater", "fewer", "older", "younger",
                "plus de", "moins de", "plus que", "moins que", "entre",
                "au moins", "au plus", "superieur", "inferieur"
            };
            foreach (var op in numericOps.OrderByDescending(o => o.Length))
                remaining = Regex.Replace(remaining, $@"\b{Regex.Escape(op)}\b", " ", RegexOptions.IgnoreCase);

            // Supprimer les mots de contexte temporel (ex: "in the last 12 months")
            var timeContextWords = new[]
            {
                "last", "past", "previous", "recent", "recently",
                "months", "month", "days", "day", "year", "years", "weeks", "week", "ago"
            };
            foreach (var tw in timeContextWords)
                remaining = Regex.Replace(remaining, $@"\b{Regex.Escape(tw)}\b", " ", RegexOptions.IgnoreCase);

            remaining = MultiSpaceRegex.Replace(remaining, " ").Trim();
        }

        var unresolvedTokens = remaining
            .Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Where(token => !FillerWords.Contains(token))
            .Where(token => token.Length > 1) // Ignorer les caractères isolés (£, €...)
            .ToList();

        if (unresolvedTokens.Count > 0)
            return null;

        // Rien de résolu du tout → null
        if (matchedCodes.Count == 0 && !hasPreResolvedPopups)
            return null;

        // Vérification anti-OR pour les LEAF purs (sans POPUP)
        if (!hasDigits && matchedCodes.Count > 1 && !normalizedPrompt.Contains(" or ", StringComparison.Ordinal))
        {
            var parentCount = matchedCodes
                .Select(code => nodeLookup.TryGetValue(code, out var node) ? node.ParentNodeCode : null)
                .Where(parentCode => parentCode.HasValue)
                .Distinct()
                .Count();

            if (parentCount == 1)
                return null;
        }

        // Construire le builderJson LEAF
        SelectionRuleDto? builder = matchedCodes.Count > 0
            ? BuildAndGroupFromLeafCodes(matchedCodes, nodeLookup)
            : null;

        // Fusionner les POPUP pré-résolus
        if (hasPreResolvedPopups)
        {
            builder = MergePreResolvedIntoBuilderJson(preResolved!, builder, nodeLookup);
        }

        if (builder is null)
            return null;

        // Construire le message de résumé
        var leafLabels = matchedCodes.Count > 0
            ? SortNodeCodesByTreeOrder(matchedCodes, nodeLookup)
                .Select(code => nodeLookup.TryGetValue(code, out var node) ? node.Label : $"Node {code}")
                .ToList()
            : new List<string>();

        var popupLabels = preResolved?.LockedPopupRules
            .Select(r => r.PopupLabel ?? r.PopupFieldName ?? "criteria")
            .ToList() ?? new List<string>();

        var allLabels = leafLabels.Concat(popupLabels).ToList();

        return new GenerateWithClarificationResponse
        {
            Status = "READY",
            Message = $"Audience generated for: {BuildShortAudienceSummary(allLabels)}",
            BuilderJson = builder,
            Clarifications = null,
            ConversationHistory = null
        };
    }

    private static Dictionary<string, int> BuildDeterministicLeafAliases(
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        var aliases = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        var uniqueLeafByLabel = nodeLookup.Values
            .Where(IsLeafNode)
            .GroupBy(node => NormalizeWordMatchText(node.Label), StringComparer.OrdinalIgnoreCase)
            .Where(group => !string.IsNullOrWhiteSpace(group.Key) && group.Count() == 1)
            .ToDictionary(group => group.Key, group => group.First(), StringComparer.OrdinalIgnoreCase);

        foreach (var (label, node) in uniqueLeafByLabel)
        {
            if (IsSafeDeterministicLabel(label))
                aliases[label] = node.NodeCode;
        }

        void AddAliases(string canonicalLabel, params string[] terms)
        {
            var normalizedLabel = NormalizeWordMatchText(canonicalLabel);
            if (!uniqueLeafByLabel.TryGetValue(normalizedLabel, out var node))
                return;

            foreach (var term in terms)
            {
                var normalizedTerm = NormalizeWordMatchText(term);
                if (!string.IsNullOrWhiteSpace(normalizedTerm))
                    aliases[normalizedTerm] = node.NodeCode;
            }
        }

        AddAliases("Female", "female", "women", "woman", "femme", "femmes", "feminin", "feminine");
        AddAliases("Male", "male", "men", "man", "homme", "hommes", "masculin", "masculine");
        AddAliases("Emailable", "emailable", "reachable by email", "contactable by email",
            "email consent", "email opt in", "email optin", "opted in to email", "opt in email",
            "email marketing consent", "can email", "joignable email", "joignables par email");
        AddAliases("Smsable", "smsable", "reachable by sms", "contactable by sms",
            "sms consent", "sms opt in", "sms optin", "opted in to sms", "opt in sms",
            "can sms", "joignable sms", "joignables par sms");
        AddAliases("Mailable", "mailable", "reachable by post", "contactable by post",
            "postal consent", "mail consent", "mail opt in", "postal opt in",
            "opted in to post", "opt in post", "direct mail");
        AddAliases("Phoneable", "phoneable", "reachable by phone", "contactable by phone",
            "phone consent", "call consent", "can call");
        AddAliases("Loyal", "loyal", "fidele", "fideles", "best customers", "top customers");
        AddAliases("Frequent", "frequent", "regular customers", "regulier", "reguliers");
        AddAliases("Occasional", "occasional");
        AddAliases("Infrequent", "infrequent");
        AddAliases("Lapsed", "lapsed", "inactive", "dormant", "stopped visiting", "churned");
        AddAliases("Long-term lapsed", "long term lapsed", "long-term lapsed");

        return aliases;
    }

    private static bool IsSafeDeterministicLabel(string normalizedLabel)
    {
        if (string.IsNullOrWhiteSpace(normalizedLabel))
            return false;

        if (IsNumericOnlyPhrase(normalizedLabel))
            return false;

        return normalizedLabel is not
            "email" and not
            "sms" and not
            "post" and not
            "mail" and not
            "phone" and not
            "yes" and not
            "no" and not
            "unknown";
    }

    private static bool ContainsNegationWord(string normalizedText)
    {
        var words = normalizedText.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return words.Any(word => NegationWords.Contains(word));
    }

    private static bool ContainsNormalizedPhrase(string normalizedText, string normalizedPhrase)
    {
        if (string.IsNullOrWhiteSpace(normalizedPhrase))
            return false;

        return Regex.IsMatch(
            normalizedText,
            $@"(^| ){Regex.Escape(normalizedPhrase)}(?= |$)",
            RegexOptions.IgnoreCase);
    }

    private static string RemoveMatchedPhrases(string normalizedText, IEnumerable<string> normalizedPhrases)
    {
        var result = normalizedText;
        foreach (var phrase in normalizedPhrases
                     .Distinct(StringComparer.OrdinalIgnoreCase)
                     .OrderByDescending(phrase => phrase.Length))
        {
            result = Regex.Replace(
                result,
                $@"(^| ){Regex.Escape(phrase)}(?= |$)",
                " ",
                RegexOptions.IgnoreCase);
        }

        return MultiSpaceRegex.Replace(result, " ").Trim();
    }

    private static string BuildShortAudienceSummary(IReadOnlyList<string> labels)
    {
        if (labels.Count == 0) return "selected contacts";
        if (labels.Count == 1) return $"{labels[0]} contacts";
        if (labels.Count == 2) return $"{labels[0]} and {labels[1]} contacts";

        return $"{string.Join(", ", labels.Take(labels.Count - 1))}, and {labels[^1]} contacts";
    }

    // ── C# extraction POPUP uniquement — chiffres explicites dans le prompt ──
    // Le LLM gère 100% des LEAFs (multilingue, sémantique).
    // Le C# gère uniquement les valeurs numériques explicites.
    /// <summary>
    /// Version async de l'extraction POPUP.
    /// Essaie le LLM dédié d'abord (plus robuste pour le langage naturel),
    /// puis tombe en fallback sur le regex C# si le LLM échoue.
    /// </summary>
    private async Task<PreResolutionResult> ExtractPopupRulesFromPromptAsync(
        string prompt,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        if (string.IsNullOrWhiteSpace(prompt))
            return new PreResolutionResult();

        try
        {
            var dynamicSystem = BuildDynamicPopupExtractionSystem(nodeLookup);
            var raw = await _llm.CompletePopupExtractionAsync(dynamicSystem, prompt);

            using var doc = JsonDocument.Parse(raw);
            if (!doc.RootElement.TryGetProperty("popups", out var popupsEl))
                return ExtractPopupRulesFromPrompt(prompt, nodeLookup); // fallback C#

            var result = new PreResolutionResult();
            foreach (var popup in popupsEl.EnumerateArray())
            {
                var fieldName = popup.TryGetProperty("popupFieldName", out var f) ? f.GetString() : null;
                var entityName = popup.TryGetProperty("popupEntityName", out var e) ? e.GetString() : null;
                var calcType = popup.TryGetProperty("popupCalculationType", out var c) ? c.GetString() : null;
                var op = popup.TryGetProperty("popupOperator", out var o) ? o.GetString() : null;
                var unit = popup.TryGetProperty("popupUnit", out var u) ? u.GetString() : null;
                decimal? val = popup.TryGetProperty("popupValue", out var v) && v.TryGetDecimal(out var vd) ? vd : null;
                decimal? valMax = popup.TryGetProperty("popupValueMax", out var vm) && vm.TryGetDecimal(out var vmd) ? vmd : null;

                if (string.IsNullOrEmpty(fieldName) || string.IsNullOrEmpty(op))
                    continue;

                // Trouver le nœud POPUP correspondant dans le tree
                var matchingNode = nodeLookup.Values.FirstOrDefault(n =>
                    n.IsPopupEnabled &&
                    string.Equals(n.PopupFieldName, fieldName, StringComparison.OrdinalIgnoreCase));

                if (matchingNode is null) continue;

                var label = op switch
                {
                    "BETWEEN" => $"{matchingNode.Label} between {val} and {valMax}{(string.IsNullOrEmpty(unit) ? "" : " " + unit)}",
                    "GT" => $"{matchingNode.Label} > {val}{(string.IsNullOrEmpty(unit) ? "" : " " + unit)}",
                    "GTE" => $"{matchingNode.Label} >= {val}{(string.IsNullOrEmpty(unit) ? "" : " " + unit)}",
                    "LT" => $"{matchingNode.Label} < {val}{(string.IsNullOrEmpty(unit) ? "" : " " + unit)}",
                    "LTE" => $"{matchingNode.Label} <= {val}{(string.IsNullOrEmpty(unit) ? "" : " " + unit)}",
                    "EQ" => $"{matchingNode.Label} = {val}{(string.IsNullOrEmpty(unit) ? "" : " " + unit)}",
                    "IS_NULL" => $"{matchingNode.Label} is unknown",
                    _ => $"{matchingNode.Label} {op} {val}"
                };

                var rule = new SelectionRuleDto
                {
                    Type = "popup",
                    NodeCode = matchingNode.NodeCode,
                    PopupEntityName = entityName ?? matchingNode.PopupEntityName,
                    PopupFieldName = fieldName,
                    PopupCalculationType = calcType ?? matchingNode.PopupCalculationType,
                    PopupOperator = op,
                    PopupValue = val,
                    PopupValueMax = valMax,
                    PopupUnit = unit ?? matchingNode.PopupUnit,
                    PopupLabel = label
                };

                result.LockedPopupRules.Add(rule);
            }

            // Si le LLM n'a rien retourné, utiliser le fallback C#
            if (!result.HasAnyResolved)
                return ExtractPopupRulesFromPrompt(prompt, nodeLookup);

            return result;
        }
        catch
        {
            // En cas d'erreur LLM → fallback C# silencieux
            return ExtractPopupRulesFromPrompt(prompt, nodeLookup);
        }
    }

    private static PreResolutionResult ExtractPopupRulesFromPrompt(
    string prompt,
    IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        var result = new PreResolutionResult();
        if (string.IsNullOrWhiteSpace(prompt))
            return result;

        var popupNodes = nodeLookup.Values
            .Where(n => IsPopupNode(n) && !string.IsNullOrWhiteSpace(n.PopupFieldName))
            .ToList();

        if (popupNodes.Count == 0)
            return result;

        var betweenRegex = new Regex(
            @"(?:between\s+)?[£$€]?\s*(\d+(?:\.\d+)?)\s*(?:-|to|and)\s*[£$€]?\s*(\d+(?:\.\d+)?)",
            RegexOptions.IgnoreCase);
        var gteRegex = new Regex(
            @"(?:over|older\s+than|more\s+than|at\s+least|>=?|plus\s+(?:de|que))\s*[£$€]?\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*[£$€]?\s*\+",
            RegexOptions.IgnoreCase);
        var ltRegex = new Regex(
            @"(?:under|younger\s+than|less\s+than|below|<=?|moins\s+(?:de|que))\s*[£$€]?\s*(\d+(?:\.\d+)?)",
            RegexOptions.IgnoreCase);
        var eqRegex = new Regex(
            @"(?:exactly|=)\s*(\d+(?:\.\d+)?)",
            RegexOptions.IgnoreCase);
        var nullRegex = new Regex(
            @"(?:unknown|missing|no)\s+(?:age|visit|spend|dwell)",
            RegexOptions.IgnoreCase);

        foreach (var popupNode in popupNodes)
        {
            var fieldKeywords = GetPopupFieldKeywords(popupNode.PopupFieldName ?? "");
            var promptLower = prompt.ToLowerInvariant();

            if (!fieldKeywords.Any(kw => promptLower.Contains(kw)))
                continue;

            if (result.LockedPopupRules.Any(r =>
                string.Equals(r.PopupFieldName, popupNode.PopupFieldName, StringComparison.OrdinalIgnoreCase)))
                continue;

            if (HasNegationNearNumeric(prompt))
                continue;

            SelectionRuleDto? popupRule = null;

            if (string.Equals(popupNode.PopupFieldName, "Age", StringComparison.OrdinalIgnoreCase))
            {
                var nullMatch = nullRegex.Match(prompt);
                if (nullMatch.Success)
                    popupRule = BuildPopupRule(popupNode, "IS_NULL", null, null, null,
                        $"{popupNode.Label} is unknown");
            }

            if (popupRule is null)
            {
                var m = betweenRegex.Match(prompt);
                if (m.Success
                    && decimal.TryParse(m.Groups[1].Value, out var bMin)
                    && decimal.TryParse(m.Groups[2].Value, out var bMax))
                    popupRule = BuildPopupRule(popupNode, "BETWEEN", bMin, bMax, null,
                        $"{popupNode.Label} between {bMin} and {bMax}{(string.IsNullOrEmpty(popupNode.PopupUnit) ? "" : " " + popupNode.PopupUnit)}");
            }

            if (popupRule is null)
            {
                var m = gteRegex.Match(prompt);
                if (m.Success)
                {
                    var rawVal = m.Groups[1].Success ? m.Groups[1].Value : m.Groups[2].Value;
                    if (decimal.TryParse(rawVal, out var gteVal))
                    {
                        var op = m.Value.Contains("+") || m.Value.Contains("least") ? "GTE" : "GT";
                        popupRule = BuildPopupRule(popupNode, op, gteVal, null, null,
                            $"{popupNode.Label} {(op == "GTE" ? ">=" : ">")} {gteVal}{(string.IsNullOrEmpty(popupNode.PopupUnit) ? "" : " " + popupNode.PopupUnit)}");
                    }
                }
            }

            if (popupRule is null)
            {
                var m = ltRegex.Match(prompt);
                if (m.Success && decimal.TryParse(m.Groups[1].Value, out var ltVal))
                {
                    var op = m.Value.Contains("least") || m.Value.Contains("=") ? "LTE" : "LT";
                    popupRule = BuildPopupRule(popupNode, op, ltVal, null, null,
                        $"{popupNode.Label} {(op == "LTE" ? "<=" : "<")} {ltVal}{(string.IsNullOrEmpty(popupNode.PopupUnit) ? "" : " " + popupNode.PopupUnit)}");
                }
            }

            if (popupRule is null)
            {
                var m = eqRegex.Match(prompt);
                if (m.Success && decimal.TryParse(m.Groups[1].Value, out var eqVal))
                    popupRule = BuildPopupRule(popupNode, "EQ", eqVal, null, null,
                        $"{popupNode.Label} = {eqVal}{(string.IsNullOrEmpty(popupNode.PopupUnit) ? "" : " " + popupNode.PopupUnit)}");
            }

            if (popupRule is not null)
                result.LockedPopupRules.Add(popupRule);
        }

        return result;
    }

    // ── Mots-clés associés à chaque champ POPUP ──────────────────────────────
    private static readonly Dictionary<string, string[]> PopupFieldKeywordsMap =
        new(StringComparer.OrdinalIgnoreCase)
        {
            ["Age"] = ["age", "aged", "years old", "year old", "older", "younger", "old", "young", "ans", "plus de", "moins de", "plus age", "plus agee"],
            ["VisitCount12Months"] = ["visit", "visits", "visited", "visiting", "came", "times", "fois"],
            ["TotalDwellMinutes"] = ["dwell", "minutes", "time spent", "spent at"],
            ["AvgDwellMinutes"] = ["average dwell", "avg dwell", "average time", "avg time"],
            ["DaysSinceLastVisit"] = ["since last visit", "last visit", "recency", "days ago"],
            ["AvgTransactionValue"] = ["average transaction", "avg transaction", "basket", "average spend"],
            ["TotalSpend"] = ["spend", "spent", "spending", "£", "total spend"],
            ["DistinctLocationCount"] = ["location", "locations", "site", "sites", "venue", "venues"],
            ["Recency"] = ["survey recency", "last survey", "survey date"],
            ["Frequency"] = ["survey frequency", "surveys done", "survey count"],
        };

    private static string[] GetPopupFieldKeywords(string fieldName)
        => PopupFieldKeywordsMap.TryGetValue(fieldName, out var kws) ? kws : [];

    // ── Détection négation près d'un chiffre ──────────────────────────────────
    // Retourne true si un mot de négation apparaît dans une fenêtre de 40 chars
    // autour du premier chiffre trouvé dans le texte.
    // Exemples : "not over 65" → true / "not aged 25 to 34" → true / "aged 25 to 34" → false
    private static readonly HashSet<string> NegationWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "not", "no", "never", "without", "excluding", "except", "non",
        "pas", "sans", "ni", "aucun", "jamais", "sauf", "hors"
    };

    private static bool HasNegationNearNumeric(string text)
    {
        if (string.IsNullOrWhiteSpace(text)) return false;

        var digitMatch = Regex.Match(text, @"\d");
        if (!digitMatch.Success) return false;

        var start = Math.Max(0, digitMatch.Index - 40);
        var length = Math.Min(80, text.Length - start);
        var window = text.Substring(start, length);

        var wordsInWindow = window.Split(new[] { ' ', ',', '.', ';', '-' },
            StringSplitOptions.RemoveEmptyEntries);

        return wordsInWindow.Any(w => NegationWords.Contains(w));
    }

    // ── Vérifie si le prompt est entièrement résolu par les POPUP C# ────────
    // Retourne true si, après suppression des mots-clés POPUP, chiffres,
    // opérateurs et filler words, il ne reste aucun mot significatif.
    // Exemples :
    //   "people older than 65"     → true  (tout = filler + age keyword + operator + number)
    //   "female older than 65"     → false ("female" est un critère LEAF non résolu)
    //   "customers aged 30 to 50"  → true
    //   "loyal customers over 40"  → false ("loyal" est un critère LEAF non résolu)
    private static bool IsPromptFullyResolvedByPopup(
        string prompt,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        if (string.IsNullOrWhiteSpace(prompt))
            return false;

        var cleaned = prompt.ToLowerInvariant();

        // Supprimer tous les chiffres, opérateurs et symboles numériques
        cleaned = Regex.Replace(cleaned, @"[\d\+\-\.\,\£\$\€\%\>\<\=]+", " ");

        // Supprimer les mots-clés POPUP (age, visit, spend, etc.) et formes verbales
        // \b{kw}\w* : matche le mot-clé + suffixes verbaux (visited, visiting, spending...)
        var popupKeywords = PopupFieldKeywordsMap.Values
            .SelectMany(kws => kws)
            .OrderByDescending(kw => kw.Length) // Longer first to avoid partial matches
            .ToList();

        foreach (var kw in popupKeywords)
            cleaned = Regex.Replace(cleaned, $@"\b{Regex.Escape(kw)}\w*", " ", RegexOptions.IgnoreCase);

        // Supprimer les opérateurs textuels communs dans les prompts numériques
        var operatorWords = new[]
        {
            "over", "older than", "younger than", "more than", "less than",
            "at least", "at most", "between", "under", "below", "above",
            "exactly", "greater", "fewer", "older", "younger",
            "plus de", "moins de", "plus que", "moins que", "entre",
            "au moins", "au plus", "superieur", "inferieur"
        };
        foreach (var op in operatorWords.OrderByDescending(o => o.Length))
            cleaned = Regex.Replace(cleaned, $@"\b{Regex.Escape(op)}\b", " ", RegexOptions.IgnoreCase);

        // Supprimer les mots de contexte temporel qui accompagnent les POPUP numériques
        // ex: "in the last 12 months", "in the past 30 days"
        var timeContextWords = new[]
        {
            "last", "past", "previous", "recent", "recently",
            "months", "month", "days", "day", "year", "years", "weeks", "week", "ago"
        };
        foreach (var tw in timeContextWords)
            cleaned = Regex.Replace(cleaned, $@"\b{Regex.Escape(tw)}\b", " ", RegexOptions.IgnoreCase);

        // Supprimer les filler words
        var remainingWords = cleaned
            .Split(new[] { ' ', ',', '.', ';', ':', '!', '?' }, StringSplitOptions.RemoveEmptyEntries)
            .Where(w => !FillerWords.Contains(w))
            .Where(w => w.Length > 1) // Ignorer les lettres isolées
            .ToList();

        return remainingWords.Count == 0;
    }

    // ── Construire une SelectionRuleDto de type "popup" ───────────────────────
    private static SelectionRuleDto BuildPopupRule(
        SegmentNodeMeta node,
        string op,
        decimal? value,
        decimal? valueMax,
        int? periodDays,
        string label)
    {
        return new SelectionRuleDto
        {
            Type = "popup",
            NodeCode = node.NodeCode,
            PopupEntityName = node.PopupEntityName,
            PopupFieldName = node.PopupFieldName,
            PopupCalculationType = node.PopupCalculationType,
            PopupOperator = op,
            PopupValue = value,
            PopupValueMax = valueMax,
            PopupPeriodDays = periodDays,
            PopupLabel = label
        };
    }

    /// <summary>
    /// Fusionne une liste de règles POPUP dans un builderJson existant (LEAF ou group).
    /// Évite les doublons par popupFieldName.
    /// Utilisé par GenerateConfirmLegacyAsync pour préserver les POPUP pendant le flux checkbox.
    /// </summary>
    private static SelectionRuleDto MergePopupRulesIntoExistingBuilder(
        SelectionRuleDto builder,
        List<SelectionRuleDto> popupRules)
    {
        if (popupRules.Count == 0) return builder;

        var existingFields = ExtractPopupFieldNames(builder);
        var toAdd = popupRules
            .Where(r => !existingFields.Contains((r.PopupFieldName ?? "").ToLowerInvariant()))
            .ToList();

        if (toAdd.Count == 0) return builder;

        var mergedType = (builder.Type ?? "group").Trim().ToLowerInvariant();
        if (mergedType == "group")
        {
            builder.Rules ??= [];
            builder.Rules.AddRange(toAdd);
            return builder;
        }

        // Le builder est un LEAF ou POPUP unique → envelopper dans un AND group
        var allRules = new List<SelectionRuleDto> { builder };
        allRules.AddRange(toAdd);
        return new SelectionRuleDto { Type = "group", Logic = "AND", Rules = allRules };
    }

    private static SelectionRuleDto MergePreResolvedIntoBuilderJson(
        PreResolutionResult preResolved,
        SelectionRuleDto? llmBuilderJson,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        // Seules les POPUP rules C# sont fusionnées — le LLM gère les LEAFs
        var existingPopupFields = ExtractPopupFieldNames(llmBuilderJson);
        var missingPopupRules = preResolved.LockedPopupRules
            .Where(r => !existingPopupFields.Contains(
                (r.PopupFieldName ?? "").ToLowerInvariant()))
            .ToList();

        if (missingPopupRules.Count == 0)
            return llmBuilderJson ?? new SelectionRuleDto { Type = "group", Logic = "AND", Rules = [] };

        if (llmBuilderJson is null || !HasAnyLeafRule(llmBuilderJson))
        {
            if (missingPopupRules.Count == 1) return missingPopupRules[0];
            return new SelectionRuleDto { Type = "group", Logic = "AND", Rules = missingPopupRules };
        }

        var merged = llmBuilderJson;
        var mergedType = (merged.Type ?? "group").Trim().ToLowerInvariant();
        if (mergedType == "group")
        {
            merged.Rules ??= [];
            merged.Rules.AddRange(missingPopupRules);
        }
        else
        {
            var allRules = new List<SelectionRuleDto> { llmBuilderJson };
            allRules.AddRange(missingPopupRules);
            merged = new SelectionRuleDto { Type = "group", Logic = "AND", Rules = allRules };
        }

        return merged;
    }

    // ── Extraire les popupFieldName déjà présents dans un builderJson ─────────
    private static HashSet<string> ExtractPopupFieldNames(SelectionRuleDto? rule)
    {
        var fields = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if (rule is null) return fields;
        void Walk(SelectionRuleDto r)
        {
            var t = (r.Type ?? "").Trim().ToLowerInvariant();
            if (t == "popup" && !string.IsNullOrWhiteSpace(r.PopupFieldName))
                fields.Add(r.PopupFieldName);
            if (r.Rules is not null)
                foreach (var c in r.Rules) Walk(c);
        }
        Walk(rule);
        return fields;
    }

    private static string BuildGenerateConversationTurnMessage(
        string fullCatalog,
        string originalPrompt,
        List<ConversationTurn> conversationHistory,
        SelectionRuleDto? currentBuilderJson,
        string latestUserResponse,
        PreResolutionResult? preResolved = null,
        IReadOnlyDictionary<int, SegmentNodeMeta>? nodeLookup = null)
    {
        var normalizedHistory = NormalizeConversationHistory(conversationHistory);
        var partialBuilder = currentBuilderJson ?? new SelectionRuleDto
        {
            Type = "group",
            Logic = "AND",
            Rules = []
        };

        // Informer le LLM des POPUP déjà résolus par le C# (chiffres exacts)
        var preResolvedSection = "";
        if (preResolved is not null && preResolved.LockedPopupRules.Count > 0)
        {
            var lockedLines = preResolved.LockedPopupRules.Select(r =>
                $"- \"{r.PopupLabel ?? r.PopupFieldName}\" → POPUP nodeCode {r.NodeCode} op={r.PopupOperator} value={r.PopupValue} — LOCKED by C#");

            preResolvedSection = $"""

            ══════════════════════════════════════════════════════
            POPUP RULES PRE-RESOLVED BY C# (NON-NEGOTIABLE):
            {string.Join("\n            ", lockedLines)}
            These are already in builderJson. Focus ONLY on resolving the LEAF segments.
            ══════════════════════════════════════════════════════
            """;
        }

        // ── Section DOUBLONS : informer le LLM des labels ambigus dans le catalogue ──
        // Extraire les labels LEAF qui apparaissent dans plusieurs branches du catalogue filtré.
        // Le LLM DOIT utiliser le chemin complet (full_path) pour choisir le bon nodeCode.
        var duplicateDisambiguationSection = BuildDuplicateLabelSection(fullCatalog, nodeLookup);

        return $"""
            Available segments (format: nodeCode|nodeType|full_path|node_description):
            {fullCatalog}

            Original user request:
            "{originalPrompt}"

            Latest user response:
            "{latestUserResponse}"

            Current partial builderJson (already resolved leaves):
            {JsonSerializer.Serialize(partialBuilder, JsonOpts)}

            Conversation history (ordered, role/content):
            {JsonSerializer.Serialize(normalizedHistory, JsonOpts)}
            {preResolvedSection}
            {duplicateDisambiguationSection}
            Continue this conversation turn.
            Resolve only what is certain and ask one focused clarification question if ambiguity remains.
            """;
    }

    // ── Construire la section d'avertissement pour labels dupliqués ──────────
    // Scanne le catalogue filtré (format pipe), identifie les labels LEAF en double,
    // et génère un bloc texte à injecter dans le message du LLM.
    // Ce bloc est DYNAMIQUE : il s'adapte automatiquement à n'importe quelle tree,
    // même si de nouveaux nœuds sont ajoutés en base.
    private static string BuildDuplicateLabelSection(
        string catalog,
        IReadOnlyDictionary<int, SegmentNodeMeta>? nodeLookup = null)
    {
        if (string.IsNullOrWhiteSpace(catalog)) return "";

        // Parser le catalogue : format "nodeCode|nodeType|path|description"
        var labelToEntries = new Dictionary<string, List<(int NodeCode, string Path)>>(
            StringComparer.OrdinalIgnoreCase);

        foreach (var line in catalog.Split('\n', StringSplitOptions.RemoveEmptyEntries))
        {
            var parts = line.Split('|');
            if (parts.Length < 3) continue;
            if (!int.TryParse(parts[0].Trim(), out var code)) continue;
            var nodeType = parts[1].Trim();
            if (!string.Equals(nodeType, "LEAF", StringComparison.OrdinalIgnoreCase)
                && !string.Equals(nodeType, "POPUP", StringComparison.OrdinalIgnoreCase))
                continue;

            var path = parts[2].Trim();
            var labelFromPath = path.Contains('>')
                ? path[(path.LastIndexOf('>') + 1)..].Trim()
                : path;

            if (!labelToEntries.TryGetValue(labelFromPath, out var entries))
            {
                entries = new List<(int, string)>();
                labelToEntries[labelFromPath] = entries;
            }
            entries.Add((code, path));
        }

        var duplicates = labelToEntries
            .Where(kv => kv.Value.Count > 1)
            .OrderBy(kv => kv.Key)
            .ToList();

        if (duplicates.Count == 0) return "";

        // ── TOKEN-OPTIMIZED duplicate section ────────────────────────────────
        // The previous version listed ALL duplicate labels with full paths and
        // verbose USE WHEN descriptions + a 6-line algorithm block. This consumed
        // ~5,000+ tokens for 32 duplicate labels. The compact version uses a
        // table-like format: "label → code1 (parent1) | code2 (parent2)"
        // This conveys the same disambiguation info in ~80% fewer tokens.
        var sb = new StringBuilder();
        sb.AppendLine();
        sb.AppendLine("DUPLICATE LABELS (use parent context to pick the right nodeCode):");

        foreach (var (label, entries) in duplicates)
        {
            var candidates = entries.Select(e =>
            {
                var parentHint = "";
                if (nodeLookup is not null && nodeLookup.TryGetValue(e.NodeCode, out var leafMeta)
                    && leafMeta.ParentNodeCode.HasValue
                    && nodeLookup.TryGetValue(leafMeta.ParentNodeCode.Value, out var parentMeta))
                {
                    parentHint = parentMeta.Label;
                }
                return string.IsNullOrWhiteSpace(parentHint)
                    ? $"{e.NodeCode}"
                    : $"{e.NodeCode}({parentHint})";
            });
            sb.AppendLine($"  \"{label}\": {string.Join(" | ", candidates)}");
        }

        return sb.ToString();
    }

    private static ConversationTurn BuildAssistantClarificationTurn(
        GenerateWithClarificationResponse response)
    {
        return new ConversationTurn
        {
            Role = "assistant",
            Content = BuildAssistantClarificationContent(response)
        };
    }

    private static string BuildAssistantClarificationContent(
        GenerateWithClarificationResponse response)
    {
        if (response.Clarifications is null || response.Clarifications.Count == 0)
        {
            return string.IsNullOrWhiteSpace(response.Message)
                ? "Please clarify your request."
                : response.Message.Trim();
        }

        var first = response.Clarifications[0];
        var label = string.IsNullOrWhiteSpace(first.Label)
            ? (string.IsNullOrWhiteSpace(response.Message)
                ? "Please clarify your request."
                : response.Message.Trim())
            : first.Label.Trim();

        var optionLabels = first.Options
            .Select(o => (o.Label ?? "").Trim())
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(10)
            .ToList();

        if (optionLabels.Count == 0)
            return label;

        return $"{label} Options: {string.Join(", ", optionLabels)}";
    }

    private async Task<string> CreateOrUpdateGenerateSessionAsync(
        string? sessionId,
        string prompt,
        SelectionRuleDto? partialBuilderJson,
        List<ConversationTurn> history)
    {
        var key = string.IsNullOrWhiteSpace(sessionId)
            ? Guid.NewGuid().ToString("N")
            : sessionId.Trim();

        await _sessions.SaveAsync(key, new AiSessionData
        {
            SessionId = key,
            Prompt = prompt.Trim(),
            PartialBuilderJson = partialBuilderJson is null
                ? null
                : JsonSerializer.Serialize(partialBuilderJson, JsonOpts),
            HistoryJson = JsonSerializer.Serialize(CloneConversationHistory(history), JsonOpts),
            UpdatedAtUtc = DateTimeOffset.UtcNow
        });

        await _sessions.CleanupExpiredAsync(GenerateSessionTtl);
        return key;
    }

    private async Task<GenerateConversationSession?> GetGenerateSessionAsync(string sessionId)
    {
        var data = await _sessions.GetAsync(sessionId.Trim());
        if (data is null) return null;

        return new GenerateConversationSession
        {
            Prompt = data.Prompt,
            PartialBuilderJson = data.PartialBuilderJson is null
                ? null
                : JsonSerializer.Deserialize<SelectionRuleDto>(data.PartialBuilderJson, JsonOpts),
            History = JsonSerializer.Deserialize<List<ConversationTurn>>(data.HistoryJson, JsonOpts) ?? [],
            UpdatedAtUtc = data.UpdatedAtUtc
        };
    }

    private static List<ConversationTurn> NormalizeConversationHistory(
        IEnumerable<ConversationTurn>? history)
    {
        if (history is null)
            return [];

        var normalized = new List<ConversationTurn>();
        foreach (var turn in history)
        {
            if (turn is null)
                continue;

            var role = NormalizeConversationRole(turn.Role);
            var content = (turn.Content ?? "").Trim();
            if (string.IsNullOrWhiteSpace(role) || string.IsNullOrWhiteSpace(content))
                continue;

            normalized.Add(new ConversationTurn
            {
                Role = role,
                Content = content
            });
        }

        return normalized;
    }

    private static List<ConversationTurn> CloneConversationHistory(
        IEnumerable<ConversationTurn>? history)
    {
        return NormalizeConversationHistory(history);
    }

    private static void AppendConversationTurn(
        List<ConversationTurn> history,
        string role,
        string content)
    {
        var normalizedRole = NormalizeConversationRole(role);
        var normalizedContent = (content ?? "").Trim();
        if (string.IsNullOrWhiteSpace(normalizedRole) || string.IsNullOrWhiteSpace(normalizedContent))
            return;

        if (history.Count > 0)
        {
            var last = history[^1];
            if (string.Equals(last.Role, normalizedRole, StringComparison.OrdinalIgnoreCase)
                && string.Equals(last.Content.Trim(), normalizedContent, StringComparison.OrdinalIgnoreCase))
            {
                return;
            }
        }

        history.Add(new ConversationTurn
        {
            Role = normalizedRole,
            Content = normalizedContent
        });
    }

    private static string NormalizeConversationRole(string? role)
    {
        var normalized = (role ?? "").Trim().ToLowerInvariant();
        return normalized switch
        {
            "assistant" => "assistant",
            "user" => "user",
            _ => ""
        };
    }

    private static SelectionRuleDto? CoalescePartialBuilder(
        SelectionRuleDto? preferred,
        SelectionRuleDto? fallback)
    {
        if (HasAnyLeafRule(preferred))
            return preferred;
        return HasAnyLeafRule(fallback) ? fallback : preferred ?? fallback;
    }

    // ── Fix : déduplication des LEAFs par label après chaque merge ──────────
    // Quand le merge multi-tour combine session(182) + LLM(5175),
    // les deux s'appellent "Email" mais viennent de branches différentes.
    // On garde le plus spécifique (chemin le plus profond dans l'arbre).
    // SCAN RÉCURSIF — gère toute profondeur d'imbrication de groupes.
    private static SelectionRuleDto DeduplicateLeafsByLabel(
        SelectionRuleDto builderJson,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        if (builderJson is null) return builderJson!;

        // 1. Extraire TOUS les leaf codes récursivement (toute profondeur)
        var allLeafCodes = ExtractNodeCodes(builderJson);
        if (allLeafCodes.Count <= 1) return builderJson;

        // 2. Construire la liste (nodeCode, label, depth) pour chaque leaf
        var leafEntries = new List<(int NodeCode, string Label, int Depth)>();
        foreach (var code in allLeafCodes)
        {
            if (!nodeLookup.TryGetValue(code, out var meta)) continue;
            if (!IsLeafNode(meta)) continue;
            var depth = meta.PathCodes.Count;
            leafEntries.Add((code, meta.Label, depth));
        }

        // 3. Grouper par label (case-insensitive), trouver les doublons
        var codesToRemove = new HashSet<int>();
        foreach (var group in leafEntries
            .GroupBy(e => e.Label, StringComparer.OrdinalIgnoreCase)
            .Where(g => g.Count() > 1))
        {
            // Garder le plus profond ; si même profondeur, garder le nodeCode le plus élevé
            // (les nouveaux nœuds = codes plus grands = plus récemment ajoutés à l'arbre)
            var winner = group
                .OrderByDescending(e => e.Depth)
                .ThenByDescending(e => e.NodeCode)
                .First();

            foreach (var entry in group)
            {
                if (entry.NodeCode != winner.NodeCode)
                    codesToRemove.Add(entry.NodeCode);
            }
        }

        if (codesToRemove.Count == 0)
            return builderJson;

        // 4. Reconstruire le builderJson sans les doublons (récursif)
        return RemoveNodeCodes(builderJson, codesToRemove);
    }

    /// <summary>
    /// Déduplique entre DEUX structures : supprime de 'target' tout leaf dont le label
    /// existe déjà dans 'authoritative'. Utilisé pour nettoyer session.PartialBuilderJson
    /// quand le LLM a retourné un code plus spécifique dans son nouveau résultat.
    /// </summary>
    private static SelectionRuleDto? DeduplicateAgainst(
        SelectionRuleDto? target,
        SelectionRuleDto? authoritative,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        if (target is null || authoritative is null) return target;

        // Collecter les labels des leafs dans authoritative
        var authLabels = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var code in ExtractNodeCodes(authoritative))
        {
            if (nodeLookup.TryGetValue(code, out var meta) && IsLeafNode(meta))
                authLabels.Add(meta.Label);
        }

        if (authLabels.Count == 0) return target;

        // Collecter les codes à supprimer dans target : ceux dont le label est dans authLabels
        // mais dont le nodeCode n'est PAS dans authoritative
        var authCodes = ExtractNodeCodes(authoritative);
        var codesToRemove = new HashSet<int>();
        foreach (var code in ExtractNodeCodes(target))
        {
            if (authCodes.Contains(code)) continue; // Même code exact → pas un doublon
            if (!nodeLookup.TryGetValue(code, out var meta)) continue;
            if (!IsLeafNode(meta)) continue;
            if (authLabels.Contains(meta.Label))
                codesToRemove.Add(code); // Même label mais code différent → doublon
        }

        if (codesToRemove.Count == 0) return target;

        var cleaned = RemoveNodeCodes(target, codesToRemove);
        return HasAnyLeafRule(cleaned) ? cleaned : null;
    }

    /// <summary>
    /// Supprime récursivement les leaf rules dont le nodeCode est dans codesToRemove.
    /// Nettoie les groupes vides après suppression.
    /// </summary>
    private static SelectionRuleDto RemoveNodeCodes(SelectionRuleDto rule, HashSet<int> codesToRemove)
    {
        if (rule is null) return rule!;
        var type = (rule.Type ?? "group").Trim().ToLowerInvariant();

        if (type == "leaf")
        {
            // Ne pas retourner null — le caller filtrera
            return rule;
        }

        if (rule.Rules is null || rule.Rules.Count == 0)
            return rule;

        var filteredRules = new List<SelectionRuleDto>();
        foreach (var child in rule.Rules)
        {
            if (child is null) continue;
            var childType = (child.Type ?? "group").Trim().ToLowerInvariant();

            if (childType == "leaf" && child.NodeCode.HasValue && codesToRemove.Contains(child.NodeCode.Value))
                continue; // Supprimé

            if (childType == "group")
            {
                var cleaned = RemoveNodeCodes(child, codesToRemove);
                // Ne garder le groupe que s'il a encore des rules
                if (cleaned.Rules is not null && cleaned.Rules.Count > 0)
                    filteredRules.Add(cleaned);
                continue;
            }

            filteredRules.Add(child);
        }

        return new SelectionRuleDto
        {
            Type = rule.Type ?? "group",
            Logic = rule.Logic,
            Rules = filteredRules,
            NodeCode = rule.NodeCode,
            AudienceId = rule.AudienceId,
            Mode = rule.Mode
        };
    }

    /// <summary>
    /// Déduplique un HashSet de codes LEAF par label.
    /// Quand deux codes ont le même label (ex: "Email" = 182 et 5175),
    /// garde celui qui est dans newCodes (sélection récente de l'utilisateur).
    /// Si aucun n'est dans newCodes, garde le plus profond dans l'arbre.
    /// </summary>
    private static HashSet<int> DeduplicateCodesByLabel(
        HashSet<int> allCodes,
        HashSet<int> newCodes,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        var byLabel = new Dictionary<string, List<(int Code, int Depth, bool IsNew)>>(
            StringComparer.OrdinalIgnoreCase);

        foreach (var code in allCodes)
        {
            if (!nodeLookup.TryGetValue(code, out var meta)) continue;
            if (!IsLeafNode(meta)) continue;
            var label = meta.Label;
            if (string.IsNullOrWhiteSpace(label)) continue;

            if (!byLabel.TryGetValue(label, out var list))
            {
                list = [];
                byLabel[label] = list;
            }
            list.Add((code, meta.PathCodes.Count, newCodes.Contains(code)));
        }

        var codesToRemove = new HashSet<int>();
        foreach (var (_, entries) in byLabel)
        {
            if (entries.Count <= 1) continue;

            var winner = entries
                .OrderByDescending(e => e.IsNew ? 1 : 0)
                .ThenByDescending(e => e.Depth)
                .ThenByDescending(e => e.Code)
                .First();

            foreach (var entry in entries)
            {
                if (entry.Code != winner.Code)
                    codesToRemove.Add(entry.Code);
            }
        }

        if (codesToRemove.Count == 0) return allCodes;

        var result = new HashSet<int>(allCodes);
        result.ExceptWith(codesToRemove);
        return result;
    }

    private static HashSet<int> ExtractNodeCodes(SelectionRuleDto rule)
    {
        var codes = new HashSet<int>();
        void Walk(SelectionRuleDto r)
        {
            if (r.NodeCode.HasValue) codes.Add(r.NodeCode.Value);
            if (r.Rules is not null) foreach (var c in r.Rules) Walk(c);
        }
        Walk(rule);
        return codes;
    }

    // ── Extraire toutes les règles popup d'un builderJson ────────────────────
    private static List<SelectionRuleDto> ExtractPopupRules(SelectionRuleDto? rule)
    {
        var list = new List<SelectionRuleDto>();
        if (rule is null) return list;
        void Walk(SelectionRuleDto r)
        {
            if (string.Equals(r.Type, "popup", StringComparison.OrdinalIgnoreCase))
                list.Add(r);
            if (r.Rules is not null)
                foreach (var c in r.Rules) Walk(c);
        }
        Walk(rule);
        return list;
    }

    // ── Construire une description lisible de chaque règle popup ─────────────
    // Retourne une section à injecter dans le userMessage des endpoints
    // Describe/Explain/Validate, pour que le LLM comprenne les valeurs exactes.
    private static string BuildPopupRuleDescriptions(SelectionRuleDto? rule)
    {
        var popups = ExtractPopupRules(rule);
        if (popups.Count == 0) return string.Empty;

        var lines = popups.Select(r =>
        {
            var field = r.PopupFieldName ?? "Unknown field";
            var op = r.PopupOperator?.ToUpperInvariant() ?? "?";
            var unit = string.IsNullOrWhiteSpace(r.PopupUnit) ? "" : $" {r.PopupUnit}";
            var entity = r.PopupEntityName ?? "";
            var calcType = r.PopupCalculationType ?? "";

            var conditionText = op switch
            {
                "BETWEEN" => $"between {r.PopupValue}{unit} and {r.PopupValueMax}{unit}",
                "GT" => $"greater than {r.PopupValue}{unit}",
                "GTE" => $">= {r.PopupValue}{unit}",
                "LT" => $"less than {r.PopupValue}{unit}",
                "LTE" => $"<= {r.PopupValue}{unit}",
                "EQ" => $"exactly {r.PopupValue}{unit}",
                "IS_NULL" => "is unknown / not set",
                "IS_NOT_NULL" or "NOT_NULL" => "is known / set",
                _ => $"{op} {r.PopupValue}"
            };

            var label = !string.IsNullOrWhiteSpace(r.PopupLabel)
                ? r.PopupLabel
                : $"{field} {conditionText}";

            return $"- POPUP condition: \"{label}\" | field={field} | entity={entity} | calcType={calcType} | operator={op} | value={r.PopupValue} | valueMax={r.PopupValueMax} | unit={unit.Trim()}";
        });

        return $"\n\nDynamic POPUP conditions in this formula (these are NOT static segments — they are dynamic numeric filters entered by the user):\n{string.Join("\n", lines)}";
    }

    // ── Vérifie si la formule a au moins une règle de type LEAF (pas POPUP) ────
    // Utilisé par le filet de sécurité POPUP-only : si le LLM n'a retourné
    // aucun LEAF réel (seulement des POPUPs ou rien), le prompt est POPUP-only.
    private static bool HasAnyLeafOnlyRule(SelectionRuleDto? rule)
    {
        if (rule is null) return false;
        var type = (rule.Type ?? "group").Trim().ToLowerInvariant();
        // type:"leaf" avec un nodeCode valide = vrai LEAF segment
        if (type == "leaf" && rule.NodeCode.HasValue) return true;
        // type:"popup" n'est PAS un LEAF pour ce test
        return (rule.Rules ?? []).Any(HasAnyLeafOnlyRule);
    }

    // ── Construit une réponse READY à partir des POPUP pré-résolus ─────────────
    // Utilisé comme sortie directe quand aucun LEAF n'est nécessaire.
    private static GenerateWithClarificationResponse BuildReadyResponseFromPreResolved(
        PreResolutionResult preResolved)
    {
        var builder = preResolved.LockedPopupRules.Count == 1
            ? preResolved.LockedPopupRules[0]
            : new SelectionRuleDto
            {
                Type = "group",
                Logic = "AND",
                Rules = new List<SelectionRuleDto>(preResolved.LockedPopupRules)
            };

        var labels = preResolved.LockedPopupRules
            .Select(r => r.PopupLabel ?? r.PopupFieldName ?? "criteria")
            .ToList();

        return new GenerateWithClarificationResponse
        {
            Status = "READY",
            Message = $"Audience generated for: {string.Join(" and ", labels)}",
            BuilderJson = builder,
            Clarifications = null,
            ConversationHistory = null
        };
    }

    // ── Vérifie si la formule a au moins une règle (LEAF ou popup) ──────────
    private static bool HasAnyRules(SelectionRuleDto? rule)
    {
        if (rule is null) return false;
        bool Walk(SelectionRuleDto r)
        {
            var type = (r.Type ?? "group").Trim().ToLowerInvariant();
            if (type is "leaf" or "popup" or "savedselection") return true;
            if (r.Rules is not null)
                return r.Rules.Any(Walk);
            return false;
        }
        return Walk(rule);
    }

    private async Task<string> BuildFilteredCatalogAsync(HashSet<int> codes)
    {
        var tree = await _segments.GetFullTreeAsync();
        var flat = new List<object>();

        void Flatten(IEnumerable<SegmentNodeDto> nodes, string parentPath)
        {
            foreach (var n in nodes)
            {
                var currentPath = string.IsNullOrEmpty(parentPath)
                    ? n.Label
                    : $"{parentPath} > {n.Label}";

                if (codes.Contains(n.NodeCode))
                {
                    var safeLabel = SanitizeCatalogField(n.Label, $"Node {n.NodeCode}");
                    flat.Add(new
                    {
                        nodeCode = n.NodeCode,
                        label = safeLabel,
                        path = currentPath,
                        description = BuildAiCatalogDescription(n, safeLabel),
                        nodeType = NormalizeCatalogNodeType(n),
                        isPopupEnabled = n.IsPopupEnabled,
                        popupEntityName = n.PopupEntityName,
                        popupFieldName = n.PopupFieldName,
                        popupCalculationType = n.PopupCalculationType,
                        popupOperators = n.PopupOperators,
                        popupUnit = n.PopupUnit
                    });
                }

                if (n.Children.Count > 0)
                    Flatten(n.Children, currentPath);
            }
        }

        Flatten(tree, "");
        return JsonSerializer.Serialize(flat, JsonOpts);
    }

    // ── Catalogue hiérarchique complet pour generate ─────────────────────────
    private async Task<(string Catalog, Dictionary<int, SegmentNodeMeta> NodeLookup)>
        BuildHierarchicalCatalogAsync()
    {
        var tree = await _segments.GetFullTreeAsync();
        var lines = new StringBuilder();
        var nodeLookup = new Dictionary<int, SegmentNodeMeta>();

        void Flatten(IEnumerable<SegmentNodeDto> nodes, string parentPath, List<int> parentCodes)
        {
            foreach (var n in nodes)
            {
                var safeLabel = SanitizeCatalogField(n.Label, $"Node {n.NodeCode}");
                var path = string.IsNullOrEmpty(parentPath)
                    ? safeLabel
                    : $"{parentPath} > {safeLabel}";
                var pathCodes = new List<int>(parentCodes) { n.NodeCode };
                var nodeType = NormalizeCatalogNodeType(n);
                var safeDescription = BuildAiCatalogDescription(n, safeLabel);

                nodeLookup[n.NodeCode] = new SegmentNodeMeta
                {
                    NodeCode = n.NodeCode,
                    ParentNodeCode = n.ParentNodeCode,
                    Label = safeLabel,
                    Description = safeDescription,
                    NodeType = nodeType,
                    Path = path,
                    PathCodes = pathCodes,
                    SortOrder = n.SortOrder,
                    IsPopupEnabled = n.IsPopupEnabled,
                    PopupEntityName = n.PopupEntityName,
                    PopupFieldName = n.PopupFieldName,
                    PopupCalculationType = n.PopupCalculationType,
                    PopupOperators = n.PopupOperators,
                    PopupUnit = n.PopupUnit
                };

                // La ligne catalogue est écrite APRÈS le premier passage
                // (labels dupliqués détectés ci-dessous via post-processing)
                if (n.Children.Count > 0)
                    Flatten(n.Children, path, pathCodes);
            }
        }

        Flatten(tree, "", []);

        // ── Détecter les labels dupliqués dans le catalogue ────────────────────
        // Un label est "dupliqué" si plusieurs nœuds LEAF/POPUP ont exactement le même label.
        // Ces nœuds reçoivent un marqueur court [DUP] dans le catalogue
        // pour que le LLM sache qu'il doit utiliser le chemin complet pour choisir.
        var leafLabelCountForCatalog = nodeLookup.Values
            .Where(n => IsLeafNode(n) || IsPopupNode(n))
            .GroupBy(n => n.Label.Trim(), StringComparer.OrdinalIgnoreCase)
            .Where(g => g.Count() > 1)
            .SelectMany(g => g.Select(n => n.NodeCode))
            .ToHashSet();

        // ── TOKEN OPTIMIZATION ──────────────────────────────────────────────────
        // Write only LEAF and POPUP nodes to the catalog text sent to the LLM.
        // GROUP nodes are kept in nodeLookup for C# logic (path building, tree
        // navigation) but are NOT included in the catalog string — the LLM never
        // needs to reason about GROUP nodes directly. This saves ~17% of catalog
        // tokens (~3,000 tokens for 57 GROUP nodes).
        // Descriptions are truncated to 120 chars to avoid verbose French/English
        // marketing text consuming excessive tokens.
        // The duplicate marker is shortened from the verbose original to "[DUP]".
        foreach (var node in nodeLookup.Values.OrderBy(n => n.SortOrder).ThenBy(n => n.NodeCode))
        {
            // Skip GROUP nodes — LLM only resolves LEAF and POPUP terminal nodes
            if (!IsLeafNode(node) && !IsPopupNode(node))
                continue;

            var isDuplicate = leafLabelCountForCatalog.Contains(node.NodeCode);
            var dupFlag = isDuplicate ? " [DUP]" : "";
            var desc = TruncateDescription(node.Description, 120);
            lines.AppendLine($"{node.NodeCode}|{node.NodeType}|{node.Path}|{desc}{dupFlag}");
        }

        foreach (var node in nodeLookup.Values)
        {
            if (node.ParentNodeCode.HasValue
                && nodeLookup.TryGetValue(node.ParentNodeCode.Value, out var parent))
            {
                parent.Children.Add(node.NodeCode);
            }
        }

        foreach (var node in nodeLookup.Values)
        {
            node.Children.Sort((a, b) =>
            {
                var sortA = nodeLookup.TryGetValue(a, out var aNode) ? aNode.SortOrder : int.MaxValue;
                var sortB = nodeLookup.TryGetValue(b, out var bNode) ? bNode.SortOrder : int.MaxValue;
                var bySort = sortA.CompareTo(sortB);
                return bySort != 0 ? bySort : a.CompareTo(b);
            });
        }

        return (lines.ToString(), nodeLookup);
    }

    // ── Nouveau principe : routeur LLM sémantique ────────────────────────────
    // Remplace le scoring C# par mots-clés (FilterCatalogForPrompt).
    // 2 étapes :
    //   1. Appel routeur léger (~57 GROUPs) → LLM identifie les branches utiles
    //   2. C# collecte tous les descendants de ces branches → catalogue ciblé 30–80 nœuds

    /// <summary>
    /// Point d'entrée principal — remplace FilterCatalogForPrompt.
    /// Appelle le routeur LLM pour identifier les branches pertinentes,
    /// puis reconstruit un catalogue enrichi avec uniquement ces branches.
    /// Fallback automatique sur le catalogue complet si le routeur échoue.
    /// </summary>
    private async Task<string> FilterCatalogViaLlmRouterAsync(
        string fullCatalog,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup,
        string prompt)
    {
        if (string.IsNullOrWhiteSpace(prompt))
            return fullCatalog;

        // ── PHASE 1 : LLM identifie les groupes top-level pertinents ──────────
        var phase1Catalog = BuildPhase1RouterCatalog(nodeLookup);
        var (topLevelCodes, abstractIntent) = await CallLlmRouterPhase1Async(phase1Catalog, prompt);

        // ── Router didn't understand — caller should ask user to rephrase ────
        // Returning an empty string signals "no relevant branch found".
        // The caller (Generate endpoint) detects this and short-circuits to a
        // rephrase clarification, instead of sending the full 337-node tree to
        // LLM 2 (which would likely produce a tree-dump clarification list).
        if (topLevelCodes.Count == 0)
            return string.Empty;

        // ── PHASE 2 : Skip si Phase 1 a retourné une seule branche (haute confiance) ──
        HashSet<int> excludedSubGroupCodes;
        if (topLevelCodes.Count == 1)
        {
            // Une seule catégorie → Phase 1 est certaine, Phase 2 inutile (~300ms économisés)
            excludedSubGroupCodes = [];
        }
        else
        {
            excludedSubGroupCodes = await CallLlmSubGroupExcluderAsync(
                topLevelCodes, nodeLookup, abstractIntent, prompt);
        }

        // ── C# : construire le set complet des codes exclus ───────────────────
        // Inclut les sous-groupes exclus ET tous leurs descendants
        var allExcludedCodes = new HashSet<int>(excludedSubGroupCodes);
        foreach (var excludedCode in excludedSubGroupCodes)
        {
            foreach (var descendantCode in GetAllDescendantCodes(excludedCode, nodeLookup))
                allExcludedCodes.Add(descendantCode);
        }

        // ── Gestion géographique intelligente ────────────────────────────────
        // Si une ville/région UK est mentionnée → inclure SEULEMENT sa région
        // Si rien de géographique → exclure tout Geographical
        var promptLower = prompt.ToLowerInvariant();

        // Mapping ville → nodeCode région
        var cityToRegionCode = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase)
        {
            // East
            ["cambridge"] = 5216,
            ["ipswich"] = 5216,
            ["norwich"] = 5216,
            ["peterborough"] = 5216,
            // London
            ["london"] = 5221,
            ["london e"] = 5221,
            ["london ec"] = 5221,
            ["london n"] = 5221,
            ["london nw"] = 5221,
            ["london se"] = 5221,
            ["london sw"] = 5221,
            ["london w"] = 5221,
            ["london wc"] = 5221,
            // Midlands
            ["birmingham"] = 5230,
            ["coventry"] = 5230,
            ["derby"] = 5230,
            ["leicester"] = 5230,
            ["nottingham"] = 5230,
            ["wolverhampton"] = 5230,
            ["walsall"] = 5230,
            // N.Ireland
            ["belfast"] = 5246,
            ["northern ireland"] = 5246,
            ["n.ireland"] = 5246,
            // North East
            ["leeds"] = 5248,
            ["sheffield"] = 5248,
            ["bradford"] = 5248,
            ["hull"] = 5248,
            ["newcastle"] = 5248,
            ["sunderland"] = 5248,
            ["york"] = 5248,
            ["durham"] = 5248,
            ["harrogate"] = 5248,
            // North West
            ["manchester"] = 5264,
            ["liverpool"] = 5264,
            ["chester"] = 5264,
            ["blackpool"] = 5264,
            ["bolton"] = 5264,
            ["carlisle"] = 5264,
            ["preston"] = 5264,
            ["warrington"] = 5264,
            // Scotland
            ["scotland"] = 5279,
            ["edinburgh"] = 5279,
            ["glasgow"] = 5279,
            ["aberdeen"] = 5279,
            ["dundee"] = 5279,
            ["inverness"] = 5279,
            // South East
            ["oxford"] = 5296,
            ["brighton"] = 5296,
            ["reading"] = 5296,
            ["southampton"] = 5296,
            ["portsmouth"] = 5296,
            ["croydon"] = 5296,
            ["luton"] = 5296,
            ["milton keynes"] = 5296,
            // South West
            ["bristol"] = 5328,
            ["bath"] = 5328,
            ["exeter"] = 5328,
            ["plymouth"] = 5328,
            ["gloucester"] = 5328,
            ["bournemouth"] = 5328,
            ["swindon"] = 5328,
            ["guildford"] = 5328,
            // Wales
            ["wales"] = 5342,
            ["cardiff"] = 5342,
            ["swansea"] = 5342,
            ["newport"] = 5342,
        };

        // Trouver quelle(s) région(s) sont mentionnées dans le prompt
        var matchedRegionCodes = cityToRegionCode
            .Where(kv => promptLower.Contains(kv.Key))
            .Select(kv => kv.Value)
            .ToHashSet();

        if (matchedRegionCodes.Count == 0)
        {
            // Aucune ville/région mentionnée → exclure tout Geographical
            allExcludedCodes.Add(16);
            allExcludedCodes.Add(17);
            foreach (var descendantCode in GetAllDescendantCodes(16, nodeLookup))
                allExcludedCodes.Add(descendantCode);
        }
        else
        {
            // Ville(s) mentionnée(s) → exclure Geographical sauf les régions matchées
            // Ajouter Regions [5215] et United Kingdom [17] comme contexte
            // mais exclure les régions NON mentionnées et leurs descendants
            var allRegionCodes = new HashSet<int> { 5216, 5221, 5230, 5246, 5248, 5264, 5279, 5296, 5328, 5342 };
            foreach (var regionCode in allRegionCodes)
            {
                if (!matchedRegionCodes.Contains(regionCode))
                {
                    allExcludedCodes.Add(regionCode);
                    foreach (var descendantCode in GetAllDescendantCodes(regionCode, nodeLookup))
                        allExcludedCodes.Add(descendantCode);
                }
            }
        }

        // ── C# : collecter les codes inclus ───────────────────────────────────
        var includedCodes = new HashSet<int>();

        foreach (var topCode in topLevelCodes)
        {
            if (!nodeLookup.ContainsKey(topCode)) continue;

            includedCodes.Add(topCode);

            foreach (var descendantCode in GetAllDescendantCodes(topCode, nodeLookup))
            {
                if (allExcludedCodes.Contains(descendantCode)) continue;
                includedCodes.Add(descendantCode);
            }

            // Ancêtres pour contexte hiérarchique
            var current = topCode;
            for (var depth = 0; depth < 12; depth++)
            {
                if (!nodeLookup.TryGetValue(current, out var meta)) break;
                if (!meta.ParentNodeCode.HasValue) break;
                var parentCode = meta.ParentNodeCode.Value;
                if (includedCodes.Contains(parentCode)) break;
                includedCodes.Add(parentCode);
                current = parentCode;
            }
        }

        // Étape 4 : reconstruire le catalogue filtré depuis fullCatalog
        // TOKEN OPTIMIZATION: The parent label is already visible in the full path
        // (e.g. "Demographics > Gender > Male"), so appending "|parent:Gender"
        // is redundant and wastes ~2 tokens per LEAF line × 276 LEAFs = ~550 tokens.
        var filteredLines = new StringBuilder();
        foreach (var line in fullCatalog.Split('\n', StringSplitOptions.RemoveEmptyEntries))
        {
            var pipeIdx = line.IndexOf('|');
            if (pipeIdx <= 0) continue;
            if (!int.TryParse(line[..pipeIdx].Trim(), out var code)) continue;
            if (!includedCodes.Contains(code)) continue;

            filteredLines.AppendLine(line);
        }

        return filteredLines.ToString();
    }

    /// <summary>
    /// PHASE 1 : catalogue top-level uniquement (~13 nœuds).
    /// Pas de sous-groupes — le LLM identifie juste les catégories mères.
    /// Simple, rapide, robuste.
    /// </summary>
    // Construit le prompt PopupExtractionSystem dynamiquement depuis la BDD.
    // Tout nouveau noeud POPUP en BDD est automatiquement inclus — zero code.
    private static string BuildDynamicPopupExtractionSystem(
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        var fields = nodeLookup.Values
            .Where(n => n.IsPopupEnabled && !string.IsNullOrEmpty(n.PopupFieldName))
            .GroupBy(n => n.PopupFieldName!, StringComparer.OrdinalIgnoreCase)
            .Select(g => g.First())
            .OrderBy(n => n.Label)
            .Select(n =>
                $"        - {n.Label} (field: \"{n.PopupFieldName}\", " +
                $"entity: \"{n.PopupEntityName}\", " +
                $"calc: \"{n.PopupCalculationType}\", " +
                $"unit: \"{n.PopupUnit ?? ""}\")");

        var fieldsList = "\n" + string.Join("\n", fields);
        return AiPrompts.PopupExtractionSystem.Replace("{POPUP_FIELDS}", fieldsList);
    }

    private static string BuildPhase1RouterCatalog(
    IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        var sb = new StringBuilder();
        var topLevelGroups = nodeLookup.Values
            .Where(n => !IsLeafNode(n)
                     && n.ParentNodeCode.HasValue
                     && n.ParentNodeCode.Value == 1
                     && n.NodeCode != 1)
            .OrderBy(n => BuildSortKey(n.NodeCode, nodeLookup))
            .ToList();

        foreach (var node in topLevelGroups)
        {
            var desc = SanitizeCatalogField(node.Description, node.Label);
            sb.AppendLine($"{node.NodeCode}|GROUP|{node.Label}|{desc}");
        }
        return sb.ToString();
    }

    /// <summary>
    /// PHASE 2 : catalogue des sous-groupes des top-levels sélectionnés.
    /// Utilisé par le LLM d'exclusion pour éliminer les sous-groupes non pertinents.
    /// </summary>
    private static string BuildPhase2ExclusionCatalog(
        List<int> topLevelCodes,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        var sb = new StringBuilder();
        foreach (var topCode in topLevelCodes)
        {
            if (!nodeLookup.TryGetValue(topCode, out var topNode)) continue;

            var subGroups = topNode.Children
                .Where(childCode => nodeLookup.TryGetValue(childCode, out var child) && !IsLeafNode(child))
                .ToList();

            if (subGroups.Count == 0) continue;

            sb.AppendLine($"Group: {topNode.Label} [{topCode}] sub-groups:");
            foreach (var subCode in subGroups)
            {
                if (!nodeLookup.TryGetValue(subCode, out var subNode)) continue;
                var desc = SanitizeCatalogField(subNode.Description, subNode.Label);
                sb.AppendLine($"  {subCode}|{subNode.Label}|{desc}");
            }
            sb.AppendLine();
        }
        return sb.ToString();
    }

    /// <summary>
    /// PHASE 1 : appelle le LLM routeur rapide pour identifier les top-level groups.
    /// Retourne la liste des codes ET l'intent abstrait extrait.
    /// </summary>
    private async Task<(List<int> Codes, string AbstractIntent)> CallLlmRouterPhase1Async(
        string phase1Catalog,
        string userPrompt)
    {
        var userMessage = $"""
            Available top-level GROUP nodes (format: nodeCode|GROUP|label|description):
            {phase1Catalog}

            User request: "{userPrompt}"
            """;

        // ── Les erreurs LLM (rate-limit, réseau) remontent au caller ──────────
        // On ne catch PAS CompleteRouterAsync : si le service IA est surchargé,
        // l'endpoint Generate renvoie un 500 lisible au lieu du message trompeur
        // "I couldn't map your request". Seul le parsing JSON échoue silencieusement.
        var raw = await _llm.CompleteRouterAsync(AiPrompts.RouterSystem, userMessage);

        try
        {
            var cleaned = raw.Trim();
            if (cleaned.StartsWith("```")) cleaned = Regex.Replace(cleaned, @"```[a-z]*\n?", "").Trim();
            if (cleaned.EndsWith("```")) cleaned = cleaned[..^3].Trim();

            using var doc = JsonDocument.Parse(cleaned);
            var codes = new List<int>();
            var intent = "";

            if (doc.RootElement.TryGetProperty("relevantGroupCodes", out var codesEl))
                codes = codesEl.EnumerateArray()
                    .Where(e => e.ValueKind == JsonValueKind.Number)
                    .Select(e => e.GetInt32())
                    .Distinct()
                    .ToList();

            if (doc.RootElement.TryGetProperty("abstractIntent", out var intentEl))
                intent = intentEl.GetString() ?? "";

            return (codes, intent);
        }
        catch
        {
            // Réponse JSON malformée → aucun groupe identifié
            return ([], "");
        }
    }



    /// <summary>
    /// Alias pour la compatibilité avec RouterTest endpoint.
    /// </summary>
    private async Task<List<int>> CallLlmRouterAsync(string phase1Catalog, string userPrompt)
    {
        var (codes, _) = await CallLlmRouterPhase1Async(phase1Catalog, userPrompt);
        return codes;
    }

    /// <summary>
    /// PHASE 2 : appelle le LLM d'exclusion pour éliminer les sous-groupes non pertinents.
    /// Règle d'or : en cas de doute → garder. Ne jamais exclure un sous-groupe utile.
    /// Retourne le set des codes de sous-groupes à exclure (+ leurs descendants seront exclus par C#).
    /// </summary>
    private async Task<HashSet<int>> CallLlmSubGroupExcluderAsync(
        List<int> topLevelCodes,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup,
        string abstractIntent,
        string userPrompt)
    {
        var exclusionCatalog = BuildPhase2ExclusionCatalog(topLevelCodes, nodeLookup);

        // Si aucun sous-groupe → pas besoin de Phase 2
        if (string.IsNullOrWhiteSpace(exclusionCatalog))
            return [];

        var userMessage = $"""
            User abstract intent: "{abstractIntent}"
            Original user request: "{userPrompt}"

            Sub-groups to evaluate for exclusion:
            {exclusionCatalog}
            """;

        try
        {
            var raw = await _llm.CompleteRouterAsync(AiPrompts.SubGroupExclusionSystem, userMessage);
            var cleaned = raw.Trim();
            if (cleaned.StartsWith("```")) cleaned = Regex.Replace(cleaned, @"```[a-z]*
?", "").Trim();
            if (cleaned.EndsWith("```")) cleaned = cleaned[..^3].Trim();

            using var doc = JsonDocument.Parse(cleaned);
            if (doc.RootElement.TryGetProperty("excludedSubGroupCodes", out var codesEl))
            {
                return codesEl.EnumerateArray()
                    .Where(e => e.ValueKind == JsonValueKind.Number)
                    .Select(e => e.GetInt32())
                    .ToHashSet();
            }
        }
        catch { }

        return [];
    }


    private static IEnumerable<int> GetAllDescendantCodes(
        int rootCode,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        var result = new List<int>();
        var visited = new HashSet<int>();
        var stack = new Stack<int>();

        if (!nodeLookup.TryGetValue(rootCode, out var root)) return result;

        foreach (var child in root.Children)
            stack.Push(child);

        while (stack.Count > 0)
        {
            var current = stack.Pop();
            if (!visited.Add(current)) continue;
            if (!nodeLookup.TryGetValue(current, out var node)) continue;

            result.Add(current);

            foreach (var child in node.Children)
                stack.Push(child);
        }

        return result;
    }

    // ── Truncate description to a maximum character length ─────────────────
    // Preserves the first sentence if it fits; otherwise hard-truncates.
    // This prevents verbose French/English marketing descriptions from
    // consuming excessive LLM tokens in the catalog.
    private static string TruncateDescription(string description, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(description) || description.Length <= maxLength)
            return description;

        // Try to cut at the end of the first sentence if it fits
        var periodIdx = description.IndexOf(".", 0, Math.Min(maxLength, description.Length));
        if (periodIdx > 0 && periodIdx <= maxLength - 1)
            return description[..(periodIdx + 1)];

        return description[..maxLength];
    }

    private static string SanitizeCatalogField(string? value, string fallback)
    {
        var source = string.IsNullOrWhiteSpace(value) ? fallback : value;
        var cleaned = source
            .Replace("\r", " ")
            .Replace("\n", " ")
            .Replace("|", "/")
            .Trim();
        cleaned = MultiSpaceRegex.Replace(cleaned, " ").Trim();
        return string.IsNullOrWhiteSpace(cleaned) ? fallback : cleaned;
    }

    private static string NormalizeCatalogNodeType(SegmentNodeDto node)
    {
        if (IsPopupNode(node)) return "POPUP";
        if (IsLeafNode(node)) return "LEAF";
        return "GROUP";
    }

    private static string BuildAiCatalogDescription(SegmentNodeDto node, string fallback)
    {
        var description = SanitizeCatalogField(node.Description, fallback);
        if (!IsPopupNode(node))
            return description;

        var popupHints = new List<string>
        {
            "POPUP node",
            "build type:\"popup\" instead of type:\"leaf\""
        };

        if (!string.IsNullOrWhiteSpace(node.PopupEntityName))
            popupHints.Add($"entity:{SanitizeCatalogField(node.PopupEntityName, node.PopupEntityName)}");
        if (!string.IsNullOrWhiteSpace(node.PopupFieldName))
            popupHints.Add($"field:{SanitizeCatalogField(node.PopupFieldName, node.PopupFieldName)}");
        if (!string.IsNullOrWhiteSpace(node.PopupCalculationType))
            popupHints.Add($"calculation:{SanitizeCatalogField(node.PopupCalculationType, node.PopupCalculationType)}");
        if (!string.IsNullOrWhiteSpace(node.PopupOperators))
            popupHints.Add($"operators:{SanitizeCatalogField(node.PopupOperators, node.PopupOperators)}");
        if (!string.IsNullOrWhiteSpace(node.PopupUnit))
            popupHints.Add($"unit:{SanitizeCatalogField(node.PopupUnit, node.PopupUnit)}");

        return SanitizeCatalogField(
            $"{description}. {string.Join(". ", popupHints)}.",
            description);
    }

    private async Task<Dictionary<int, DescribeSegmentMeta>> BuildDescribeSegmentLookupAsync(HashSet<int> codes)
    {
        var tree = await _segments.GetFullTreeAsync();
        var lookup = new Dictionary<int, DescribeSegmentMeta>();

        void Flatten(IEnumerable<SegmentNodeDto> nodes, string parentPath, string parentLabel)
        {
            foreach (var n in nodes)
            {
                var currentPath = string.IsNullOrEmpty(parentPath)
                    ? n.Label
                    : $"{parentPath} > {n.Label}";

                if (codes.Contains(n.NodeCode))
                {
                    var displayLabel = string.IsNullOrWhiteSpace(n.Label)
                        ? $"Node {n.NodeCode}"
                        : n.Label;
                    lookup[n.NodeCode] = new DescribeSegmentMeta
                    {
                        NodeCode = n.NodeCode,
                        ParentNodeCode = n.ParentNodeCode,
                        ParentLabel = parentLabel,
                        Label = displayLabel,
                        Path = currentPath,
                        Description = SanitizeSegmentDescription(n.Description, displayLabel)
                    };
                }

                if (n.Children.Count > 0)
                    Flatten(n.Children, currentPath, n.Label);
            }
        }

        Flatten(tree, "", "");
        return lookup;
    }

    private static string BuildSegmentDefinitionHints(
        IReadOnlyDictionary<int, DescribeSegmentMeta> segmentMetaByCode)
    {
        if (segmentMetaByCode.Count == 0)
            return "[]";

        var lines = segmentMetaByCode.Values
            .OrderBy(x => x.NodeCode)
            .Select(x =>
            {
                var parentHint = string.IsNullOrWhiteSpace(x.ParentLabel)
                    ? ""
                    : $" (parent: {x.ParentLabel})";
                return $"- {x.Label}{parentHint}: {x.Description}";
            });

        return string.Join(Environment.NewLine, lines);
    }

    private static string SanitizeSegmentDescription(string? description, string fallbackLabel)
    {
        if (string.IsNullOrWhiteSpace(description))
            return fallbackLabel;

        var cleaned = description
            .Replace("\r", " ")
            .Replace("\n", " ")
            .Trim();
        var markerMatch = TechnicalRuleSeparatorRegex.Match(cleaned);
        if (markerMatch.Success)
            cleaned = cleaned[..markerMatch.Index];

        cleaned = MultiSpaceRegex.Replace(cleaned, " ").Trim();
        return string.IsNullOrWhiteSpace(cleaned) ? fallbackLabel : cleaned;
    }


    // ── Nouveau helper : tous les NodeCodes LEAF ──────────────────────────────
    private async Task<HashSet<int>> GetAllLeafCodesAsync()
    {
        var tree = await _segments.GetFullTreeAsync();
        var codes = new HashSet<int>();

        void Walk(IEnumerable<SegmentNodeDto> nodes)
        {
            foreach (var n in nodes)
            {
                if (IsTerminalSelectionNode(n))
                    codes.Add(n.NodeCode);
                if (n.Children.Count > 0)
                    Walk(n.Children);
            }
        }

        Walk(tree);
        return codes;
    }


    private static bool IsLeafNode(SegmentNodeDto node)
        => string.Equals(node.NodeType, "LEAF", StringComparison.OrdinalIgnoreCase);

    private static bool IsLeafNode(SegmentNodeMeta node)
        => string.Equals(node.NodeType, "LEAF", StringComparison.OrdinalIgnoreCase);

    private static bool IsPopupNode(SegmentNodeDto node)
        => string.Equals(node.NodeType, "POPUP", StringComparison.OrdinalIgnoreCase)
           || node.IsPopupEnabled;

    private static bool IsPopupNode(SegmentNodeMeta node)
        => string.Equals(node.NodeType, "POPUP", StringComparison.OrdinalIgnoreCase);

    private static bool IsTerminalSelectionNode(SegmentNodeDto node)
        => IsLeafNode(node) || IsPopupNode(node);

    private static bool IsTerminalSelectionNode(SegmentNodeMeta node)
        => IsLeafNode(node) || IsPopupNode(node);

    private static SelectionRuleDto? NormalizeBuilderJsonToLeafRules(
        SelectionRuleDto? rule,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        if (rule is null)
            return null;

        var type = (rule.Type ?? "group").Trim().ToLowerInvariant();

        // Certains modèles LLM retournent encore type:"simple" (ancien format).
        // Sans ce fix, ces règles sont silencieusement supprimées → builderJson vide → clarification.
        if (type == "simple") type = "leaf";

        if (type == "savedselection")
        {
            return new SelectionRuleDto
            {
                Type = "savedSelection",
                AudienceId = rule.AudienceId,
                Mode = rule.Mode
            };
        }

        if (type == "popup")
        {
            var hasPopupPayload =
                !string.IsNullOrWhiteSpace(rule.PopupEntityName) &&
                !string.IsNullOrWhiteSpace(rule.PopupFieldName) &&
                !string.IsNullOrWhiteSpace(rule.PopupCalculationType) &&
                !string.IsNullOrWhiteSpace(rule.PopupOperator);

            if (!hasPopupPayload)
                return null;

            return new SelectionRuleDto
            {
                Type = "popup",
                NodeCode = rule.NodeCode,
                PopupEntityName = rule.PopupEntityName,
                PopupFieldName = rule.PopupFieldName,
                PopupCalculationType = rule.PopupCalculationType,
                PopupOperator = rule.PopupOperator,
                PopupValue = rule.PopupValue,
                PopupValueMax = rule.PopupValueMax,
                PopupPeriodDays = rule.PopupPeriodDays,
                PopupLabel = rule.PopupLabel
            };
        }

        if (type == "leaf")
        {
            if (!rule.NodeCode.HasValue)
                return null;

            var nodeCode = rule.NodeCode.Value;
            if (!nodeLookup.TryGetValue(nodeCode, out var node))
            {
                return new SelectionRuleDto
                {
                    Type = "leaf",
                    NodeCode = nodeCode
                };
            }

            if (IsPopupNode(node))
                return null;

            if (IsLeafNode(node))
            {
                return new SelectionRuleDto
                {
                    Type = "leaf",
                    NodeCode = nodeCode
                };
            }

            var descendantLeafCodes = ExpandNodeCodesToLeafCodes([nodeCode], nodeLookup)
                .ToList();

            if (descendantLeafCodes.Count == 0)
                return null;

            if (descendantLeafCodes.Count == 1)
            {
                return new SelectionRuleDto
                {
                    Type = "leaf",
                    NodeCode = descendantLeafCodes[0]
                };
            }

            return new SelectionRuleDto
            {
                Type = "group",
                Logic = "OR",
                Rules = descendantLeafCodes.Select(code => new SelectionRuleDto
                {
                    Type = "leaf",
                    NodeCode = code
                }).ToList()
            };
        }

        var normalizedChildren = (rule.Rules ?? [])
            .Select(child => NormalizeBuilderJsonToLeafRules(child, nodeLookup))
            .Where(child => child is not null)
            .Cast<SelectionRuleDto>()
            .ToList();

        if (normalizedChildren.Count == 0)
            return null;

        return new SelectionRuleDto
        {
            Type = "group",
            Logic = NormalizeLogic(rule.Logic),
            Rules = normalizedChildren
        };
    }

    private static bool HasAnyLeafRule(SelectionRuleDto? rule)
    {
        if (rule is null)
            return false;

        var type = (rule.Type ?? "group").Trim().ToLowerInvariant();
        if (type == "leaf" && rule.NodeCode.HasValue)
            return true;
        if (type == "popup" &&
            !string.IsNullOrWhiteSpace(rule.PopupEntityName) &&
            !string.IsNullOrWhiteSpace(rule.PopupFieldName) &&
            !string.IsNullOrWhiteSpace(rule.PopupOperator))
            return true;

        return (rule.Rules ?? []).Any(HasAnyLeafRule);
    }

    private static string NormalizeLogic(string? logic)
    {
        var normalized = (logic ?? "AND").Trim().ToUpperInvariant();
        return normalized is "AND" or "OR" or "EXCLUDE" ? normalized : "AND";
    }

    private static HashSet<int> ExpandNodeCodesToLeafCodes(
        IEnumerable<int> nodeCodes,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        var leaves = new HashSet<int>();

        foreach (var code in nodeCodes.Distinct())
        {
            if (!nodeLookup.TryGetValue(code, out var node))
                continue;

            if (IsLeafNode(node))
            {
                leaves.Add(code);
                continue;
            }

            foreach (var leafCode in GetDescendantLeafCodes(code, nodeLookup))
                leaves.Add(leafCode);
        }

        return leaves;
    }

    private static IEnumerable<int> GetDescendantLeafCodes(
        int rootCode,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        if (!nodeLookup.TryGetValue(rootCode, out var root))
            return [];

        if (IsLeafNode(root))
            return [rootCode];

        var leaves = new List<int>();
        var visited = new HashSet<int>();
        var stack = new Stack<int>();
        stack.Push(rootCode);

        while (stack.Count > 0)
        {
            var currentCode = stack.Pop();
            if (!visited.Add(currentCode))
                continue;

            if (!nodeLookup.TryGetValue(currentCode, out var currentNode))
                continue;

            if (IsLeafNode(currentNode))
            {
                leaves.Add(currentCode);
                continue;
            }

            for (var i = currentNode.Children.Count - 1; i >= 0; i--)
                stack.Push(currentNode.Children[i]);
        }

        return SortNodeCodesByTreeOrder(leaves, nodeLookup);
    }

    private static List<ClarificationItem> BuildHierarchicalClarifications(
        List<ClarificationItem>? clarifications,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup,
        int? maxLevelsPerBranch = null)
    {
        if (clarifications is null || clarifications.Count == 0)
            return [];

        var result = new List<ClarificationItem>();
        var seenOptionSets = new HashSet<string>(StringComparer.Ordinal);

        foreach (var clarification in clarifications)
        {
            foreach (var item in BuildHierarchicalClarificationItems(
                         clarification,
                         nodeLookup,
                         maxLevelsPerBranch))
            {
                if (item.Options.Count == 0)
                    continue;

                var signature = string.Join(",",
                    item.Options.Select(o => o.NodeCode).Distinct().OrderBy(code => code));

                if (seenOptionSets.Add(signature))
                    result.Add(item);
            }
        }

        return result;
    }

    private static List<ClarificationItem> BuildHierarchicalClarificationItems(
        ClarificationItem source,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup,
        int? maxLevels = null)
    {
        var rawCodes = source.Options
            .Select(o => o.NodeCode)
            .Where(nodeLookup.ContainsKey)
            .Distinct()
            .ToList();

        if (rawCodes.Count == 0)
            return [];

        var leafCodes = ExpandNodeCodesToLeafCodes(rawCodes, nodeLookup);
        var leafPaths = leafCodes
            .Select(code => nodeLookup.TryGetValue(code, out var node) ? node.PathCodes : [])
            .Where(path => path.Count > 0)
            .ToList();

        if (leafPaths.Count == 0)
            return [];

        var commonPrefixLength = GetCommonPrefixLength(leafPaths);
        var maxDepth = leafPaths.Max(path => path.Count);
        var hierarchical = new List<ClarificationItem>();

        for (var depth = commonPrefixLength; depth < maxDepth; depth++)
        {
            if (maxLevels.HasValue && hierarchical.Count >= maxLevels.Value)
                break;

            var levelCodes = leafPaths
                .Where(path => path.Count > depth)
                .Select(path => path[depth])
                .Distinct()
                .ToList();

            if (levelCodes.Count <= 1)
                continue;

            var sortedLevelCodes = SortNodeCodesByTreeOrder(levelCodes, nodeLookup).ToList();
            var atLeafLevel = sortedLevelCodes
                .All(code => nodeLookup.TryGetValue(code, out var node) && IsLeafNode(node));

            hierarchical.Add(new ClarificationItem
            {
                Label = BuildClarificationLabel(source, sortedLevelCodes, nodeLookup, atLeafLevel),
                Type = string.IsNullOrWhiteSpace(source.Type) ? "checkbox" : source.Type,
                AllowAll = source.AllowAll,
                Options = sortedLevelCodes.Select(code => new ClarificationOption
                {
                    NodeCode = code,
                    Label = BuildClarificationOptionLabel(code, nodeLookup, sortedLevelCodes)
                }).ToList()
            });
        }

        if (hierarchical.Count > 0)
            return hierarchical;

        var fallbackCodes = SortNodeCodesByTreeOrder(rawCodes, nodeLookup).ToList();
        var fallbackLeafLevel = fallbackCodes
            .All(code => nodeLookup.TryGetValue(code, out var node) && IsLeafNode(node));

        return
        [
            new ClarificationItem
            {
                Label = BuildClarificationLabel(source, fallbackCodes, nodeLookup, fallbackLeafLevel),
                Type = string.IsNullOrWhiteSpace(source.Type) ? "checkbox" : source.Type,
                AllowAll = source.AllowAll,
                Options = fallbackCodes.Select(code => new ClarificationOption
                {
                    NodeCode = code,
                    Label = BuildClarificationOptionLabel(code, nodeLookup, fallbackCodes)
                }).ToList()
            }
        ];
    }

    private static List<int> GetUnresolvedSelectedGroups(
        IEnumerable<int> selectedNodeCodes,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        var selectedSet = selectedNodeCodes.Distinct().ToHashSet();
        var selectedLeaves = selectedSet
            .Where(code => nodeLookup.TryGetValue(code, out var node) && IsLeafNode(node))
            .ToHashSet();

        var unresolvedGroups = new List<int>();
        foreach (var code in selectedSet)
        {
            if (!nodeLookup.TryGetValue(code, out var node) || IsLeafNode(node))
                continue;

            var descendantLeaves = GetDescendantLeafCodes(code, nodeLookup).ToList();
            if (descendantLeaves.Count == 0)
                continue;

            var hasAnySelectedDescendantLeaf = descendantLeaves.Any(selectedLeaves.Contains);
            if (!hasAnySelectedDescendantLeaf)
                unresolvedGroups.Add(code);
        }

        return SortNodeCodesByTreeOrder(unresolvedGroups, nodeLookup).ToList();
    }

    private static List<ClarificationItem> BuildClarificationsForSelectedGroups(
        IReadOnlyCollection<int> groupCodes,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        var clarifications = new List<ClarificationItem>();

        foreach (var groupCode in SortNodeCodesByTreeOrder(groupCodes, nodeLookup))
        {
            if (!nodeLookup.TryGetValue(groupCode, out var groupNode))
                continue;

            var childCodes = groupNode.Children
                .Where(nodeLookup.ContainsKey)
                .ToList();
            if (childCodes.Count == 0)
                continue;

            var label = $"Which option in {groupNode.Label}?";

            clarifications.Add(new ClarificationItem
            {
                Label = label,
                Type = "checkbox",
                AllowAll = true,
                Options = childCodes.Select(code => new ClarificationOption
                {
                    NodeCode = code,
                    Label = nodeLookup.TryGetValue(code, out var node) ? node.Label : $"Node {code}"
                }).ToList()
            });
        }

        return clarifications;
    }

    private static GenerateWithClarificationResponse BuildFallbackClarificationResponse(
        string prompt,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        // Fallback générique : montrer les catégories de premier niveau RÉELLES
        // (jamais Root lui-même — PathCodes.Count == 1 inclut Root, on l'exclut explicitement).
        // Root a ParentNodeCode == null ou 0 ET ses enfants ont ParentNodeCode == 1.
        var level1Groups = nodeLookup.Values
            .Where(node =>
                !IsLeafNode(node)
                && node.ParentNodeCode.HasValue
                && node.ParentNodeCode.Value == 1  // enfants directs de Root
                && node.NodeCode != 1)             // pas Root lui-même
            .OrderBy(node => node.SortOrder)
            .Take(12)
            .Select(node => new ClarificationOption
            {
                NodeCode = node.NodeCode,
                Label = node.Label
            })
            .ToList();

        // Si on ne trouve pas les enfants directs de Root (arbre inhabituel),
        // fallback : tout groupe non-leaf sauf Root (code 1)
        if (level1Groups.Count == 0)
        {
            level1Groups = nodeLookup.Values
                .Where(node => !IsLeafNode(node) && node.NodeCode != 1)
                .OrderBy(node => node.PathCodes.Count)
                .ThenBy(node => node.SortOrder)
                .Take(12)
                .Select(node => new ClarificationOption
                {
                    NodeCode = node.NodeCode,
                    Label = node.Label
                })
                .ToList();
        }

        return new GenerateWithClarificationResponse
        {
            Status = "NEEDS_CLARIFICATION",
            Message = "I need more details to build a valid audience. Which category does your request relate to?",
            BuilderJson = new SelectionRuleDto
            {
                Type = "group",
                Logic = "AND",
                Rules = []
            },
            Clarifications =
            [
                new ClarificationItem
                {
                    Label = "Which category does your request relate to?",
                    Type = "checkbox",
                    AllowAll = false,
                    Options = level1Groups
                }
            ]
        };
    }

    /// <summary>
    /// Returns true if the node label looks like a currency/spend bucket (e.g. "£600+", "£100-£300", "&lt;£50").
    /// </summary>
    private static bool IsLikelyCurrencyLeafNode(SegmentNodeMeta node)
    {
        var label = CleanDescribeText(node.Label);
        if (string.IsNullOrWhiteSpace(label))
            return false;

        return CurrencyPlusLabelRegex.IsMatch(label)
            || CurrencyRangeLabelRegex.IsMatch(label)
            || CurrencyLessThanLabelRegex.IsMatch(label);
    }


    /// <summary>
    /// Builds a builderJson formula from a list of leaf codes.
    ///
    /// Logic rules:
    ///   - Leaves in the SAME exclusive category → OR group
    ///     (Manchester OR Leeds, 25-34 OR 35-44, Loyal OR Lapsed...)
    ///   - Otherwise, leaves sharing the SAME parent → OR group
    ///   - Leaves from DIFFERENT parents → AND group
    ///     (female AND from Bristol AND loyal)
    ///
    /// Example:
    ///   [London E, London SW, London W] → OR (all same parent "South West/London")
    ///   [Manchester, Leeds]             → OR (same location category, different regions)
    ///   [Female, London SW, Loyal]      → AND (different parents)
    ///   [Female, London E, London SW]   → AND( Female, OR(London E, London SW) )
    /// </summary>
    private static SelectionRuleDto BuildAndGroupFromLeafCodes(
        IReadOnlyCollection<int> leafCodes,
        IReadOnlyDictionary<int, SegmentNodeMeta>? nodeLookup = null)
    {
        var distinctCodes = leafCodes.Distinct().ToList();

        // If no nodeLookup provided or only one leaf → simple AND group (safe fallback)
        if (nodeLookup is null || distinctCodes.Count <= 1)
        {
            return new SelectionRuleDto
            {
                Type = "group",
                Logic = "AND",
                Rules = distinctCodes
                    .Select(code => new SelectionRuleDto { Type = "leaf", NodeCode = code })
                    .ToList()
            };
        }

        var byGroupKey = distinctCodes
            .GroupBy(code => GetLeafCombinationGroupKey(code, nodeLookup))
            .ToList();

        var topLevelRules = new List<SelectionRuleDto>();

        foreach (var group in byGroupKey)
        {
            var groupCodes = SortNodeCodesByTreeOrder(group, nodeLookup).ToList();

            if (groupCodes.Count == 1)
            {
                // Single leaf from this parent → plain leaf rule
                topLevelRules.Add(new SelectionRuleDto
                {
                    Type = "leaf",
                    NodeCode = groupCodes[0]
                });
            }
            else
            {
                // Multiple leaves from same parent → OR group
                // (contact belongs to ONE of these options)
                topLevelRules.Add(new SelectionRuleDto
                {
                    Type = "group",
                    Logic = "OR",
                    Rules = groupCodes
                        .Select(code => new SelectionRuleDto { Type = "leaf", NodeCode = code })
                        .ToList()
                });
            }
        }

        // Wrap everything in a top-level AND
        // If only one group → return it directly (avoid unnecessary nesting)
        if (topLevelRules.Count == 1)
            return topLevelRules[0];

        return new SelectionRuleDto
        {
            Type = "group",
            Logic = "AND",
            Rules = topLevelRules
        };
    }


    private static bool IsNumericOnlyPhrase(string phrase)
    {
        if (string.IsNullOrWhiteSpace(phrase))
            return false;

        var normalized = NormalizeWordMatchText(phrase);
        return Regex.IsMatch(normalized, @"^\d+(\s+\d+)?$", RegexOptions.Compiled);
    }



    private static string GetLeafCombinationGroupKey(
    int leafCode,
    IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        if (!nodeLookup.TryGetValue(leafCode, out var node) || !IsLeafNode(node))
            return $"leaf:{leafCode}";

        // Grouper par parent direct — même parent = OR (le contact appartient à UNE option)
        // Différents parents = AND (conditions distinctes)
        // Logique purement structurelle — le LLM a déjà décidé quels codes retourner.
        return node.ParentNodeCode.HasValue
            ? $"parent:{node.ParentNodeCode.Value}"
            : $"leaf:{leafCode}";
    }


    private static string NormalizeWordMatchText(string text)
    {
        if (string.IsNullOrWhiteSpace(text))
            return "";

        var withoutAccents = RemoveDiacritics(text);
        var normalized = Regex.Replace(withoutAccents.ToLowerInvariant(), @"[^a-z0-9]+", " ");
        return MultiSpaceRegex.Replace(normalized, " ").Trim();
    }

    private static string RemoveDiacritics(string text)
    {
        var normalized = text.Normalize(NormalizationForm.FormD);
        var builder = new StringBuilder(normalized.Length);

        foreach (var c in normalized)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                builder.Append(c);
        }

        return builder.ToString().Normalize(NormalizationForm.FormC);
    }



    // ── Label enrichi pour les options de clarification ──────────────────────
    // Si plusieurs options ont le même label (doublon dans la tree), on affiche
    // le chemin complet du parent pour que l'utilisateur puisse distinguer.
    // Exemple : au lieu de "Email" × 3, on affiche :
    //   "Email (Availability)"
    //   "Email (Available not OptedIn)"
    //   "Email (Opted In but not Available)"
    private static string BuildClarificationOptionLabel(
        int code,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup,
        IReadOnlyList<int> siblingCodes)
    {
        if (!nodeLookup.TryGetValue(code, out var node))
            return $"Node {code}";

        var baseLabel = node.Label;

        // Vérifier si d'autres options ont le même label
        var hasDuplicateLabel = siblingCodes
            .Where(c => c != code)
            .Any(c => nodeLookup.TryGetValue(c, out var sibling)
                && string.Equals(sibling.Label, baseLabel, StringComparison.OrdinalIgnoreCase));

        if (!hasDuplicateLabel)
            return baseLabel; // Unique → afficher tel quel

        // Doublon : afficher le CONCEPT du parent discriminant (depuis NodeDescription)
        // au lieu du chemin technique, pour que l'utilisateur comprenne la différence.
        // Ex: "Email — has a valid email address on file"
        //     "Email — has email but no marketing consent"
        if (node.ParentNodeCode.HasValue
            && nodeLookup.TryGetValue(node.ParentNodeCode.Value, out var parentMeta))
        {
            var parentDesc = SanitizeCatalogField(parentMeta.Description, parentMeta.Label);

            // Utiliser la description du parent si elle est courte et informative
            if (!string.IsNullOrWhiteSpace(parentDesc) && parentDesc.Length < 100)
            {
                // Mettre en minuscule la première lettre pour un rendu naturel
                var concept = char.ToLowerInvariant(parentDesc[0]) + parentDesc[1..];
                return $"{baseLabel} — {concept}";
            }

            // Fallback sur le label du parent si pas de description utilisable
            return $"{baseLabel} ({parentMeta.Label})";
        }

        // Fallback ultime : chemin comme avant
        var path = node.Path;
        var parts = path.Split('>').Select(p => p.Trim()).ToArray();
        if (parts.Length >= 2)
        {
            var parentPart = parts.Length >= 3
                ? $"{parts[^3]} › {parts[^2]}"
                : parts[^2];
            return $"{baseLabel}  ({parentPart})";
        }

        return baseLabel;
    }

    private static string BuildClarificationLabel(
        ClarificationItem source,
        IReadOnlyList<int> optionCodes,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup,
        bool atLeafLevel)
    {
        var labels = optionCodes
            .Select(code => nodeLookup.TryGetValue(code, out var node) ? node.Label : $"Node {code}")
            .Where(label => !string.IsNullOrWhiteSpace(label))
            .ToList();

        var count = labels.Count;

        // 2 options : proposer les deux directement
        if (count == 2 && labels.All(label => label.Length <= 40))
            return $"Did you mean {labels[0]} or {labels[1]}?";

        // Location : expliquer pourquoi on demande

        // Label source déjà une question
        if (!string.IsNullOrWhiteSpace(source.Label) && source.Label.Contains("?", StringComparison.Ordinal))
            return source.Label;

        // Générique : toujours expliquer le nombre d'options
        if (atLeafLevel)
        {
            var parentName = GetCommonParentLabel(optionCodes, nodeLookup);
            return string.IsNullOrWhiteSpace(parentName)
                ? $"There are {count} options available. Which one(s) do you want?"
                : $"\"{parentName}\" has {count} options. Which one(s) do you want?";
        }

        return $"Your request matches {count} different categories. Which one(s) do you mean?";
    }

    private static string GetCommonParentLabel(
        IReadOnlyList<int> optionCodes,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        if (optionCodes.Count == 0)
            return "";

        var parentCodes = optionCodes
            .Select(code => nodeLookup.TryGetValue(code, out var n) ? n.ParentNodeCode : null)
            .Where(p => p.HasValue)
            .Select(p => p!.Value)
            .Distinct()
            .ToList();

        if (parentCodes.Count == 1
            && nodeLookup.TryGetValue(parentCodes[0], out var parent))
        {
            return parent.Label;
        }

        return "";
    }


    private static int GetCommonPrefixLength(IReadOnlyList<List<int>> paths)
    {
        if (paths.Count == 0)
            return 0;

        var minLength = paths.Min(path => path.Count);
        var index = 0;

        while (index < minLength)
        {
            var expected = paths[0][index];
            if (paths.Any(path => path[index] != expected))
                break;
            index++;
        }

        return index;
    }

    private static IEnumerable<int> SortNodeCodesByTreeOrder(
        IEnumerable<int> codes,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        return codes
            .Distinct()
            .OrderBy(code => BuildSortKey(code, nodeLookup), StringComparer.Ordinal)
            .ThenBy(code => code);
    }

    private static string BuildSortKey(
        int code,
        IReadOnlyDictionary<int, SegmentNodeMeta> nodeLookup)
    {
        if (!nodeLookup.TryGetValue(code, out var node))
            return $"ZZZZ.{code:D8}";

        var keyParts = node.PathCodes.Select(pathCode =>
        {
            return nodeLookup.TryGetValue(pathCode, out var pathNode)
                ? pathNode.SortOrder.ToString("D4")
                : "9999";
        });

        return string.Join(".", keyParts);
    }

    private static string BuildRuleExpression(
        SelectionRuleDto rule,
        IReadOnlyDictionary<int, string> labelByCode)
    {
        string Render(SelectionRuleDto r)
        {
            var type = (r.Type ?? "group").Trim().ToLowerInvariant();

            if (type == "leaf")
            {
                if (!r.NodeCode.HasValue) return "Leaf";
                return labelByCode.TryGetValue(r.NodeCode.Value, out var label) && !string.IsNullOrWhiteSpace(label)
                    ? label
                    : $"Node {r.NodeCode.Value}";
            }

            if (type == "popup")
            {
                if (!string.IsNullOrWhiteSpace(r.PopupLabel))
                    return r.PopupLabel.Trim();
                if (!string.IsNullOrWhiteSpace(r.PopupFieldName) && !string.IsNullOrWhiteSpace(r.PopupOperator))
                {
                    var popupOperator = r.PopupOperator.Trim().ToUpperInvariant();
                    if (popupOperator == "IS_NULL")
                        return $"{r.PopupFieldName} is unknown";
                    if (popupOperator is "IS_NOT_NULL" or "NOT_NULL")
                        return $"{r.PopupFieldName} is known";
                    return $"{r.PopupFieldName} {r.PopupOperator} {r.PopupValue}";
                }
                if (r.NodeCode.HasValue && labelByCode.TryGetValue(r.NodeCode.Value, out var popupNodeLabel)
                    && !string.IsNullOrWhiteSpace(popupNodeLabel))
                    return popupNodeLabel;
                return "Custom filter";
            }

            if (type == "savedselection")
            {
                var mode = string.IsNullOrWhiteSpace(r.Mode) ? "dynamic" : r.Mode!;
                return r.AudienceId.HasValue
                    ? $"Saved audience {r.AudienceId.Value} ({mode})"
                    : $"Saved audience ({mode})";
            }

            var logic = string.IsNullOrWhiteSpace(r.Logic) ? "AND" : r.Logic.Trim().ToUpperInvariant();
            var children = r.Rules ?? [];
            var parts = children.Select(Render).Where(s => !string.IsNullOrWhiteSpace(s)).ToList();

            if (parts.Count == 0) return "empty group";
            if (parts.Count == 1) return parts[0];
            return $"({string.Join($" {logic} ", parts)})";
        }

        return Render(rule);
    }

    private static DescribeResponse EnsureCompleteRuleCoverage(
        DescribeResponse? parsed,
        SelectionRuleDto rule,
        IReadOnlyDictionary<int, string> labelByCode,
        IReadOnlyDictionary<int, DescribeSegmentMeta> segmentMetaByCode,
        string fullRuleWithPath)
    {
        var result = parsed ?? new DescribeResponse();
        result.SuggestedName = CleanDescribeText(result.SuggestedName);
        result.Description = CleanDescribeText(result.Description);
        result.Tags ??= [];
        result.Tags = result.Tags
            .Where(tag => !string.IsNullOrWhiteSpace(tag))
            .Select(CleanDescribeText)
            .Where(tag => !string.IsNullOrWhiteSpace(tag))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var isContradiction = HasProvenContradiction(rule, segmentMetaByCode);

        if (isContradiction)
        {
            result.SuggestedName = "Empty audience - contradiction";
            result.Confidence = 0.1;
        }
        else
        {
            result.Confidence = result.Confidence <= 0 ? 0.9 : Math.Max(result.Confidence, 0.7);
        }

        var requiredLabels = ExtractNodeCodes(rule)
            .Select(code => labelByCode.TryGetValue(code, out var lbl) ? lbl : $"Node {code}")
            .Where(lbl => !string.IsNullOrWhiteSpace(lbl))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        result.CompleteRule = BuildRuleExpression(rule, labelByCode);
        result.CompleteRuleWithPath = fullRuleWithPath;

        // ── Option A : garder la description du LLM si elle est bonne ────────
        // Le LLM génère une description naturelle et fluide.
        // On la garde si elle mentionne au moins la moitié des labels requis
        // et si elle n'est pas trop courte ou trop longue.
        // Sinon, on utilise le C# comme fallback (BuildDescriptionFromRule).
        var llmDescription = CleanDescribeText(result.Description);
        var csDescription = CleanDescribeText(BuildDescriptionFromRule(
            rule,
            labelByCode,
            segmentMetaByCode,
            isContradiction));

        if (isContradiction)
        {
            result.Description = csDescription;
        }
        else
        {
            result.Description = IsLlmDescriptionGoodEnough(llmDescription, requiredLabels)
                ? llmDescription
                : csDescription;
        }

        var rootLogic = (rule.Type ?? "group").Trim().ToLowerInvariant() == "leaf"
            ? "AND"
            : string.IsNullOrWhiteSpace(rule.Logic) ? "AND" : rule.Logic.Trim().ToUpperInvariant();

        result.SuggestedName = BuildReliableAudienceName(
            result.SuggestedName,
            requiredLabels,
            result.Tags,
            isContradiction,
            rootLogic);

        if (result.Tags.Count == 0)
        {
            result.Tags = requiredLabels
                .Select(CleanDescribeText)
                .Where(label => !string.IsNullOrWhiteSpace(label))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Take(4)
                .ToList();
        }

        return result;
    }

    private static bool HasProvenContradiction(
        SelectionRuleDto rule,
        IReadOnlyDictionary<int, DescribeSegmentMeta> segmentMetaByCode)
    {
        var facts = new ConjunctionFacts();
        return HasProvenContradiction(rule, facts, segmentMetaByCode);
    }

    private static bool HasProvenContradiction(
        SelectionRuleDto rule,
        ConjunctionFacts facts,
        IReadOnlyDictionary<int, DescribeSegmentMeta> segmentMetaByCode)
    {
        var type = (rule.Type ?? "group").Trim().ToLowerInvariant();
        if (type == "leaf")
        {
            if (!rule.NodeCode.HasValue)
                return false;
            if (!segmentMetaByCode.TryGetValue(rule.NodeCode.Value, out var meta))
                return false;

            return RegisterLeafFacts(meta, facts);
        }

        if (type == "savedselection")
            return false;

        var logic = string.IsNullOrWhiteSpace(rule.Logic)
            ? "AND"
            : rule.Logic.Trim().ToUpperInvariant();
        var children = rule.Rules ?? [];
        if (children.Count == 0)
            return false;

        if (logic == "OR")
        {
            var allBranchesContradict = true;
            foreach (var child in children)
            {
                var branchFacts = facts.Clone();
                var branchContradiction = HasProvenContradiction(child, branchFacts, segmentMetaByCode);
                if (!branchContradiction)
                {
                    allBranchesContradict = false;
                    break;
                }
            }

            return allBranchesContradict;
        }

        if (logic == "EXCLUDE")
            return false;

        foreach (var child in children)
        {
            if (HasProvenContradiction(child, facts, segmentMetaByCode))
                return true;
        }

        return false;
    }

    private static bool RegisterLeafFacts(DescribeSegmentMeta meta, ConjunctionFacts facts)
    {
        var label = CleanDescribeText(meta.Label);
        if (string.IsNullOrWhiteSpace(label))
            return false;

        if (IsGenderMeta(meta))
        {
            var canonicalGender = label.Equals("Male", StringComparison.OrdinalIgnoreCase)
                ? "Male"
                : label.Equals("Female", StringComparison.OrdinalIgnoreCase)
                    ? "Female"
                    : "";

            if (!string.IsNullOrWhiteSpace(canonicalGender))
            {
                if (facts.Genders.Count > 0 && !facts.Genders.Contains(canonicalGender))
                    return true;
                facts.Genders.Add(canonicalGender);
            }
        }

        if (IsAgeMeta(meta) && AgeLabelRegex.IsMatch(label))
        {
            if (facts.AgeBuckets.Count > 0 && !facts.AgeBuckets.Contains(label))
                return true;
            facts.AgeBuckets.Add(label);
        }

        if (ContainsAny(meta.Path, "Segment") && !ContainsAny(label, "Loyal", "Frequent", "Occasional", "Infrequent", "Lapsed", "Long-term lapsed", "Never") is false)
        {
            if (facts.SegmentStatuses.Count > 0 && !facts.SegmentStatuses.Contains(label))
                return true;
            facts.SegmentStatuses.Add(label);
        }

        return false;
    }

    private static string CleanDescribeText(string? text)
    {
        if (string.IsNullOrWhiteSpace(text))
            return "";

        var cleaned = text
            .Replace("either ", "", StringComparison.OrdinalIgnoreCase)
            .Replace("Either ", "", StringComparison.OrdinalIgnoreCase)
            .Replace("either\n", "", StringComparison.OrdinalIgnoreCase)
            .Replace("\r", " ")
            .Replace("\n", " ");
        cleaned = CompleteRuleRegex.Replace(cleaned, "");
        cleaned = RootPathRegex.Replace(cleaned, "");
        cleaned = MultiSpaceRegex.Replace(cleaned, " ").Trim();
        return cleaned;
    }

    private static string BuildDescriptionFromRule(
        SelectionRuleDto rule,
        IReadOnlyDictionary<int, string> labelByCode,
        IReadOnlyDictionary<int, DescribeSegmentMeta> segmentMetaByCode,
        bool isContradiction)
    {
        if (isContradiction)
            return "This audience consists of no contacts because the selected conditions are contradictory.";

        // ── Description structurée qui respecte AND / OR / EXCLUDE entre groupes ──
        // On ne collecte plus tous les leaf nodes en liste plate.
        // On décrit groupe par groupe en respectant la logique root-level.
        //
        // Exemple :
        //   (18-24 OR Less than 10 mins) AND (25-34 AND Female AND London E AND Emailable)
        //   → "contacts who are aged 18-24 or have visited for less than 10 minutes,
        //      and are also aged 25-34, female, located in London E, and emailable,
        //      meaning they have a valid email address with active opt-in consent."
        var sentence = BuildStructuredDescription(rule, segmentMetaByCode);
        if (!string.IsNullOrWhiteSpace(sentence))
            return sentence;

        // Fallback ultime
        return "This audience consists of contacts who meet the selected conditions.";
    }

    /// <summary>
    /// Génère une description fluide en respectant la structure AND / OR / EXCLUDE
    /// entre les groupes de la règle racine.
    /// </summary>
    private static string BuildStructuredDescription(
        SelectionRuleDto rule,
        IReadOnlyDictionary<int, DescribeSegmentMeta> segmentMetaByCode)
    {
        var type = (rule.Type ?? "group").Trim().ToLowerInvariant();

        // Règle simple (leaf unique)
        if (type == "leaf")
        {
            if (!rule.NodeCode.HasValue
                || !segmentMetaByCode.TryGetValue(rule.NodeCode.Value, out var meta))
                return "";
            var clause = TrimRelativeLead(BuildLeafNarrativeClause(meta));
            return string.IsNullOrWhiteSpace(clause)
                ? ""
                : $"This audience consists of contacts who {clause}.";
        }

        if (type != "group")
            return "";

        var rootLogic = (rule.Logic ?? "AND").Trim().ToUpperInvariant();
        var children = rule.Rules ?? [];
        if (children.Count == 0)
            return "";

        // Chaque enfant du root → décrire comme un groupe
        var groupPhrases = children
            .Select(child => DescribeGroupPhrase(child, segmentMetaByCode))
            .Where(p => !string.IsNullOrWhiteSpace(p))
            .ToList();

        if (groupPhrases.Count == 0)
            return "";

        if (groupPhrases.Count == 1)
            return $"This audience consists of contacts who {groupPhrases[0]}.";

        // Connecteur entre les groupes selon la logique root
        var connector = rootLogic switch
        {
            "OR" => ", or alternatively ",
            "EXCLUDE" => ", excluding those who ",
            _ => ", and are also "  // AND par défaut
        };

        var joined = string.Join(connector, groupPhrases);
        return $"This audience consists of contacts who {joined}.";
    }

    /// <summary>
    /// Décrit un groupe (enfant direct du root) sous forme de phrase.
    /// Respecte la logique OR / AND à l'intérieur du groupe.
    /// </summary>
    private static string DescribeGroupPhrase(
        SelectionRuleDto group,
        IReadOnlyDictionary<int, DescribeSegmentMeta> segmentMetaByCode)
    {
        var type = (group.Type ?? "group").Trim().ToLowerInvariant();

        // Leaf direct
        if (type == "leaf")
        {
            if (!group.NodeCode.HasValue
                || !segmentMetaByCode.TryGetValue(group.NodeCode.Value, out var meta))
                return "";
            return TrimRelativeLead(BuildLeafNarrativeClause(meta));
        }

        if (type != "group")
            return "";

        var logic = (group.Logic ?? "AND").Trim().ToUpperInvariant();
        var children = group.Rules ?? [];
        if (children.Count == 0)
            return "";

        // Collecter les clauses de chaque leaf dans ce groupe
        var clauses = new List<string>();
        foreach (var child in children)
        {
            var childType = (child.Type ?? "group").Trim().ToLowerInvariant();
            if (childType == "leaf")
            {
                if (!child.NodeCode.HasValue
                    || !segmentMetaByCode.TryGetValue(child.NodeCode.Value, out var meta))
                    continue;
                var clause = TrimRelativeLead(BuildLeafNarrativeClause(meta));
                if (!string.IsNullOrWhiteSpace(clause))
                    clauses.Add(clause);
            }
            else if (childType == "group")
            {
                // Sous-groupe imbriqué → récursif
                var sub = DescribeGroupPhrase(child, segmentMetaByCode);
                if (!string.IsNullOrWhiteSpace(sub))
                    clauses.Add(sub);
            }
        }

        if (clauses.Count == 0)
            return "";
        if (clauses.Count == 1)
            return clauses[0];

        // Connecteur interne au groupe
        var conjunction = logic == "OR" ? "or" : "and";
        return JoinWithConjunction(clauses, conjunction);
    }

    /// <summary>
    /// Vérifie si la description générée par le LLM est suffisamment bonne pour être utilisée.
    /// Critères :
    ///   1. Non vide et longueur raisonnable (entre 30 et 800 caractères)
    ///   2. Mentionne au moins la moitié des labels requis (pour s'assurer qu'elle couvre la règle)
    ///   3. Ne contient pas de jargon technique qui doit rester interne ("Technical rule:", nodeCode, etc.)
    ///   4. Ne répète pas le même label plus de 2 fois (signe de boucle ou de confusion du LLM)
    /// </summary>
    private static bool IsLlmDescriptionGoodEnough(
        string llmDescription,
        IReadOnlyList<string> requiredLabels)
    {
        if (string.IsNullOrWhiteSpace(llmDescription))
            return false;

        var length = llmDescription.Length;

        // Trop courte (moins de 30 chars) ou trop longue (plus de 800) → fallback C#
        if (length < 30 || length > 800)
            return false;

        // Contient du jargon technique interne → fallback C#
        var lower = llmDescription.ToLowerInvariant();
        if (lower.Contains("technical rule:")
            || lower.Contains("nodecode")
            || lower.Contains("logical conditions")
            || lower.Contains("separate groups"))
            return false;

        // Doit mentionner au moins la moitié des labels requis
        if (requiredLabels.Count > 0)
        {
            var mentionedCount = requiredLabels
                .Count(label => !string.IsNullOrWhiteSpace(label)
                    && llmDescription.Contains(label, StringComparison.OrdinalIgnoreCase));

            var minimumRequired = Math.Max(1, requiredLabels.Count / 2);
            if (mentionedCount < minimumRequired)
                return false;
        }

        // Répétition excessive d'un même label → description confuse → fallback C#
        foreach (var label in requiredLabels)
        {
            if (string.IsNullOrWhiteSpace(label)) continue;
            var count = 0;
            var idx = 0;
            while ((idx = llmDescription.IndexOf(label, idx, StringComparison.OrdinalIgnoreCase)) >= 0)
            {
                count++;
                idx += label.Length;
            }
            if (count > 2) return false;
        }

        return true;
    }

    private static List<DescribeSegmentMeta> ExtractUniqueLeafMetasForDescription(
        SelectionRuleDto rule,
        IReadOnlyDictionary<int, DescribeSegmentMeta> segmentMetaByCode)
    {
        var seen = new HashSet<int>();
        var result = new List<DescribeSegmentMeta>();
        void Walk(SelectionRuleDto current)
        {
            var type = (current.Type ?? "group").Trim().ToLowerInvariant();
            if (type == "leaf" && current.NodeCode.HasValue)
            {
                if (seen.Add(current.NodeCode.Value)
                    && segmentMetaByCode.TryGetValue(current.NodeCode.Value, out var meta))
                    result.Add(meta);
                return;
            }
            foreach (var child in current.Rules ?? [])
                Walk(child);
        }
        Walk(rule);
        return result;
    }

    private static string BuildNarrativeSentence(
        SelectionRuleDto rule,
        IReadOnlyDictionary<int, string> labelByCode,
        IReadOnlyDictionary<int, DescribeSegmentMeta> segmentMetaByCode)
    {
        var type = (rule.Type ?? "group").Trim().ToLowerInvariant();
        if (type == "leaf")
        {
            var clause = BuildNarrativeClause(rule, labelByCode, segmentMetaByCode);
            return string.IsNullOrWhiteSpace(clause)
                ? "This audience consists of contacts who meet the selected conditions."
                : $"This audience consists of contacts {clause}.";
        }

        if (type != "group")
            return $"This audience consists of contacts who satisfy {BuildRuleExpression(rule, labelByCode)}.";

        var logic = string.IsNullOrWhiteSpace(rule.Logic)
            ? "AND"
            : rule.Logic.Trim().ToUpperInvariant();
        var children = rule.Rules ?? [];
        var clauses = children
            .Select(child => BuildNarrativeClause(child, labelByCode, segmentMetaByCode))
            .Where(clause => !string.IsNullOrWhiteSpace(clause))
            .ToList();

        if (clauses.Count == 0)
            return "This audience consists of contacts who meet the selected conditions.";

        return logic switch
        {
            "OR" => $"This audience consists of contacts who satisfy at least one of the following conditions: {string.Join("; ", clauses.Select(TrimRelativeLead))}.",
            "EXCLUDE" => $"This audience consists of contacts who satisfy the included criteria while excluding: {string.Join("; ", clauses.Select(TrimRelativeLead))}.",
            _ => $"This audience consists of contacts {JoinRelativeClauses(clauses)}."
        };
    }

    private static string BuildNarrativeClause(
        SelectionRuleDto rule,
        IReadOnlyDictionary<int, string> labelByCode,
        IReadOnlyDictionary<int, DescribeSegmentMeta> segmentMetaByCode)
    {
        var type = (rule.Type ?? "group").Trim().ToLowerInvariant();
        if (type == "leaf")
        {
            if (!rule.NodeCode.HasValue
                || !segmentMetaByCode.TryGetValue(rule.NodeCode.Value, out var meta))
            {
                return $"who satisfy the {BuildRuleExpression(rule, labelByCode)} rule";
            }

            return BuildLeafNarrativeClause(meta);
        }

        if (type == "savedselection")
            return $"who satisfy {BuildRuleExpression(rule, labelByCode)}";

        var leafMetas = ExtractLeafMetas(rule, segmentMetaByCode);
        if (leafMetas.Count == 0)
            return $"who satisfy {BuildRuleExpression(rule, labelByCode)}";

        var children = rule.Rules ?? [];
        var logic = string.IsNullOrWhiteSpace(rule.Logic)
            ? "AND"
            : rule.Logic.Trim().ToUpperInvariant();
        var category = GetNarrativeCategory(leafMetas);
        var terms = leafMetas
            .Select(BuildNarrativeValueTerm)
            .Where(term => !string.IsNullOrWhiteSpace(term))
            .ToList();
        if (terms.Count == 0)
            return $"who satisfy {BuildRuleExpression(rule, labelByCode)}";

        var combinedTerms = JoinWithConjunction(terms, logic == "OR" ? "or" : "and");

        return category switch
        {
            "segment" => leafMetas.All(meta => CustomerStatusLabels.Contains(CleanDescribeText(meta.Label)))
                ? BuildSegmentGroupClause(terms, logic)
                : BuildGenericGroupClause(children, labelByCode, segmentMetaByCode, logic),
            "contactability" => $"who are {combinedTerms}",
            "time_of_day" => $"whose typical visit time is {combinedTerms}",
            "day_of_week" => $"whose typical visit day is {combinedTerms}",
            "age" => $"who are aged {combinedTerms}",
            "gender" => $"who are {combinedTerms}",
            "location" => $"who are located in {combinedTerms}",
            "email_domain" => $"who use {combinedTerms} email addresses",
            _ => BuildGenericGroupClause(children, labelByCode, segmentMetaByCode, logic)
        };
    }

    private static string BuildLeafNarrativeClause(DescribeSegmentMeta meta)
    {
        var label = CleanDescribeText(meta.Label);
        var labelLower = label.ToLowerInvariant();
        var definition = GetComplexInlineDefinition(meta);

        if (IsContactabilityMeta(meta))
        {
            if (string.IsNullOrWhiteSpace(definition))
                return $"who are {labelLower}";

            return $"who are {labelLower}, meaning {ToMeaningPhrase(definition)}";
        }

        if (IsTimeOfDayMeta(meta))
            return $"whose typical visit time is {label}";

        if (IsDayOfWeekMeta(meta))
            return $"whose typical visit day is {label}";

        if (IsAgeMeta(meta))
            return $"who are aged {label}";

        if (IsGenderMeta(meta))
            return $"who are {labelLower}";

        if (IsLocationMeta(meta))
            return $"who are located in {label}";

        if (IsEmailDomainMeta(meta))
            return $"who use {label} email addresses";

        if (CustomerStatusLabels.Contains(label))
        {
            if (string.IsNullOrWhiteSpace(definition))
                return $"who are {labelLower} customers";

            return $"who are {labelLower} customers ({definition})";
        }

        if (IsComplexNode(meta))
        {
            if (string.IsNullOrWhiteSpace(definition))
                return $"who satisfy the {label} rule";

            return $"who satisfy the {label} rule ({definition})";
        }

        var parentContextClause = BuildParentContextualLeafClause(meta);
        if (!string.IsNullOrWhiteSpace(parentContextClause))
            return parentContextClause;

        if (IsSegmentMeta(meta))
            return $"who are in the {label} segment";

        return $"who satisfy {label}";
    }

    private static string BuildNarrativeValueTerm(DescribeSegmentMeta meta)
    {
        var label = CleanDescribeText(meta.Label);
        var labelLower = label.ToLowerInvariant();
        var definition = GetComplexInlineDefinition(meta);

        if (IsTimeOfDayMeta(meta) || IsDayOfWeekMeta(meta) || IsAgeMeta(meta) || IsLocationMeta(meta))
            return label;

        if (IsGenderMeta(meta))
            return labelLower;

        if (IsEmailDomainMeta(meta))
            return label;

        if (IsContactabilityMeta(meta))
        {
            if (string.IsNullOrWhiteSpace(definition))
                return labelLower;

            return $"{labelLower}, meaning {ToMeaningPhrase(definition)}";
        }

        if (CustomerStatusLabels.Contains(label))
        {
            if (string.IsNullOrWhiteSpace(definition))
                return $"{labelLower} customers";

            return $"{labelLower} customers ({definition})";
        }

        if (IsComplexNode(meta))
        {
            if (string.IsNullOrWhiteSpace(definition))
                return label;

            return $"{label} ({definition})";
        }

        var parentContextTerm = BuildParentContextualValueTerm(meta);
        if (!string.IsNullOrWhiteSpace(parentContextTerm))
            return parentContextTerm;

        return label;
    }

    private static string BuildParentContextualLeafClause(DescribeSegmentMeta meta)
    {
        var label = CleanDescribeText(meta.Label);
        if (string.IsNullOrWhiteSpace(label))
            return "";

        var parentLabel = GetParentLabel(meta);
        if (string.IsNullOrWhiteSpace(parentLabel))
            return "";
        var parentLower = parentLabel.ToLowerInvariant();

        if (ContainsAny(parentLabel, "total transaction value", "transaction value", "lifetime spend"))
            return $"who have a total lifetime spend {BuildSpendValuePhrase(label)}";

        if (ContainsAny(parentLabel, "number of locations"))
            return $"who have visited {BuildCountValuePhrase(label)} different sites";

        if (ContainsAny(parentLabel, "survey frequency"))
            return $"who have completed {BuildCountValuePhrase(label)} surveys";

        if (ContainsAny(parentLabel, "open emails in last 6 months", "open email in last 6 months"))
            return $"who have opened {BuildCountValuePhrase(label)} emails in the last 6 months";

        if (ContainsAny(parentLabel, "open recency"))
            return $"whose last email was opened {BuildRecencyPhrase(label)}";

        if (ContainsAny(parentLabel, "survey recency"))
            return $"whose last completed survey was {BuildRecencyPhrase(label)}";

        if (ContainsAny(parentLabel, "purchase recency"))
            return $"whose last gift card purchase was {BuildRecencyPhrase(label)}";

        var isGiftCardPurchasedContext =
            ContainsAny(parentLabel, "gift card purchased")
            || (parentLabel.Equals("Purchased", StringComparison.OrdinalIgnoreCase)
                && ContainsAny(meta.Path, "Gift Card"));
        if (isGiftCardPurchasedContext)
        {
            if (label.Equals("Yes", StringComparison.OrdinalIgnoreCase))
                return "who have purchased at least one gift card";
            if (label.Equals("No", StringComparison.OrdinalIgnoreCase))
                return "who have not purchased any gift cards";
        }

        if (label.Equals("Yes", StringComparison.OrdinalIgnoreCase))
            return $"who have {parentLower}";
        if (label.Equals("No", StringComparison.OrdinalIgnoreCase))
            return $"who do not have {parentLower}";

        if (label.Equals("Valid", StringComparison.OrdinalIgnoreCase)
            || label.Equals("Invalid", StringComparison.OrdinalIgnoreCase))
        {
            return $"whose {parentLower} is {label.ToLowerInvariant()}";
        }

        return $"whose {parentLower} is {NormalizeSimpleValueLabel(label)}";
    }

    private static string BuildParentContextualValueTerm(DescribeSegmentMeta meta)
    {
        var label = CleanDescribeText(meta.Label);
        if (string.IsNullOrWhiteSpace(label))
            return "";

        var parentLabel = GetParentLabel(meta);
        if (string.IsNullOrWhiteSpace(parentLabel))
            return "";
        var parentLower = parentLabel.ToLowerInvariant();

        if (ContainsAny(parentLabel, "total transaction value", "transaction value", "lifetime spend"))
            return $"a total lifetime spend {BuildSpendValuePhrase(label)}";

        if (ContainsAny(parentLabel, "number of locations"))
            return $"{BuildCountValuePhrase(label)} different sites visited";

        if (ContainsAny(parentLabel, "survey frequency"))
            return $"{BuildCountValuePhrase(label)} surveys completed";

        if (ContainsAny(parentLabel, "open emails in last 6 months", "open email in last 6 months"))
            return $"{BuildCountValuePhrase(label)} emails opened in the last 6 months";

        if (ContainsAny(parentLabel, "open recency"))
            return $"last email opened {BuildRecencyPhrase(label)}";

        if (ContainsAny(parentLabel, "survey recency"))
            return $"last completed survey {BuildRecencyPhrase(label)}";

        if (ContainsAny(parentLabel, "purchase recency"))
            return $"last gift card purchase {BuildRecencyPhrase(label)}";

        var isGiftCardPurchasedContext =
            ContainsAny(parentLabel, "gift card purchased")
            || (parentLabel.Equals("Purchased", StringComparison.OrdinalIgnoreCase)
                && ContainsAny(meta.Path, "Gift Card"));
        if (isGiftCardPurchasedContext)
        {
            if (label.Equals("Yes", StringComparison.OrdinalIgnoreCase))
                return "purchased at least one gift card";
            if (label.Equals("No", StringComparison.OrdinalIgnoreCase))
                return "no gift card purchase";
        }

        if (label.Equals("Yes", StringComparison.OrdinalIgnoreCase))
            return parentLower;
        if (label.Equals("No", StringComparison.OrdinalIgnoreCase))
            return $"no {parentLower}";

        return $"{parentLower}: {NormalizeSimpleValueLabel(label)}";
    }

    private static string GetParentLabel(DescribeSegmentMeta meta)
    {
        var directParent = CleanDescribeText(meta.ParentLabel);
        if (!string.IsNullOrWhiteSpace(directParent))
            return directParent;

        if (string.IsNullOrWhiteSpace(meta.Path))
            return "";

        var parts = meta.Path.Split(" > ", StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        return parts.Length >= 2 ? CleanDescribeText(parts[^2]) : "";
    }

    private static string BuildSpendValuePhrase(string label)
    {
        var clean = CleanDescribeText(label);
        var rangeMatch = CurrencyRangeLabelRegex.Match(clean);
        if (rangeMatch.Success)
        {
            var leftSymbol = string.IsNullOrWhiteSpace(rangeMatch.Groups[1].Value) ? "£" : rangeMatch.Groups[1].Value;
            var rightSymbol = string.IsNullOrWhiteSpace(rangeMatch.Groups[3].Value) ? leftSymbol : rangeMatch.Groups[3].Value;
            return $"between {leftSymbol}{rangeMatch.Groups[2].Value} and {rightSymbol}{rangeMatch.Groups[4].Value}";
        }

        var plusMatch = CurrencyPlusLabelRegex.Match(clean);
        if (plusMatch.Success)
        {
            var symbol = string.IsNullOrWhiteSpace(plusMatch.Groups[1].Value) ? "£" : plusMatch.Groups[1].Value;
            return $"over {symbol}{plusMatch.Groups[2].Value}";
        }

        var lessThanMatch = CurrencyLessThanLabelRegex.Match(clean);
        if (lessThanMatch.Success)
        {
            var symbol = string.IsNullOrWhiteSpace(lessThanMatch.Groups[1].Value) ? "£" : lessThanMatch.Groups[1].Value;
            return $"under {symbol}{lessThanMatch.Groups[2].Value}";
        }

        return $"of {NormalizeSimpleValueLabel(clean)}";
    }

    private static string BuildCountValuePhrase(string label)
    {
        var clean = CleanDescribeText(label);
        var rangeMatch = NumericRangeLabelRegex.Match(clean);
        if (rangeMatch.Success)
            return $"between {rangeMatch.Groups[1].Value} and {rangeMatch.Groups[2].Value}";

        var plusMatch = NumericPlusLabelRegex.Match(clean);
        if (plusMatch.Success)
            return $"{plusMatch.Groups[1].Value} or more";

        var normalized = NormalizeSimpleValueLabel(clean);
        return Regex.IsMatch(normalized, @"^\d+$")
            ? $"exactly {normalized}"
            : normalized;
    }

    private static string BuildRecencyPhrase(string label)
    {
        var clean = CleanDescribeText(label).ToLowerInvariant();
        var lessMatch = Regex.Match(clean, @"^<\s*(\d+)\s*(day|days|month|months|year|years)$");
        if (lessMatch.Success)
            return $"less than {lessMatch.Groups[1].Value} {lessMatch.Groups[2].Value} ago";

        var rangeMatch = Regex.Match(clean, @"^(\d+)\s*-\s*(\d+)\s*(day|days|month|months|year|years)$");
        if (rangeMatch.Success)
            return $"between {rangeMatch.Groups[1].Value} and {rangeMatch.Groups[2].Value} {rangeMatch.Groups[3].Value} ago";

        var plusMatch = Regex.Match(clean, @"^(\d+)\s*\+\s*(day|days|month|months|year|years)$");
        if (plusMatch.Success)
            return $"{plusMatch.Groups[1].Value} or more {plusMatch.Groups[2].Value} ago";

        if (clean.Contains("or more", StringComparison.OrdinalIgnoreCase))
            return $"{NormalizeSimpleValueLabel(clean)} ago";

        return clean.EndsWith("ago", StringComparison.OrdinalIgnoreCase)
            ? clean
            : $"{NormalizeSimpleValueLabel(clean)} ago";
    }

    private static string NormalizeSimpleValueLabel(string label)
    {
        var clean = TrimTerminalPunctuation(CleanDescribeText(label));
        if (string.IsNullOrWhiteSpace(clean))
            return "";

        var plusMatch = NumericPlusLabelRegex.Match(clean);
        if (plusMatch.Success)
            return $"{plusMatch.Groups[1].Value} or more";

        return clean;
    }

    private static string JoinWithConjunction(
        IReadOnlyList<string> items,
        string conjunction)
    {
        if (items.Count == 0)
            return "";
        if (items.Count == 1)
            return items[0];
        if (items.Count == 2)
            return $"{items[0]} {conjunction} {items[1]}";

        return $"{string.Join(", ", items.Take(items.Count - 1))}, {conjunction} {items[^1]}";
    }

    private static string GetComplexInlineDefinition(DescribeSegmentMeta meta)
    {
        var canonicalDefinition = TryGetCanonicalComplexDefinition(meta);
        if (!string.IsNullOrWhiteSpace(canonicalDefinition))
            return canonicalDefinition;

        if (!IsComplexNode(meta))
            return "";

        var label = CleanDescribeText(meta.Label);
        var rewritten = RewriteComplexDefinitionForNarrative(meta);
        if (string.IsNullOrWhiteSpace(rewritten))
            return "";
        var description = NormalizeInlineDefinition(rewritten);
        if (string.IsNullOrWhiteSpace(description))
            return "";
        if (string.Equals(description, label, StringComparison.OrdinalIgnoreCase))
            return "";

        return description;
    }

    private static string TryGetCanonicalComplexDefinition(DescribeSegmentMeta meta)
    {
        var label = CleanDescribeText(meta.Label);
        if (CanonicalContactabilityDefinitions.TryGetValue(label, out var definition))
            return definition;

        return "";
    }

    private static string RewriteComplexDefinitionForNarrative(DescribeSegmentMeta meta)
    {
        var label = CleanDescribeText(meta.Label);
        var rawDescription = CleanDescribeText(meta.Description);
        if (string.IsNullOrWhiteSpace(rawDescription))
            return "";

        var clauses = SentenceSplitRegex
            .Split(rawDescription)
            .Select(CleanDescribeText)
            .Select(clause => RemoveNodeSelfReferencePrefix(clause, label))
            .Select(StripGenericNodeSubject)
            .Select(NormalizeComparatorWording)
            .Select(TrimTerminalPunctuation)
            .Where(clause => !string.IsNullOrWhiteSpace(clause))
            .Where(clause => !IsMarketingOrComparisonClause(clause))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (clauses.Count == 0)
            return "";

        var technicalClauses = clauses.Where(IsLikelyTechnicalClause).ToList();
        var selected = technicalClauses.Count > 0 ? technicalClauses : clauses;
        var joined = ApplyNaturalWordingTweaks(JoinWithConjunction(selected, "and"));
        if (string.IsNullOrWhiteSpace(joined))
            return "";

        var normalizedJoined = NormalizeInlineDefinition(joined);
        var normalizedRaw = NormalizeInlineDefinition(rawDescription);
        if (string.Equals(normalizedJoined, normalizedRaw, StringComparison.OrdinalIgnoreCase))
        {
            // Force a phrasing change to avoid raw copy-paste from NodeDescription.
            joined = ApplyNaturalWordingTweaks(NormalizeComparatorWording(StripGenericNodeSubject(joined)));
            normalizedJoined = NormalizeInlineDefinition(joined);
        }

        return normalizedJoined;
    }

    private static string JoinRelativeClauses(IReadOnlyList<string> clauses)
    {
        if (clauses.Count == 0)
            return "who meet the selected conditions";
        if (clauses.Count == 1)
            return clauses[0];
        if (clauses.Count == 2)
            return $"{clauses[0]} and {clauses[1]}";

        return $"{string.Join(", ", clauses.Take(clauses.Count - 1))}, and {clauses[^1]}";
    }

    private static string TrimRelativeLead(string clause)
    {
        if (clause.StartsWith("who ", StringComparison.OrdinalIgnoreCase))
            return clause[4..];

        return clause;
    }

    private static string BuildSegmentGroupClause(IReadOnlyList<string> terms, string logic)
    {
        var combinedTerms = JoinWithConjunction(terms, logic == "OR" ? "or" : "and");
        return $"who are {combinedTerms}";
    }

    private static string BuildGenericGroupClause(
        IReadOnlyList<SelectionRuleDto> children,
        IReadOnlyDictionary<int, string> labelByCode,
        IReadOnlyDictionary<int, DescribeSegmentMeta> segmentMetaByCode,
        string logic)
    {
        var childClauses = children
            .Select(child => TrimRelativeLead(BuildNarrativeClause(child, labelByCode, segmentMetaByCode)))
            .Where(clause => !string.IsNullOrWhiteSpace(clause))
            .ToList();
        if (childClauses.Count == 0)
            return "who meet the selected conditions";

        if (logic == "OR")
            return $"who satisfy at least one of the following conditions: {string.Join("; ", childClauses)}";

        if (logic == "EXCLUDE")
            return $"who exclude the following conditions: {string.Join("; ", childClauses)}";

        return $"who satisfy all of the following conditions: {string.Join("; ", childClauses)}";
    }

    private static List<DescribeSegmentMeta> ExtractLeafMetas(
        SelectionRuleDto rule,
        IReadOnlyDictionary<int, DescribeSegmentMeta> segmentMetaByCode)
    {
        var metas = new List<DescribeSegmentMeta>();
        var seen = new HashSet<int>();

        void Walk(SelectionRuleDto current)
        {
            var type = (current.Type ?? "group").Trim().ToLowerInvariant();
            if (type == "leaf" && current.NodeCode.HasValue)
            {
                if (seen.Add(current.NodeCode.Value)
                    && segmentMetaByCode.TryGetValue(current.NodeCode.Value, out var meta))
                {
                    metas.Add(meta);
                }

                return;
            }

            if (current.Rules is null)
                return;

            foreach (var child in current.Rules)
                Walk(child);
        }

        Walk(rule);
        return metas;
    }

    private static string GetNarrativeCategory(IReadOnlyList<DescribeSegmentMeta> metas)
    {
        if (metas.Count == 0)
            return "generic";
        if (metas.All(IsTimeOfDayMeta))
            return "time_of_day";
        if (metas.All(IsDayOfWeekMeta))
            return "day_of_week";
        if (metas.All(IsAgeMeta))
            return "age";
        if (metas.All(IsGenderMeta))
            return "gender";
        if (metas.All(IsLocationMeta))
            return "location";
        if (metas.All(IsEmailDomainMeta))
            return "email_domain";
        if (metas.All(IsContactabilityMeta))
            return "contactability";
        if (metas.All(IsSegmentMeta))
            return "segment";

        return "generic";
    }

    private static string NormalizeInlineDefinition(string? description)
    {
        if (string.IsNullOrWhiteSpace(description))
            return "";

        var cleaned = CleanDescribeText(description).TrimEnd('.', ' ');
        if (string.IsNullOrWhiteSpace(cleaned))
            return "";
        if (cleaned.Length == 1)
            return cleaned.ToLowerInvariant();

        return char.ToLowerInvariant(cleaned[0]) + cleaned[1..];
    }

    private static string RemoveNodeSelfReferencePrefix(string text, string label)
    {
        if (string.IsNullOrWhiteSpace(text))
            return "";

        var cleaned = CleanDescribeText(text);
        var canonicalLabel = CleanDescribeText(label);
        if (!string.IsNullOrWhiteSpace(canonicalLabel))
        {
            var pattern = $"^{Regex.Escape(canonicalLabel)}\\s*(means|is|:|-)?\\s*";
            cleaned = Regex.Replace(cleaned, pattern, "", RegexOptions.IgnoreCase);
        }

        return MultiSpaceRegex.Replace(cleaned, " ").Trim(' ', '.', ';', ':', ',');
    }

    private static string StripGenericNodeSubject(string text)
    {
        if (string.IsNullOrWhiteSpace(text))
            return "";

        var cleaned = CleanDescribeText(text);
        cleaned = Regex.Replace(
            cleaned,
            @"^(contacts?|customers?|members?)\s+(who|that|with|having|whose)\s+",
            "",
            RegexOptions.IgnoreCase);
        cleaned = Regex.Replace(
            cleaned,
            @"^(contacts?|customers?|members?)\s+",
            "",
            RegexOptions.IgnoreCase);
        cleaned = Regex.Replace(
            cleaned,
            @"^(segment|rfm segment)\s*:\s*",
            "",
            RegexOptions.IgnoreCase);

        return MultiSpaceRegex.Replace(cleaned, " ").Trim(' ', '.', ';', ':', ',');
    }

    private static string NormalizeComparatorWording(string text)
    {
        if (string.IsNullOrWhiteSpace(text))
            return "";

        var normalized = CleanDescribeText(text);
        normalized = Regex.Replace(normalized, @"\b(\d+)\s*or\s*more\b", "at least $1", RegexOptions.IgnoreCase);
        normalized = Regex.Replace(normalized, @"\b(\d+)\s*\+\b", "at least $1", RegexOptions.IgnoreCase);
        normalized = Regex.Replace(normalized, @"\b(\d+)\s*or\s*less\b", "at most $1", RegexOptions.IgnoreCase);
        normalized = Regex.Replace(normalized, @">=\s*(\d+)", "at least $1", RegexOptions.IgnoreCase);
        normalized = Regex.Replace(normalized, @"<=\s*(\d+)", "at most $1", RegexOptions.IgnoreCase);
        normalized = Regex.Replace(normalized, @"\bopt in\b", "opt-in", RegexOptions.IgnoreCase);
        normalized = MultiSpaceRegex.Replace(normalized, " ").Trim(' ', '.', ';', ':', ',');

        return normalized;
    }

    private static string ApplyNaturalWordingTweaks(string text)
    {
        if (string.IsNullOrWhiteSpace(text))
            return "";

        var rewritten = CleanDescribeText(text);
        rewritten = Regex.Replace(
            rewritten,
            @"\bactive email opt-?in consent\b",
            "active opt-in consent to receive email",
            RegexOptions.IgnoreCase);
        rewritten = Regex.Replace(
            rewritten,
            @"\bactive sms opt-?in consent\b",
            "active SMS opt-in consent",
            RegexOptions.IgnoreCase);
        rewritten = Regex.Replace(
            rewritten,
            @"\bactive mail opt-?in consent\b",
            "active mail opt-in consent",
            RegexOptions.IgnoreCase);
        rewritten = Regex.Replace(
            rewritten,
            @"\bactive phone opt-?in consent\b",
            "active phone opt-in consent",
            RegexOptions.IgnoreCase);
        rewritten = Regex.Replace(
            rewritten,
            @"\bAND\b",
            "and",
            RegexOptions.IgnoreCase);
        rewritten = Regex.Replace(
            rewritten,
            @"\ba\s+an\b",
            "an",
            RegexOptions.IgnoreCase);
        rewritten = Regex.Replace(
            rewritten,
            @"\ban\s+a\b",
            "a",
            RegexOptions.IgnoreCase);

        return MultiSpaceRegex.Replace(rewritten, " ").Trim(' ', '.', ';', ':', ',');
    }

    private static bool IsMarketingOrComparisonClause(string clause)
    {
        if (string.IsNullOrWhiteSpace(clause))
            return true;

        if (ComparisonMarkerRegex.IsMatch(clause))
            return true;

        var normalized = clause.ToLowerInvariant();
        if (MarketingNoiseMarkers.Any(marker => normalized.Contains(marker, StringComparison.OrdinalIgnoreCase)))
            return true;

        if (normalized.EndsWith("customer", StringComparison.OrdinalIgnoreCase)
            || normalized.EndsWith("customers", StringComparison.OrdinalIgnoreCase))
        {
            return !IsLikelyTechnicalClause(clause);
        }

        return false;
    }

    private static bool IsLikelyTechnicalClause(string clause)
    {
        if (string.IsNullOrWhiteSpace(clause))
            return false;

        if (Regex.IsMatch(clause, @"\d"))
            return true;

        return TechnicalDefinitionMarkers.Any(marker =>
            clause.Contains(marker, StringComparison.OrdinalIgnoreCase));
    }

    private static string ToMeaningPhrase(string definition)
    {
        var normalized = NormalizeInlineDefinition(definition);
        if (string.IsNullOrWhiteSpace(normalized))
            return "";

        if (normalized.StartsWith("valid ", StringComparison.OrdinalIgnoreCase))
            return $"they have a {normalized}";

        return normalized.StartsWith("a ", StringComparison.OrdinalIgnoreCase)
            || normalized.StartsWith("an ", StringComparison.OrdinalIgnoreCase)
            || normalized.StartsWith("the ", StringComparison.OrdinalIgnoreCase)
            || normalized.StartsWith("active ", StringComparison.OrdinalIgnoreCase)
                ? $"they have {normalized}"
                : normalized;
    }

    private static bool IsComplexNode(DescribeSegmentMeta meta)
    {
        var label = CleanDescribeText(meta.Label);
        if (string.IsNullOrWhiteSpace(label))
            return false;

        if (ComplexNodeLabels.Contains(label))
            return true;

        if (IsObviousNode(meta))
            return false;

        var description = CleanDescribeText(meta.Description);
        if (string.IsNullOrWhiteSpace(description))
            return false;
        if (string.Equals(description, label, StringComparison.OrdinalIgnoreCase))
            return false;

        return ContainsAny(
            description,
            "visit", "visits", "month", "months",
            "opt-in", "consent", "valid",
            "started", "completed", "interacted",
            "between", "at least", "at most",
            ">=", "<=");
    }

    private static bool IsObviousNode(DescribeSegmentMeta meta)
    {
        var label = CleanDescribeText(meta.Label);
        if (string.IsNullOrWhiteSpace(label))
            return true;

        if (AgeLabelRegex.IsMatch(label) || TimeRangeLabelRegex.IsMatch(label))
            return true;
        if (ObviousNodeLabels.Contains(label))
            return true;
        if (IsLikelyLocationLabel(label))
            return true;

        return ContainsAny(
            meta.Path,
            "Geographical",
            "Day of week",
            "Time of day",
            "Age",
            "Gender");
    }

    private static bool IsSegmentMeta(DescribeSegmentMeta meta)
        => ContainsAny(meta.Path, "Root > Segment", " > Segment > ");

    private static bool IsContactabilityMeta(DescribeSegmentMeta meta)
        => ContainsAny(meta.Path, "Communications", "Contactable");

    private static bool IsTimeOfDayMeta(DescribeSegmentMeta meta)
        => ContainsAny(meta.Path, "Time of day");

    private static bool IsDayOfWeekMeta(DescribeSegmentMeta meta)
        => ContainsAny(meta.Path, "Day of week");

    private static bool IsAgeMeta(DescribeSegmentMeta meta)
        => ContainsAny(meta.Path, "Demographics > Age", " > Age > ");

    private static bool IsGenderMeta(DescribeSegmentMeta meta)
        => ContainsAny(meta.Path, "Gender");

    private static bool IsLocationMeta(DescribeSegmentMeta meta)
        => IsLikelyLocationLabel(meta.Label)
           || ContainsAny(meta.Path, "Geographical", "Regions", "City", "Country");

    private static bool IsEmailDomainMeta(DescribeSegmentMeta meta)
        => ContainsAny(
            meta.Path,
            "Email domain",
            "Email domains",
            "Email provider",
            "Customer Domains",
            "By Domain");

    private static string BuildSeparatedGroupSummary(
        SelectionRuleDto rule,
        IReadOnlyDictionary<int, string> labelByCode,
        IReadOnlyDictionary<int, DescribeSegmentMeta> segmentMetaByCode)
    {
        var expression = BuildRuleExpression(rule, labelByCode);
        var type = (rule.Type ?? "group").Trim().ToLowerInvariant();
        if (type != "group")
            return $"Logical conditions: all conditions must match: {expression}.";

        var topRules = rule.Rules ?? [];
        if (topRules.Count == 0)
            return $"Logical conditions: all conditions must match: {expression}.";

        var rootLogic = string.IsNullOrWhiteSpace(rule.Logic)
            ? "AND"
            : rule.Logic.Trim().ToUpperInvariant();

        if (rootLogic == "OR")
            return $"Logical conditions: at least one condition must match: {expression}.";

        if (rootLogic == "EXCLUDE")
            return $"Logical conditions: included conditions must match while excluded conditions are removed: {expression}.";

        List<string> clauses;
        clauses = topRules
            .Select(r => BuildGroupClause(r, labelByCode, segmentMetaByCode))
            .Where(c => !string.IsNullOrWhiteSpace(c))
            .ToList();

        if (clauses.Count == 0)
            clauses = [expression];

        var joined = string.Join("; ", clauses);
        if (HasOrSubgroup(rule))
            return $"Logical conditions (separate groups): all groups must match: {joined}.";

        return $"Logical conditions: all conditions must match: {joined}.";
    }

    private static bool HasOrSubgroup(SelectionRuleDto rule)
    {
        var type = (rule.Type ?? "group").Trim().ToLowerInvariant();
        if (type != "group")
            return false;

        var logic = string.IsNullOrWhiteSpace(rule.Logic)
            ? "AND"
            : rule.Logic.Trim().ToUpperInvariant();
        var children = rule.Rules ?? [];
        if (logic == "OR" && children.Count > 1)
            return true;

        foreach (var child in children)
        {
            if (HasOrSubgroup(child))
                return true;
        }

        return false;
    }

    private static string BuildGroupClause(
        SelectionRuleDto rule,
        IReadOnlyDictionary<int, string> labelByCode,
        IReadOnlyDictionary<int, DescribeSegmentMeta> segmentMetaByCode)
    {
        var expression = BuildRuleExpression(rule, labelByCode);
        var context = TryGetGroupContext(rule, segmentMetaByCode);
        if (string.IsNullOrWhiteSpace(context))
            return expression;

        return $"{context}: {expression}";
    }

    private static string TryGetGroupContext(
        SelectionRuleDto rule,
        IReadOnlyDictionary<int, DescribeSegmentMeta> segmentMetaByCode)
    {
        var leafCodes = ExtractNodeCodes(rule).ToList();
        if (leafCodes.Count < 2)
            return "";

        var paths = leafCodes
            .Select(code => segmentMetaByCode.TryGetValue(code, out var meta) ? meta.Path : "")
            .Where(path => !string.IsNullOrWhiteSpace(path))
            .Select(path => path.Split(" > ", StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            .ToList();
        if (paths.Count < 2)
            return "";

        var commonLength = paths.Min(parts => parts.Length);
        var commonIndex = 0;
        while (commonIndex < commonLength)
        {
            var value = paths[0][commonIndex];
            if (paths.Any(parts => !string.Equals(parts[commonIndex], value, StringComparison.OrdinalIgnoreCase)))
                break;
            commonIndex++;
        }

        if (commonIndex <= 0)
            return "";

        var context = paths[0][commonIndex - 1];
        if (string.Equals(context, "Root", StringComparison.OrdinalIgnoreCase))
            return "";

        return context;
    }


    private static string BuildReliableAudienceName(
        string? aiSuggestedName,
        IReadOnlyList<string> requiredLabels,
        IReadOnlyCollection<string> tags,
        bool isContradiction,
        string rootLogic = "AND")
    {
        if (isContradiction)
            return "Empty audience - contradiction";

        var candidate = TrimTerminalPunctuation(CleanDescribeText(aiSuggestedName));

        // For OR formulas with multiple labels, force rebuild if AI name is partial
        // (e.g. AI suggests "Less than 10 mins Audience" but ignores "18-24")
        var isOrFormula = string.Equals(rootLogic, "OR", StringComparison.OrdinalIgnoreCase);
        var isPartialOrName = isOrFormula
            && requiredLabels.Count > 1
            && requiredLabels.Count(lbl => ContainsIgnoreCase(candidate, lbl)) < Math.Min(requiredLabels.Count, 2);

        if (!IsWeakAudienceName(candidate, requiredLabels, tags) && !isPartialOrName)
            return LimitWords(candidate, 8);

        var fallback = BuildAudienceNameFromSignals(requiredLabels, tags, rootLogic);
        return string.IsNullOrWhiteSpace(fallback) ? "Segmented audience" : fallback;
    }

    private static bool IsWeakAudienceName(
        string candidate,
        IReadOnlyCollection<string> requiredLabels,
        IReadOnlyCollection<string> tags)
    {
        if (string.IsNullOrWhiteSpace(candidate))
            return true;

        if (GenericAudienceNames.Contains(candidate.Trim()))
            return true;

        var wordCount = candidate
            .Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Length;
        if (wordCount > 10)
            return true;

        var hasSignal = requiredLabels.Any(lbl => ContainsIgnoreCase(candidate, lbl))
            || tags.Any(tag => ContainsIgnoreCase(candidate, tag));
        return !hasSignal;
    }

    private static string BuildAudienceNameFromSignals(
        IReadOnlyList<string> requiredLabels,
        IReadOnlyCollection<string> tags,
        string rootLogic = "AND")
    {
        var labels = requiredLabels
            .Select(CleanDescribeText)
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        var tagList = tags
            .Select(CleanDescribeText)
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var isOrFormula = string.Equals(rootLogic, "OR", StringComparison.OrdinalIgnoreCase);

        // OR formula: join all labels with " or " connector for a distinct, informative name
        // e.g. "18-24 OR Less than 10 mins" → "18-24 or Less than 10 mins Audience"
        if (isOrFormula && labels.Count > 1)
        {
            var orParts = labels.Take(3).ToList();
            var composed = string.Join(" or ", orParts);
            composed = $"{composed} Audience";
            return LimitWords(TrimTerminalPunctuation(composed), 10);
        }

        string? behavior = labels.FirstOrDefault(l =>
            !IsLikelyChannelLabel(l) && !IsLikelyLocationLabel(l) && !IsLikelyAgeLabel(l));
        behavior ??= tagList.FirstOrDefault(t =>
            !IsLikelyChannelLabel(t) && !IsLikelyLocationLabel(t) && !IsLikelyAgeLabel(t));

        string? location = tagList.FirstOrDefault(IsLikelyLocationLabel)
            ?? labels.FirstOrDefault(IsLikelyLocationLabel);

        string? channelRaw = tagList.FirstOrDefault(IsLikelyChannelLabel)
            ?? labels.FirstOrDefault(IsLikelyChannelLabel);
        string? channel = string.IsNullOrWhiteSpace(channelRaw)
            ? null
            : NormalizeChannelLabelForName(channelRaw);

        var parts = new List<string>();
        if (!string.IsNullOrWhiteSpace(behavior))
            parts.Add(behavior);
        if (!string.IsNullOrWhiteSpace(location))
            parts.Add(location);
        if (!string.IsNullOrWhiteSpace(channel))
            parts.Add(channel);

        if (parts.Count == 0)
            parts.AddRange(labels.Take(2));

        if (parts.Count == 0)
            return "Segmented audience";

        var composed2 = string.Join(" ", parts);
        composed2 = $"{composed2} Audience";
        return LimitWords(TrimTerminalPunctuation(composed2), 8);
    }

    private static string NormalizeChannelLabelForName(string label)
    {
        var clean = CleanDescribeText(label);
        return ChannelNameAliases.TryGetValue(clean, out var mapped) ? mapped : clean;
    }

    private static bool IsLikelyChannelLabel(string label)
        => ChannelNameAliases.ContainsKey(CleanDescribeText(label));

    private static bool IsLikelyLocationLabel(string label)
    {
        var clean = CleanDescribeText(label).ToLowerInvariant();
        return clean.Contains("location") || clean.Contains("country") ||
               clean.Contains("region") || clean.Contains("city") ||
               clean.Contains("england") || clean.Contains("scotland") ||
               clean.Contains("wales") || clean.Contains("ireland") ||
               clean.Contains("london") || clean.Contains("north") ||
               clean.Contains("south") || clean.Contains("east") ||
               clean.Contains("west") || clean.Contains("uk") ||
               clean.Contains("midland");
    }

    private static bool IsLikelyAgeLabel(string label)
        => AgeLabelRegex.IsMatch(CleanDescribeText(label));

    private static string TrimTerminalPunctuation(string value)
        => value.Trim().TrimEnd('.', ',', ';', ':', '-', '_');

    private static string LimitWords(string value, int maxWords)
    {
        if (string.IsNullOrWhiteSpace(value) || maxWords <= 0)
            return value;

        var words = value
            .Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (words.Length <= maxWords)
            return value;

        return string.Join(' ', words.Take(maxWords));
    }

    private static bool ContainsAny(string source, params string[] values)
    {
        if (string.IsNullOrWhiteSpace(source) || values.Length == 0)
            return false;

        return values.Any(v => !string.IsNullOrWhiteSpace(v)
            && source.Contains(v, StringComparison.OrdinalIgnoreCase));
    }

    private static bool ContainsIgnoreCase(string? source, string value)
        => !string.IsNullOrWhiteSpace(source)
        && !string.IsNullOrWhiteSpace(value)
        && source.Contains(value, StringComparison.OrdinalIgnoreCase);



    // ── Templates disponibles pour la recommandation IA ──────────────────────
    private static readonly HashSet<string> TemplateRecommendationIds = new(StringComparer.OrdinalIgnoreCase)
    {
        "blank",
        "newsletter",
        "promo",
        "welcome-email",
        "order-confirmation",
        "shipping",
        "abandoned-cart",
        "event-invitation",
        "reengagement",
        "survey",
        "flash-sale",
        "product-launch",
        "referral",
        "webinar",
        "loyalty"
    };

    // ── POST /api/ai/recommend-template ──────────────────────────────────────
    // Sélecteur de modèle d'email assisté par IA.
    // Reçoit l'historique de conversation (user / assistant) et retourne
    // soit des questions de clarification, soit un template recommandé.
    [HttpPost("recommend-template")]
    public async Task<IActionResult> RecommendTemplate(
        [FromBody] TemplateRecommendRequest req)
    {
        if (req.Messages == null || req.Messages.Count == 0)
            return BadRequest(new { error = "Messages requis." });

        // ── Construction du prompt de conversation ────────────────────────
        // _llm.CompleteAsync prend (systemPrompt, userMessage).
        // On encode tout l'historique dans userMessage.
        var historyLines = req.Messages.Select(m =>
            $"{(string.Equals(m.Role, "user", StringComparison.OrdinalIgnoreCase) ? "UTILISATEUR" : "ASSISTANT")}: {m.Content}");

        var conversationBlock = string.Join("\n\n", historyLines);

        const string SystemPrompt = """
            Tu es un conseiller expert en email marketing.
            Tu aides l'utilisateur à choisir le meilleur modèle d'email parmi la liste ci-dessous.

            MODÈLES DISPONIBLES:
            - blank            : Page blanche, l'utilisateur crée tout de zéro
            - newsletter       : Newsletter éditoriale, articles, conseils, envoi régulier (mensuel/hebdo)
            - promo            : Email promotionnel, hero + offre + CTA, pousser une vente classique
            - welcome-email    : Email de bienvenue/onboarding, nouveaux inscrits, prochaines étapes
            - order-confirmation : Confirmation commande, récapitulatif achat, transactionnel
            - shipping         : Notification expédition/livraison, suivi de colis
            - abandoned-cart   : Relance panier abandonné, e-commerce, retour à la commande
            - event-invitation : Invitation événement physique, date/lieu/RSVP
            - reengagement     : Réengagement contacts inactifs depuis 30/60/90 jours
            - survey           : Sondage/Feedback, avis client post-achat ou post-service
            - flash-sale       : Vente flash TRÈS urgente, 24h-48h, compte à rebours, -30% à -70%
            - product-launch   : Lancement nouveau produit/service, présentation features, premier achat
            - referral         : Programme parrainage, 3 étapes, récompense parrain + filleul
            - webinar          : Webinaire ou événement en ligne, inscription, speaker, agenda
            - loyalty          : Programme fidélité, points, paliers VIP, récompenses clients

            RÈGLES STRICTES:
            1. Si le dernier message utilisateur ne donne pas assez d'infos, pose 1 ou 2 questions courtes.
            2. Dès que tu peux décider, recommande UN seul template. Ne recommande jamais plusieurs.
            3. Réponds TOUJOURS en JSON valide avec exactement ces 2 champs:
               - "message" : string — ta réponse en français, naturelle et professionnelle
               - "templateId" : string ou null — l'ID exact du template recommandé (null si pas encore décidé)
            4. Dans "message", n'écris JAMAIS l'ID brut du template. Écris son nom lisible.
            5. Sois concis. Maximum 3 phrases par réponse.
            6. Si la description est claire dès le premier message, recommande directement sans poser de questions.
            """;

        var userMessage =
            $"Voici l'historique de notre conversation:\n\n{conversationBlock}\n\n" +
            "Réponds en JSON valide avec les champs \"message\" (string) et \"templateId\" (string ou null).";

        try
        {
            var raw = await _llm.CompleteAsync(SystemPrompt, userMessage);

            // ── Parse JSON retourné par le LLM ────────────────────────────
            // Certains modèles entourent parfois le JSON avec ```json ... ```;
            // on extrait donc l'objet JSON avant de parser.
            using var doc = JsonDocument.Parse(ExtractFirstJsonObject(raw));
            var root = doc.RootElement;

            var message = root.TryGetProperty("message", out var msgEl)
                ? msgEl.GetString() ?? ""
                : "J'ai besoin d'une précision pour choisir le meilleur modèle.";

            string? templateId = null;
            if (root.TryGetProperty("templateId", out var tidEl)
                && tidEl.ValueKind == JsonValueKind.String)
            {
                var tid = tidEl.GetString();
                if (!string.IsNullOrWhiteSpace(tid) && TemplateRecommendationIds.Contains(tid.Trim()))
                    templateId = tid.Trim();
            }

            return Ok(new TemplateRecommendResponse
            {
                Status = templateId != null ? "RECOMMENDED" : "ASKING",
                Message = message,
                RecommendedTemplateId = templateId,
            });
        }
        catch (JsonException)
        {
            // Le LLM a retourné du texte non-JSON → message d'erreur clair
            return Ok(new TemplateRecommendResponse
            {
                Status = "ASKING",
                Message = "Désolé, une erreur s'est produite. Pouvez-vous reformuler votre besoin ?",
            });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { error = ex.Message });
        }
    }

    // ── POST /api/ai/generate-email-content ──────────────────────────────────
    // Génère le contenu textuel de tous les blocs d'un email à partir d'un brief.
    // Retourne status "READY" (contenu généré) ou "CLARIFYING" (question de l'IA).
    [HttpPost("generate-email-content")]
    public async Task<IActionResult> GenerateEmailContent(
        [FromBody] GenerateEmailContentRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Brief?.Title))
            return BadRequest(new { error = "Campaign title is required." });

        if (string.IsNullOrWhiteSpace(req.Brief.Description))
            return BadRequest(new { error = "Campaign description is required." });

        try
        {
            const string SystemPrompt = """
                You are an expert professional email marketing copywriter.
                You receive a campaign brief and the list of blocks from the selected email template.
                Generate professional content, adapted to the requested tone, for each block.
                The target audience is automatically provided by the campaign. Use it to adapt arguments, personalization level, and CTAs.
                The user does not provide a manual CTA: you must propose the most relevant CTA, button texts, and calls to action yourself.

                BLOCK TYPES AND THEIR FIELDS:
                - header → logoText (brand name ≤30 chars), tagline (hook ≤60 chars)
                - image → alt (descriptive alt text ≤100 chars)
                - text → html (<p>, <strong>, <em> ONLY — never <div> or inline CSS)
                - button → text (short actionable label ≤30 chars)
                - hero → eyebrow (UPPERCASE surtitre ≤30 chars), title (≤80 chars), subtitle (≤150 chars), buttonText (≤30 chars)
                - imageText → title (≤60 chars), html (1-2 <p> paragraphs), buttonText (≤30 chars)
                - productGrid → heading (≤60 chars), products with title, originalPrice, salePrice, badgeText, buttonText
                - columns → for each column: title (≤50 chars), text (2-3 sentences), buttonText (≤25 chars)
                - footer → legalText (short legal notice, 1 sentence), address (coherent address)
                - social → title (≤40 chars), links with short label per network
                - menu → items with short label (≤18 chars)
                - video → title (≤60 chars), caption (≤100 chars)
                - countdown → caption (urgency message e.g. "Offer expires in")
                - testimonial → quote (credible fictional testimonial, 2-3 sentences), author (First L.), role (fictional job title)
                - html → simple email-safe html (<table>, <tr>, <td>, <p>, <strong>, <em>, <br> only)

                MANDATORY FIELD RULES:
                1. text block → html MUST contain at least 2 <p> paragraphs. Empty = critical error.
                2. hero block → subtitle MUST be a value proposition sentence. Empty = critical error.
                3. imageText block → html MUST contain at least 1 <p>. Empty = critical error.
                4. footer block → legalText MUST be a legal/unsubscribe sentence. Empty = critical error.
                5. header block → logoText MUST come from campaign title or brand name. Never generic.

                STRICT RULES:
                1. If the brief is genuinely too vague, ask ONE single focused question → status "CLARIFYING"
                2. Otherwise, generate all content → status "READY"
                3. HTML for text/imageText blocks: only <p>, <strong>, <em>, <br>. For html block, <table>, <tr>, <td> are also allowed.
                4. Propose subjectSuggestion (≤60 chars) and preheaderSuggestion (≤100 chars)
                5. Propose ctaSuggestions: an array of exactly 3 short, actionable CTA options relevant to the campaign (e.g. ["Shop Now", "Discover the Collection", "Get 50% Off"])
                6. Respond ONLY in valid JSON. No text before or after.
                7. Use the EXACT block id in "blockId"
                8. No markdown code fences in response.
                9. Generate content for EVERY block, never skip one.
                10. Always generate content in the SAME language as the campaign brief description. If the description is in French, write all content in French. Never mix languages.
                11. Preserve ALL personalization variables exactly as written. Examples: {{prenom}}, {{nom}}, {{ville}}, {{entreprise}}. These are template variables — never replace them with real words. You MAY use them in your generated content. Example for a text block: <p>Bonjour {{prenom}}, nous avons sélectionné pour vous...</p>

                JSON FORMAT:
                {
                  "status": "READY",
                  "message": "",
                  "subjectSuggestion": "...",
                  "preheaderSuggestion": "...",
                  "ctaSuggestions": ["...", "...", "..."],
                  "blocks": [
                    {"blockId": "id_exact", "type": "header", "logoText": "...", "tagline": "..."},
                    {"blockId": "id_exact", "type": "image", "alt": "..."},
                    {"blockId": "id_exact", "type": "text", "html": "<p>...</p>"},
                    {"blockId": "id_exact", "type": "button", "text": "..."},
                    {"blockId": "id_exact", "type": "hero", "eyebrow": "...", "title": "...", "subtitle": "...", "buttonText": "..."},
                    {"blockId": "id_exact", "type": "imageText", "title": "...", "html": "<p>...</p>", "buttonText": "..."},
                    {"blockId": "id_exact", "type": "productGrid", "heading": "...", "products": [{"id": "product_id", "title": "...", "originalPrice": "...", "salePrice": "...", "badgeText": "...", "buttonText": "..."}]},
                    {"blockId": "id_exact", "type": "columns", "columns": [{"id": "col_id", "title": "...", "text": "...", "buttonText": "..."}]},
                    {"blockId": "id_exact", "type": "footer", "legalText": "...", "address": "..."},
                    {"blockId": "id_exact", "type": "social", "title": "...", "links": [{"id": "link_id", "network": "...", "label": "..."}]},
                    {"blockId": "id_exact", "type": "menu", "items": [{"id": "item_id", "label": "..."}]},
                    {"blockId": "id_exact", "type": "video", "title": "...", "caption": "..."},
                    {"blockId": "id_exact", "type": "countdown", "caption": "..."},
                    {"blockId": "id_exact", "type": "testimonial", "quote": "...", "author": "...", "role": "..."},
                    {"blockId": "id_exact", "type": "html", "html": "<table role=\"presentation\">...</table>"}
                  ]
                }
                """;

            var briefLines = new List<string>
            {
                $"TITRE : {req.Brief.Title}",
                $"DESCRIPTION / OBJECTIF : {req.Brief.Description}",
                $"TON : {req.Brief.Tone}",
            };

            if (!string.IsNullOrWhiteSpace(req.Brief.BrandName))
                briefLines.Add($"BRAND NAME: {req.Brief.BrandName}");

            var audienceSection = await BuildEmailAudienceContextSectionAsync(req.Audience);
            var blocksJson = JsonSerializer.Serialize(req.Blocks, JsonOpts);

            var historySection = "";
            if (req.History.Count > 0)
            {
                var lines = req.History.Select(h =>
                    $"{(h.Role == "user" ? "UTILISATEUR" : "ASSISTANT")}: {h.Content}");
                historySection = $"\n\nHISTORIQUE DE CONVERSATION :\n{string.Join("\n\n", lines)}";
            }

            var userMessage = $"""
                BRIEF DE CAMPAGNE :
                {string.Join("\n", briefLines)}

                {audienceSection}

                BLOCS DU TEMPLATE À RÉDIGER :
                {blocksJson}{historySection}

                Génère le contenu JSON maintenant.
                """;

            var raw = await _llm.CompleteAsync(SystemPrompt, userMessage);
            var cleaned = ExtractFirstJsonObject(raw);

            using var doc = JsonDocument.Parse(cleaned);
            var root = doc.RootElement;

            var status = root.TryGetProperty("status", out var sEl) ? sEl.GetString() ?? "READY" : "READY";
            var message = root.TryGetProperty("message", out var mEl) ? mEl.GetString() ?? "" : "";
            var subject = root.TryGetProperty("subjectSuggestion", out var subEl) ? subEl.GetString() : null;
            var preheader = root.TryGetProperty("preheaderSuggestion", out var preEl) ? preEl.GetString() : null;

            // Parse CTA suggestions
            var ctaSuggestions = new List<string>();
            if (root.TryGetProperty("ctaSuggestions", out var ctaEl))
            {
                foreach (var cta in ctaEl.EnumerateArray())
                {
                    var s = cta.GetString();
                    if (!string.IsNullOrWhiteSpace(s))
                        ctaSuggestions.Add(s.Trim());
                }
            }

            var proposals = new List<BlockContentProposal>();
            if (root.TryGetProperty("blocks", out var blocksEl))
            {
                foreach (var b in blocksEl.EnumerateArray())
                {
                    var p = new BlockContentProposal
                    {
                        BlockId = b.TryGetProperty("blockId", out var bid) ? bid.GetString() ?? "" : "",
                        Type = b.TryGetProperty("type", out var bt) ? bt.GetString() ?? "" : "",
                        Alt = b.TryGetProperty("alt", out var alt) ? alt.GetString() : null,
                        ImageAlt = b.TryGetProperty("imageAlt", out var imgAlt) ? imgAlt.GetString() : null,
                        LogoText = b.TryGetProperty("logoText", out var lt) ? lt.GetString() : null,
                        Tagline = b.TryGetProperty("tagline", out var tg) ? tg.GetString() : null,
                        Html = b.TryGetProperty("html", out var ht) ? ht.GetString() : null,
                        Text = b.TryGetProperty("text", out var tx) ? tx.GetString() : null,
                        Eyebrow = b.TryGetProperty("eyebrow", out var ew) ? ew.GetString() : null,
                        Title = b.TryGetProperty("title", out var ti) ? ti.GetString() : null,
                        Subtitle = b.TryGetProperty("subtitle", out var su) ? su.GetString() : null,
                        ButtonText = b.TryGetProperty("buttonText", out var btn) ? btn.GetString() : null,
                        Heading = b.TryGetProperty("heading", out var hd) ? hd.GetString() : null,
                        LegalText = b.TryGetProperty("legalText", out var leg) ? leg.GetString() : null,
                        Address = b.TryGetProperty("address", out var addr) ? addr.GetString() : null,
                        Caption = b.TryGetProperty("caption", out var cap) ? cap.GetString() : null,
                        Quote = b.TryGetProperty("quote", out var qt) ? qt.GetString() : null,
                        Author = b.TryGetProperty("author", out var au) ? au.GetString() : null,
                        Role = b.TryGetProperty("role", out var rl) ? rl.GetString() : null,
                    };

                    if (b.TryGetProperty("columns", out var colsEl))
                    {
                        p.Columns = colsEl.EnumerateArray().Select(c => new EmailColumnData
                        {
                            Id = c.TryGetProperty("id", out var cid) ? cid.GetString() ?? "" : "",
                            Title = c.TryGetProperty("title", out var ct) ? ct.GetString() : null,
                            Text = c.TryGetProperty("text", out var ctx) ? ctx.GetString() : null,
                            ButtonText = c.TryGetProperty("buttonText", out var cbt) ? cbt.GetString() : null,
                        }).ToList();
                    }

                    if (b.TryGetProperty("products", out var productsEl))
                    {
                        p.Products = productsEl.EnumerateArray().Select(product => new EmailProductData
                        {
                            Id = product.TryGetProperty("id", out var pid) ? pid.GetString() ?? "" : "",
                            Title = product.TryGetProperty("title", out var pt) ? pt.GetString() : null,
                            OriginalPrice = product.TryGetProperty("originalPrice", out var op) ? op.GetString() : null,
                            SalePrice = product.TryGetProperty("salePrice", out var sp) ? sp.GetString() : null,
                            BadgeText = product.TryGetProperty("badgeText", out var badge) ? badge.GetString() : null,
                            ButtonText = product.TryGetProperty("buttonText", out var pbt) ? pbt.GetString() : null,
                        }).ToList();
                    }

                    if (b.TryGetProperty("items", out var itemsEl))
                    {
                        p.Items = itemsEl.EnumerateArray().Select(item => new EmailMenuItemData
                        {
                            Id = item.TryGetProperty("id", out var iid) ? iid.GetString() ?? "" : "",
                            Label = item.TryGetProperty("label", out var label) ? label.GetString() : null,
                        }).ToList();
                    }

                    if (b.TryGetProperty("links", out var linksEl))
                    {
                        p.Links = linksEl.EnumerateArray().Select(link => new EmailSocialLinkData
                        {
                            Id = link.TryGetProperty("id", out var lid) ? lid.GetString() ?? "" : "",
                            Network = link.TryGetProperty("network", out var network) ? network.GetString() : null,
                            Label = link.TryGetProperty("label", out var label) ? label.GetString() : null,
                        }).ToList();
                    }

                    proposals.Add(p);
                }
            }

            var updatedHistory = new List<ConversationTurn>(req.History);
            if (!string.IsNullOrWhiteSpace(message))
                updatedHistory.Add(new ConversationTurn { Role = "assistant", Content = message });

            return Ok(new GenerateEmailContentResponse
            {
                Status = status,
                Message = message,
                SubjectSuggestion = subject,
                PreheaderSuggestion = preheader,
                CtaSuggestions = ctaSuggestions,
                Blocks = proposals,
                History = updatedHistory.Count > 0 ? updatedHistory : null,
            });
        }
        catch (JsonException)
        {
            return Ok(new GenerateEmailContentResponse
            {
                Status = "CLARIFYING",
                Message = "I couldn't generate the content. Could you clarify your campaign objective a bit more?",
            });
        }
        catch (Exception ex)
        {
            var safe = ex.Message.Length > 250 ? ex.Message[..250] + "…" : ex.Message;
            return StatusCode(500, new { error = $"Erreur IA : {safe}" });
        }
    }

    private async Task<string> BuildEmailAudienceContextSectionAsync(EmailAudienceContext? audience)
    {
        if (audience is null)
            return "AUDIENCE CIBLE : aucune audience transmise.";

        var lines = new List<string>();

        var source = string.Equals(audience.Source, "saved", StringComparison.OrdinalIgnoreCase)
            ? "audience sauvegardée"
            : "audience courante";
        lines.Add($"SOURCE : {source}");

        if (audience.AudienceId.HasValue)
            lines.Add($"ID AUDIENCE : {audience.AudienceId.Value}");
        if (!string.IsNullOrWhiteSpace(audience.Name))
            lines.Add($"NOM : {audience.Name}");
        if (!string.IsNullOrWhiteSpace(audience.Mode))
            lines.Add($"MODE : {audience.Mode}");
        if (audience.Count.HasValue)
        {
            var optIn = audience.FilterByOptIn ? " après filtre opt-in email" : "";
            lines.Add($"TAILLE ESTIMÉE : {audience.Count.Value} contacts{optIn}");
        }
        if (!string.IsNullOrWhiteSpace(audience.Description))
            lines.Add($"DESCRIPTION : {audience.Description}");
        if (audience.Tags is { Count: > 0 })
            lines.Add($"TAGS : {string.Join(", ", audience.Tags.Where(tag => !string.IsNullOrWhiteSpace(tag)))}");
        if (!string.IsNullOrWhiteSpace(audience.Summary))
            lines.Add($"RÉSUMÉ FRONTEND : {audience.Summary}");

        if (audience.Rules is not null)
        {
            try
            {
                var usedCodes = ExtractNodeCodes(audience.Rules);
                var segmentMetaByCode = await BuildDescribeSegmentLookupAsync(usedCodes);
                var labelByCode = segmentMetaByCode.ToDictionary(kv => kv.Key, kv => kv.Value.Label);
                var ruleExpression = BuildRuleExpression(audience.Rules, labelByCode);

                if (!string.IsNullOrWhiteSpace(ruleExpression))
                    lines.Add($"RÈGLE : {ruleExpression}");

                if (segmentMetaByCode.Count > 0)
                {
                    var narrative = BuildNarrativeSentence(audience.Rules, labelByCode, segmentMetaByCode);
                    if (!string.IsNullOrWhiteSpace(narrative))
                        lines.Add($"DESCRIPTION DES RÈGLES : {narrative}");
                }
            }
            catch
            {
                lines.Add($"RÈGLE JSON : {JsonSerializer.Serialize(audience.Rules, JsonOpts)}");
            }
        }

        return $"AUDIENCE CIBLE (automatique depuis la campagne) :\n{string.Join("\n", lines)}";
    }

    private static string ExtractFirstJsonObject(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return "{}";

        var value = raw.Trim();
        if (value.StartsWith("```", StringComparison.Ordinal))
        {
            var firstLineEnd = value.IndexOf('\n');
            var lastFence = value.LastIndexOf("```", StringComparison.Ordinal);
            if (firstLineEnd >= 0 && lastFence > firstLineEnd)
                value = value[(firstLineEnd + 1)..lastFence].Trim();
        }

        if (value.StartsWith("{", StringComparison.Ordinal) && value.EndsWith("}", StringComparison.Ordinal))
            return value;

        var start = value.IndexOf('{');
        var end = value.LastIndexOf('}');
        if (start >= 0 && end > start)
            return value[start..(end + 1)];

        return value;
    }

}
