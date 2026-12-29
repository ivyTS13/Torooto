const MAX_SAVED_MESSAGES = 40;
const MAX_CONTENT_LENGTH = 12000;
const MAX_CITATIONS_PER_MESSAGE = 10;
const MAX_EXCERPT_LENGTH = 400;

let hydratedSeq = 1;

export function serializeMessagesForPileSave(messages = []) {
  if (!Array.isArray(messages) || messages.length === 0) return [];

  return messages
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        !m.isStreaming &&
        !m.error &&
        typeof m.text === "string" &&
        m.text.trim().length > 0,
    )
    .slice(-MAX_SAVED_MESSAGES)
    .map((m) => {
      const provider =
        m.doneInfo?.provider || m.meta?.provider || m.provider || null;
      const rawCitations = Array.isArray(m.citations) ? m.citations : [];
      const citations = rawCitations
        .filter((c) => c && typeof c.title === "string" && c.title.trim())
        .slice(0, MAX_CITATIONS_PER_MESSAGE)
        .map((c) => ({
          document_id: c.document_id,
          title: c.title.trim().slice(0, 255),
          page_number: Math.max(0, Number(c.page_number) || 0),
          ...(c.section_heading
            ? { section_heading: String(c.section_heading).trim().slice(0, 255) }
            : {}),
          ...(typeof c.score === "number" ? { score: c.score } : {}),
          ...(c.excerpt
            ? { excerpt: String(c.excerpt).trim().slice(0, MAX_EXCERPT_LENGTH) }
            : {}),
        }));

      return {
        role: m.role,
        content: m.text.trim().slice(0, MAX_CONTENT_LENGTH),
        ...(m.createdAtUtc ? { created_at_utc: m.createdAtUtc } : {}),
        ...(provider ? { provider: String(provider).trim().slice(0, 32) } : {}),
        ...(citations.length > 0 ? { citations } : {}),
      };
    });
}

export function hydrateMessagesFromPile(savedMessages = []) {
  if (!Array.isArray(savedMessages) || savedMessages.length === 0) return [];

  return savedMessages
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0,
    )
    .map((m) => {
      const id = `saved-${hydratedSeq++}`;
      const createdAtUtc = m.created_at_utc ?? m.createdAtUtc ?? null;

      if (m.role === "user") {
        return {
          id,
          role: "user",
          text: m.content,
          createdAtUtc,
        };
      }

      const provider = m.provider || null;
      const citations = Array.isArray(m.citations) ? m.citations : [];

      return {
        id,
        role: "assistant",
        text: m.content,
        createdAtUtc,
        citations,
        steps: [],
        advisorAction: null,
        meta: provider
          ? {
              mode: "Interpretation",
              cache_hit: provider === "Cache",
              degraded_retrieval_only: provider === "RetrievalOnly",
              provider,
              retrieved_chunk_count: citations.length,
            }
          : null,
        doneInfo: provider
          ? {
              provider,
              from_cache: provider === "Cache",
            }
          : null,
        error: null,
        isStreaming: false,
      };
    });
}
