namespace TorootoAPI.Domain.Enums;

public enum KnowledgeCategory
{
    UserGuidance = 1,
    TarotInterpretation = 2
}

public enum KnowledgeDocumentStatus
{
    Pending = 1,
    Processing = 2,
    Indexed = 3,
    Failed = 4
}

public enum RagProviderPreference
{
    Gemini = 1,
    Groq = 2
}

public enum RagConsultationMode
{
    Interpretation = 1,
    Guidance = 2
}
