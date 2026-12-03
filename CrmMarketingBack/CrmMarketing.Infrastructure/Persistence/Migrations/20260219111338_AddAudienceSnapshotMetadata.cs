using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CrmMarketing.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddAudienceSnapshotMetadata : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "ContactCount",
                table: "Audiences",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTime>(
                name: "SnapshotDate",
                table: "Audiences",
                type: "datetime2",
                nullable: true);

            migrationBuilder.Sql(
                """
                UPDATE a
                SET
                    a.ContactCount = ISNULL(m.MemberCount, 0),
                    a.SnapshotDate = COALESCE(a.UpdatedAt, a.CreatedAt)
                FROM Audiences AS a
                OUTER APPLY (
                    SELECT COUNT(1) AS MemberCount
                    FROM AudienceMembers AS am
                    WHERE am.AudienceId = a.AudienceId
                ) AS m;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ContactCount",
                table: "Audiences");

            migrationBuilder.DropColumn(
                name: "SnapshotDate",
                table: "Audiences");
        }
    }
}
