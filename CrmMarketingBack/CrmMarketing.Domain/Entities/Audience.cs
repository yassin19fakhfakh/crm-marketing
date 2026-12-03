using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Domain.Entities
{
    public class Audience
    {
        public int AudienceId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string RulesJson { get; set; } = string.Empty;
        public int ContactCount { get; set; }
        public DateTime? SnapshotDate { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        public string? Description { get; set; }
        public string? TagsJson { get; set; }

        // Navigation
        public ICollection<AudienceMember> Members { get; set; } = new List<AudienceMember>();
    }
}
