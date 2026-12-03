using System.Net.Http.Json;
using System.Text.Json;
using CrmMarketing.Application.Interfaces;
using Microsoft.Extensions.Configuration;

namespace CrmMarketing.Infrastructure.Services;

public class GroqLlmService : ILlmService
{
    private readonly HttpClient _http;
    private readonly string _apiKey;
    private readonly OpenRouterLlmService _openRouter;
    private readonly GeminiLlmService _gemini;
    private readonly CerebrasLlmService _cerebras;

    private const string PrimaryModel = "llama-3.3-70b-versatile";
    private const string FallbackModel = "llama-3.1-8b-instant";
    private const string RouterModel = "llama-3.3-70b-versatile";
    private const string RouterFallbackModel = "llama-3.1-8b-instant";

    private const int RouterMaxTokens = 300;
    private const int StandardMaxTokens = 2000;
    private const int GenerateMaxTokens = 900;
    private const int PopupExtractionMaxTokens = 400;

    private const double RouterTemperature = 0.0;
    private const double StandardTemperature = 0.0;

    public GroqLlmService(
        HttpClient http,
        IConfiguration config,
        OpenRouterLlmService openRouter,
        GeminiLlmService gemini,
        CerebrasLlmService cerebras)
    {
        _http = http;
        _apiKey = config["Groq:ApiKey"] ?? "";
        _http.BaseAddress = new Uri("https://api.groq.com");
        _http.Timeout = TimeSpan.FromSeconds(60);
        _openRouter = openRouter;
        _gemini = gemini;
        _cerebras = cerebras;
    }

    // ── Appel 2 : LLM principal ──────────────────────────────────────────────
    // Chaîne : OpenRouter → Gemini → Cerebras → Groq 70b → Groq 8b
    public async Task<string> CompleteAsync(string systemPrompt, string userMessage)
    {
        var maxTokens = IsGeneratePrompt(systemPrompt)
            ? GenerateMaxTokens
            : StandardMaxTokens;

        // 1. OpenRouter (gpt-oss-120b → glm-4.5-air)
        try
        {
            return await _openRouter.CompleteAsync(systemPrompt, userMessage);
        }
        catch (HttpRequestException) { }

        // 2. Gemini 2.0 Flash
        var geminiResult = await _gemini.CompleteAsync(systemPrompt, userMessage, maxTokens);
        if (!string.IsNullOrWhiteSpace(geminiResult))
            return geminiResult;

        // 3. Cerebras llama-3.3-70b
        var cerebrasResult = await _cerebras.CompleteAsync(systemPrompt, userMessage, maxTokens);
        if (!string.IsNullOrWhiteSpace(cerebrasResult))
            return cerebrasResult;

        // 4. Groq llama-3.3-70b
        var (content, rateLimitSeconds, errorMessage) =
            await CallModelAsync(systemPrompt, userMessage, PrimaryModel, maxTokens);

        // 5. Groq llama-3.1-8b (fallback ultime)
        if (rateLimitSeconds.HasValue)
        {
            (content, rateLimitSeconds, errorMessage) =
                await CallModelAsync(systemPrompt, userMessage, FallbackModel, maxTokens);
        }

        if (rateLimitSeconds.HasValue)
            throw new HttpRequestException(BuildRateLimitMessage(rateLimitSeconds.Value));

        if (!string.IsNullOrEmpty(errorMessage))
            throw new HttpRequestException(errorMessage);

        return content ?? "{}";
    }

    // ── Appel 1 : routeur sémantique ─────────────────────────────────────────
    // Chaîne : Groq 70b → Gemini → Groq 8b
    public async Task<string> CompleteRouterAsync(string systemPrompt, string userMessage)
    {
        // 1. Groq 70b (rapide pour le routeur — 300 tokens seulement)
        var (content, rateLimitSeconds, errorMessage) =
            await CallModelAsync(systemPrompt, userMessage, RouterModel, RouterMaxTokens, RouterTemperature);

        if (!rateLimitSeconds.HasValue && string.IsNullOrEmpty(errorMessage))
            return content ?? "{}";

        // 2. Gemini 2.0 Flash
        var geminiResult = await _gemini.CompleteAsync(systemPrompt, userMessage, RouterMaxTokens);
        if (!string.IsNullOrWhiteSpace(geminiResult))
            return geminiResult;

        // 3. Groq 8b (fallback ultime)
        (content, rateLimitSeconds, errorMessage) =
            await CallModelAsync(systemPrompt, userMessage, RouterFallbackModel, RouterMaxTokens, RouterTemperature);

        if (rateLimitSeconds.HasValue)
            throw new HttpRequestException(BuildRateLimitMessage(rateLimitSeconds.Value));

        if (!string.IsNullOrEmpty(errorMessage))
            throw new HttpRequestException(errorMessage);

        return content ?? "{}";
    }

