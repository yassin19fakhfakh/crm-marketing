using CrmMarketing.Application.DTOs;
using CrmMarketing.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace CrmMarketing.API.Controllers
{
    [ApiController]
    [Route("api/email-drafts")]
    public class EmailDraftController : ControllerBase
    {
        private readonly IEmailDraftService _service;

        public EmailDraftController(IEmailDraftService service)
            => _service = service;

        [HttpPost]
        public async Task<IActionResult> Create([FromBody] SaveDraftDto request)
        {
            if (request == null) return BadRequest("Le body est requis.");
            if (string.IsNullOrWhiteSpace(request.Name)) return BadRequest("Le nom du brouillon est requis.");
            if (string.IsNullOrWhiteSpace(request.FromEmail)) return BadRequest("L'email expéditeur est requis.");

            var result = await _service.CreateAsync(request);
            return CreatedAtAction(nameof(GetById), new { id = result.EmailDraftId }, result);
        }

        [HttpPut("{id:int}")]
        public async Task<IActionResult> Update(int id, [FromBody] SaveDraftDto request)
        {
            if (request == null) return BadRequest("Le body est requis.");
            if (string.IsNullOrWhiteSpace(request.Name)) return BadRequest("Le nom du brouillon est requis.");

            var result = await _service.UpdateAsync(id, request);
            if (result == null) return NotFound($"Brouillon {id} introuvable.");
            return Ok(result);
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var result = await _service.GetAllAsync();
            return Ok(result);
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(int id)
        {
            var result = await _service.GetByIdAsync(id);
            if (result == null) return NotFound($"Brouillon {id} introuvable.");
            return Ok(result);
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            var deleted = await _service.DeleteAsync(id);
            if (!deleted) return NotFound($"Brouillon {id} introuvable.");
            return NoContent();
        }

        [HttpPost("{id:int}/duplicate")]
        public async Task<IActionResult> Duplicate(int id)
        {
            var result = await _service.DuplicateAsync(id);
            if (result == null) return NotFound($"Brouillon {id} introuvable.");
            return CreatedAtAction(nameof(GetById), new { id = result.EmailDraftId }, result);
        }

        /// <summary>
        /// NOUVEAU : Historique complet d'un brouillon (créé, modifié, envoyé...)
        /// </summary>
        [HttpGet("{id:int}/history")]
        public async Task<IActionResult> GetHistory(int id)
        {
            var result = await _service.GetHistoryAsync(id);
            return Ok(result);
        }
    }
}
