using CrmMarketing.Application.DTOs;
using CrmMarketing.Application.Interfaces;
using CrmMarketing.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using System.Text.RegularExpressions;

namespace CrmMarketing.Infrastructure.Services;

public class SegmentTreeService : ISegmentTreeService
{
    private readonly CrmDbContext _db;
    private readonly IMemoryCache _cache;

    private const string CacheKey = "segment_tree_full";
    private static readonly TimeSpan CacheDuration = TimeSpan.FromMinutes(30);

    private static readonly Regex TechnicalRuleSeparatorRegex = new(
        @"\btechnical\s*rule\s*:",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    public SegmentTreeService(CrmDbContext db, IMemoryCache cache)
    {
        _db = db;
        _cache = cache;
    }

    public async Task<List<SegmentNodeDto>> GetFullTreeAsync()
    {
        if (_cache.TryGetValue(CacheKey, out List<SegmentNodeDto>? cached) && cached is not null)
            return cached;

        var allNodes = await _db.SegmentNodes
            .AsNoTracking()
            .Where(n => n.IsActive)
            .OrderBy(n => n.SortOrder)
            .ToListAsync();

        var lookup = allNodes.ToLookup(n => NormalizeParentCode(n.ParentNodeCode));
        var visited = new HashSet<int>();
        var tree = BuildTree(lookup, null, visited);

        _cache.Set(CacheKey, tree, CacheDuration);
        return tree;
    }

    public void InvalidateCache()
    {
        _cache.Remove(CacheKey);
    }

    private static int? NormalizeParentCode(int? parentCode)
    {
        if (parentCode is null or 0)
            return null;
        return parentCode;
    }

    private List<SegmentNodeDto> BuildTree(
        ILookup<int?, Domain.Entities.SegmentNode> nodeLookup,
        int? parentCode,
        HashSet<int> visited)
    {
        return nodeLookup[parentCode]
            .OrderBy(n => n.SortOrder)
            .Select(n =>
            {
                var nodeType = n.IsPopupEnabled ? "POPUP" : n.NodeKind;

                var dto = new SegmentNodeDto
                {
                    NodeCode = n.NodeCode,
                    ParentNodeCode = n.ParentNodeCode,
                    Label = n.NodeName,
                    Description = SanitizeDescription(n.NodeDescription),
                    NodeType = nodeType,
                    SortOrder = n.SortOrder,
                    IsPopupEnabled = n.IsPopupEnabled,
                    PopupEntityName = n.PopupEntityName,
                    PopupFieldName = n.PopupFieldName,
                    PopupCalculationType = n.PopupCalculationType,
                    PopupValueType = n.PopupValueType,
                    PopupUnit = n.PopupUnit,
                    PopupOperators = n.PopupOperators,
                    Children = visited.Add(n.NodeCode)
                        ? BuildTree(nodeLookup, n.NodeCode, visited)
                        : new List<SegmentNodeDto>()
                };

                return dto;
            })
            .ToList();
    }

    private static string? SanitizeDescription(string? description)
    {
        if (string.IsNullOrWhiteSpace(description))
            return description;

        var cleaned = description
            .Replace("\r", " ")
            .Replace("\n", " ")
            .Trim();

        var markerMatch = TechnicalRuleSeparatorRegex.Match(cleaned);
        if (markerMatch.Success)
            cleaned = cleaned[..markerMatch.Index];

        cleaned = Regex.Replace(cleaned, @"\s{2,}", " ").Trim();
        return string.IsNullOrWhiteSpace(cleaned) ? null : cleaned;
    }
}
