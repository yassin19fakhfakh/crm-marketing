using CrmMarketing.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CrmMarketing.Infrastructure.Persistence.Migrations
{
    [DbContext(typeof(CrmDbContext))]
    [Migration("20260309090000_AddGdprFilteredIndexAndRules")]
    public partial class AddGdprFilteredIndexAndRules : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                """
                IF COL_LENGTH('dbo.Contacts', 'GdprStatus') IS NULL
                BEGIN
                    ALTER TABLE dbo.Contacts
                    ADD GdprStatus nvarchar(40) NULL;
                END;
                """);

            migrationBuilder.Sql(
                """
                IF EXISTS
                (
                    SELECT 1
                    FROM sys.columns
                    WHERE object_id = OBJECT_ID(N'dbo.Contacts')
                      AND name = N'GdprStatus'
                      AND (system_type_id <> 231 OR max_length <> 80)
                )
                BEGIN
                    ALTER TABLE dbo.Contacts
                    ALTER COLUMN GdprStatus nvarchar(40) NULL;
                END;
                """);

            migrationBuilder.Sql(
                """
                IF NOT EXISTS
                (
                    SELECT 1
                    FROM sys.indexes
                    WHERE name = N'IX_Contacts_GdprStatus_NotNull'
                      AND object_id = OBJECT_ID(N'dbo.Contacts')
                )
                BEGIN
                    CREATE NONCLUSTERED INDEX IX_Contacts_GdprStatus_NotNull
                        ON dbo.Contacts (GdprStatus)
                        WHERE GdprStatus IS NOT NULL;
                END;
                """);

            migrationBuilder.Sql(
                """
                ;WITH SourceRules AS
                (
                    SELECT v.NodeCode, v.StatusValue, v.SortOrder
                    FROM (VALUES
                        (5469, N'CustomerErasure', 1),
                        (5470, N'StopProcessing', 1),
                        (5471, N'ManualErasure', 1),
                        (5472, N'DataRetention', 1)
                    ) AS v(NodeCode, StatusValue, SortOrder)
                )
                MERGE dbo.SegmentNodeRuleConditions AS target
                USING SourceRules AS src
                    ON  target.NodeCode = src.NodeCode
                    AND target.EntityName = N'Contacts'
                    AND target.FieldName = N'GdprStatus'
                    AND target.CalculationType = N'FIELD'
                WHEN MATCHED THEN
                    UPDATE SET
                        target.GroupLogic = N'AND',
                        target.Operator = N'EQ',
                        target.ValueJson = N'"' + src.StatusValue + N'"',
                        target.SortOrder = src.SortOrder
                WHEN NOT MATCHED BY TARGET THEN
                    INSERT (NodeCode, GroupLogic, EntityName, FieldName, CalculationType, [Operator], ValueJson, SortOrder)
                    VALUES (src.NodeCode, N'AND', N'Contacts', N'GdprStatus', N'FIELD', N'EQ', N'"' + src.StatusValue + N'"', src.SortOrder);
                """);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                """
                DELETE FROM dbo.SegmentNodeRuleConditions
                WHERE NodeCode IN (5469, 5470, 5471, 5472)
                  AND EntityName = N'Contacts'
                  AND FieldName = N'GdprStatus'
                  AND CalculationType = N'FIELD';
                """);

            migrationBuilder.Sql(
                """
                IF EXISTS
                (
                    SELECT 1
                    FROM sys.indexes
                    WHERE name = N'IX_Contacts_GdprStatus_NotNull'
                      AND object_id = OBJECT_ID(N'dbo.Contacts')
                )
                BEGIN
                    DROP INDEX IX_Contacts_GdprStatus_NotNull ON dbo.Contacts;
                END;
                """);
        }
    }
}
