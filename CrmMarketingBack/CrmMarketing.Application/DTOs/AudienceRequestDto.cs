using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Application.DTOs
{
    /// <summary>
    /// Request body pour estimate, preview et ids
    /// </summary>
    public class AudienceEstimateRequestDto
    {
        public SelectionRuleDto Rules { get; set; } = new();
    }

    public class AudiencePreviewRequestDto
    {
        public SelectionRuleDto Rules { get; set; } = new();
    }

    public class AudienceIdsRequestDto
    {
        public SelectionRuleDto Rules { get; set; } = new();
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 500;
    }
}
