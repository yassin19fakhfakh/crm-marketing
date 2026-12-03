using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Application.DTOs
{
    // ═════════════════════════════════════════════════════════════════════════
    // FREEZE SNAPSHOT RESULT DTO — Résultat de POST /api/audience/{id}/freeze-snapshot
    // ═════════════════════════════════════════════════════════════════════════
    public class FreezeSnapshotResultDto
    {
        public string Message { get; set; } = string.Empty;
        public int AudienceId { get; set; }
        public string AudienceName { get; set; } = string.Empty;
        public DateTime? OldSnapshotDate { get; set; }
        public DateTime? NewSnapshotDate { get; set; }
        public int OldContactCount { get; set; }
        public int NewContactCount { get; set; }
        public int Difference { get; set; }
    }
}
