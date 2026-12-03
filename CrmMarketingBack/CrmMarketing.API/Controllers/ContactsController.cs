using CrmMarketing.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace CrmMarketing.API.Controllers
{
    [ApiController]
    [Route("api/contacts")]
    public class ContactsController : ControllerBase
    {
        private readonly IContactDetailsService _contactDetailsService;

        public ContactsController(IContactDetailsService contactDetailsService)
            => _contactDetailsService = contactDetailsService;

        [HttpGet("{contactId:int}/details")]
        public async Task<IActionResult> GetDetails(int contactId)
        {
            if (contactId <= 0)
            {
                return BadRequest("Contact ID must be greater than zero.");
            }

            var result = await _contactDetailsService.GetByIdAsync(contactId);
            if (result == null)
            {
                return NotFound($"Contact {contactId} not found.");
            }

            return Ok(result);
        }
    }
}
