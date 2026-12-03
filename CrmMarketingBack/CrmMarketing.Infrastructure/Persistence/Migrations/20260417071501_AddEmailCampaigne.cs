using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CrmMarketing.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddEmailCampaigne : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "EmailCampaignId",
                table: "EmailLogs",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "Status",
                table: "EmailLogs",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "ToEmail",
                table: "EmailLogs",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateTable(
                name: "EmailCampaigns",
                columns: table => new
                {
                    EmailCampaignId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Subject = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                    FromName = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    FromEmail = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    HtmlContent = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    TotalRecipients = table.Column<int>(type: "int", nullable: false),
                    SentCount = table.Column<int>(type: "int", nullable: false),
                    FailedCount = table.Column<int>(type: "int", nullable: false),
                    AudienceId = table.Column<int>(type: "int", nullable: true),
                    AudienceMode = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EmailCampaigns", x => x.EmailCampaignId);
                });

            migrationBuilder.CreateIndex(
                name: "IX_EmailLogs_EmailCampaignId",
                table: "EmailLogs",
                column: "EmailCampaignId");

            migrationBuilder.AddForeignKey(
                name: "FK_EmailLogs_EmailCampaigns_EmailCampaignId",
                table: "EmailLogs",
                column: "EmailCampaignId",
                principalTable: "EmailCampaigns",
                principalColumn: "EmailCampaignId",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_EmailLogs_EmailCampaigns_EmailCampaignId",
                table: "EmailLogs");

            migrationBuilder.DropTable(
                name: "EmailCampaigns");

            migrationBuilder.DropIndex(
                name: "IX_EmailLogs_EmailCampaignId",
                table: "EmailLogs");

            migrationBuilder.DropColumn(
                name: "EmailCampaignId",
                table: "EmailLogs");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "EmailLogs");

            migrationBuilder.DropColumn(
                name: "ToEmail",
                table: "EmailLogs");
        }
    }
}
