using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CrmMarketing.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddpartyRgpdsetup : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "GdprStatus",
                table: "Contacts",
                type: "nvarchar(max)",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "GdprStatus",
                table: "Contacts");
        }
    }
}
