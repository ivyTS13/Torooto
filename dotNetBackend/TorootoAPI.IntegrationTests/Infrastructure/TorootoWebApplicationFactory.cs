using System.Collections.Concurrent;
using System.Net.Http.Headers;
using System.Runtime.CompilerServices;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using StackExchange.Redis;
using TorootoAPI.Application.Interfaces;
using TorootoAPI.Domain.Models;
using TorootoAPI.Infrastucture.Models;

namespace TorootoAPI.IntegrationTests.Infrastructure;

public sealed class RecordingCacheService : ICacheService
{
    private readonly ConcurrentDictionary<string, string> _store = new();
    public ConcurrentQueue<string> RemovedKeys { get; } = new();
    public ConcurrentQueue<string> RemovedPatterns { get; } = new();

    public Task<T?> GetAsync<T>(string key, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        if (_store.TryGetValue(key, out var json))
            return Task.FromResult(JsonSerializer.Deserialize<T>(json));

        return Task.FromResult<T?>(default);
    }

    public Task SetAsync<T>(
        string key,
        T data,
        TimeSpan? absoluteExpireTime = null,
        TimeSpan? slidingExpireTime = null,
        CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        _store[key] = JsonSerializer.Serialize(data);
        return Task.CompletedTask;
    }

    public Task RemoveAsync(string key, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        _store.TryRemove(key, out _);
        RemovedKeys.Enqueue(key);
        return Task.CompletedTask;
    }

    public Task RemoveByPatternAsync(string pattern, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        var needle = pattern.Replace("*", string.Empty, StringComparison.Ordinal);
        foreach (var key in _store.Keys)
        {
            if (key.Contains(needle, StringComparison.Ordinal))
                _store.TryRemove(key, out _);
        }

        RemovedPatterns.Enqueue(pattern);
        return Task.CompletedTask;
    }

    public bool ContainsKey(string key) => _store.ContainsKey(key);

    public void ResetTracking()
    {
        RemovedKeys.Clear();
        RemovedPatterns.Clear();
    }
}

public sealed class FakeImageStorageService : IImageStorageService
{
    public Task<string> UploadImageAsync(ImageUploadRequest request, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        return Task.FromResult($"https://ik.imagekit.io/test{request.Folder}/{request.FileName}");
    }
}

public sealed class FakeEmbeddingClient : IEmbeddingClient
{
    public Task<IReadOnlyList<float[]>> EmbedBatchAsync(
        IReadOnlyList<string> texts,
        string taskType = "RETRIEVAL_DOCUMENT",
        CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        IReadOnlyList<float[]> vectors = texts
            .Select(_ =>
            {
                var v = new float[768];
                v[0] = 1.0f;
                return v;
            })
            .ToList();
        return Task.FromResult(vectors);
    }
}

public sealed class FakeLlmStreamingRouter : ILlmStreamingRouter, ILlmToolAgentRouter
{
    public bool ForceFail { get; set; }
    public string LastSystemPrompt { get; private set; } = string.Empty;
    public string LastUserPrompt { get; private set; } = string.Empty;
    public int CallCount { get; private set; }
    public int ToolRoundCallCount { get; private set; }
    public Queue<LlmToolPlanAttempt> ScriptedToolRounds { get; } = new();
    public IReadOnlyList<string> TokensToStream { get; set; } =
    [
        "The Fool announces ",
        "a grounded beginning."
    ];

    public void Reset()
    {
        ForceFail = false;
        LastSystemPrompt = string.Empty;
        LastUserPrompt = string.Empty;
        CallCount = 0;
        ToolRoundCallCount = 0;
        ScriptedToolRounds.Clear();
    }

    public Task<LlmToolPlanAttempt> RunToolRoundAsync(
        LlmToolPlanRequest request,
        RagPolicySetting policy,
        CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        LastSystemPrompt = request.SystemPrompt;
        LastUserPrompt = request.UserPrompt;
        ToolRoundCallCount++;

        if (ForceFail || ScriptedToolRounds.Count == 0)
        {
            return Task.FromResult(new LlmToolPlanAttempt(
                false,
                policy.PrimaryProvider.ToString(),
                [],
                null,
                new LlmStreamUsage(),
                "No scripted tool round configured."));
        }

        return Task.FromResult(ScriptedToolRounds.Dequeue());
    }

