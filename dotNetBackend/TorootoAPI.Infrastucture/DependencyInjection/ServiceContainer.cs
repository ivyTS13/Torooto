using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using StackExchange.Redis;
using TorootoAPI.Application.Interfaces;
using TorootoAPI.Infrastucture.Models;
using TorootoAPI.Infrastucture.Repositories;
using TorootoAPI.Infrastucture.Services;

namespace TorootoAPI.Infrastucture.DependencyInjection;

public static class ServiceContainer
{
    public static IServiceCollection AddInfrastructureService(this IServiceCollection services, IConfiguration config)
    {
        var rawConnectionString = config.GetConnectionString("DefaultConnection");
        var npgsqlConnectionString = rawConnectionString;
        if (!string.IsNullOrWhiteSpace(rawConnectionString) &&
            !rawConnectionString.Contains("GSS Encryption Mode", StringComparison.OrdinalIgnoreCase))
        {
            try
            {
                var csBuilder = new NpgsqlConnectionStringBuilder(rawConnectionString)
                {
                    GssEncryptionMode = GssEncryptionMode.Disable
                };
                npgsqlConnectionString = csBuilder.ConnectionString;
            }
            catch
            {
                npgsqlConnectionString = rawConnectionString;
            }
        }

        services.AddDbContext<TorootoDBContext>(option =>
            option.UseNpgsql(
                npgsqlConnectionString,
                npgsqlOptionsAction =>
                {
                    npgsqlOptionsAction.EnableRetryOnFailure();
                    npgsqlOptionsAction.UseVector();
                }));

        services.AddScoped<IPileRepository, PileRepository>();
        services.AddScoped<ICardRepository, CardRepository>();
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IDeckRepository, DeckRepository>();
        services.AddScoped<IRagPolicyRepository, RagPolicyRepository>();
        services.AddScoped<IKnowledgeRepository, KnowledgeRepository>();
        services.AddScoped<IRagUsageRepository, RagUsageRepository>();
        services.AddScoped<IBlockedIpRepository, BlockedIpRepository>();
        services.AddScoped<ISecurityModerationGuard, SecurityModerationGuard>();

        services.AddMemoryCache();
        services.AddSingleton<MemoryCacheKeyRegistry>();

        services.AddScoped<IImageStorageService, ImageKitStorageService>();
        services.AddScoped<ICacheService, RedisCacheService>();
        services.AddScoped<IPasswordHasher, Argon2PasswordHasher>();
        services.AddScoped<ITokenService, JwtTokenService>();
        services.AddScoped<ICsvCardParser, CsvCardParser>();

        // Milestone 2: PDF Ingestion & Embedding Services
        services.AddHttpClient("GeminiEmbeddings", client =>
        {
            client.Timeout = TimeSpan.FromSeconds(45);
        });
        services.AddScoped<IPdfTextExtractor, PdfPigTextExtractor>();
        services.AddSingleton<ITextChunker, ContextualTextChunker>();
        services.AddScoped<IEmbeddingClient, GeminiEmbeddingClient>();
        services.AddSingleton<ITempPdfStaging, LocalTempPdfStaging>();
        services.AddSingleton<ChannelKnowledgeIngestionQueue>();
        services.AddSingleton<IKnowledgeIngestionQueue>(sp => sp.GetRequiredService<ChannelKnowledgeIngestionQueue>());
        services.AddHostedService<KnowledgeIngestionWorker>();

        // Milestone 3: Hybrid Retrieval, Atomic Quota & Resilient Multi-Provider Streaming
        services.AddHttpClient("GeminiChat", client =>
        {
            client.Timeout = TimeSpan.FromSeconds(60);
        });
        services.AddHttpClient("GroqChat", client =>
        {
            client.Timeout = TimeSpan.FromSeconds(60);
        });
        services.AddScoped<IKnowledgeSearchService, PostgresHybridSearchService>();
        services.AddScoped<IRagQuotaGuard, RedisRagQuotaGuard>();
        services.AddSingleton<ResilientLlmRouter>();
        services.AddSingleton<ILlmStreamingRouter>(sp => sp.GetRequiredService<ResilientLlmRouter>());
        services.AddSingleton<ILlmToolAgentRouter>(sp => sp.GetRequiredService<ResilientLlmRouter>());

        var rawRedisConnection = config.GetConnectionString("RedisConnection");
        var redisConnectionString = string.IsNullOrWhiteSpace(rawRedisConnection)
            ? "localhost:6379"
            : rawRedisConnection;

        var redisOptions = ConfigurationOptions.Parse(redisConnectionString);
        redisOptions.AbortOnConnectFail = false;
        if (!redisConnectionString.Contains("localhost", StringComparison.OrdinalIgnoreCase) &&
            !redisConnectionString.Contains("127.0.0.1", StringComparison.OrdinalIgnoreCase))
        {
            redisOptions.Ssl = true;
        }

        services.AddStackExchangeRedisCache(options =>
        {
            options.ConfigurationOptions = redisOptions.Clone();
            options.InstanceName = "Torooto";
        });

        services.AddSingleton<IConnectionMultiplexer>(_ =>
            ConnectionMultiplexer.Connect(redisOptions.Clone()));

        return services;
    }
}
