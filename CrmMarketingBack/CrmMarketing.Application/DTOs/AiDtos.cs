namespace CrmMarketing.Application.DTOs;

// ── Feature 1 : Describe ─────────────────────────────────────────────────────

public class DescribeRequest
{
    public SelectionRuleDto? BuilderJson { get; set; }
}

public class DescribeResponse
{
    public string SuggestedName { get; set; } = "";
    public string Description { get; set; } = "";
    public List<string> Tags { get; set; } = [];
    public double Confidence { get; set; }

    // Règle lisible sans chemins complets.
    public string? CompleteRule { get; set; }

    // Règle de debug complète avec chemin hiérarchique (Root > ...).
    public string? CompleteRuleWithPath { get; set; }
}

// ── Feature 2 : Generate ─────────────────────────────────────────────────────

public class GenerateRequest
{
    public string Prompt { get; set; } = "";
}

// ── Router test (debug/performance) ──────────────────────────────────────────

public class RouterTestRequest
{
    public string Prompt { get; set; } = "";
    // Si true, inclut le catalogue envoyé au routeur dans la réponse
    public bool ShowCatalog { get; set; } = false;
}

public class GenerateResponse
{
    public SelectionRuleDto? BuilderJson { get; set; }
}

// ── Feature 2 : Generate avec clarification ──────────────────────────────────

public class GenerateWithClarificationResponse
{
    // "READY" | "NEEDS_CLARIFICATION"
    public string Status { get; set; } = "READY";
    public string Message { get; set; } = "";

    // Session multi-tours (présent surtout pendant clarification)
    public string? SessionId { get; set; }

    // READY → formule finale
    public SelectionRuleDto? BuilderJson { get; set; }

    // NEEDS_CLARIFICATION → questions à poser
    public List<ClarificationItem>? Clarifications { get; set; }

    // Historique conversationnel pour les tours suivants
    public List<ConversationTurn>? ConversationHistory { get; set; }
}

public class ConversationTurn
{
    // "user" | "assistant"
    public string Role { get; set; } = "";
    public string Content { get; set; } = "";
}

public class ClarificationItem
{
    public string Label { get; set; } = "";
    public string Type { get; set; } = "checkbox";
    public List<ClarificationOption> Options { get; set; } = new();
    public bool AllowAll { get; set; } = true;
    // Pour Type = "popup_input" : nœud POPUP à ouvrir dans la PopupFilterModal
    public PopupNodeRef? PopupNode { get; set; }
}

/// <summary>
/// Référence compacte à un nœud POPUP envoyée avec une clarification popup_input.
/// Le frontend l'utilise pour ouvrir la PopupFilterModal avec les bons paramètres.
/// </summary>
public class PopupNodeRef
{
    public int NodeCode { get; set; }
    public string Label { get; set; } = "";
    public string? PopupEntityName { get; set; }
    public string? PopupFieldName { get; set; }
    public string? PopupCalculationType { get; set; }
    public string? PopupOperators { get; set; }   // JSON: ["GT","LT","BETWEEN",...]
    public string? PopupUnit { get; set; }
    public bool IsPopupEnabled { get; set; } = true;
}

public class ClarificationOption
{
    [System.Text.Json.Serialization.JsonConverter(typeof(FlexibleIntConverter))]
    public int NodeCode { get; set; }
    public string Label { get; set; } = "";
}

// ── Converter : accepte nodeCode comme int OU string ─────────────────────────
public class FlexibleIntConverter : System.Text.Json.Serialization.JsonConverter<int>
{
    public override int Read(ref System.Text.Json.Utf8JsonReader reader,
        Type typeToConvert, System.Text.Json.JsonSerializerOptions options)
    {
        if (reader.TokenType == System.Text.Json.JsonTokenType.Null
            || reader.TokenType == System.Text.Json.JsonTokenType.None)
        {
            return 0;
        }

        if (reader.TokenType == System.Text.Json.JsonTokenType.String)
        {
            var s = reader.GetString() ?? "0";
            return int.TryParse(s, out var v) ? v : 0;
        }

        if (reader.TokenType == System.Text.Json.JsonTokenType.Number
            && reader.TryGetInt32(out var number))
        {
            return number;
        }

        return 0;
    }

