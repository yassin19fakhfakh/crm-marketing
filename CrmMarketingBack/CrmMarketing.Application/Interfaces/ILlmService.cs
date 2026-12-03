namespace CrmMarketing.Application.Interfaces;

public interface ILlmService
{
    /// <summary>
    /// Appel standard — modèle principal, tokens standards.
    /// Utilisé pour : describe, explain, validate, generate, modify.
    /// </summary>
    Task<string> CompleteAsync(string systemPrompt, string userMessage);

    /// <summary>
    /// Appel léger — pour le routeur sémantique Phase 1 et Phase 2.
    /// Utilise le modèle rapide + moins de tokens → économise le quota primaire.
    /// </summary>
    Task<string> CompleteRouterAsync(string systemPrompt, string userMessage);

    /// <summary>
    /// Appel dédié extraction POPUP numérique.
    /// Utilise le modèle le plus rapide — tâche simple et délimitée.
    /// Retourne toujours un JSON valide (ou "{}" en cas d'échec).
    /// </summary>
    Task<string> CompletePopupExtractionAsync(string systemPrompt, string userMessage);
}
