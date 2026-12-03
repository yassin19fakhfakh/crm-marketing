using System.Diagnostics;
using Microsoft.Data.SqlClient;

namespace CrmMarketing.API.Infrastructure;

public sealed class DatabaseConnectionStringProvider
{
    private static readonly TimeSpan ProbeInterval = TimeSpan.FromSeconds(3);
    private static readonly TimeSpan StartupProbeWindow = TimeSpan.FromSeconds(20);
    private static readonly TimeSpan StartupProbeDelay = TimeSpan.FromSeconds(2);
    private readonly object _probeLock = new();
    private readonly ILogger<DatabaseConnectionStringProvider> _logger;
    private DateTimeOffset _lastProbeUtc = DateTimeOffset.MinValue;
    private bool _lastProbeResult;

    public string ConnectionString { get; }
    public string ConnectionName { get; }
    public string DataSource { get; }
    public string DatabaseName { get; }
    public bool HasReachableDatabase { get; }

    public DatabaseConnectionStringProvider(
        IConfiguration configuration,
        ILogger<DatabaseConnectionStringProvider> logger)
    {
        _logger = logger;

        var defaultConnection = configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(defaultConnection))
        {
            throw new InvalidOperationException(
                "No SQL connection string found. Configure ConnectionStrings:DefaultConnection.");
        }

        var normalizedConnection = WithConnectTimeout(defaultConnection, timeoutSeconds: 8);
        var metadata = ParseMetadata("DefaultConnection", normalizedConnection);
        ConnectionString = metadata.ConnectionString;
        ConnectionName = metadata.Name;
        DataSource = metadata.Server;
        DatabaseName = metadata.Database;

        var isReachableAtStartup = WaitForInitialAvailability(ConnectionString);
        HasReachableDatabase = isReachableAtStartup;
        _lastProbeResult = isReachableAtStartup;
        _lastProbeUtc = DateTimeOffset.UtcNow;

        if (isReachableAtStartup)
        {
            _logger.LogInformation(
                "SQL connection selected: {ConnectionName} -> {DataSource}/{Database}",
                ConnectionName,
                DataSource,
                DatabaseName);
        }
        else
        {
            _logger.LogWarning(
                "SQL Server unreachable at startup for {ConnectionName} -> {DataSource}/{Database}. API will return 503 on DB endpoints until SQL is available.",
                ConnectionName,
                DataSource,
                DatabaseName);
        }
    }

    public bool IsDatabaseAvailable()
    {
        var now = DateTimeOffset.UtcNow;
        lock (_probeLock)
        {
            if (now - _lastProbeUtc <= ProbeInterval)
            {
                return _lastProbeResult;
            }
        }

        var isAvailable = CanConnect(ConnectionString);
        lock (_probeLock)
        {
            _lastProbeResult = isAvailable;
            _lastProbeUtc = now;
            return _lastProbeResult;
        }
    }

    private static ConnectionMetadata ParseMetadata(string name, string connectionString)
    {
        try
        {
            var builder = new SqlConnectionStringBuilder(connectionString);
            return new ConnectionMetadata(
                name,
                connectionString,
                builder.DataSource,
                builder.InitialCatalog);
        }
        catch
        {
            return new ConnectionMetadata(name, connectionString, "unknown", "unknown");
        }
    }

    private static string WithConnectTimeout(string connectionString, int timeoutSeconds)
    {
        try
        {
            var builder = new SqlConnectionStringBuilder(connectionString)
            {
                ConnectTimeout = timeoutSeconds
            };
            return builder.ConnectionString;
        }
        catch
        {
            return connectionString;
        }
    }

    private static bool WaitForInitialAvailability(string connectionString)
    {
        if (CanConnect(connectionString))
        {
            return true;
        }

        var stopwatch = Stopwatch.StartNew();
        while (stopwatch.Elapsed < StartupProbeWindow)
        {
            Thread.Sleep(StartupProbeDelay);
            if (CanConnect(connectionString))
            {
                return true;
            }
        }

        return false;
    }

    private static bool CanConnect(string connectionString)
    {
        try
        {
            using var connection = new SqlConnection(connectionString);
            connection.Open();
            return true;
        }
        catch
        {
            return false;
        }
    }

    private sealed record ConnectionMetadata(
        string Name,
        string ConnectionString,
        string Server,
        string Database);
}