    public Task<LlmStreamAttempt> OpenStreamAsync(
        LlmGenerationRequest request,
        RagPolicySetting policy,
        CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        LastSystemPrompt = request.SystemPrompt;
        LastUserPrompt = request.UserPrompt;
        CallCount++;

        if (ForceFail)
        {
            return Task.FromResult(new LlmStreamAttempt(
                false,
                "None",
                EmptyAsync(),
                "Simulated upstream outage."));
        }

        return Task.FromResult(new LlmStreamAttempt(
            true,
            policy.PrimaryProvider.ToString(),
            StreamTokensAsync(ct),
            null));
    }

    private async IAsyncEnumerable<string> StreamTokensAsync([EnumeratorCancellation] CancellationToken ct = default)
    {
        foreach (var token in TokensToStream)
        {
            ct.ThrowIfCancellationRequested();
            await Task.Yield();
            yield return token;
        }
    }

    private static async IAsyncEnumerable<string> EmptyAsync()
    {
        await Task.CompletedTask;
        yield break;
    }
}

public sealed class TorootoWebApplicationFactory : WebApplicationFactory<Program>
{
    private readonly string _databaseName = $"TorootoTestDb_{Guid.NewGuid():N}";

    public RecordingCacheService TestCache { get; } = new();
    public FakeImageStorageService TestImageStorage { get; } = new();
    public FakeLlmStreamingRouter TestLlmRouter { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.UseSetting("ConnectionStrings:DefaultConnection", "Host=localhost;Database=torooto_test;Username=test;Password=test");
        builder.UseSetting("ConnectionStrings:RedisConnection", "localhost:6379");
        builder.UseSetting("JwtSettings:Secret", "IntegrationTestJwtSecretKeyMustBeAtLeast32CharsLong!");
        builder.UseSetting("JwtSettings:Issuer", "TorootoTestIssuer");
        builder.UseSetting("JwtSettings:Audience", "TorootoTestAudience");
        builder.UseSetting("JwtSettings:ExpiryMinutes", "60");
        builder.UseSetting("ImageKit:PrivateKey", "test_private_key");

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<TorootoDBContext>>();
            services.RemoveAll<DbContextOptions>();
            services.RemoveAll<TorootoDBContext>();

            var efConfigDescriptors = services
                .Where(d => d.ServiceType.IsGenericType &&
                            d.ServiceType.GetGenericTypeDefinition().Name.StartsWith("IDbContextOptionsConfiguration", StringComparison.Ordinal))
                .ToList();

            foreach (var descriptor in efConfigDescriptors)
            {
                services.Remove(descriptor);
            }

            services.AddDbContext<TorootoDBContext>(options =>
                options.UseInMemoryDatabase(_databaseName));

            services.RemoveAll<IConnectionMultiplexer>();
            services.RemoveAll<ICacheService>();
            services.AddSingleton<ICacheService>(TestCache);

            services.RemoveAll<IImageStorageService>();
            services.AddSingleton<IImageStorageService>(TestImageStorage);

            services.RemoveAll<IEmbeddingClient>();
            services.AddSingleton<IEmbeddingClient, FakeEmbeddingClient>();

            services.RemoveAll<ILlmStreamingRouter>();
            services.RemoveAll<ILlmToolAgentRouter>();
            services.AddSingleton<ILlmStreamingRouter>(TestLlmRouter);
            services.AddSingleton<ILlmToolAgentRouter>(TestLlmRouter);
        });
    }

    public async Task WithDbContextAsync(Func<TorootoDBContext, IPasswordHasher, Task> action)
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<TorootoDBContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
        await db.Database.EnsureCreatedAsync();
        await action(db, hasher);
    }

    public HttpClient CreateAuthenticatedClient(User user)
    {
        using var scope = Services.CreateScope();
        var tokenService = scope.ServiceProvider.GetRequiredService<ITokenService>();
        var token = tokenService.GenerateJwtToken(user);

        var client = CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }
}
