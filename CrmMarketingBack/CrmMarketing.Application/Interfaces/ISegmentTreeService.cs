using CrmMarketing.Application.DTOs;

namespace CrmMarketing.Application.Interfaces;

public interface ISegmentTreeService
{
    /// <summary>
    /// Retourne l'arbre complet des nœuds de segmentation.
    /// Le résultat est mis en cache 30 minutes.
    /// </summary>
    Task<List<SegmentNodeDto>> GetFullTreeAsync();

    /// <summary>
    /// Vide le cache de l'arbre.
    /// À appeler quand les SegmentNodes sont modifiés en base.
    /// </summary>
    void InvalidateCache();
}
