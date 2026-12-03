using CrmMarketing.Application.DTOs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Application.Interfaces
{
    public interface IAudienceEvaluator
    {
        /// <summary>
        /// Retourne le nombre de contacts qui matchent les règles
        /// </summary>
        Task<int> EstimateAsync(SelectionRuleDto rules);

        /// <summary>
        /// Retourne la liste des ContactIds qui matchent les règles
        /// </summary>
        Task<List<int>> GetContactIdsAsync(SelectionRuleDto rules);
    }
}
