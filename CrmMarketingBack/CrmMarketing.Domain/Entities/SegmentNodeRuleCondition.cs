using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Domain.Entities
{
    /// <summary>
    /// Une condition d'un nœud LEAF.
    /// Un nœud peut avoir PLUSIEURS conditions (ex: Emailable = email exists AND opt-in = true)
    /// </summary>
    public class SegmentNodeRuleCondition
    {
        public int ConditionId { get; set; }
        public int NodeCode { get; set; }

        // AND = toutes les conditions doivent matcher
        // OR  = au moins une condition doit matcher
        public string GroupLogic { get; set; } = "AND";

        // Quelle table SQL interroger
        // "Contacts" / "Consents" / "Visits" / "Transactions" / "Bookings"
        public string EntityName { get; set; } = string.Empty;

        // Quel champ (réel ou calculé) 
        public string FieldName { get; set; } = string.Empty;

        // Comment calculer ce champ :
        // FIELD          → colonne réelle (ex: Gender, City)
        // DERIVED        → calculé (ex: Age depuis BirthDate)
        // AGGREGATE_SUM  → SUM (ex: TotalSpend)
        // AGGREGATE_COUNT→ COUNT (ex: VisitCount12Months)
        // AGGREGATE_MAX  → MAX avec DATEDIFF (ex: DaysSinceLastVisit)
        public string CalculationType { get; set; } = "FIELD";

        // Opérateur : EQ / NEQ / IN / BETWEEN / GTE / LTE / IS_NULL / IS_NOT_NULL
        public string Operator { get; set; } = string.Empty;

        // Valeur JSON : '"Female"' ou '{"min":18,"max":24}' ou 'true'
        public string? ValueJson { get; set; }

        public int SortOrder { get; set; } = 0;

        // Navigation
        public SegmentNode Node { get; set; } = null!;
    }
}