using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using CrmMarketing.Application.Interfaces;
using Microsoft.Extensions.Configuration;

namespace CrmMarketing.Infrastructure.Services
{
    public class BrevoEmailProvider : IEmailProvider
    {
        private readonly HttpClient _httpClient;
        private readonly string _apiKey;

        private const string BrevoUrl = "https://api.brevo.com/v3/smtp/email";

        public BrevoEmailProvider(HttpClient httpClient, IConfiguration configuration)
        {
            _httpClient = httpClient;
            _apiKey = configuration["Brevo:ApiKey"]
                ?? throw new InvalidOperationException("Brevo:ApiKey manquant dans la configuration.");
        }

        public async Task<EmailSendResult> SendAsync(
            string toEmail,
            string toName,
            string subject,
            string fromName,
            string fromEmail,
            string htmlContent)
        {
            try
            {
                var payload = new
                {
                    sender = new { name = fromName, email = fromEmail },
                    to = new[] { new { email = toEmail, name = toName } },
                    subject,
                    htmlContent
                };

                var json = JsonSerializer.Serialize(payload);

                var request = new HttpRequestMessage(HttpMethod.Post, BrevoUrl);
                request.Headers.Add("api-key", _apiKey);
                request.Content = new StringContent(json, Encoding.UTF8, "application/json");

                var response = await _httpClient.SendAsync(request);

                if (response.IsSuccessStatusCode)
                    return new EmailSendResult { Success = true };

                var error = await response.Content.ReadAsStringAsync();
                return new EmailSendResult { Success = false, ErrorMessage = error };
            }
            catch (Exception ex)
            {
                return new EmailSendResult { Success = false, ErrorMessage = ex.Message };
            }
        }
    }
}