using CrmMarketing.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace CrmMarketing.API.Controllers
{
    [ApiController]
    [Route("api/segments")]
    public class SegmentsController : ControllerBase
    {
        private readonly ISegmentTreeService _treeService;

        public SegmentsController(ISegmentTreeService treeService)
            => _treeService = treeService;

        /// <summary>
        /// GET /api/segments/tree
        /// Retourne l'arbre complet des nœuds de segmentation (depuis le cache).
        /// </summary>
        [HttpGet("tree")]
        public async Task<IActionResult> GetTree()
        {
            var tree = await _treeService.GetFullTreeAsync();
            return Ok(tree);
        }

        /// <summary>
        /// POST /api/segments/invalidate-cache
        /// Vide le cache de l'arbre de segmentation.
        /// À appeler après modification des SegmentNodes en base.
        /// </summary>
        [HttpPost("invalidate-cache")]
        public IActionResult InvalidateCache()
        {
            _treeService.InvalidateCache();
            return Ok(new { message = "Segment tree cache cleared." });
        }
    }
}
