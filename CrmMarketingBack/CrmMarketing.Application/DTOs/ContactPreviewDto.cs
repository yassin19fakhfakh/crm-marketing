using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Application.DTOs
{
    /// <summary>
    /// Contact affiché dans la prévisualisation d'une audience
    /// </summary>
    public class ContactPreviewDto
    {
        public int ContactId { get; set; }
        public string? FirstName { get; set; }
        public string? LastName { get; set; }
        public string? Email { get; set; }
        public string? Mobile { get; set; }
        public string? Gender { get; set; }
        public string? City { get; set; }
        public DateTime? BirthDate { get; set; }
    }
}