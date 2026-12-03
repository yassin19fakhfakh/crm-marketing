using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Configuration;

namespace CrmMarketing.Infrastructure.Services;

public class OpenRouterLlmService
{
    private readonly HttpClient _http;
    private readonly string _apiKey;

    // Appel 2 — Meilleur raisonnement (200 RPD) — peut être surchargé
    private const string PrimaryModel = "openai/gpt-oss-120b:free";

    // Appel 2 — Fallback stable avec mode thinking (200 RPD)
    private const string FallbackModel = "z-ai/glm-4.5-air:free";

    private const int MaxTokens = 2000;
    private const int GenerateMaxTokens = 900;
    private const double Temperature = 0.0;

    public OpenRouterLlmService(HttpClient http, IConfiguration config)
    {
        _http = http;
        _apiKey = config["OpenRouter:ApiKey"] ?? "";
        _http.BaseAddress = new Uri("https://openrouter.ai");
        _http.Timeout = TimeSpan.FromSeconds(90);
    }

    public async Task<string> CompleteAsync(string systemPrompt, string userMessage)
    {
        if (string.IsNullOrWhiteSpace(_apiKey))
            throw new HttpRequestException("OpenRouter:ApiKey manquante dans la configuration.");

        var maxTokens = IsGeneratePrompt(systemPrompt)
            ? GenerateMaxTokens
            : MaxTokens;

        // 1. Essayer gpt-oss-120b (meilleur raisonnement)
        var (content, rateLimited) = await CallAsync(systemPrompt, userMessage, PrimaryModel, maxTokens);

        // 2. Fallback GLM-4.5 Air (stable + thinking)
        if (rateLimited)
            (content, rateLimited) = await CallAsync(systemPrompt, userMessage, FallbackModel, maxTokens);

        // 3. Les deux surchargés → exception → Groq prend le relais automatiquement
        if (rateLimited)
            throw new HttpRequestException("OpenRouter surchargé.");

        return content ?? "{}";
    }

    private async Task<(string? Content, bool RateLimited)> CallAsync(
        string systemPrompt, string userMessage, string model, int maxTokens)
    {
        var body = new
        {
            model,
            messages = new[]
            {
                new { role = "system", content = systemPrompt },
                new { role = "user",   content = userMessage  }
            },
            response_format = new { type = "json_object" },
            temperature = Temperature,
            max_tokens = maxTokens
        };

        var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/chat/completions");
        request.Headers.Add("Authorization", $"Bearer {_apiKey}");
        request.Headers.Add("HTTP-Referer", "https://crmmarketing.app");
        request.Content = JsonContent.Create(body);

        HttpResponseMessage response;
        try
        {
            response = await _http.SendAsync(request);
        }
        catch
        {
            return (null, true);
        }

        if ((int)response.StatusCode == 429)
            return (null, true);

        // BUG FIX: toute erreur (503, 404, timeout...) → fallback Groq
        // Avant: (null, false) = pas de fallback → retournait "{}" silencieusement
        if (!response.IsSuccessStatusCode)
            return (null, true);

        var raw = await response.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(raw);
        var result = doc.RootElement
            .GetProperty("choices")[0]
            .GetProperty("message")
            .GetProperty("content")
            .GetString() ?? "{}";

        return (result, false);
    }

    private static bool IsGeneratePrompt(string systemPrompt)
        => string.Equals(
            systemPrompt,
            AiPrompts.GenerateWithClarificationCompactSystem,
            StringComparison.Ordinal);
}
