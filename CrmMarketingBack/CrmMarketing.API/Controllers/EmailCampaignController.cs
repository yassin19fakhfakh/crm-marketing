using CrmMarketing.Application.DTOs;
using CrmMarketing.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace CrmMarketing.API.Controllers
{
    [ApiController]
    [Route("api/email-campaigns")]
    public class EmailCampaignController : ControllerBase
    {
        private readonly IEmailCampaignService _service;

        public EmailCampaignController(IEmailCampaignService service)
            => _service = service;

        /// <summary>
        /// Envoyer un email à une audience NON sauvegardée (règles live)
        /// </summary>
        [HttpPost("send-unsaved")]
        public async Task<IActionResult> SendUnsaved(
            [FromBody] SendToUnsavedAudienceDto request)
        {
            if (request == null)
                return BadRequest("Le body est requis.");
            if (string.IsNullOrWhiteSpace(request.Subject))
                return BadRequest("Le sujet est requis.");
            if (string.IsNullOrWhiteSpace(request.HtmlContent))
                return BadRequest("Le contenu HTML est requis.");
            if (string.IsNullOrWhiteSpace(request.FromEmail))
                return BadRequest("L'email expéditeur est requis.");
            if (request.Rules == null)
                return BadRequest("Les règles d'audience sont requises.");

            var result = await _service.SendToUnsavedAudienceAsync(request);
            return Ok(result);
        }

        /// <summary>
        /// Envoyer un email à une audience SAUVEGARDÉE
        /// Mode : snapshot / dynamic / both
        /// </summary>
        [HttpPost("send-saved")]
        public async Task<IActionResult> SendSaved(
            [FromBody] SendToSavedAudienceDto request)
        {
            if (request == null)
                return BadRequest("Le body est requis.");
            if (string.IsNullOrWhiteSpace(request.Subject))
                return BadRequest("Le sujet est requis.");
            if (string.IsNullOrWhiteSpace(request.HtmlContent))
                return BadRequest("Le contenu HTML est requis.");
            if (string.IsNullOrWhiteSpace(request.FromEmail))
                return BadRequest("L'email expéditeur est requis.");
            if (request.AudienceId <= 0)
                return BadRequest("AudienceId est requis.");

            var validModes = new[] { "snapshot", "dynamic", "both" };
            if (!validModes.Contains(request.Mode?.ToLowerInvariant()))
                return BadRequest("Mode doit être 'snapshot', 'dynamic' ou 'both'.");

            try
            {
                var result = await _service.SendToSavedAudienceAsync(request);
                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return NotFound(ex.Message);
            }
        }

        /// <summary>
        /// Compter les destinataires AVANT d'envoyer (avec ou sans filtre opt-in)
        /// </summary>
        [HttpPost("count-recipients")]
        public async Task<IActionResult> CountRecipients(
            [FromBody] CountRecipientsRequestDto request)
        {
            if (request == null)
                return BadRequest("Le body est requis.");

            if (!request.AudienceId.HasValue && request.Rules == null)
                return BadRequest("AudienceId ou Rules est requis.");

            var result = await _service.CountRecipientsAsync(request);
            return Ok(result);
        }

        /// <summary>
        /// Liste toutes les campagnes envoyées (pour l'onglet Historique)
        /// </summary>
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var result = await _service.GetAllAsync();
            return Ok(result);
        }

        /// <summary>
        /// Stats d'une campagne (open rate, click rate, etc.)
        /// </summary>
        [HttpGet("{id:int}/stats")]
        public async Task<IActionResult> GetStats(int id)
        {
            var result = await _service.GetStatsAsync(id);
            if (result == null)
                return NotFound($"Campagne {id} introuvable.");
            return Ok(result);
        }

        /// <summary>
        /// NOUVEAU : Liste des destinataires d'une campagne avec détails contact
        /// </summary>
        [HttpGet("{id:int}/recipients")]
        public async Task<IActionResult> GetRecipients(int id)
        {
            var result = await _service.GetRecipientsAsync(id);
            return Ok(result);
        }
    }
}
