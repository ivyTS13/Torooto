using TorootoAPI.Domain.Enums;

namespace TorootoAPI.Domain.Models;

public class RagPolicySetting
{
    public static readonly Guid DefaultSettingId = new("00000000-0000-0000-0000-000000000001");

    private RagPolicySetting() { }

    public Guid SettingId { get; private set; }
    public bool IsEnabled { get; private set; }
    public int DailyLimitPerUser { get; private set; }
    public int GlobalDailyLimit { get; private set; }
    public int CooldownSeconds { get; private set; }
    public bool AllowGuestAccess { get; private set; }
    public int GuestDailyLimitPerIp { get; private set; }
    public int MaxQuestionLength { get; private set; }
    public int TopK { get; private set; }
    public double MinSimilarityThreshold { get; private set; }
    public int MaxOutputTokens { get; private set; }
    public int MaxPdfSizeMb { get; private set; }
    public int MaxPdfPages { get; private set; }
    public RagProviderPreference PrimaryProvider { get; private set; }
    public bool EnableFallback { get; private set; }
    public int KnowledgeVersion { get; private set; }
    public DateTime UpdatedAt { get; private set; }

    public static RagPolicySetting CreateDefault(DateTime utcNow)
    {
        return new RagPolicySetting
        {
            SettingId = DefaultSettingId,
            IsEnabled = true,
            DailyLimitPerUser = 3,
            GlobalDailyLimit = 300,
            CooldownSeconds = 30,
            AllowGuestAccess = false,
            GuestDailyLimitPerIp = 1,
            MaxQuestionLength = 300,
            TopK = 5,
            MinSimilarityThreshold = 0.55,
            MaxOutputTokens = 1500,
            MaxPdfSizeMb = 5,
            MaxPdfPages = 80,
            PrimaryProvider = RagProviderPreference.Gemini,
            EnableFallback = true,
            KnowledgeVersion = 1,
            UpdatedAt = utcNow
        };
    }

    public void UpdatePolicy(
        bool isEnabled,
        int dailyLimitPerUser,
        int globalDailyLimit,
        int cooldownSeconds,
        bool allowGuestAccess,
        int guestDailyLimitPerIp,
        int maxQuestionLength,
        int topK,
        double minSimilarityThreshold,
        int maxOutputTokens,
        int maxPdfSizeMb,
        int maxPdfPages,
        RagProviderPreference primaryProvider,
        bool enableFallback,
        DateTime utcNow)
    {
        if (dailyLimitPerUser < 0 || dailyLimitPerUser > 100)
            throw new ArgumentOutOfRangeException(nameof(dailyLimitPerUser), "Daily limit per user must be between 0 and 100.");
        if (globalDailyLimit < 0 || globalDailyLimit > 5000)
            throw new ArgumentOutOfRangeException(nameof(globalDailyLimit), "Global daily limit must be between 0 and 5000.");
        if (cooldownSeconds < 0 || cooldownSeconds > 3600)
            throw new ArgumentOutOfRangeException(nameof(cooldownSeconds), "Cooldown seconds must be between 0 and 3600.");
        if (guestDailyLimitPerIp < 0 || guestDailyLimitPerIp > 20)
            throw new ArgumentOutOfRangeException(nameof(guestDailyLimitPerIp), "Guest daily limit must be between 0 and 20.");
        if (maxQuestionLength < 50 || maxQuestionLength > 1000)
            throw new ArgumentOutOfRangeException(nameof(maxQuestionLength), "Max question length must be between 50 and 1000.");
        if (topK < 1 || topK > 12)
            throw new ArgumentOutOfRangeException(nameof(topK), "TopK must be between 1 and 12.");
        if (minSimilarityThreshold < 0.1 || minSimilarityThreshold > 0.95)
            throw new ArgumentOutOfRangeException(nameof(minSimilarityThreshold), "Similarity threshold must be between 0.10 and 0.95.");
        if (maxOutputTokens < 100 || maxOutputTokens > 4096)
            throw new ArgumentOutOfRangeException(nameof(maxOutputTokens), "Max output tokens must be between 100 and 4096.");
        if (maxPdfSizeMb < 1 || maxPdfSizeMb > 25)
            throw new ArgumentOutOfRangeException(nameof(maxPdfSizeMb), "Max PDF size (MB) must be between 1 and 25.");
        if (maxPdfPages < 1 || maxPdfPages > 300)
            throw new ArgumentOutOfRangeException(nameof(maxPdfPages), "Max PDF pages must be between 1 and 300.");

        IsEnabled = isEnabled;
        DailyLimitPerUser = dailyLimitPerUser;
        GlobalDailyLimit = globalDailyLimit;
        CooldownSeconds = cooldownSeconds;
        AllowGuestAccess = allowGuestAccess;
        GuestDailyLimitPerIp = guestDailyLimitPerIp;
        MaxQuestionLength = maxQuestionLength;
        TopK = topK;
        MinSimilarityThreshold = Math.Round(minSimilarityThreshold, 2, MidpointRounding.AwayFromZero);
        MaxOutputTokens = maxOutputTokens;
        MaxPdfSizeMb = maxPdfSizeMb;
        MaxPdfPages = maxPdfPages;
        PrimaryProvider = primaryProvider;
        EnableFallback = enableFallback;
        UpdatedAt = utcNow;
    }

    public int IncrementKnowledgeVersion(DateTime utcNow)
    {
        KnowledgeVersion += 1;
        UpdatedAt = utcNow;
        return KnowledgeVersion;
    }
}
