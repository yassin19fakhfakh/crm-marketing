using System.Collections.Generic;

namespace CrmMarketing.Domain.Entities
{
    public class SegmentNode
    {
        public int NodeCode { get; set; }
        public int? ParentNodeCode { get; set; }
        public string NodeName { get; set; } = string.Empty;
        public string? NodeDescription { get; set; }
        public string NodeKind { get; set; } = "GROUP";
        public int SortOrder { get; set; }
        public bool IsActive { get; set; } = true;

        // ── Champs POPUP ──────────────────────────────────────────────────────
        // Quand IsPopupEnabled = true, ce nœud déclenche une popup de saisie
        // au lieu d'afficher des enfants LEAF fixes.
        // Les enfants LEAF numériques (buckets) ont été supprimés pour ces nœuds.
        public bool IsPopupEnabled { get; set; } = false;

        // Quelle table SQL interroger : "Transactions", "Visits", "Contacts", "Surveys"
        public string? PopupEntityName { get; set; }

        // Quelle colonne : "TotalSpend", "VisitCount12Months", "Age", etc.
        public string? PopupFieldName { get; set; }

        // Type de calcul : "AGGREGATE_SUM", "AGGREGATE_COUNT", "AGGREGATE_MAX", "DERIVED"
        public string? PopupCalculationType { get; set; }

        // Type de saisie UI : "number", "date", "daterange"
        public string? PopupValueType { get; set; }

        // Unité affichée à l'utilisateur : "£", "visits", "minutes", "years", "days"
        public string? PopupUnit { get; set; }

        // Opérateurs valides en JSON : ["GT","LT","BETWEEN","GTE","LTE"]
        public string? PopupOperators { get; set; }

        // ── Champs dynamiques pour le moteur POPUP ────────────────────────────
        // Colonne DB cible pour les requêtes dynamiques :
        // "OpenedAt" pour Open Recency, "ClickedAt" pour Click Recency, "SentAt" pour SMS, etc.
        // Si null → le moteur utilise DeriveDbColumn() comme fallback automatique.
        public string? PopupDbColumn { get; set; }

        // Valeur de filtre DB optionnelle (utilisée notamment pour les SMS) :
        // "Delivered", "NotDelivered", "Unknown" → filtre sur SmsLogs.Status
        // Si null → le moteur utilise DeriveDbFilter() comme fallback automatique.
        public string? PopupDbFilterValue { get; set; }

        // Navigation
        public SegmentNode? Parent { get; set; }
        public ICollection<SegmentNode> Children { get; set; } = new List<SegmentNode>();
        public ICollection<SegmentNodeRuleCondition> Conditions { get; set; } = new List<SegmentNodeRuleCondition>();
    }
}
