using CrmMarketing.Application.DTOs;
using CrmMarketing.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace CrmMarketing.API.Controllers
{
    [ApiController]
    [Route("api/audiences")]
    public class AudiencesController : ControllerBase
    {
        private readonly IAudienceService _audienceService;

        public AudiencesController(IAudienceService audienceService)
            => _audienceService = audienceService;

        [HttpPost]
        public async Task<IActionResult> Save([FromBody] SaveAudienceRequestDto request)
        {
            if (request == null)
            {
                return BadRequest("Request body is required.");
            }

            if (string.IsNullOrWhiteSpace(request.Name))
            {
                return BadRequest("Name is required.");
            }

            if (request.Rules == null)
            {
                return BadRequest("Rules are required.");
            }

            try
            {
                var result = await _audienceService.SaveAsync(request);
                return CreatedAtAction(nameof(GetById), new { id = result.AudienceId }, result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
        }

        [HttpPut("{id:int}")]
        public async Task<IActionResult> Update(int id, [FromBody] SaveAudienceRequestDto request)
        {
            if (request == null)
            {
                return BadRequest("Request body is required.");
            }

            if (string.IsNullOrWhiteSpace(request.Name))
            {
                return BadRequest("Name is required.");
            }

            if (request.Rules == null)
            {
                return BadRequest("Rules are required.");
            }

            try
            {
                var result = await _audienceService.UpdateAsync(id, request);
                if (result == null)
                {
                    return NotFound($"Audience {id} not found.");
                }

                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
        }

        [HttpGet]
        public async Task<IActionResult> List()
        {
            var result = await _audienceService.ListAsync();
            return Ok(result);
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(int id)
        {
            var result = await _audienceService.GetByIdAsync(id);
            if (result == null)
            {
                return NotFound($"Audience {id} not found.");
            }

            return Ok(result);
        }
    }
}
