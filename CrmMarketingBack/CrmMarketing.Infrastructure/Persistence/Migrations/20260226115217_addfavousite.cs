using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CrmMarketing.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddFavousite : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "FavouriteLocationId",
                table: "Contacts",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "PreferredLocationId",
                table: "Contacts",
                type: "int",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Contacts_FavouriteLocationId",
                table: "Contacts",
                column: "FavouriteLocationId");

            migrationBuilder.CreateIndex(
                name: "IX_Contacts_PreferredLocationId",
                table: "Contacts",
                column: "PreferredLocationId");

            migrationBuilder.Sql(
                "IF OBJECT_ID(N'dbo.FK_Contacts_Locations_FavouriteLocationId', N'F') IS NOT NULL " +
                "ALTER TABLE [Contacts] DROP CONSTRAINT [FK_Contacts_Locations_FavouriteLocationId];");

            migrationBuilder.Sql(
                "IF OBJECT_ID(N'dbo.FK_Contacts_Locations_PreferredLocationId', N'F') IS NOT NULL " +
                "ALTER TABLE [Contacts] DROP CONSTRAINT [FK_Contacts_Locations_PreferredLocationId];");

            migrationBuilder.AddForeignKey(
                name: "FK_Contacts_Locations_FavouriteLocationId",
                table: "Contacts",
                column: "FavouriteLocationId",
                principalTable: "Locations",
                principalColumn: "LocationId",
                onDelete: ReferentialAction.NoAction);

            migrationBuilder.AddForeignKey(
                name: "FK_Contacts_Locations_PreferredLocationId",
                table: "Contacts",
                column: "PreferredLocationId",
                principalTable: "Locations",
                principalColumn: "LocationId",
                onDelete: ReferentialAction.NoAction);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Contacts_Locations_FavouriteLocationId",
                table: "Contacts");

            migrationBuilder.DropForeignKey(
                name: "FK_Contacts_Locations_PreferredLocationId",
                table: "Contacts");

            migrationBuilder.DropIndex(
                name: "IX_Contacts_FavouriteLocationId",
                table: "Contacts");

            migrationBuilder.DropIndex(
                name: "IX_Contacts_PreferredLocationId",
                table: "Contacts");

            migrationBuilder.DropColumn(
                name: "FavouriteLocationId",
                table: "Contacts");

            migrationBuilder.DropColumn(
                name: "PreferredLocationId",
                table: "Contacts");
        }
    }
}
