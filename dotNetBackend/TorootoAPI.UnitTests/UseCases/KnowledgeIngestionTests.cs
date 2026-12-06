using System.Net;
using System.Text;
using Microsoft.Extensions.Configuration;
using Moq;
using TorootoAPI.Application.DTOs.Rag;
using TorootoAPI.Application.Interfaces;
using TorootoAPI.Application.UseCases;
using TorootoAPI.Domain.Common;
using TorootoAPI.Domain.Enums;
using TorootoAPI.Domain.Models;
using TorootoAPI.Infrastucture.Services;
using Xunit;

namespace TorootoAPI.UnitTests.UseCases;

public sealed class KnowledgeIngestionTests
{
    [Fact]
    public async Task UploadPdfAsync_Rejects_InvalidSignature_Oversized_And_Duplicate_And_Stages_Valid_Pdf()
    {
        var knowledgeRepo = new Mock<IKnowledgeRepository>();
        var deckRepo = new Mock<IDeckRepository>();
        var policyRepo = new Mock<IRagPolicyRepository>();
        var cache = new Mock<ICacheService>();
        var extractor = new Mock<IPdfTextExtractor>();
        var chunker = new Mock<ITextChunker>();
        var embedClient = new Mock<IEmbeddingClient>();
        var staging = new Mock<ITempPdfStaging>();
        var queue = new Mock<IKnowledgeIngestionQueue>();

        policyRepo.Setup(r => r.GetActivePolicyAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(RagPolicySetting.CreateDefault(DateTime.UtcNow));

        var sut = new KnowledgeManagementService(
            knowledgeRepo.Object,
            deckRepo.Object,
            policyRepo.Object,
            cache.Object,
            extractor.Object,
            chunker.Object,
            embedClient.Object,
            staging.Object,
            queue.Object);

        // 1. Wrong magic bytes rejected
        await using var fakeStream = new MemoryStream(Encoding.UTF8.GetBytes("NOT_A_PDF_DOCUMENT"));
        var badSig = await sut.UploadPdfAsync(new KnowledgeUploadCommand("Fake", "UserGuidance", null, fakeStream, "fake.pdf", fakeStream.Length));
        Assert.True(badSig.IsFailure);
        Assert.Contains("signature", badSig.Error.Message, StringComparison.OrdinalIgnoreCase);

        // 2. Oversized rejected before buffering
        await using var tinyStream = new MemoryStream("%PDF-1.4\n%%EOF"u8.ToArray());
        var oversized = await sut.UploadPdfAsync(new KnowledgeUploadCommand("Huge", "UserGuidance", null, tinyStream, "huge.pdf", 10 * 1024 * 1024));
        Assert.True(oversized.IsFailure);
        Assert.Contains("limit", oversized.Error.Message, StringComparison.OrdinalIgnoreCase);

        // 3. Valid PDF -> staged & enqueued
        var validPdfBytes = "%PDF-1.4\n1 0 obj <<>> endobj\n%%EOF"u8.ToArray();
        await using var validStream = new MemoryStream(validPdfBytes);
        staging.Setup(s => s.SaveTempPdfAsync(It.IsAny<Guid>(), It.IsAny<Stream>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync("/tmp/doc.pdf");

        var ok = await sut.UploadPdfAsync(new KnowledgeUploadCommand("", "TarotInterpretation", null, validStream, "Rider_Waite_Guide.pdf", validPdfBytes.Length));
        Assert.True(ok.IsSuccess);
        Assert.Equal("Rider_Waite_Guide", ok.Value.Title);
        Assert.Equal("Pending", ok.Value.Status);
        knowledgeRepo.Verify(r => r.AddDocumentAsync(It.IsAny<KnowledgeDocument>(), It.IsAny<CancellationToken>()), Times.Once);
        queue.Verify(q => q.EnqueueAsync(It.IsAny<KnowledgeIngestionJob>(), It.IsAny<CancellationToken>()), Times.Once);

        // 4. Duplicate SHA-256 rejected as Conflict
        var duplicateDoc = KnowledgeDocument.Create("Existing Guide", KnowledgeCategory.TarotInterpretation, ok.Value.Sha256Hash, validPdfBytes.Length, DateTime.UtcNow);
        knowledgeRepo.Setup(r => r.GetActiveBySha256Async(ok.Value.Sha256Hash, It.IsAny<CancellationToken>()))
            .ReturnsAsync(duplicateDoc);

        await using var dupStream = new MemoryStream(validPdfBytes);
        var dupResult = await sut.UploadPdfAsync(new KnowledgeUploadCommand("Copy", "TarotInterpretation", null, dupStream, "copy.pdf", validPdfBytes.Length));
        Assert.True(dupResult.IsFailure);
        Assert.Equal(ErrorType.Conflict, dupResult.Error.Type);
    }

    [Fact]
    public async Task ProcessDocumentAsync_Fails_ScannedPdf_And_Indexes_TextPdf_With_VersionBump()
    {
        var now = DateTime.UtcNow;
        var doc = KnowledgeDocument.Create("Tarot Compendium", KnowledgeCategory.TarotInterpretation, "sha123", 1024, now);
        var policy = RagPolicySetting.CreateDefault(now);

        var knowledgeRepo = new Mock<IKnowledgeRepository>();
        knowledgeRepo.Setup(r => r.GetDocumentByIdAsync(doc.DocumentId, It.IsAny<CancellationToken>())).ReturnsAsync(doc);

        var policyRepo = new Mock<IRagPolicyRepository>();
        policyRepo.Setup(r => r.GetActivePolicyAsync(It.IsAny<CancellationToken>())).ReturnsAsync(policy);
        policyRepo.Setup(r => r.GetTrackedPolicyAsync(It.IsAny<CancellationToken>())).ReturnsAsync(policy);

        var cache = new Mock<ICacheService>();
        var extractor = new Mock<IPdfTextExtractor>();
        var chunker = new ContextualTextChunker();
        var embedClient = new Mock<IEmbeddingClient>();

        var sut = new KnowledgeManagementService(
            knowledgeRepo.Object,
            Mock.Of<IDeckRepository>(),
            policyRepo.Object,
            cache.Object,
            extractor.Object,
            chunker,
            embedClient.Object,
            Mock.Of<ITempPdfStaging>(),
            Mock.Of<IKnowledgeIngestionQueue>());

        // Scanned PDF (< 25 chars/page)
        extractor.Setup(e => e.ExtractPagesAsync(It.IsAny<Stream>(), It.IsAny<int>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new PdfExtractionResult(2, [new PdfPageContent(1, "   "), new PdfPageContent(2, "ab")]));

        await using var dummyStream = new MemoryStream([1, 2, 3]);
        await sut.ProcessDocumentAsync(doc.DocumentId, dummyStream);

        Assert.Equal(KnowledgeDocumentStatus.Failed, doc.Status);
        Assert.Contains("No selectable text layer", doc.FailureReason);
        knowledgeRepo.Verify(r => r.ReplaceChunksAsync(It.IsAny<Guid>(), It.IsAny<IReadOnlyList<KnowledgeChunk>>(), It.IsAny<CancellationToken>()), Times.Never);

        // Searchable text PDF -> indexed cleanly
        extractor.Setup(e => e.ExtractPagesAsync(It.IsAny<Stream>(), It.IsAny<int>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new PdfExtractionResult(
                1,
                [new PdfPageContent(1, "The Tower Reversed\n\nWhen The Tower appears reversed in a reading, internal upheaval resists outward change and calls for deliberate restructuring.")]));

        embedClient.Setup(e => e.EmbedBatchAsync(It.IsAny<IReadOnlyList<string>>(), "RETRIEVAL_DOCUMENT", It.IsAny<CancellationToken>()))
            .ReturnsAsync((IReadOnlyList<string> texts, string _, CancellationToken _) =>
                texts.Select(_ => new float[768]).ToList());

        await sut.ProcessDocumentAsync(doc.DocumentId, dummyStream);

        Assert.Equal(KnowledgeDocumentStatus.Indexed, doc.Status);
        Assert.Equal(1, doc.PageCount);
        Assert.True(doc.ChunkCount >= 1);
        Assert.Equal(2, policy.KnowledgeVersion);
        knowledgeRepo.Verify(r => r.ReplaceChunksAsync(doc.DocumentId, It.Is<IReadOnlyList<KnowledgeChunk>>(c => c.Count >= 1), It.IsAny<CancellationToken>()), Times.Once);
        cache.Verify(c => c.RemoveAsync(RagPolicyService.ActivePolicyCacheKey, It.IsAny<CancellationToken>()), Times.Once);
        cache.Verify(c => c.RemoveByPatternAsync("rag:response:*", It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task PdfPigTextExtractor_Extracts_Synthetic_Pdf_And_ContextualChunker_Preserves_Overlaps()
    {
        var pdfBytes = BuildMinimalSinglePagePdf("Tarot Spread Basics and Card Symbolism");
        await using var stream = new MemoryStream(pdfBytes);

        var extractor = new PdfPigTextExtractor();
        var extracted = await extractor.ExtractPagesAsync(stream, maxPages: 10);

        Assert.Equal(1, extracted.PageCount);
        Assert.Single(extracted.Pages);
        Assert.Contains("Tarot Spread Basics", extracted.Pages[0].Text);

        // Generate 420-word page to verify overlap split across multiple chunks
        var longBody = string.Join(' ', Enumerable.Range(1, 420).Select(i => $"arcana{i}"));
        var pages = new List<PdfPageContent>
        {
            new(1, $"Reversed Card Theory\n\n{longBody}")
        };

        var chunker = new ContextualTextChunker();
        var chunks = chunker.ChunkPages("Studio Handbook", pages);

        Assert.True(chunks.Count >= 2);
        Assert.Equal("Reversed Card Theory", chunks[0].SectionHeading);
        Assert.StartsWith("[Source: Studio Handbook | Page 1 | Reversed Card Theory]", chunks[0].Content);
        Assert.Contains("arcana300", chunks[1].Content);
    }

    [Fact]
    public async Task GeminiEmbeddingClient_Sends_ApiKeyHeader_Retries_429_And_L2Normalizes()
    {
        var unit = GeminiEmbeddingClient.L2Normalize([3f, 4f]);
        Assert.Equal(0.6f, unit[0], 4);
        Assert.Equal(0.8f, unit[1], 4);

        var attempts = 0;
        string? capturedHeaderKey = null;
        string? capturedUri = null;

        var handler = new StubHttpMessageHandler((req, _) =>
        {
            attempts++;
            capturedUri = req.RequestUri?.ToString();
            capturedHeaderKey = req.Headers.TryGetValues("x-goog-api-key", out var vals) ? vals.FirstOrDefault() : null;

            if (attempts == 1)
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.TooManyRequests));

            const string okJson = """{"embeddings":[{"values":[3.0,4.0]}]}""";
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(okJson, Encoding.UTF8, "application/json")
            });
        });

        var clientFactory = new Mock<IHttpClientFactory>();
        clientFactory.Setup(f => f.CreateClient("GeminiEmbeddings"))
            .Returns(new HttpClient(handler));

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Gemini:ApiKey"] = "test-secret-key",
                ["Gemini:EmbeddingModel"] = "gemini-embedding-001"
            })
            .Build();

        var sut = new GeminiEmbeddingClient(clientFactory.Object, config);
        var vectors = await sut.EmbedBatchAsync(["Hello Tarot"], "RETRIEVAL_QUERY");

        Assert.Equal(2, attempts);
        Assert.Equal("test-secret-key", capturedHeaderKey);
        Assert.DoesNotContain("test-secret-key", capturedUri);
        Assert.Single(vectors);
        Assert.Equal(0.6f, vectors[0][0], 4);
        Assert.Equal(0.8f, vectors[0][1], 4);
    }

    public static byte[] BuildMinimalSinglePagePdf(string text)
    {
        var escaped = text.Replace("\\", "\\\\").Replace("(", "\\(").Replace(")", "\\)");
        var streamContent = $"BT /F1 12 Tf 72 720 Td ({escaped}) Tj ET\n";
        var objects = new[]
        {
            "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
            "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
            "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
            $"4 0 obj\n<< /Length {Encoding.ASCII.GetByteCount(streamContent)} >>\nstream\n{streamContent}endstream\nendobj\n",
            "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"
        };

        var sb = new StringBuilder("%PDF-1.4\n");
        var offsets = new List<int> { 0 };
        foreach (var obj in objects)
        {
            offsets.Add(Encoding.ASCII.GetByteCount(sb.ToString()));
            sb.Append(obj);
        }

        var xrefOffset = Encoding.ASCII.GetByteCount(sb.ToString());
        sb.Append($"xref\n0 {objects.Length + 1}\n0000000000 65535 f \n");
        for (var i = 1; i <= objects.Length; i++)
        {
            sb.Append($"{offsets[i]:D10} 00000 n \n");
        }

        sb.Append($"trailer\n<< /Size {objects.Length + 1} /Root 1 0 R >>\nstartxref\n{xrefOffset}\n%%EOF\n");
        return Encoding.ASCII.GetBytes(sb.ToString());
    }

    private sealed class StubHttpMessageHandler(
        Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> handler) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => handler(request, cancellationToken);
    }
}
