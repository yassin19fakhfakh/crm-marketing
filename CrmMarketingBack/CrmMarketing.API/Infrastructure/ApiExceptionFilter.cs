using System.Data.Common;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace CrmMarketing.API.Infrastructure;

public sealed class ApiExceptionFilter(
    ILogger<ApiExceptionFilter> logger,
    IHostEnvironment hostEnvironment) : IAsyncExceptionFilter
{
    private readonly ILogger<ApiExceptionFilter> _logger = logger;
    private readonly IHostEnvironment _hostEnvironment = hostEnvironment;

    public Task OnExceptionAsync(ExceptionContext context)
    {
        var descriptor = MapException(context.Exception);

        if (descriptor.StatusCode >= StatusCodes.Status500InternalServerError)
        {
            _logger.LogError(
                context.Exception,
                "Request failed with status {StatusCode} on {Method} {Path}",
                descriptor.StatusCode,
                context.HttpContext.Request.Method,
                context.HttpContext.Request.Path);
        }
        else
        {
            _logger.LogWarning(
                context.Exception,
                "Request failed with status {StatusCode} on {Method} {Path}",
                descriptor.StatusCode,
                context.HttpContext.Request.Method,
                context.HttpContext.Request.Path);
        }

        var problem = new ProblemDetails
        {
            Status = descriptor.StatusCode,
            Title = descriptor.Title,
            Detail = descriptor.Detail,
            Instance = context.HttpContext.Request.Path
        };
        problem.Extensions["traceId"] = context.HttpContext.TraceIdentifier;

        context.Result = new ObjectResult(problem)
        {
            StatusCode = descriptor.StatusCode
        };
        context.ExceptionHandled = true;
        return Task.CompletedTask;
    }

    private ErrorDescriptor MapException(Exception exception)
    {
        if (IsDatabaseConnectivityError(exception))
        {
            return new ErrorDescriptor(
                StatusCodes.Status503ServiceUnavailable,
                "Database unavailable",
                "Unable to connect to SQL Server. Verify the SQL instance and ConnectionStrings:DefaultConnection.");
        }

        if (exception is ArgumentException)
        {
            return new ErrorDescriptor(
                StatusCodes.Status400BadRequest,
                "Invalid request",
                exception.Message);
        }

        return new ErrorDescriptor(
            StatusCodes.Status500InternalServerError,
            "Unexpected server error",
            _hostEnvironment.IsDevelopment()
                ? exception.GetBaseException().Message
                : "An unexpected error occurred. Please try again.");
    }

    private static bool IsDatabaseConnectivityError(Exception exception)
    {
        if (exception is SqlException or DbException or DbUpdateException)
        {
            return true;
        }

        if (exception is InvalidOperationException &&
            exception.Message.Contains("network-related or instance-specific error", StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        return exception.InnerException is not null && IsDatabaseConnectivityError(exception.InnerException);
    }

    private sealed record ErrorDescriptor(int StatusCode, string Title, string Detail);
}
