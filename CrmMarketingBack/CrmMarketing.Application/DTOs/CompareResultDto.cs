using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Application.DTOs
{
    // ═════════════════════════════════════════════════════════════════════════
    // COMPARE RESULT DTO — Résultat de GET /api/audience/{id}/compare
    // ═════════════════════════════════════════════════════════════════════════
    public class CompareResultDto
    {
        public int AudienceId { get; set; }
        public string AudienceName { get; set; } = string.Empty;
        public DateTime? SnapshotDate { get; set; }

        // Snapshot (figé)
        public int SnapshotCount { get; set; }
        public List<int> SnapshotContactIds { get; set; } = new();

        // Dynamic (actuel)
        public int DynamicCount { get; set; }
        public List<int> DynamicContactIds { get; set; } = new();

        // Comparaison
        public int UnchangedCount { get; set; }
        public int AddedCount { get; set; }
        public int RemovedCount { get; set; }
        public List<int> AddedContactIds { get; set; } = new();
        public List<int> RemovedContactIds { get; set; } = new();
    }
}