    // ── Appel dédié extraction POPUP numérique ────────────────────────────────
    public async Task<string> CompletePopupExtractionAsync(string systemPrompt, string userMessage)
    {
        var (content, _, _) = await CallModelAsync(
            systemPrompt,
            userMessage,
            RouterFallbackModel,
            PopupExtractionMaxTokens,
            RouterTemperature);

        return content ?? "{}";
    }

    private static bool IsGeneratePrompt(string systemPrompt)
        => string.Equals(
            systemPrompt,
            AiPrompts.GenerateWithClarificationCompactSystem,
            StringComparison.Ordinal);

    private async Task<(string? Content, double? RetryAfterSeconds, string? ErrorMessage)>
        CallModelAsync(
            string systemPrompt,
            string userMessage,
            string model,
            int maxTokens,
            double temperature = StandardTemperature)
    {
        if (string.IsNullOrWhiteSpace(_apiKey))
            return (null, null, "Groq:ApiKey manquante dans la configuration.");

        var body = new
        {
            model,
            messages = new[]
            {
                new { role = "system", content = systemPrompt },
                new { role = "user",   content = userMessage  }
            },
            response_format = new { type = "json_object" },
            temperature,
            max_tokens = maxTokens
        };

        var request = new HttpRequestMessage(HttpMethod.Post, "/openai/v1/chat/completions");
        request.Headers.Add("Authorization", $"Bearer {_apiKey}");
        request.Content = JsonContent.Create(body);

        HttpResponseMessage response;
        try
        {
            response = await _http.SendAsync(request);
        }
        catch (TaskCanceledException ex) when (!ex.CancellationToken.IsCancellationRequested)
        {
            return (null, 1, null);
        }
        catch (Exception ex)
        {
            return (null, null, $"Erreur réseau : {ex.Message}");
        }

        if ((int)response.StatusCode == 429)
        {
            var waitSeconds = ReadRetryAfterSeconds(response);
            return (null, waitSeconds, null);
        }

        if ((int)response.StatusCode == 413)
        {
            var waitSeconds = ReadRetryAfterSeconds(response);
            return (null, waitSeconds > 0 ? waitSeconds : 1, null);
        }

        if (!response.IsSuccessStatusCode)
        {
            var err = await response.Content.ReadAsStringAsync();
            var clean = TryExtractGroqErrorMessage(err)
                        ?? $"HTTP {(int)response.StatusCode}";

            if (clean.Contains("trop volumineuse", StringComparison.OrdinalIgnoreCase)
                || err.Contains("Request too large", StringComparison.OrdinalIgnoreCase))
            {
                return (null, 1, null);
            }

            return (null, null, $"Groq : {clean}");
        }

        var raw = await response.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(raw);
        var result = doc.RootElement
            .GetProperty("choices")[0]
            .GetProperty("message")
            .GetProperty("content")
            .GetString() ?? "{}";

        return (result, null, null);
    }

    private static string BuildRateLimitMessage(double seconds)
    {
        var minutes = (int)Math.Floor(seconds / 60);
        var secs = (int)(seconds % 60);
        var wait = minutes > 0 ? $"{minutes} min {secs} s" : $"{(int)seconds} s";
        return $"Le service IA est momentanément surchargé. Merci de réessayer dans {wait}.";
    }

    private static string? TryExtractGroqErrorMessage(string body)
    {
        try
        {
            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.TryGetProperty("error", out var errEl)
                && errEl.TryGetProperty("message", out var msgEl))
            {
                var msg = msgEl.GetString() ?? "";
                if (msg.Contains("Request too large", StringComparison.OrdinalIgnoreCase)
                    || msg.Contains("tokens per minute", StringComparison.OrdinalIgnoreCase)
                    || msg.Contains("TPM", StringComparison.OrdinalIgnoreCase))
                {
                    return "La requête IA est trop volumineuse pour le quota actuel.";
                }
                return msg.Length > 200 ? msg[..200] + "…" : msg;
            }
        }
        catch { }
        return null;
    }

    private static double ReadRetryAfterSeconds(HttpResponseMessage response)
    {
        if (response.Headers.RetryAfter is { } retryHeader)
        {
            if (retryHeader.Delta.HasValue)
                return retryHeader.Delta.Value.TotalSeconds;
            if (retryHeader.Date.HasValue)
                return Math.Max(1, (retryHeader.Date.Value - DateTimeOffset.UtcNow).TotalSeconds);
        }

        if (response.Headers.TryGetValues("retry-after", out var values))
        {
            var val = values.FirstOrDefault() ?? "";
            if (double.TryParse(val, out var parsed))
                return Math.Max(1, parsed);
        }

        return 60;
    }
}
