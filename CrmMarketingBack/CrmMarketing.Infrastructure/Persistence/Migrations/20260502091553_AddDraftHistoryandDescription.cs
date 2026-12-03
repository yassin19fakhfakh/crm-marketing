using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CrmMarketing.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddDraftHistoryandDescription : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Description",
                table: "EmailDrafts",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Description",
                table: "EmailCampaigns",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "SourceDraftId",
                table: "EmailCampaigns",
                type: "int",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "DraftHistoryEvents",
                columns: table => new
                {
                    DraftHistoryEventId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    EmailDraftId = table.Column<int>(type: "int", nullable: false),
                    EventType = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    EventDate = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Description = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    AudienceName = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true),
                    AudienceMode = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                    TotalRecipients = table.Column<int>(type: "int", nullable: true),
                    SentCount = table.Column<int>(type: "int", nullable: true),
                    FailedCount = table.Column<int>(type: "int", nullable: true),
                    CampaignId = table.Column<int>(type: "int", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DraftHistoryEvents", x => x.DraftHistoryEventId);
                    table.ForeignKey(
                        name: "FK_DraftHistoryEvents_EmailDrafts_EmailDraftId",
                        column: x => x.EmailDraftId,
                        principalTable: "EmailDrafts",
                        principalColumn: "EmailDraftId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_DraftHistoryEvents_EmailDraftId",
                table: "DraftHistoryEvents",
                column: "EmailDraftId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "DraftHistoryEvents");

            migrationBuilder.DropColumn(
                name: "Description",
                table: "EmailDrafts");

            migrationBuilder.DropColumn(
                name: "Description",
                table: "EmailCampaigns");

            migrationBuilder.DropColumn(
                name: "SourceDraftId",
                table: "EmailCampaigns");
        }
    }
}
