using CrmMarketing.Application.DTOs;
using CrmMarketing.Application.Interfaces;
using CrmMarketing.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace CrmMarketing.Infrastructure.Services
{
    public class ContactDetailsService : IContactDetailsService
    {
        private readonly CrmDbContext _db;

        public ContactDetailsService(CrmDbContext db)
            => _db = db;

        public async Task<ContactDetailsDto?> GetByIdAsync(int contactId)
        {
            var contact = await _db.Contacts
                .AsNoTracking()
                .AsSplitQuery()
                .Include(c => c.Consent)
                .Include(c => c.Visits)
                    .ThenInclude(v => v.Location)
                .Include(c => c.Transactions)
                    .ThenInclude(t => t.Product)
                .Include(c => c.Bookings)
                    .ThenInclude(b => b.Location)
                .Include(c => c.Surveys)
                .Include(c => c.AudienceMembers)
                    .ThenInclude(am => am.Audience)
                .FirstOrDefaultAsync(c => c.ContactId == contactId);

            if (contact == null)
            {
                return null;
            }

            return new ContactDetailsDto
            {
                ContactId = contact.ContactId,
                FirstName = contact.FirstName,
                LastName = contact.LastName,
                Email = contact.Email,
                Mobile = contact.Mobile,
                Gender = contact.Gender,
                BirthDate = contact.BirthDate,
                AddressLine1 = contact.AddressLine1,
                City = contact.City,
                Country = contact.Country,
                CreatedAt = contact.CreatedAt,
                Consent = contact.Consent == null
                    ? null
                    : new ContactConsentDto
                    {
                        ConsentId = contact.Consent.ConsentId,
                        OptInEmail = contact.Consent.OptInEmail,
                        OptInSms = contact.Consent.OptInSms,
                        UnsubscribedAt = contact.Consent.UnsubscribedAt,
                        UpdatedAt = contact.Consent.UpdatedAt
                    },
                Visits = contact.Visits
                    .OrderByDescending(v => v.VisitDateTime)
                    .Select(v => new ContactVisitDto
                    {
                        VisitId = v.VisitId,
                        VisitDateTime = v.VisitDateTime,
                        DwellMinutes = v.DwellMinutes,
                        Location = v.Location == null
                            ? null
                            : new ContactLocationDto
                            {
                                LocationId = v.Location.LocationId,
                                LocationName = v.Location.LocationName,
                                AddressLine1 = v.Location.AddressLine1,
                                City = v.Location.City,
                                Country = v.Location.Country
                            }
                    })
                    .ToList(),
                Transactions = contact.Transactions
                    .OrderByDescending(t => t.TransactionDateTime)
                    .Select(t => new ContactTransactionDto
                    {
                        TransactionId = t.TransactionId,
                        TransactionDateTime = t.TransactionDateTime,
                        TotalCost = t.TotalCost,
                        IsGiftCard = t.IsGiftCard,
                        Product = t.Product == null
                            ? null
                            : new ContactProductDto
                            {
                                ProductId = t.Product.ProductId,
                                ProductName = t.Product.ProductName,
                                UnitPrice = t.Product.UnitPrice,
                                ProductImageUrl = t.Product.ProductImageUrl
                            }
                    })
                    .ToList(),
                Bookings = contact.Bookings
                    .OrderByDescending(b => b.BookingDateTime)
                    .Select(b => new ContactBookingDto
                    {
                        BookingId = b.BookingId,
                        BookingDateTime = b.BookingDateTime,
                        VisitDateTime = b.VisitDateTime,
                        Covers = b.Covers,
                        BookingType = b.BookingType,
                        Location = b.Location == null
                            ? null
                            : new ContactLocationDto
                            {
                                LocationId = b.Location.LocationId,
                                LocationName = b.Location.LocationName,
                                AddressLine1 = b.Location.AddressLine1,
                                City = b.Location.City,
                                Country = b.Location.Country
                            }
                    })
                    .ToList(),
                Surveys = contact.Surveys
                    .OrderByDescending(s => s.SurveyDateTime)
                    .Select(s => new ContactSurveyDto
                    {
                        SurveyId = s.SurveyId,
                        Status = s.Status,
                        SurveyDateTime = s.SurveyDateTime
                    })
                    .ToList(),
                Audiences = contact.AudienceMembers
                    .Where(am => am.Audience != null)
                    .Select(am => am.Audience!)
                    .OrderBy(a => a.Name)
                    .Select(a => new ContactAudienceDto
                    {
                        AudienceId = a.AudienceId,
                        Name = a.Name,
                        ContactCount = a.ContactCount,
                        SnapshotDate = a.SnapshotDate,
                        CreatedAt = a.CreatedAt,
                        UpdatedAt = a.UpdatedAt
                    })
                    .ToList()
            };
        }
    }
}
