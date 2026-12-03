using CrmMarketing.Application.DTOs;
using CrmMarketing.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace CrmMarketing.API.Controllers
{
    [ApiController]
    [Route("api/audience")]
    public class AudienceController : ControllerBase
    {
        private readonly IAudienceService _audienceService;

        public AudienceController(IAudienceService audienceService)
            => _audienceService = audienceService;

        [HttpPost("estimate")]
        public async Task<IActionResult> Estimate([FromBody] AudienceEstimateRequestDto request)
        {
            if (request?.Rules == null)
            {
                return BadRequest("Rules are required.");
            }

            var result = await _audienceService.EstimateAsync(request.Rules);
            return Ok(result);
        }

        [HttpPost("preview")]
        public async Task<IActionResult> Preview([FromBody] AudiencePreviewRequestDto request)
        {
            if (request?.Rules == null)
            {
                return BadRequest("Rules are required.");
            }

            var result = await _audienceService.PreviewAsync(request.Rules);
            return Ok(result);
        }

        [HttpPost("ids")]
        public async Task<IActionResult> GetIds([FromBody] AudienceIdsRequestDto request)
        {
            if (request?.Rules == null)
            {
                return BadRequest("Rules are required.");
            }

            var result = await _audienceService.GetIdsAsync(request.Rules, request.Page, request.PageSize);
            return Ok(result);
        }

        [HttpGet("{id:int}/contacts")]
        public async Task<IActionResult> GetContacts(int id, [FromQuery] string mode = "snapshot")
        {
            if (!string.Equals(mode, "snapshot", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(mode, "dynamic", StringComparison.OrdinalIgnoreCase))
            {
                return BadRequest("Mode must be 'snapshot' or 'dynamic'.");
            }

            try
            {
                var result = await _audienceService.GetContactsAsync(id, mode);
                if (result == null)
                {
                    return NotFound($"Audience {id} not found.");
                }

                return Ok(result);
            }
            catch (InvalidOperationException ex)
            {
                return Problem(
                    detail: ex.Message,
                    statusCode: StatusCodes.Status500InternalServerError,
                    title: "Invalid audience configuration");
            }
        }

        [HttpPost("{id:int}/freeze-snapshot")]
        public async Task<IActionResult> FreezeSnapshot(int id)
        {
            try
            {
                var result = await _audienceService.FreezeSnapshotAsync(id);
                if (result == null)
                {
                    return NotFound($"Audience {id} not found.");
                }

                return Ok(result);
            }
            catch (InvalidOperationException ex)
            {
                return Problem(
                    detail: ex.Message,
                    statusCode: StatusCodes.Status500InternalServerError,
                    title: "Invalid audience configuration");
            }
        }

        [HttpGet("{id:int}/compare")]
        public async Task<IActionResult> Compare(int id)
        {
            try
            {
                var result = await _audienceService.CompareAsync(id);
                if (result == null)
                {
                    return NotFound($"Audience {id} not found.");
                }

                return Ok(result);
            }
            catch (InvalidOperationException ex)
            {
                return Problem(
                    detail: ex.Message,
                    statusCode: StatusCodes.Status500InternalServerError,
                    title: "Invalid audience configuration");
            }
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            var success = await _audienceService.DeleteAsync(id);
            if (!success)
            {
                return NotFound($"Audience {id} not found.");
            }

            return Ok(new { message = "Audience deleted successfully." });
        }
    }
}
