using CrmMarketing.Application.DTOs;

namespace CrmMarketing.Application.Interfaces
{
    public interface IContactDetailsService
    {
        Task<ContactDetailsDto?> GetByIdAsync(int contactId);
    }
}
