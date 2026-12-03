using System.Collections.Generic;

namespace CrmMarketing.Application.DTOs
{
    /// <summary>
    /// Représente une règle de sélection.
    /// Type = "group"         → groupe AND/OR/EXCLUDE
    /// Type = "leaf"          → nœud LEAF fixe (NodeCode requis)
    /// Type = "popup"         → condition dynamique issue d'une popup (nouveau)
    /// Type = "savedSelection"→ audience sauvegardée
    /// </summary>
    public class SelectionRuleDto
    {
        // "group" | "leaf" | "popup" | "savedSelection"
        public string Type { get; set; } = "group";

        // Pour Type = "group"
        public string? Logic { get; set; }
        public List<SelectionRuleDto>? Rules { get; set; }

        // Pour Type = "leaf"
        public int? NodeCode { get; set; }

        // Pour Type = "savedSelection"
        public int? AudienceId { get; set; }
        public string? Mode { get; set; }

        // ── Pour Type = "popup" (condition dynamique) ─────────────────────────
        // Ces champs sont remplis par le frontend après que l'user a rempli la popup.
        // L'évaluateur construit la requête SQL directement depuis ces valeurs,
        // sans chercher dans SegmentNodeRuleConditions.

        // Quelle table SQL : "Transactions", "Visits", "Contacts", "Surveys"
        public string? PopupEntityName { get; set; }

        // Quelle colonne : "TotalSpend", "VisitCount12Months", "Age", etc.
        public string? PopupFieldName { get; set; }

        // Type de calcul : "AGGREGATE_SUM", "AGGREGATE_COUNT", "AGGREGATE_MAX", "DERIVED"
        public string? PopupCalculationType { get; set; }

        // Opérateur : "GT", "LT", "GTE", "LTE", "BETWEEN", "EQ"
        public string? PopupOperator { get; set; }

        // Valeur principale (pour GT, LT, GTE, LTE, EQ)
        public decimal? PopupValue { get; set; }

        // Valeur max (uniquement pour BETWEEN)
        public decimal? PopupValueMax { get; set; }

        // Période en jours (optionnel) : 7, 30, 90, 365, null = tout
        public int? PopupPeriodDays { get; set; }

        // Label lisible pour l'affichage dans le QueryBuilder
        public string? PopupLabel { get; set; }

        // Unité d'affichage : "years", "visits", "minutes", "£", etc.
        // Rempli par le frontend depuis les métadonnées du nœud POPUP.
        // Utilisé par le backend pour construire des descriptions lisibles.
        public string? PopupUnit { get; set; }
    }
}