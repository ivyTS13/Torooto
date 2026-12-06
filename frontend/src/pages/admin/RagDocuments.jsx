import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, X } from "lucide-react";
import useRagAdminStore from "../../stores/ragAdminStore";
import useDeckStore from "../../stores/deckStore";

const CATEGORY_FILTERS = [
  { key: "", label: "All Sources" },
  { key: "TarotInterpretation", label: "Tarot Books" },
  { key: "UserGuidance", label: "User Guides" },
];

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 KB";
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function StatusBadge({ status }) {
  if (status === "Indexed") {
    return (
      <span className="inline-flex items-center gap-2 font-sans text-xs font-medium text-emerald-300">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        <span>Indexed</span>
      </span>
    );
  }
  if (status === "Processing" || status === "Pending") {
    return (
      <span className="inline-flex items-center gap-2 font-sans text-xs font-medium text-[#DFC285]">
        <Loader2 size={12} className="animate-spin" />
        <span>{status}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 font-sans text-xs font-medium text-[#E4B8B0]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#E4B8B0]" />
      <span>Failed</span>
    </span>
  );
}

export default function RagDocuments() {
  const documents = useRagAdminStore((s) => s.documents);
  const selectedDocumentDetail = useRagAdminStore((s) => s.selectedDocumentDetail);
  const isDocumentsLoading = useRagAdminStore((s) => s.isDocumentsLoading);
  const isDetailLoading = useRagAdminStore((s) => s.isDetailLoading);
  const isUploading = useRagAdminStore((s) => s.isUploading);
  const error = useRagAdminStore((s) => s.error);
  const fetchDocuments = useRagAdminStore((s) => s.fetchDocuments);
  const fetchDocumentDetail = useRagAdminStore((s) => s.fetchDocumentDetail);
  const uploadDocument = useRagAdminStore((s) => s.uploadDocument);
  const deleteDocument = useRagAdminStore((s) => s.deleteDocument);
  const clearError = useRagAdminStore((s) => s.clearError);
  const clearDocumentDetail = useRagAdminStore((s) => s.clearDocumentDetail);

  const decks = useDeckStore((s) => s.decks);
  const fetchDecks = useDeckStore((s) => s.fetchDecks);

  const [activeFilter, setActiveFilter] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("TarotInterpretation");
  const [deckId, setDeckId] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [notice, setNotice] = useState(null);
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const [docToDelete, setDocToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    fetchDecks();
  }, [fetchDecks]);

  useEffect(() => {
    fetchDocuments(activeFilter || null);
  }, [activeFilter, fetchDocuments]);

  const hasInFlightDocs = useMemo(
    () =>
      documents.some(
        (d) => d.status === "Pending" || d.status === "Processing",
      ),
    [documents],
  );

  const stats = useMemo(() => {
    let indexed = 0;
    let totalChunks = 0;
    for (const d of documents) {
      if (d.status === "Indexed") indexed++;
      totalChunks += Number(d.chunk_count || 0);
    }
    return { total: documents.length, indexed, totalChunks };
  }, [documents]);

  useEffect(() => {
    if (!hasInFlightDocs) return undefined;
    const timer = setInterval(() => {
      fetchDocuments(activeFilter || null, { silent: true });
    }, 3000);
    return () => clearInterval(timer);
  }, [hasInFlightDocs, activeFilter, fetchDocuments]);

  useEffect(() => {
    if (!isInspectorOpen && !docToDelete) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !isDeleting) {
        setIsInspectorOpen(false);
        clearDocumentDetail();
        setDocToDelete(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isInspectorOpen, docToDelete, isDeleting, clearDocumentDetail]);

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;

    clearError();
    setNotice(null);

    const res = await uploadDocument({
      title,
      category,
      deckId: category === "TarotInterpretation" && deckId ? deckId : null,
      file: selectedFile,
    });

    if (res.success) {
      setTitle("");
      setDeckId("");
      setSelectedFile(null);
      setNotice(
        `Queued "${res.data?.title || selectedFile.name}" for background extraction and embedding.`,
      );
      if (activeFilter && activeFilter !== category) {
        setActiveFilter("");
      }
    }
  };

  const handleInspect = async (docId) => {
    clearError();
    setIsInspectorOpen(true);
    await fetchDocumentDetail(docId);
  };

  const confirmDelete = async () => {
    if (!docToDelete) return;
    setIsDeleting(true);
    const res = await deleteDocument(docToDelete.document_id);
    setIsDeleting(false);
    if (res.success) {
      setDocToDelete(null);
      setNotice("Removed document and updated RAG knowledge version.");
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto font-sans text-[#EDE7DC] space-y-6">
      {/* Clean Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl tracking-[0.06em] uppercase text-[#F7F3EB]">
            PDF Knowledge Library
          </h1>
          <p className="text-sm text-[#9E9689] mt-1">
            Upload searchable Tarot books and user guides for hybrid retrieval and chat synthesis.
          </p>
        </div>

        <Link
          to="/admin/rag/settings"
          className="inline-flex items-center justify-center rounded-sm border border-white/[0.12] bg-[#131217] hover:border-[#C5A059]/60 px-4 py-2 text-xs font-medium text-[#F5F0E6] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
        >
          AI Settings
        </Link>
      </header>

      {/* Unboxed Metric Strip */}
      <div className="flex flex-wrap items-center gap-6 sm:gap-10 border-y border-white/[0.08] py-3.5 text-xs">
        <div className="flex items-baseline gap-2">
          <span className="text-[#9E9689]">Documents</span>
          <span className="font-mono text-base font-medium text-[#F5F0E6] tabular-nums">
            {stats.total}
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-[#9E9689]">Indexed</span>
          <span className="font-mono text-base font-medium text-emerald-300 tabular-nums">
            {stats.indexed}
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-[#9E9689]">Searchable Chunks</span>
          <span className="font-mono text-base font-medium text-[#DFC285] tabular-nums">
            {stats.totalChunks}
          </span>
        </div>
        {hasInFlightDocs && (
          <div className="ml-auto inline-flex items-center gap-2 text-xs text-[#DFC285]">
            <Loader2 size={13} className="animate-spin" />
            <span>Indexing in background</span>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="border-l-2 border-[#8B3A32] bg-[#5E1914]/25 px-4 py-3 flex items-center justify-between gap-4 text-sm text-[#F2DCD8]"
        >
          <span className="break-words">{error}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={clearError}
            className="text-[#9E9689] hover:text-[#F5F0E6] rounded-sm p-1 shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="border-l-2 border-[#C5A059] bg-[#C5A059]/10 px-4 py-3 flex items-center justify-between gap-4 text-sm text-[#F5F0E6]"
        >
          <span>{notice}</span>
          <button
            type="button"
            aria-label="Dismiss status notice"
            onClick={() => setNotice(null)}
            className="text-[#9E9689] hover:text-[#F5F0E6] rounded-sm p-1 shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Asymmetric Console Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Document Table & Filters */}
        <div className="lg:col-span-8 space-y-4">
          <div
            role="group"
            aria-label="Filter documents by category"
            className="flex items-center gap-1 border-b border-white/[0.08]"
          >
            {CATEGORY_FILTERS.map((item) => {
              const active = activeFilter === item.key;
              return (
                <button
                  key={item.key || "all"}
                  type="button"
                  onClick={() => setActiveFilter(item.key)}
                  className={`relative px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059] ${
                    active
                      ? "text-[#DFC285]"
                      : "text-[#9E9689] hover:text-[#F5F0E6]"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-px h-0.5 bg-[#C5A059]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="rounded-sm border border-white/[0.08] bg-[#131217] overflow-hidden">
            {isDocumentsLoading && documents.length === 0 ? (
              <div className="py-16 flex flex-col items-center justify-center gap-3">
                <Loader2
                  className="animate-spin text-[#C5A059]"
                  size={24}
                  strokeWidth={1.7}
                />
                <p className="text-xs text-[#9E9689]">
                  Loading knowledge documents…
                </p>
              </div>
            ) : documents.length === 0 ? (
              <div className="py-16 px-6 text-center space-y-2">
                <p className="text-sm font-medium text-[#DFD8CC]">
                  No documents uploaded yet
                </p>
                <p className="text-xs text-[#9E9689]">
                  Use the upload panel to ingest a text-based User Guide or Tarot book.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Stacked List */}
                <div className="block md:hidden divide-y divide-white/[0.07]">
                  {documents.map((doc) => (
                    <article key={doc.document_id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-sm font-medium text-[#F5F0E6] break-words">
                            {doc.title}
                          </h3>
                          <p className="text-xs text-[#9E9689] mt-0.5">
                            {doc.category === "UserGuidance"
                              ? "User Guidance"
                              : "Tarot Book"}
                            {doc.deck_name ? ` — ${doc.deck_name}` : ""}
                          </p>
                        </div>
                        <StatusBadge status={doc.status} />
                      </div>

                      <p className="font-mono text-xs text-[#9E9689] tabular-nums">
                        {formatBytes(doc.file_size_bytes)} · {doc.page_count} pp ·{" "}
                        {doc.chunk_count} chunks
                      </p>

                      {doc.failure_reason && (
                        <p className="border-l-2 border-[#8B3A32] bg-[#5E1914]/25 px-3 py-2 text-xs text-[#E4B8B0]">
                          {doc.failure_reason}
                        </p>
                      )}

                      <div className="pt-2 border-t border-white/[0.07] flex justify-end gap-4">
                        <button
                          type="button"
                          onClick={() => handleInspect(doc.document_id)}
                          className="text-xs font-medium text-[#DFC285] hover:text-[#F7F3EB] transition-colors"
                          aria-label={`Inspect chunks of ${doc.title}`}
                        >
                          Chunks
                        </button>
                        <button
                          type="button"
                          onClick={() => setDocToDelete(doc)}
                          className="text-xs font-medium text-[#E4B8B0] hover:text-[#F7F3EB] transition-colors"
                          aria-label={`Delete ${doc.title}`}
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="border-b border-white/[0.08] bg-[#17161D] text-xs font-medium text-[#9E9689]">
                      <tr>
                        <th className="px-5 py-3">Document</th>
                        <th className="px-5 py-3">Scope</th>
                        <th className="px-5 py-3">Pages / Chunks</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] text-sm">
                      {documents.map((doc) => (
                        <tr
                          key={doc.document_id}
                          className="hover:bg-white/[0.025] transition-colors"
                        >
                          <td className="px-5 py-3.5">
                            <div className="font-medium text-[#F5F0E6]">
                              {doc.title}
                            </div>
                            {doc.failure_reason ? (
                              <div className="mt-1 text-xs text-[#E4B8B0] max-w-sm">
                                {doc.failure_reason}
                              </div>
                            ) : (
                              <div className="font-mono text-xs text-[#8E867B] mt-0.5 tabular-nums">
                                {formatBytes(doc.file_size_bytes)}
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-[#CFC7BA]">
                            <span>
                              {doc.category === "UserGuidance"
                                ? "User Guide"
                                : "Tarot Book"}
                            </span>
                            {doc.deck_name && (
                              <div className="text-xs text-[#9E9689] mt-0.5">
                                Deck: {doc.deck_name}
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-3.5 font-mono text-xs text-[#B8AFA3] tabular-nums">
                            {doc.page_count} pp · {doc.chunk_count} chunks
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusBadge status={doc.status} />
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="flex justify-end gap-4">
                              <button
                                type="button"
                                onClick={() => handleInspect(doc.document_id)}
                                className="text-xs font-medium text-[#DFC285] hover:text-[#F7F3EB] transition-colors rounded-sm px-1.5 py-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                                aria-label={`Inspect chunks of ${doc.title}`}
                              >
                                Chunks
                              </button>
                              <button
                                type="button"
                                onClick={() => setDocToDelete(doc)}
                                className="text-xs font-medium text-[#9E9689] hover:text-[#E4B8B0] transition-colors rounded-sm px-1.5 py-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                                aria-label={`Delete ${doc.title}`}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right: Sticky Upload Panel */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 rounded-sm border border-white/[0.08] bg-[#131217] p-5 space-y-5">
          <div className="border-b border-white/[0.08] pb-3">
            <h2 className="text-sm font-semibold text-[#F5F0E6]">
              Upload Searchable PDF
            </h2>
            <p className="text-xs text-[#9E9689] mt-0.5">
              Text-based PDFs are chunked and embedded automatically.
            </p>
          </div>

          <form onSubmit={handleUploadSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="pdf-title-input"
                className="block text-xs font-medium text-[#CFC7BA]"
              >
                Document Title
              </label>
              <input
                id="pdf-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Optional — defaults to filename"
                className="w-full rounded-sm border border-white/[0.1] bg-[#0B0A0E] px-3 py-2 text-sm text-[#F5F0E6] placeholder-[#7A7267] focus:border-[#C5A059] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pdf-category-select"
                className="block text-xs font-medium text-[#CFC7BA]"
              >
                Knowledge Scope
              </label>
              <select
                id="pdf-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-sm border border-white/[0.1] bg-[#0B0A0E] px-3 py-2 text-sm text-[#F5F0E6] focus:border-[#C5A059] focus:outline-none"
              >
                <option value="TarotInterpretation">
                  Tarot Interpretation &amp; Spread Books
                </option>
                <option value="UserGuidance">
                  User Guidance &amp; App Manual
                </option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pdf-deck-select"
                className="block text-xs font-medium text-[#CFC7BA]"
              >
                Linked Deck (Optional)
              </label>
              <select
                id="pdf-deck-select"
                disabled={category !== "TarotInterpretation"}
                value={category === "TarotInterpretation" ? deckId : ""}
                onChange={(e) => setDeckId(e.target.value)}
                className="w-full rounded-sm border border-white/[0.1] bg-[#0B0A0E] px-3 py-2 text-sm text-[#F5F0E6] focus:border-[#C5A059] focus:outline-none disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <option value="">All Tarot Decks (General)</option>
                {decks.map((d) => (
                  <option key={d.deck_id} value={d.deck_id}>
                    {d.deck_name}
                  </option>
                ))}
              </select>
            </div>

            <label
              htmlFor="pdf-file-input"
              className="block cursor-pointer rounded-sm border border-dashed border-white/[0.18] hover:border-[#C5A059]/60 bg-[#0B0A0E]/70 p-3.5 transition-colors"
            >
              <span className="block text-xs font-medium text-[#F5F0E6] truncate">
                {selectedFile
                  ? selectedFile.name
                  : "Choose a text-based PDF file…"}
              </span>
              <span className="block font-mono text-[11px] text-[#8E867B] tabular-nums mt-0.5">
                {selectedFile
                  ? `${formatBytes(selectedFile.size)} ready`
                  : "Scanned image-only PDFs are rejected"}
              </span>
              <input
                id="pdf-file-input"
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>

            <button
              type="submit"
              disabled={!selectedFile || isUploading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-sm bg-[#C5A059] hover:bg-[#D2B06B] disabled:opacity-45 px-4 py-2.5 text-xs font-semibold text-[#0B0A0E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8E2D5]"
            >
              {isUploading && <Loader2 size={15} className="animate-spin" />}
              <span>{isUploading ? "Uploading…" : "Queue PDF"}</span>
            </button>
          </form>
        </aside>
      </div>

      {/* Chunk Inspector Dialog */}
      {isInspectorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 overscroll-contain"
          onClick={() => {
            setIsInspectorOpen(false);
            clearDocumentDetail();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="chunk-inspector-title"
            style={{ overscrollBehavior: "contain" }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[88dvh] rounded-sm border border-[#C5A059]/25 bg-[#131217] shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="px-5 py-4 border-b border-white/[0.08] bg-[#17161D] flex justify-between items-center shrink-0">
              <div className="min-w-0 pr-3">
                <h2
                  id="chunk-inspector-title"
                  className="text-base font-semibold text-[#F5F0E6] truncate"
                >
                  {selectedDocumentDetail?.document?.title || "Extracted Passages"}
                </h2>
                {selectedDocumentDetail?.document && (
                  <p className="font-mono text-xs text-[#9E9689] tabular-nums mt-0.5">
                    {selectedDocumentDetail.chunks?.length || 0} chunks ·{" "}
                    {selectedDocumentDetail.document.page_count} pages
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="Close chunk inspector"
                onClick={() => {
                  setIsInspectorOpen(false);
                  clearDocumentDetail();
                }}
                className="p-1.5 rounded-sm text-[#9E9689] hover:text-[#F5F0E6] hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
              >
                <X size={17} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-3">
              {isDetailLoading ? (
                <div className="py-16 flex flex-col items-center gap-3">
                  <Loader2 className="animate-spin text-[#C5A059]" size={24} />
                  <p className="text-xs text-[#9E9689]">Loading chunks…</p>
                </div>
              ) : !selectedDocumentDetail?.chunks?.length ? (
                <p className="py-12 text-center text-sm text-[#9E9689]">
                  No indexed chunks found for this document yet.
                </p>
              ) : (
                selectedDocumentDetail.chunks.map((chunk) => (
                  <article
                    key={chunk.chunk_id}
                    className="rounded-sm border border-white/[0.08] bg-[#0B0A0E] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="text-[#DFC285] tabular-nums">
                        Chunk #{chunk.chunk_index + 1} · Page {chunk.page_number}
                        {chunk.section_heading
                          ? ` · ${chunk.section_heading}`
                          : ""}
                      </span>
                      <span className="text-[#8E867B] tabular-nums">
                        ~{chunk.token_estimate} tokens ·{" "}
                        {chunk.has_embedding ? "768d Vector" : "Unembedded"}
                      </span>
                    </div>
                    <p className="font-sans text-[13.5px] text-[#E5DFD3] whitespace-pre-line leading-relaxed">
                      {chunk.content}
                    </p>
                  </article>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {docToDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 overscroll-contain"
          onClick={() => !isDeleting && setDocToDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-doc-title"
            style={{ overscrollBehavior: "contain" }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-sm border border-[#C5A059]/25 bg-[#131217] p-6 space-y-4 shadow-2xl"
          >
            <div>
              <h2
                id="delete-doc-title"
                className="text-base font-semibold text-[#F5F0E6]"
              >
                Remove PDF?
              </h2>
              <p className="text-xs text-[#9E9689] mt-0.5">
                This removes its passages from retrieval. Deleting{" "}
                <span className="font-medium text-[#F5F0E6]">
                  &ldquo;{docToDelete.title}&rdquo;
                </span>{" "}
                invalidates cached answers using it.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDocToDelete(null)}
                disabled={isDeleting}
                className="rounded-sm border border-white/[0.12] bg-[#1A1821] px-4 py-2 text-xs font-medium text-[#CFC7BA] hover:text-[#F5F0E6]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={isDeleting}
                className="rounded-sm border border-[#8B3A32] bg-[#5E1914] hover:bg-[#74211B] px-4 py-2 text-xs font-medium text-[#F5F0E6] transition-colors disabled:opacity-50"
              >
                {isDeleting ? "Removing…" : "Remove PDF"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
