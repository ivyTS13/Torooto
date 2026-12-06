using System.Threading.Channels;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using TorootoAPI.Application.Interfaces;
using TorootoAPI.Application.UseCases;

namespace TorootoAPI.Infrastucture.Services;

public sealed class LocalTempPdfStaging : ITempPdfStaging
{
    private readonly string _stagingDir = Path.Combine(Path.GetTempPath(), "torooto_rag_staging");

    public async Task<string> SaveTempPdfAsync(Guid documentId, Stream pdfStream, CancellationToken ct = default)
    {
        Directory.CreateDirectory(_stagingDir);
        var path = Path.Combine(_stagingDir, $"{documentId:N}.pdf");

        if (pdfStream.CanSeek)
            pdfStream.Position = 0;

        await using var fileStream = new FileStream(
            path,
            FileMode.Create,
            FileAccess.Write,
            FileShare.None,
            bufferSize: 81920,
            useAsync: true);

        await pdfStream.CopyToAsync(fileStream, ct);
        return path;
    }

    public Stream OpenRead(string stagingKey) =>
        new FileStream(
            stagingKey,
            FileMode.Open,
            FileAccess.Read,
            FileShare.Read,
            bufferSize: 81920,
            useAsync: true);

    public void DeleteTempPdf(string stagingKey)
    {
        if (string.IsNullOrWhiteSpace(stagingKey))
            return;

        try
        {
            if (File.Exists(stagingKey))
                File.Delete(stagingKey);
        }
        catch
        {
            // Temp cleanup failure should never crash ingestion flow
        }
    }
}

public sealed class ChannelKnowledgeIngestionQueue : IKnowledgeIngestionQueue
{
    private readonly Channel<KnowledgeIngestionJob> _channel = Channel.CreateBounded<KnowledgeIngestionJob>(
        new BoundedChannelOptions(50)
        {
            SingleReader = true,
            SingleWriter = false,
            FullMode = BoundedChannelFullMode.Wait
        });

    public ChannelReader<KnowledgeIngestionJob> Reader => _channel.Reader;

    public ValueTask EnqueueAsync(KnowledgeIngestionJob job, CancellationToken ct = default) =>
        _channel.Writer.WriteAsync(job, ct);
}

public sealed class KnowledgeIngestionWorker(
    ChannelKnowledgeIngestionQueue queue,
    IServiceScopeFactory scopeFactory,
    ITempPdfStaging tempPdfStaging,
    ILogger<KnowledgeIngestionWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await RecoverStaleDocumentsAsync(stoppingToken);

        await foreach (var job in queue.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var knowledgeService = scope.ServiceProvider.GetRequiredService<IKnowledgeManagementService>();

                await using var stream = tempPdfStaging.OpenRead(job.StagingKey);
                await knowledgeService.ProcessDocumentAsync(job.DocumentId, stream, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Unhandled failure ingesting knowledge document {DocumentId}", job.DocumentId);
            }
            finally
            {
                tempPdfStaging.DeleteTempPdf(job.StagingKey);
            }
        }
    }

    private async Task RecoverStaleDocumentsAsync(CancellationToken ct)
    {
        try
        {
            using var scope = scopeFactory.CreateScope();
            var repo = scope.ServiceProvider.GetRequiredService<IKnowledgeRepository>();
            var stale = await repo.ListStaleInFlightDocumentsAsync(ct);
            if (stale.Count == 0)
                return;

            var utcNow = DateTime.UtcNow;
            foreach (var doc in stale)
            {
                doc.MarkFailed("Interrupted during previous server restart; please re-upload.", utcNow);
            }

            await repo.SaveChangesAsync(ct);
        }
        catch (Exception ex)
        {
            // Non-fatal: e.g., when test host starts prior to EnsureCreated
            logger.LogDebug(ex, "Skipped stale knowledge document recovery on startup.");
        }
    }
}