    public override void Write(System.Text.Json.Utf8JsonWriter writer,
        int value, System.Text.Json.JsonSerializerOptions options)
        => writer.WriteNumberValue(value);
}

public class GenerateConfirmRequest
{
    // Nouveau flux conversationnel
    public string SessionId { get; set; } = "";
    public string UserResponse { get; set; } = "";
    public List<ConversationTurn> ConversationHistory { get; set; } = new();

    // Compat legacy (checkbox flow existant)
    public string Prompt { get; set; } = "";
    public List<int> SelectedNodeCodes { get; set; } = new();
}

// ── Feature 2C : Modify ──────────────────────────────────────────────────────

public class ModifyRequest
{
    public SelectionRuleDto? ExistingFormula { get; set; }
    public string Instruction { get; set; } = "";
}

public class ModifyConfirmRequest
{
    public SelectionRuleDto? ExistingFormula { get; set; }
    public string Instruction { get; set; } = "";
    public List<int> SelectedNodeCodes { get; set; } = new();
}

public class ModifyResponse
{
    public string Status { get; set; } = "READY";
    public string Message { get; set; } = "";
    public SelectionRuleDto? Formula { get; set; }
    public SelectionRuleDto? PartialFormula { get; set; }
    public List<ClarificationItem>? Clarifications { get; set; }
    public DiffPreview? DiffPreview { get; set; }
}

public class DiffPreview
{
    public List<string> Conserved { get; set; } = new();
    public List<string> Added { get; set; } = new();
    public List<string> Removed { get; set; } = new();
    public List<string> Excluded { get; set; } = new();
}

// ── Feature 3 : Explain ──────────────────────────────────────────────────────

public class ExplainRequest
{
    public SelectionRuleDto? BuilderJson { get; set; }
}

public class ExplainGroupDetail
{
    public string GroupLabel { get; set; } = "";
    public string Summary { get; set; } = "";
    public List<string> Conditions { get; set; } = [];
    public string Logic { get; set; } = "";
    public List<ExplainGroupDetail>? SubGroups { get; set; }
}

public class ExplainResponse
{
    public string Summary { get; set; } = "";
    public List<string> Conditions { get; set; } = [];
    public string LogicExplanation { get; set; } = "";
    public int TotalFilters { get; set; }
    public List<ExplainGroupDetail>? Groups { get; set; }
}

// ── Feature 4 : Validate ─────────────────────────────────────────────────────

public class ValidateRequest
{
    public SelectionRuleDto? BuilderJson { get; set; }
    public string Question { get; set; } = "";
    // Optional: validate only a part of the selection (a specific group/sub-group)
    public SelectionRuleDto? PartialBuilderJson { get; set; }
}

public class ValidateResponse
{
    public bool IsValid { get; set; }
    public string Verdict { get; set; } = "";
    public List<string> MatchingConditions { get; set; } = [];
    public List<string> MissingConditions { get; set; } = [];
    public List<string> Suggestions { get; set; } = [];
}

// ═══════════════════════════════════════════════════════════════════
// AJOUT dans AiDtos.cs — Coller À LA FIN du fichier (avant la dernière })
// ═══════════════════════════════════════════════════════════════════

// ── Feature : Recommend Template ─────────────────────────────────────────────

public class TemplateChatMessage
{
    /// <summary>"user" ou "assistant"</summary>
    public string Role { get; set; } = "user";
    public string Content { get; set; } = "";
}

public class TemplateRecommendRequest
{
    /// <summary>Historique complet de la conversation (user + assistant)</summary>
    public List<TemplateChatMessage> Messages { get; set; } = [];
}

public class TemplateRecommendResponse
{
    /// <summary>"ASKING" = l'IA pose des questions | "RECOMMENDED" = l'IA a choisi</summary>
    public string Status { get; set; } = "ASKING";

    /// <summary>Message affiché à l'utilisateur (questions ou explication)</summary>
    public string Message { get; set; } = "";

    /// <summary>ID du template recommandé (null si pas encore décidé)</summary>
    public string? RecommendedTemplateId { get; set; }
}

// ── Feature : Generate Email Content ─────────────────────────────────────────

