using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Configuration;

namespace CrmMarketing.Infrastructure.Services;

public class GeminiLlmService
{
    private readonly HttpClient _http;
    private readonly string _apiKey;

    private const string Model = "gemini-2.0-flash";

    public GeminiLlmService(HttpClient http, IConfiguration config)
    {
        _http = http;
        _apiKey = config["Gemini:ApiKey"] ?? "";
        _http.BaseAddress = new Uri("https://generativelanguage.googleapis.com");
        _http.Timeout = TimeSpan.FromSeconds(60);
    }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(_apiKey);

    public async Task<string?> CompleteAsync(string systemPrompt, string userMessage, int maxTokens = 1000)
    {
        if (!IsConfigured) return null;

        var body = new
        {
            system_instruction = new
            {
                parts = new[] { new { text = systemPrompt } }
            },
            contents = new[]
            {
                new
                {
                    role = "user",
                    parts = new[] { new { text = userMessage } }
                }
            },
            generationConfig = new
            {
                response_mime_type = "application/json",
                temperature = 0.0,
                maxOutputTokens = maxTokens
            }
        };

        var url = $"/v1beta/models/{Model}:generateContent?key={_apiKey}";
        var request = new HttpRequestMessage(HttpMethod.Post, url);
        request.Content = JsonContent.Create(body);

        HttpResponseMessage response;
        try
        {
            response = await _http.SendAsync(request);
        }
        catch
        {
            return null;
        }

        if (!response.IsSuccessStatusCode)
            return null;

        var raw = await response.Content.ReadAsStringAsync();

        try
        {
            using var doc = JsonDocument.Parse(raw);
            return doc.RootElement
                .GetProperty("candidates")[0]
                .GetProperty("content")
                .GetProperty("parts")[0]
                .GetProperty("text")
                .GetString();
        }
        catch
        {
            return null;
        }
    }
}