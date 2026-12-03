using CrmMarketing.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace CrmMarketing.Infrastructure.Persistence
{
    public class CrmDbContext : DbContext
    {
        public CrmDbContext(DbContextOptions<CrmDbContext> options) : base(options) { }

        // ── Tables CRM ────────────────────────────────────────────────────
        public DbSet<Contact> Contacts => Set<Contact>();
        public DbSet<Consent> Consents => Set<Consent>();
        public DbSet<Location> Locations => Set<Location>();
        public DbSet<Visit> Visits => Set<Visit>();
        public DbSet<Product> Products => Set<Product>();
        public DbSet<Transaction> Transactions => Set<Transaction>();
        public DbSet<Booking> Bookings => Set<Booking>();
        public DbSet<Survey> Surveys => Set<Survey>();

        // ── Campaign Engagement ───────────────────────────────────────────
        public DbSet<EmailLog> EmailLogs => Set<EmailLog>();
        public DbSet<EmailCampaign> EmailCampaigns => Set<EmailCampaign>();
        public DbSet<SmsLog> SmsLogs => Set<SmsLog>();

        // ── Brouillons Email ──────────────────────────────────────────────
        public DbSet<EmailDraft> EmailDrafts => Set<EmailDraft>();

        // ── NOUVEAU : Historique des brouillons ───────────────────────────
        public DbSet<DraftHistoryEvent> DraftHistoryEvents => Set<DraftHistoryEvent>();

        // ── Segment Tree ──────────────────────────────────────────────────
        public DbSet<SegmentNode> SegmentNodes => Set<SegmentNode>();
        public DbSet<SegmentNodeRuleCondition> SegmentNodeRuleConditions => Set<SegmentNodeRuleCondition>();

        // ── Audiences ─────────────────────────────────────────────────────
        public DbSet<Audience> Audiences => Set<Audience>();
        public DbSet<AudienceMember> AudienceMembers => Set<AudienceMember>();

        // ── AI Sessions ───────────────────────────────────────────────────
        public DbSet<AiSession> AiSessions => Set<AiSession>();

        protected override void OnModelCreating(ModelBuilder m)
        {
            base.OnModelCreating(m);

            // ── Contact ───────────────────────────────────────────────────
            m.Entity<Contact>(e =>
            {
                e.ToTable("Contacts");
                e.HasKey(x => x.ContactId);
                e.Property(x => x.FirstName).HasMaxLength(80);
                e.Property(x => x.LastName).HasMaxLength(80);
                e.Property(x => x.Email).HasMaxLength(200);
                e.Property(x => x.Mobile).HasMaxLength(40);
                e.Property(x => x.Gender).HasMaxLength(20);
                e.Property(x => x.GdprStatus).HasMaxLength(40);
                e.Property(x => x.AddressLine1).HasMaxLength(200);
                e.Property(x => x.City).HasMaxLength(120);
                e.Property(x => x.Country).HasMaxLength(120);
                e.Property(x => x.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
                e.HasIndex(x => x.GdprStatus)
                    .HasDatabaseName("IX_Contacts_GdprStatus_NotNull")
                    .HasFilter("[GdprStatus] IS NOT NULL");
                e.HasIndex(x => x.FavouriteLocationId);
                e.HasIndex(x => x.PreferredLocationId);
                e.HasOne<Location>()
                 .WithMany()
                 .HasForeignKey(x => x.FavouriteLocationId)
                 .OnDelete(DeleteBehavior.NoAction);
                e.HasOne<Location>()
                 .WithMany()
                 .HasForeignKey(x => x.PreferredLocationId)
                 .OnDelete(DeleteBehavior.NoAction);
            });

            // ── Consent ───────────────────────────────────────────────────
            m.Entity<Consent>(e =>
            {
                e.ToTable("Consents");
                e.HasKey(x => x.ConsentId);
                e.Property(x => x.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
                e.HasOne(x => x.Contact)
                 .WithOne(c => c.Consent)
                 .HasForeignKey<Consent>(x => x.ContactId)
                 .OnDelete(DeleteBehavior.Cascade);
            });

            // ── Location ──────────────────────────────────────────────────
            m.Entity<Location>(e =>
            {
                e.ToTable("Locations");
                e.HasKey(x => x.LocationId);
                e.Property(x => x.LocationName).HasMaxLength(150);
                e.Property(x => x.City).HasMaxLength(120);
                e.Property(x => x.Country).HasMaxLength(120);
            });

            // ── Visit ─────────────────────────────────────────────────────
            m.Entity<Visit>(e =>
            {
                e.ToTable("Visits");
                e.HasKey(x => x.VisitId);
                e.HasOne(x => x.Contact)
                 .WithMany(c => c.Visits)
                 .HasForeignKey(x => x.ContactId)
                 .OnDelete(DeleteBehavior.Restrict);
                e.HasOne(x => x.Location)
                 .WithMany(l => l.Visits)
                 .HasForeignKey(x => x.LocationId)
                 .OnDelete(DeleteBehavior.SetNull);
            });

            // ── Product ───────────────────────────────────────────────────
            m.Entity<Product>(e =>
            {
                e.ToTable("Products");
                e.HasKey(x => x.ProductId);
                e.Property(x => x.ProductName).HasMaxLength(150);
                e.Property(x => x.UnitPrice).HasColumnType("decimal(18,2)");
            });

            // ── Transaction ───────────────────────────────────────────────
            m.Entity<Transaction>(e =>
            {
                e.ToTable("Transactions");
                e.HasKey(x => x.TransactionId);
                e.Property(x => x.TotalCost).HasColumnType("decimal(18,2)");
                e.Property(x => x.IsGiftCard).HasDefaultValue(false);
                e.HasOne(x => x.Contact)
                 .WithMany(c => c.Transactions)
                 .HasForeignKey(x => x.ContactId)
                 .OnDelete(DeleteBehavior.Restrict);
                e.HasOne(x => x.Product)
                 .WithMany(p => p.Transactions)
                 .HasForeignKey(x => x.ProductId)
                 .OnDelete(DeleteBehavior.SetNull);
            });

            // ── Booking ───────────────────────────────────────────────────
            m.Entity<Booking>(e =>
            {
                e.ToTable("Bookings");
                e.HasKey(x => x.BookingId);
                e.Property(x => x.BookingType).HasMaxLength(50);
                e.HasOne(x => x.Contact)
                 .WithMany(c => c.Bookings)
                 .HasForeignKey(x => x.ContactId)
                 .OnDelete(DeleteBehavior.Restrict);
                e.HasOne(x => x.Location)
                 .WithMany(l => l.Bookings)
                 .HasForeignKey(x => x.LocationId)
                 .OnDelete(DeleteBehavior.SetNull);
            });

            // ── Survey ────────────────────────────────────────────────────
            m.Entity<Survey>(e =>
            {
                e.ToTable("Surveys");
                e.HasKey(x => x.SurveyId);
                e.Property(x => x.Status).HasMaxLength(50);
                e.Property(x => x.SurveyDateTime).HasDefaultValueSql("SYSUTCDATETIME()");
                e.HasOne(x => x.Contact)
                 .WithMany(c => c.Surveys)
                 .HasForeignKey(x => x.ContactId)
                 .OnDelete(DeleteBehavior.Cascade);
            });

            // ── EmailCampaign ─────────────────────────────────────────────
            m.Entity<EmailCampaign>(e =>
            {
                e.ToTable("EmailCampaigns");
                e.HasKey(x => x.EmailCampaignId);
                e.Property(x => x.Subject).HasMaxLength(300).IsRequired();
                e.Property(x => x.FromName).HasMaxLength(150);
                e.Property(x => x.FromEmail).HasMaxLength(200).IsRequired();
                e.Property(x => x.HtmlContent).HasColumnType("nvarchar(max)").IsRequired();
                e.Property(x => x.Status).HasMaxLength(20).IsRequired();
                e.Property(x => x.AudienceMode).HasMaxLength(20);
                e.Property(x => x.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
                e.Property(x => x.PreHeader).HasMaxLength(500).HasDefaultValue(string.Empty);
                e.Property(x => x.FilterByOptIn).HasDefaultValue(false);
                e.Property(x => x.AudienceName).HasMaxLength(200);

                // ── NOUVEAU ───────────────────────────────────────────────
                e.Property(x => x.Description).HasMaxLength(500);
                e.Property(x => x.SourceDraftId);
                // ─────────────────────────────────────────────────────────
            });

            // ── EmailLog ──────────────────────────────────────────────────
            m.Entity<EmailLog>(e =>
            {
                e.ToTable("EmailLogs");
                e.HasKey(x => x.EmailLogId);
                e.Property(x => x.Subject).HasMaxLength(300);
                e.Property(x => x.ToEmail).HasMaxLength(200).IsRequired();
                e.Property(x => x.Status).HasMaxLength(20).IsRequired();
                e.Property(x => x.SentAt).IsRequired();
                e.HasOne(x => x.Contact)
                 .WithMany(c => c.EmailLogs)
                 .HasForeignKey(x => x.ContactId)
                 .OnDelete(DeleteBehavior.Cascade);
                e.HasOne(x => x.Campaign)
                 .WithMany(c => c.EmailLogs)
                 .HasForeignKey(x => x.EmailCampaignId)
                 .OnDelete(DeleteBehavior.Cascade);
            });

            // ── SmsLog ────────────────────────────────────────────────────
            m.Entity<SmsLog>(e =>
            {
                e.ToTable("SmsLogs");
                e.HasKey(x => x.SmsLogId);
                e.Property(x => x.Status).HasMaxLength(30).IsRequired();
                e.Property(x => x.SentAt).IsRequired();
                e.HasOne(x => x.Contact)
                 .WithMany(c => c.SmsLogs)
                 .HasForeignKey(x => x.ContactId)
                 .OnDelete(DeleteBehavior.Cascade);
            });

            // ── EmailDraft ────────────────────────────────────────────────
            m.Entity<EmailDraft>(e =>
            {
                e.ToTable("EmailDrafts");
                e.HasKey(x => x.EmailDraftId);
                e.Property(x => x.Name).HasMaxLength(200).IsRequired();
                e.Property(x => x.Subject).HasMaxLength(300);
                e.Property(x => x.FromName).HasMaxLength(150);
                e.Property(x => x.FromEmail).HasMaxLength(200);
                e.Property(x => x.PreHeader).HasMaxLength(500);
                e.Property(x => x.HtmlContent).HasColumnType("nvarchar(max)");
                e.Property(x => x.DocumentStateJson).HasColumnType("nvarchar(max)");
                e.Property(x => x.AudienceMode).HasMaxLength(20);
                e.Property(x => x.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
                e.Property(x => x.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

                // ── NOUVEAU ───────────────────────────────────────────────
                e.Property(x => x.Description).HasMaxLength(500);
                e.HasMany(x => x.HistoryEvents)
                 .WithOne(h => h.Draft)
                 .HasForeignKey(h => h.EmailDraftId)
                 .OnDelete(DeleteBehavior.Cascade);
                // ─────────────────────────────────────────────────────────
            });

            // ── DraftHistoryEvent — NOUVEAU ───────────────────────────────
            m.Entity<DraftHistoryEvent>(e =>
            {
                e.ToTable("DraftHistoryEvents");
                e.HasKey(x => x.DraftHistoryEventId);
                e.Property(x => x.EventType).HasMaxLength(30).IsRequired();
                e.Property(x => x.EventDate).IsRequired();
                e.Property(x => x.Description).HasMaxLength(500);
                e.Property(x => x.AudienceName).HasMaxLength(200);
                e.Property(x => x.AudienceMode).HasMaxLength(20);
            });

            // ── SegmentNode ───────────────────────────────────────────────
            m.Entity<SegmentNode>(e =>
            {
                e.ToTable("SegmentNodes");
                e.HasKey(x => x.NodeCode);
                e.Property(x => x.NodeCode).ValueGeneratedNever();
                e.Property(x => x.NodeName).HasMaxLength(200);
                e.Property(x => x.NodeDescription).HasMaxLength(500);
                e.Property(x => x.NodeKind).HasMaxLength(20);
                e.Property(x => x.IsPopupEnabled).HasDefaultValue(false);
                e.Property(x => x.PopupEntityName).HasMaxLength(50);
                e.Property(x => x.PopupFieldName).HasMaxLength(80);
                e.Property(x => x.PopupCalculationType).HasMaxLength(30);
                e.Property(x => x.PopupValueType).HasMaxLength(20);
                e.Property(x => x.PopupUnit).HasMaxLength(20);
                e.Property(x => x.PopupOperators).HasMaxLength(100);
                e.Property(x => x.PopupDbColumn).HasMaxLength(100);
                e.Property(x => x.PopupDbFilterValue).HasMaxLength(50);
                e.HasOne(x => x.Parent)
                 .WithMany(x => x.Children)
                 .HasForeignKey(x => x.ParentNodeCode)
                 .OnDelete(DeleteBehavior.Restrict);
                e.HasMany(x => x.Conditions)
                 .WithOne(c => c.Node)
                 .HasForeignKey(c => c.NodeCode)
                 .OnDelete(DeleteBehavior.Cascade);
            });

            // ── SegmentNodeRuleCondition ──────────────────────────────────
            m.Entity<SegmentNodeRuleCondition>(e =>
            {
                e.ToTable("SegmentNodeRuleConditions");
                e.HasKey(x => x.ConditionId);
                e.Property(x => x.GroupLogic).HasMaxLength(10);
                e.Property(x => x.EntityName).HasMaxLength(50);
                e.Property(x => x.FieldName).HasMaxLength(80);
                e.Property(x => x.CalculationType).HasMaxLength(30);
                e.Property(x => x.Operator).HasMaxLength(20);
                e.Property(x => x.ValueJson).HasMaxLength(800);
            });

            // ── Audience ──────────────────────────────────────────────────
            m.Entity<Audience>(e =>
            {
                e.ToTable("Audiences");
                e.HasKey(x => x.AudienceId);
                e.Property(x => x.Name).HasMaxLength(150);
                e.Property(x => x.RulesJson).HasColumnType("nvarchar(max)");
                e.Property(x => x.ContactCount).HasDefaultValue(0);
                e.Property(x => x.SnapshotDate).IsRequired(false);
                e.Property(x => x.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            });

            // ── AudienceMember ────────────────────────────────────────────
            m.Entity<AudienceMember>(e =>
            {
                e.ToTable("AudienceMembers");
                e.HasKey(x => new { x.AudienceId, x.ContactId });
                e.HasOne(x => x.Audience)
                 .WithMany(a => a.Members)
                 .HasForeignKey(x => x.AudienceId)
                 .OnDelete(DeleteBehavior.Cascade);
                e.HasOne(x => x.Contact)
                 .WithMany(c => c.AudienceMembers)
                 .HasForeignKey(x => x.ContactId)
                 .OnDelete(DeleteBehavior.Restrict);
            });

            // ── AiSession ─────────────────────────────────────────────────
            m.Entity<AiSession>(e =>
            {
                e.ToTable("AiSessions");
                e.HasKey(x => x.SessionId);
                e.Property(x => x.SessionId).HasMaxLength(100);
                e.Property(x => x.Prompt).HasMaxLength(2000);
                e.Property(x => x.PartialBuilderJson).HasColumnType("nvarchar(max)");
                e.Property(x => x.HistoryJson).HasColumnType("nvarchar(max)");
            });
        }
    }
}
