using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace CrmMarketing.Application.Interfaces
{
    public class EmailSendResult
    {
        public bool Success { get; set; }
        public string? ErrorMessage { get; set; }
    }

    public interface IEmailProvider
    {
        Task<EmailSendResult> SendAsync(
            string toEmail,
            string toName,
            string subject,
            string fromName,
            string fromEmail,
            string htmlContent);
    }
}