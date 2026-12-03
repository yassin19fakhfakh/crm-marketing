using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CrmMarketing.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddPopupFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsPopupEnabled",
                table: "SegmentNodes",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "PopupCalculationType",
                table: "SegmentNodes",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PopupEntityName",
                table: "SegmentNodes",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PopupFieldName",
                table: "SegmentNodes",
                type: "nvarchar(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PopupOperators",
                table: "SegmentNodes",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PopupUnit",
                table: "SegmentNodes",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PopupValueType",
                table: "SegmentNodes",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsPopupEnabled",
                table: "SegmentNodes");

            migrationBuilder.DropColumn(
                name: "PopupCalculationType",
                table: "SegmentNodes");

            migrationBuilder.DropColumn(
                name: "PopupEntityName",
                table: "SegmentNodes");

            migrationBuilder.DropColumn(
                name: "PopupFieldName",
                table: "SegmentNodes");

            migrationBuilder.DropColumn(
                name: "PopupOperators",
                table: "SegmentNodes");

            migrationBuilder.DropColumn(
                name: "PopupUnit",
                table: "SegmentNodes");

            migrationBuilder.DropColumn(
                name: "PopupValueType",
                table: "SegmentNodes");
        }
    }
}
