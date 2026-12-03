using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Domain.Entities
{
    public class Transaction
    {
        public int TransactionId { get; set; }
        public int ContactId { get; set; }
        public DateTime TransactionDateTime { get; set; }
        public decimal TotalCost { get; set; }
        public int? ProductId { get; set; }

        // ✅ NOUVEAU — distingue Gift Card vs Transaction normale
        // true  = achat d'une Gift Card
        // false = transaction normale (défaut)
        public bool IsGiftCard { get; set; } = false;

        // Navigation
        public Contact Contact { get; set; } = null!;
        public Product? Product { get; set; }
    }
}