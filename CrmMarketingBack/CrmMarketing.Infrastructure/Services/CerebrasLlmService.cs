using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Configuration;

namespace CrmMarketing.Infrastructure.Services;

public class CerebrasLlmService
{
    private readonly HttpClient _http;
    private readonly string _apiKey;

    private const string Model = "llama-3.3-70b";

    public CerebrasLlmService(HttpClient http, IConfiguration config)
    {
        _http = http;
        _apiKey = config["Cerebras:ApiKey"] ?? "";
        _http.BaseAddress = new Uri("https://api.cerebras.ai");
        _http.Timeout = TimeSpan.FromSeconds(45);
    }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(_apiKey);

    public async Task<string?> CompleteAsync(string systemPrompt, string userMessage, int maxTokens = 1000)
    {
        if (!IsConfigured) return null;

        var body = new
        {
            model = Model,
            messages = new[]
            {
                new { role = "system", content = systemPrompt },
                new { role = "user",   content = userMessage  }
            },
            response_format = new { type = "json_object" },
            temperature = 0.0,
            max_tokens = maxTokens
        };

        var request = new HttpRequestMessage(HttpMethod.Post, "/v1/chat/completions");
        request.Headers.Add("Authorization", $"Bearer {_apiKey}");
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
                .GetProperty("choices")[0]
                .GetProperty("message")
                .GetProperty("content")
                .GetString();
        }
        catch
        {
            return null;
        }
    }
}