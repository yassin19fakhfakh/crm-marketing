using System.Collections.Generic;

namespace CrmMarketing.Application.DTOs
{
    /// <summary>
    /// Représente un nœud de l'arbre de segmentation pour l'API.
    /// Les champs Popup* sont remplis uniquement quand IsPopupEnabled = true.
    /// Dans ce cas le frontend affiche une popup de saisie au lieu des enfants.
    /// </summary>
    public class SegmentNodeDto
    {
        public int NodeCode { get; set; }
        public int? ParentNodeCode { get; set; }
        public string Label { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string NodeType { get; set; } = "GROUP"; // "GROUP", "LEAF", "POPUP"
        public int SortOrder { get; set; }
        public List<SegmentNodeDto> Children { get; set; } = new();

        // ── Champs POPUP (null si nœud normal) ───────────────────────────────
        public bool IsPopupEnabled { get; set; } = false;
        public string? PopupEntityName { get; set; }
        public string? PopupFieldName { get; set; }
        public string? PopupCalculationType { get; set; }
        public string? PopupValueType { get; set; }   // "number", "date", "daterange"
        public string? PopupUnit { get; set; }         // "£", "visits", "minutes", "years", "days"
        public string? PopupOperators { get; set; }    // JSON: ["GT","LT","BETWEEN","GTE","LTE"]
    }
}
