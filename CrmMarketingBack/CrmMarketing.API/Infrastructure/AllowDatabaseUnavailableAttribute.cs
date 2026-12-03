namespace CrmMarketing.API.Infrastructure;

[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, AllowMultiple = false, Inherited = true)]
public sealed class AllowDatabaseUnavailableAttribute : Attribute
{
}
