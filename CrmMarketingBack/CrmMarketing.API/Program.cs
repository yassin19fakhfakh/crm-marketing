using CrmMarketing.API.Infrastructure;
using CrmMarketing.Application.Interfaces;
using CrmMarketing.Infrastructure.Persistence;
using CrmMarketing.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Logging.ClearProviders();
builder.Logging.AddConsole();
builder.Logging.AddDebug();

builder.Services.AddSingleton<DatabaseConnectionGuardFilter>();
builder.Services.AddScoped<ApiExceptionFilter>();

builder.Services.AddControllers(options =>
{
    options.Filters.AddService<DatabaseConnectionGuardFilter>();
    options.Filters.AddService<ApiExceptionFilter>();
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new() { Title = "CRM Marketing API", Version = "v1" });
});

// ── Cache en mémoire ──────────────────────────────────────────────────────
builder.Services.AddMemoryCache();

builder.Services.AddSingleton<DatabaseConnectionStringProvider>();
builder.Services.AddDbContext<CrmDbContext>((serviceProvider, options) =>
{
    var connectionProvider = serviceProvider.GetRequiredService<DatabaseConnectionStringProvider>();
    options.UseSqlServer(connectionProvider.ConnectionString, sqlOptions =>
    {
        sqlOptions.EnableRetryOnFailure(
            maxRetryCount: 3,
            maxRetryDelay: TimeSpan.FromSeconds(5),
            errorNumbersToAdd: null);
    });
});

// ── Services métier ───────────────────────────────────────────────────────
builder.Services.AddScoped<IAudienceEvaluator, SegmentNodeEvaluator>();
builder.Services.AddScoped<ISegmentTreeService, SegmentTreeService>();
builder.Services.AddScoped<IAudienceService, AudienceService>();
builder.Services.AddScoped<IContactDetailsService, ContactDetailsService>();

// ── Sessions IA SQL ───────────────────────────────────────────────────────
builder.Services.AddScoped<IAiSessionStore, SqlAiSessionStore>();

// ── Services LLM ─────────────────────────────────────────────────────────
builder.Services.AddHttpClient<OpenRouterLlmService>();
builder.Services.AddHttpClient<GeminiLlmService>();
builder.Services.AddHttpClient<CerebrasLlmService>();
builder.Services.AddHttpClient<ILlmService, GroqLlmService>();

// ── Services Email ────────────────────────────────────────────────────────
// Timeout 5 minutes pour supporter l'envoi de jusqu'à 300 emails en séquence
builder.Services.AddHttpClient<IEmailProvider, BrevoEmailProvider>(client =>
{
    client.Timeout = TimeSpan.FromMinutes(5);
});
builder.Services.AddScoped<IEmailCampaignService, EmailCampaignService>();

// ── Brouillons Email ──────────────────────────────────────────────────────
builder.Services.AddScoped<IEmailDraftService, EmailDraftService>();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
        policy
            .WithOrigins(
                "http://localhost:5173",
                "http://localhost:3000",
                "http://127.0.0.1:5173"
            )
            .AllowAnyHeader()
            .AllowAnyMethod()
    );
});

var app = builder.Build();

app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "CRM Marketing API v1");
    c.RoutePrefix = "swagger";
});

app.UseCors("AllowFrontend");
app.UseAuthorization();
app.MapControllers();
app.Run();
