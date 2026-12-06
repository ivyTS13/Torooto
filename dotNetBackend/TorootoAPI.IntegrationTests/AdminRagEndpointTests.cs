using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using TorootoAPI.Domain.Enums;
using TorootoAPI.Domain.Models;
using TorootoAPI.IntegrationTests.Infrastructure;
using Xunit;

namespace TorootoAPI.IntegrationTests;

public sealed class AdminRagEndpointTests(TorootoWebApplicationFactory factory)
    : IClassFixture<TorootoWebApplicationFactory>
{
    private static async Task<(User Admin, User Regular)> SeedUsersAsync(TorootoWebApplicationFactory factory)
    {
        User? admin = null;
        User? regular = null;

        await factory.WithDbContextAsync(async (db, hasher) =>
        {
            admin = User.Create($"ragadmin_{Guid.NewGuid():N}@example.com", hasher.Hash("Admin123!"), "Archivist", null, null);
            typeof(User).GetProperty(nameof(User.IsSuperuser))!.SetValue(admin, true);

            regular = User.Create($"raguser_{Guid.NewGuid():N}@example.com", hasher.Hash("User123!"), "Seeker", null, null);
            db.Users.AddRange(admin, regular);
            await db.SaveChangesAsync();
        });

        return (admin!, regular!);
    }

    [Fact]
    public async Task RagPolicyEndpoints_Enforce_SuperUser_Auth_And_Update_SnakeCase_Settings()
    {
        var (admin, regular) = await SeedUsersAsync(factory);

        // 1. Unauthenticated -> 401
        using var anonClient = factory.CreateClient();
        var anonResponse = await anonClient.GetAsync("/admin/rag/settings");
        Assert.Equal(HttpStatusCode.Unauthorized, anonResponse.StatusCode);

        // 2. Non-admin -> 403
        using var regularClient = factory.CreateAuthenticatedClient(regular);
        var forbiddenResponse = await regularClient.GetAsync("/admin/rag/settings");
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenResponse.StatusCode);

        // 3. SuperUser GET -> 200 with snake_case defaults
        using var adminClient = factory.CreateAuthenticatedClient(admin);
        var getResponse = await adminClient.GetAsync("/admin/rag/settings");
        Assert.Equal(HttpStatusCode.OK, getResponse.StatusCode);

        using var getJson = JsonDocument.Parse(await getResponse.Content.ReadAsStringAsync());
        var data = getJson.RootElement.GetProperty("data");
        Assert.True(data.GetProperty("is_enabled").GetBoolean());
        Assert.Equal(3, data.GetProperty("daily_limit_per_user").GetInt32());
        Assert.Equal("Gemini", data.GetProperty("primary_provider").GetString());

        // 4. SuperUser invalid PUT -> 400
        var invalidPut = await adminClient.PutAsJsonAsync("/admin/rag/settings", new
        {
            is_enabled = true,
            daily_limit_per_user = 250,
            global_daily_limit = 300,
            cooldown_seconds = 30,
            allow_guest_access = false,
            guest_daily_limit_per_ip = 1,
            max_question_length = 300,
            top_k = 5,
            min_similarity_threshold = 0.55,
            max_output_tokens = 700,
            max_pdf_size_mb = 5,
            max_pdf_pages = 80,
            primary_provider = "Gemini",
            enable_fallback = true
        });
        Assert.Equal(HttpStatusCode.BadRequest, invalidPut.StatusCode);

        // 5. SuperUser valid PUT -> 200 and persists updated policy
        var validPut = await adminClient.PutAsJsonAsync("/admin/rag/settings", new
        {
            is_enabled = false,
            daily_limit_per_user = 8,
            global_daily_limit = 600,
            cooldown_seconds = 45,
            allow_guest_access = true,
            guest_daily_limit_per_ip = 2,
            max_question_length = 450,
            top_k = 6,
            min_similarity_threshold = 0.6,
            max_output_tokens = 900,
            max_pdf_size_mb = 10,
            max_pdf_pages = 120,
            primary_provider = "Groq",
            enable_fallback = false
        });
        Assert.Equal(HttpStatusCode.OK, validPut.StatusCode);

        using var putJson = JsonDocument.Parse(await validPut.Content.ReadAsStringAsync());
        var updated = putJson.RootElement.GetProperty("data");
        Assert.False(updated.GetProperty("is_enabled").GetBoolean());
        Assert.Equal(8, updated.GetProperty("daily_limit_per_user").GetInt32());
        Assert.Equal("Groq", updated.GetProperty("primary_provider").GetString());
        Assert.Equal(0.6, updated.GetProperty("min_similarity_threshold").GetDouble());
    }

    [Fact]
    public async Task DbContext_InMemory_Persists_KnowledgeDocument_Chunks_And_UsageLogs()
    {
        Guid docId = Guid.Empty;
        Guid chunkId = Guid.Empty;

        await factory.WithDbContextAsync(async (db, _) =>
        {
            var now = DateTime.UtcNow;
            var doc = KnowledgeDocument.Create("Tarot Handbook", KnowledgeCategory.UserGuidance, "hash123", 1024, now);
            var chunk = KnowledgeChunk.Create(doc.DocumentId, 0, 1, "How to shuffle cards.", 6, "Setup", [0.25f, 0.75f]);
            var usage = RagUsageLog.Create(RagConsultationMode.Guidance, "Gemini", 420, 3, true, now);

            db.KnowledgeDocuments.Add(doc);
            db.KnowledgeChunks.Add(chunk);
            db.RagUsageLogs.Add(usage);
            await db.SaveChangesAsync();

            docId = doc.DocumentId;
            chunkId = chunk.ChunkId;
        });

        await factory.WithDbContextAsync(async (db, _) =>
        {
            var savedChunk = await db.KnowledgeChunks.FindAsync(chunkId);
            Assert.NotNull(savedChunk);
            Assert.Equal(docId, savedChunk.DocumentId);
            Assert.NotNull(savedChunk.Embedding);
            Assert.Equal([0.25f, 0.75f], savedChunk.Embedding);
        });
    }

    [Fact]
    public async Task KnowledgePdfEndpoints_Enforce_SuperUser_Auth_Validate_Pdf_And_Queue_Ingestion()
    {
        var (admin, regular) = await SeedUsersAsync(factory);

        using var anonClient = factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonClient.GetAsync("/admin/rag/documents")).StatusCode);

        using var regularClient = factory.CreateAuthenticatedClient(regular);
        Assert.Equal(HttpStatusCode.Forbidden, (await regularClient.GetAsync("/admin/rag/documents")).StatusCode);

        using var adminClient = factory.CreateAuthenticatedClient(admin);

        // Non-PDF file rejected with 400
        using (var invalidForm = new MultipartFormDataContent())
        using (var fakeFile = new ByteArrayContent(Encoding.UTF8.GetBytes("not a pdf")))
        {
            fakeFile.Headers.ContentType = MediaTypeHeaderValue.Parse("application/pdf");
            invalidForm.Add(fakeFile, "file", "fake.pdf");
            invalidForm.Add(new StringContent("UserGuidance"), "category");
            var badResp = await adminClient.PostAsync("/admin/rag/documents", invalidForm);
            Assert.Equal(HttpStatusCode.BadRequest, badResp.StatusCode);
        }

        // Authentic minimal PDF queued with 202 Accepted
        var pdfBytes = "%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\n%%EOF\n"u8.ToArray();
        Guid uploadedDocId;
        using (var validForm = new MultipartFormDataContent())
        using (var pdfContent = new ByteArrayContent(pdfBytes))
        {
            pdfContent.Headers.ContentType = MediaTypeHeaderValue.Parse("application/pdf");
            validForm.Add(pdfContent, "file", "Torooto_Manual.pdf");
            validForm.Add(new StringContent("User Guidance Manual"), "title");
            validForm.Add(new StringContent("UserGuidance"), "category");

            var uploadResp = await adminClient.PostAsync("/admin/rag/documents", validForm);
            Assert.Equal(HttpStatusCode.Accepted, uploadResp.StatusCode);

            using var uploadJson = JsonDocument.Parse(await uploadResp.Content.ReadAsStringAsync());
            var docData = uploadJson.RootElement.GetProperty("data");
            Assert.Equal("User Guidance Manual", docData.GetProperty("title").GetString());
            Assert.Equal("UserGuidance", docData.GetProperty("category").GetString());
            uploadedDocId = docData.GetProperty("document_id").GetGuid();
        }

        var listResp = await adminClient.GetAsync("/admin/rag/documents?category=UserGuidance");
        Assert.Equal(HttpStatusCode.OK, listResp.StatusCode);

        var detailResp = await adminClient.GetAsync($"/admin/rag/documents/{uploadedDocId}");
        Assert.Equal(HttpStatusCode.OK, detailResp.StatusCode);

        var deleteResp = await adminClient.DeleteAsync($"/admin/rag/documents/{uploadedDocId}");
        Assert.Equal(HttpStatusCode.OK, deleteResp.StatusCode);

        var afterDelete = await adminClient.GetAsync($"/admin/rag/documents/{uploadedDocId}");
        Assert.Equal(HttpStatusCode.NotFound, afterDelete.StatusCode);
    }

    [Fact]
    public async Task Admin_Security_Report_Limit_Override_Ban_And_Ip_Block_Are_Enforced_Immediately()
    {
        var (admin, regular) = await SeedUsersAsync(factory);
        var suspiciousIpHash = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(Encoding.UTF8.GetBytes("unknown"))).ToLowerInvariant();

        await factory.WithDbContextAsync(async (db, _) =>
        {
            db.RagUsageLogs.Add(RagUsageLog.Create(
                RagConsultationMode.Interpretation,
                "Gemini",
                512,
                5,
                true,
                DateTime.UtcNow.AddMinutes(-10),
                regular.Id,
                suspiciousIpHash,
                null,
                "203.113.45.x",
                1200,
                800,
                0.00236m));
            await db.SaveChangesAsync();
        });

        using var adminClient = factory.CreateAuthenticatedClient(admin);
        using var regularClient = factory.CreateAuthenticatedClient(regular);

        // 1. Report returns token metrics & user row
        var reportResp = await adminClient.GetAsync("/admin/rag/reports?days=7");
        Assert.Equal(HttpStatusCode.OK, reportResp.StatusCode);
        using (var reportJson = JsonDocument.Parse(await reportResp.Content.ReadAsStringAsync()))
        {
            var data = reportJson.RootElement.GetProperty("data");
            Assert.True(data.GetProperty("summary").GetProperty("total_tokens").GetInt64() >= 2000);
            Assert.Contains(
                data.GetProperty("users").EnumerateArray(),
                u => u.GetProperty("user_id").GetGuid() == regular.Id);
        }

        // 2. Raise user daily limit and verify /rag/quota reflects new limit immediately
        var limitResp = await adminClient.PutAsJsonAsync($"/admin/rag/users/{regular.Id}/limit", new
        {
            custom_daily_limit = 15
        });
        Assert.Equal(HttpStatusCode.OK, limitResp.StatusCode);

        var quotaAfterOverride = await regularClient.GetAsync("/rag/quota");
        Assert.Equal(HttpStatusCode.OK, quotaAfterOverride.StatusCode);
        using (var qJson = JsonDocument.Parse(await quotaAfterOverride.Content.ReadAsStringAsync()))
        {
            Assert.Equal(15, qJson.RootElement.GetProperty("data").GetProperty("daily_limit").GetInt32());
        }

        // 3. Ban user -> immediately blocks active JWT AND login, then unban restores access
        var banResp = await adminClient.PostAsJsonAsync($"/admin/rag/users/{regular.Id}/ban", new
        {
            reason = "Automated token farming"
        });
        Assert.Equal(HttpStatusCode.OK, banResp.StatusCode);

        var activeJwtAfterBan = await regularClient.GetAsync("/users/me");
        Assert.Equal(HttpStatusCode.Forbidden, activeJwtAfterBan.StatusCode);

        var publicClient = factory.CreateClient();
        var loginWhileBanned = await publicClient.PostAsJsonAsync("/auth/jwt/login", new
        {
            email = regular.Email,
            password = "User123!"
        });
        Assert.Equal(HttpStatusCode.Forbidden, loginWhileBanned.StatusCode);

        var unbanResp = await adminClient.PostAsync($"/admin/rag/users/{regular.Id}/unban", null);
        Assert.Equal(HttpStatusCode.OK, unbanResp.StatusCode);

        var activeJwtAfterUnban = await regularClient.GetAsync("/users/me");
        Assert.Equal(HttpStatusCode.OK, activeJwtAfterUnban.StatusCode);

        // 4. Block IP hash -> regular user blocked with 403 while admin /admin route stays exempt, then unblock restores
        var blockIpResp = await adminClient.PostAsJsonAsync("/admin/rag/blocked-ips", new
        {
            ip_hash = suspiciousIpHash,
            ip_preview = "unknown (test)",
            reason = "Sybil attack",
            expires_hours = 24
        });
        Assert.Equal(HttpStatusCode.OK, blockIpResp.StatusCode);

        var blockedRegularCall = await regularClient.GetAsync("/rag/quota");
        Assert.Equal(HttpStatusCode.Forbidden, blockedRegularCall.StatusCode);

        var unblockIpResp = await adminClient.DeleteAsync($"/admin/rag/blocked-ips/{suspiciousIpHash}");
        Assert.Equal(HttpStatusCode.OK, unblockIpResp.StatusCode);

        var unblockedRegularCall = await regularClient.GetAsync("/rag/quota");
        Assert.Equal(HttpStatusCode.OK, unblockedRegularCall.StatusCode);
    }
}