public class EmailCampaignBrief
{
    public string Title { get; set; } = "";
    public string? BrandName { get; set; }
    public string Description { get; set; } = "";
    public string Tone { get; set; } = "professionnel";
}

public class EmailAudienceContext
{
    public string Source { get; set; } = "current";
    public int? AudienceId { get; set; }
    public string? Name { get; set; }
    public string? Description { get; set; }
    public List<string>? Tags { get; set; }
    public string? Mode { get; set; }
    public int? Count { get; set; }
    public bool FilterByOptIn { get; set; }
    public SelectionRuleDto? Rules { get; set; }
    public string? Summary { get; set; }
}

public class EmailBlockData
{
    public string Id { get; set; } = "";
    public string Type { get; set; } = "";
    public string? Alt { get; set; }
    public string? ImageAlt { get; set; }
    public string? LogoText { get; set; }
    public string? Tagline { get; set; }
    public string? CurrentContent { get; set; }
    public string? CurrentText { get; set; }
    public string? Eyebrow { get; set; }
    public string? Title { get; set; }
    public string? Subtitle { get; set; }
    public string? ButtonText { get; set; }
    public string? Heading { get; set; }
    public string? LegalText { get; set; }
    public string? Address { get; set; }
    public string? Caption { get; set; }
    public string? Quote { get; set; }
    public string? Author { get; set; }
    public string? Role { get; set; }
    public List<EmailColumnData>? Columns { get; set; }
    public List<EmailProductData>? Products { get; set; }
    public List<EmailMenuItemData>? Items { get; set; }
    public List<EmailSocialLinkData>? Links { get; set; }
}

public class EmailColumnData
{
    public string Id { get; set; } = "";
    public string? Title { get; set; }
    public string? Text { get; set; }
    public string? ButtonText { get; set; }
}

public class EmailProductData
{
    public string Id { get; set; } = "";
    public string? Title { get; set; }
    public string? OriginalPrice { get; set; }
    public string? SalePrice { get; set; }
    public string? BadgeText { get; set; }
    public string? ButtonText { get; set; }
}

public class EmailMenuItemData
{
    public string Id { get; set; } = "";
    public string? Label { get; set; }
}

public class EmailSocialLinkData
{
    public string Id { get; set; } = "";
    public string? Network { get; set; }
    public string? Label { get; set; }
}

public class GenerateEmailContentRequest
{
    public string TemplateId { get; set; } = "";
    public EmailCampaignBrief Brief { get; set; } = new();
    public EmailAudienceContext? Audience { get; set; }
    public List<EmailBlockData> Blocks { get; set; } = [];
    public List<ConversationTurn> History { get; set; } = [];
}

public class BlockContentProposal
{
    public string BlockId { get; set; } = "";
    public string Type { get; set; } = "";
    public string? Alt { get; set; }
    public string? ImageAlt { get; set; }
    public string? LogoText { get; set; }
    public string? Tagline { get; set; }
    public string? Html { get; set; }
    public string? Text { get; set; }
    public string? Eyebrow { get; set; }
    public string? Title { get; set; }
    public string? Subtitle { get; set; }
    public string? ButtonText { get; set; }
    public string? Heading { get; set; }
    public string? LegalText { get; set; }
    public string? Address { get; set; }
    public string? Caption { get; set; }
    public string? Quote { get; set; }
    public string? Author { get; set; }
    public string? Role { get; set; }
    public List<EmailColumnData>? Columns { get; set; }
    public List<EmailProductData>? Products { get; set; }
    public List<EmailMenuItemData>? Items { get; set; }
    public List<EmailSocialLinkData>? Links { get; set; }
}

public class GenerateEmailContentResponse
{
    /// <summary>"READY" = content generated | "CLARIFYING" = AI is asking a question</summary>
    public string Status { get; set; } = "READY";
    public string Message { get; set; } = "";
    public string? SubjectSuggestion { get; set; }
    public string? PreheaderSuggestion { get; set; }
    /// <summary>2-3 CTA suggestions proposed by the AI (e.g. "Shop Now", "Discover the Collection")</summary>
    public List<string> CtaSuggestions { get; set; } = [];
    public List<BlockContentProposal> Blocks { get; set; } = [];
    public List<ConversationTurn>? History { get; set; }
}
