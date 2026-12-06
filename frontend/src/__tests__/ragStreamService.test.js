import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  extractSseFrames,
  streamRagConsultation,
  fetchRagQuotaStatus,
} from "../services/ragStreamService";

function createSseStream(chunks) {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
}

describe("ragStreamService", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("extractSseFrames parses CRLF frames cleanly and preserves incomplete trailing buffer", () => {
    const firstPass = extractSseFrames(
      'event: meta\r\ndata: {"provider":"Gemini"}\r\n\r\nevent: delta\ndata: {"text":"The ',
    );

    expect(firstPass.events).toHaveLength(1);
    expect(firstPass.events[0]).toEqual({
      event: "meta",
      data: { provider: "Gemini" },
    });
    expect(firstPass.remainder).toBe('event: delta\ndata: {"text":"The ');

    const secondPass = extractSseFrames(`${firstPass.remainder}Fool"}\n\n`);
    expect(secondPass.events).toHaveLength(1);
    expect(secondPass.events[0]).toEqual({
      event: "delta",
      data: { text: "The Fool" },
    });
    expect(secondPass.remainder).toBe("");
  });

  it("streamRagConsultation streams incremental SSE events with Bearer authorization", async () => {
    const sseBody = createSseStream([
      'event: meta\ndata: {"mode":"Interpretation","cache_hit":false,"degraded_retrieval_only":false,"provider":"Gemini","retrieved_chunk_count":1}\n\n',
      'event: citations\ndata: [{"document_id":"doc-1","title":"Rider Compendium","page_number":7,"section_heading":"Arcana","score":0.0325,"excerpt":"Trust the open path."}]\n\n',
      'event: delta\ndata: {"text":"Step forward "}\n\nevent: del',
      'ta\ndata: {"text":"with clarity."}\n\n',
      'event: done\ndata: {"remaining_today":2,"cooldown_seconds":30,"provider":"Gemini","latency_ms":140,"from_cache":false}\n\n',
    ]);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      body: sseBody,
    });
    vi.stubGlobal("fetch", fetchMock);

    const received = [];
    await streamRagConsultation(
      "/rag/interpret",
      { cards: [{ card_id: "c1", reversed_card: false, position: 0 }] },
      {
        token: "jwt-123",
        onEvent: (event, data) => received.push({ event, data }),
      },
    );

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/rag\/interpret$/),
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer jwt-123",
          Accept: "text/event-stream",
        }),
      }),
    );

    expect(received.map((e) => e.event)).toEqual([
      "meta",
      "citations",
      "delta",
      "delta",
      "done",
    ]);
    expect(received[2].data.text + received[3].data.text).toBe(
      "Step forward with clarity.",
    );
  });

  it("throws informative structured errors on 429 rate-limit and quota failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 429,
        json: async () => ({
          title: "Rag.CooldownActive",
          detail: "Please wait 18s before consulting the archive again.",
        }),
      }),
    );

    await expect(
      streamRagConsultation("/rag/guide", { question: "How do I save?" }),
    ).rejects.toMatchObject({
      status: 429,
      code: "Rag.CooldownActive",
      message: "Please wait 18s before consulting the archive again.",
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: { is_enabled: true, remaining_today: 3, daily_limit: 3 },
        }),
      }),
    );

    const quota = await fetchRagQuotaStatus("jwt-123");
    expect(quota.remaining_today).toBe(3);
  });
});
