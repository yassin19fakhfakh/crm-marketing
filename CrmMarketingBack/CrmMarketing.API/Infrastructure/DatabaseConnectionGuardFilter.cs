using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace CrmMarketing.API.Infrastructure;

public sealed class DatabaseConnectionGuardFilter(
    DatabaseConnectionStringProvider connectionProvider) : IAsyncActionFilter
{
    private readonly DatabaseConnectionStringProvider _connectionProvider = connectionProvider;

    public async Task OnActionExecutionAsync(
        ActionExecutingContext context,
        ActionExecutionDelegate next)
    {
        var endpoint = context.HttpContext.GetEndpoint();
        if (endpoint?.Metadata.GetMetadata<AllowDatabaseUnavailableAttribute>() is not null)
        {
            await next();
            return;
        }

        if (!_connectionProvider.IsDatabaseAvailable())
        {
            var problem = new ProblemDetails
            {
                Status = StatusCodes.Status503ServiceUnavailable,
                Title = "Database unavailable",
                Detail = "Unable to connect to SQL Server. Verify the SQL instance and ConnectionStrings:DefaultConnection.",
                Instance = context.HttpContext.Request.Path
            };
            problem.Extensions["traceId"] = context.HttpContext.TraceIdentifier;

            context.Result = new ObjectResult(problem)
            {
                StatusCode = StatusCodes.Status503ServiceUnavailable
            };
            return;
        }

        await next();
    }
}
