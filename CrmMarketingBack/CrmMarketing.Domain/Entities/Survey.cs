using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Domain.Entities
{
    /// <summary>
    /// Représente la participation d'un contact à un sondage
    /// Utilisé pour les filtres : Survey Participation, Survey Recency, Survey Frequency
    /// </summary>
    public class Survey
    {
        public int SurveyId { get; set; }
        public int ContactId { get; set; }

        // "Completed" / "Started" / "NotParticipated"
        public string Status { get; set; } = string.Empty;

        public DateTime SurveyDateTime { get; set; }

        // Navigation
        public Contact Contact { get; set; } = null!;
    }
}