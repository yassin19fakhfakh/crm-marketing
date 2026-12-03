using CrmMarketing.API.Infrastructure;
using Microsoft.AspNetCore.Mvc;

namespace CrmMarketing.API.Controllers;

[ApiController]
[Route("api/system")]
public class SystemController(DatabaseConnectionStringProvider connectionProvider) : ControllerBase
{
    private readonly DatabaseConnectionStringProvider _connectionProvider = connectionProvider;

    [HttpGet("health")]
    [AllowDatabaseUnavailable]
    public IActionResult Health()
    {
        var isDatabaseAvailable = _connectionProvider.IsDatabaseAvailable();
        return Ok(new
        {
            status = "ok",
            database = isDatabaseAvailable ? "up" : "down",
            connectionName = _connectionProvider.ConnectionName,
            dataSource = _connectionProvider.DataSource,
            databaseName = _connectionProvider.DatabaseName,
            utcNow = DateTimeOffset.UtcNow
        });
    }

    [HttpGet("ready")]
    [AllowDatabaseUnavailable]
    public IActionResult Ready()
    {
        if (_connectionProvider.IsDatabaseAvailable())
        {
            return Ok(new
            {
                status = "ready",
                database = "up"
            });
        }

        return StatusCode(StatusCodes.Status503ServiceUnavailable, new
        {
            status = "not-ready",
            database = "down",
            detail = "SQL Server is unavailable for the current connection string."
        });
    }
}
