import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, X } from "lucide-react";
import useRagAdminStore from "../../stores/ragAdminStore";
import useDeckStore from "../../stores/deckStore";
import useLocaleStore from "../../stores/localeStore";
import { t } from "../../i18n/translations";

const CATEGORY_FILTERS = [
  { key: "", labelKey: "adminDocs.filterAll" },
  { key: "TarotInterpretation", labelKey: "adminDocs.filterTarot" },
  { key: "UserGuidance", labelKey: "adminDocs.filterGuide" },
];

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 KB";
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function StatusBadge({ status, locale }) {
  if (status === "Indexed") {
    return (
      <span className="inline-flex items-center gap-2 font-sans text-xs font-medium text-sage">
        <span className="h-1.5 w-1.5 rounded-full bg-sage" />
        <span>{t(locale, "adminDocs.statusIndexed")}</span>
      </span>
    );
  }
  if (status === "Processing" || status === "Pending") {
    return (
      <span className="inline-flex items-center gap-2 font-sans text-xs font-medium text-bronze">
        <Loader2 size={12} className="animate-spin" />
        <span>
          {status === "Processing"
            ? t(locale, "adminDocs.statusProcessing")
            : t(locale, "adminDocs.statusPending")}
        </span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 font-sans text-xs font-medium text-carmine">
      <span className="h-1.5 w-1.5 rounded-full bg-danger-bg" />
      <span>{t(locale, "adminDocs.statusFailed")}</span>
    </span>
  );
}

export default function RagDocuments() {
  const locale = useLocaleStore((s) => s.locale);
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
        t(locale, "adminDocs.queuedNotice", {
          title: res.data?.title || selectedFile.name,
        }),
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
      setNotice(t(locale, "adminDocs.deletedNotice"));
    }
  };

  return (
    <div className="w-full flex-1 flex flex-col font-sans text-ink">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 sm:px-6 lg:px-8 py-5 border-b border-ink/10">
        <div>
          <h1 className="font-serif text-3xl font-normal text-ink">
            {t(locale, "adminDocs.title")}
          </h1>
          <p className="text-sm text-umber mt-0.5">
            {t(locale, "adminDocs.subtitle")}
          </p>
        </div>

        <Link
          to="/admin/rag/settings"
          className="inline-flex items-center justify-center border border-ink/18 bg-surface hover:bg-stone px-4 py-2 text-xs font-medium text-ink transition-colors shrink-0"
        >
          {t(locale, "adminDocs.aiSettings")}
        </Link>
      </header>

      {/* Flush KPI Strip */}
      <div className="flex flex-wrap items-center gap-6 sm:gap-10 border-b border-ink/10 px-5 sm:px-6 lg:px-8 py-3 text-xs">
        <div className="flex items-baseline gap-2">
          <span className="text-umber">
            {t(locale, "adminDocs.kpiDocuments")}
          </span>
          <span className="font-mono text-sm font-medium text-ink tabular-nums">
            {stats.total}
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-umber">
            {t(locale, "adminDocs.kpiIndexed")}
          </span>
          <span className="font-mono text-sm font-medium text-sage tabular-nums">
            {stats.indexed}
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-umber">
            {t(locale, "adminDocs.kpiChunks")}
          </span>
          <span className="font-mono text-sm font-medium text-bronze tabular-nums">
            {stats.totalChunks}
          </span>
        </div>
        {hasInFlightDocs && (
          <div className="ml-auto inline-flex items-center gap-2 text-xs text-bronze">
            <Loader2 size={13} className="animate-spin" />
            <span>{t(locale, "adminDocs.indexingBg")}</span>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="border-b border-carmine/25 bg-carmine/[0.08] px-5 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4 text-sm text-carmine"
        >
          <span className="break-words">{error}</span>
          <button
            type="button"
            aria-label={t(locale, "adminDocs.dismissErrorAria")}
            onClick={clearError}
            className="text-umber hover:text-ink p-1 shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-ink/10 bg-stone/70 px-5 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4 text-sm text-ink"
        >
          <span>{notice}</span>
          <button
            type="button"
            aria-label={t(locale, "adminDocs.dismissNoticeAria")}
            onClick={() => setNotice(null)}
            className="text-umber hover:text-ink p-1 shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Full-Width Flush Split Workspace (Zero Box-in-Box) */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px] lg:divide-x divide-ink/10">
        {/* Left: Flush Filter Tabs + Document Ledger */}
        <div className="min-w-0 flex flex-col">
          <div
            role="group"
            aria-label="Filter documents by category"
            className="flex items-center gap-5 border-b border-ink/10 px-5 sm:px-6 lg:px-8"
          >
            {CATEGORY_FILTERS.map((item) => {
              const active = activeFilter === item.key;
              return (
                <button
                  key={item.key || "all"}
                  type="button"
                  onClick={() => setActiveFilter(item.key)}
                  className={`relative py-3 text-xs transition-colors ${
                    active
                      ? "font-semibold text-ink"
                      : "text-umber hover:text-ink"
                  }`}
                >
                  {t(locale, item.labelKey)}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[1.5px] bg-ink"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex-1">
            {isDocumentsLoading && documents.length === 0 ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3">
                <Loader2 className="animate-spin text-ink" size={22} strokeWidth={1.7} />
                <p className="text-xs text-umber">
                  {t(locale, "adminDocs.loading")}
                </p>
              </div>
            ) : documents.length === 0 ? (
              <div className="py-20 px-6 text-center space-y-1.5">
                <p className="text-sm font-medium text-ink">
                  {t(locale, "adminDocs.emptyTitle")}
                </p>
                <p className="text-xs text-umber">
                  {t(locale, "adminDocs.emptyDesc")}
                </p>
              </div>
            ) : (
              <>
                <div className="block md:hidden divide-y divide-ink/10 border-b border-ink/10">
                  {documents.map((doc) => (
                    <article key={doc.document_id} className="px-5 py-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-sm font-medium text-ink break-words">
                            {doc.title}
                          </h3>
                          <p className="text-xs text-umber mt-0.5">
                            {doc.category === "UserGuidance"
                              ? t(locale, "adminDocs.scopeGuidanceLong")
                              : t(locale, "adminDocs.scopeTarot")}
                            {doc.deck_name ? ` — ${doc.deck_name}` : ""}
                          </p>
                        </div>
                        <StatusBadge status={doc.status} locale={locale} />
                      </div>

                      <p className="font-mono text-xs text-umber tabular-nums">
                        {formatBytes(doc.file_size_bytes)} ·{" "}
                        {t(locale, "adminDocs.pagesChunksFmt", {
                          pages: doc.page_count,
                          chunks: doc.chunk_count,
                        })}
                      </p>

                      {doc.failure_reason && (
                        <p className="border-l-2 border-carmine bg-carmine/[0.07] px-3 py-2 text-xs text-carmine">
                          {doc.failure_reason}
                        </p>
                      )}

                      <div className="pt-1 flex justify-end gap-4">
                        <button
                          type="button"
                          onClick={() => handleInspect(doc.document_id)}
                          className="text-xs font-medium text-ink hover:text-bronze"
                          aria-label={t(locale, "adminDocs.inspectAria", {
                            title: doc.title,
                          })}
                        >
                          {t(locale, "adminDocs.chunksBtn")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDocToDelete(doc)}
                          className="text-xs font-medium text-carmine"
                          aria-label={t(locale, "adminDocs.deleteAria", {
                            title: doc.title,
                          })}
                        >
                          {t(locale, "adminDocs.deleteBtn")}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="border-b border-ink/10 text-[11px] font-mono uppercase tracking-[0.12em] text-umber">
                      <tr>
                        <th className="px-6 lg:px-8 py-3 font-medium">
                          {t(locale, "adminDocs.colDocument")}
                        </th>
                        <th className="px-4 py-3 font-medium whitespace-nowrap">
                          {t(locale, "adminDocs.colScope")}
                        </th>
                        <th className="px-4 py-3 font-medium whitespace-nowrap">
                          {t(locale, "adminDocs.colPagesChunks")}
                        </th>
                        <th className="px-4 py-3 font-medium whitespace-nowrap">
                          {t(locale, "adminDocs.colStatus")}
                        </th>
                        <th className="px-6 lg:px-8 py-3 font-medium text-right whitespace-nowrap">
                          {t(locale, "adminDocs.colActions")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink/08 text-sm">
                      {documents.map((doc) => (
                        <tr
                          key={doc.document_id}
                          className="hover:bg-stone/55 transition-colors"
                        >
                          <td className="px-6 lg:px-8 py-3.5 max-w-[260px] xl:max-w-sm">
                            <div className="font-medium text-ink break-words [overflow-wrap:anywhere]">
                              {doc.title}
                            </div>
                            {doc.failure_reason ? (
                              <div className="mt-1 text-xs text-carmine break-words">
                                {doc.failure_reason}
                              </div>
                            ) : (
                              <div className="font-mono text-xs text-umber mt-0.5 tabular-nums">
                                {formatBytes(doc.file_size_bytes)}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-umber whitespace-nowrap">
                            <span>
                              {doc.category === "UserGuidance"
                                ? t(locale, "adminDocs.scopeGuide")
                                : t(locale, "adminDocs.scopeTarot")}
                            </span>
                            {doc.deck_name && (
                              <div className="text-xs text-muted mt-0.5 whitespace-normal">
                                {t(locale, "adminDocs.deckLabel", {
                                  name: doc.deck_name,
                                })}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-xs text-umber tabular-nums whitespace-nowrap">
                            {t(locale, "adminDocs.pagesChunksFmt", {
                              pages: doc.page_count,
                              chunks: doc.chunk_count,
                            })}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <StatusBadge status={doc.status} locale={locale} />
                          </td>
                          <td className="px-6 lg:px-8 py-3.5 text-right whitespace-nowrap">
                            <div className="flex justify-end gap-4">
                              <button
                                type="button"
                                onClick={() => handleInspect(doc.document_id)}
                                className="text-xs font-medium text-ink hover:text-bronze"
                                aria-label={t(locale, "adminDocs.inspectAria", {
                                  title: doc.title,
                                })}
                              >
                                {t(locale, "adminDocs.chunksBtn")}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDocToDelete(doc)}
                                className="text-xs font-medium text-umber hover:text-carmine"
                                aria-label={t(locale, "adminDocs.deleteAria", {
                                  title: doc.title,
                                })}
                              >
                                {t(locale, "adminDocs.deleteBtn")}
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

        {/* Right: Flush Upload Plane (Zero Box Wrapper) */}
        <aside className="border-t lg:border-t-0 border-ink/10 bg-panel px-5 sm:px-6 lg:px-6 py-6">
          <div className="lg:sticky lg:top-20 space-y-5">
            <div className="border-b border-ink/10 pb-3">
              <h2 className="font-serif text-xl font-normal text-ink">
                {t(locale, "adminDocs.uploadHeading")}
              </h2>
              <p className="text-xs text-umber mt-0.5">
                {t(locale, "adminDocs.uploadSub")}
              </p>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="pdf-title-input"
                  className="block text-xs font-medium text-ink"
                >
                  {t(locale, "adminDocs.fieldTitle")}
                </label>
                <input
                  id="pdf-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t(locale, "adminDocs.fieldTitlePlaceholder")}
                  className="w-full border border-ink/18 bg-surface px-3 py-2 text-base md:text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pdf-category-select"
                  className="block text-xs font-medium text-ink"
                >
                  {t(locale, "adminDocs.fieldScope")}
                </label>
                <select
                  id="pdf-category-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full border border-ink/18 bg-surface px-3 py-2 text-base md:text-sm text-ink focus:border-ink focus:outline-none"
                >
                  <option value="TarotInterpretation">
                    {t(locale, "adminDocs.scopeOptionTarot")}
                  </option>
                  <option value="UserGuidance">
                    {t(locale, "adminDocs.scopeOptionGuide")}
                  </option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pdf-deck-select"
                  className="block text-xs font-medium text-ink"
                >
                  {t(locale, "adminDocs.fieldDeck")}
                </label>
                <select
                  id="pdf-deck-select"
                  disabled={category !== "TarotInterpretation"}
                  value={category === "TarotInterpretation" ? deckId : ""}
                  onChange={(e) => setDeckId(e.target.value)}
                  className="w-full border border-ink/18 bg-surface px-3 py-2 text-base md:text-sm text-ink focus:border-ink focus:outline-none disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <option value="">
                    {t(locale, "adminDocs.allDecksOption")}
                  </option>
                  {decks.map((d) => (
                    <option key={d.deck_id} value={d.deck_id}>
                      {d.deck_name}
                    </option>
                  ))}
                </select>
              </div>

              <label
                htmlFor="pdf-file-input"
                className="block cursor-pointer border border-dashed border-ink/25 hover:border-ink/60 bg-surface p-4 transition-colors"
              >
                <span className="block text-xs font-medium text-ink truncate">
                  {selectedFile
                    ? selectedFile.name
                    : t(locale, "adminDocs.choosePdf")}
                </span>
                <span className="block font-mono text-[11px] text-umber tabular-nums mt-0.5">
                  {selectedFile
                    ? t(locale, "adminDocs.fileReady", {
                        size: formatBytes(selectedFile.size),
                      })
                    : t(locale, "adminDocs.scannedNote")}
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
                className="w-full inline-flex items-center justify-center gap-2 bg-ink hover:bg-ink-hover disabled:opacity-40 px-4 py-2.5 text-xs font-medium text-canvas transition-colors"
              >
                {isUploading && <Loader2 size={14} className="animate-spin" />}
                <span>
                  {isUploading
                    ? t(locale, "adminDocs.uploading")
                    : t(locale, "adminDocs.queuePdf")}
                </span>
              </button>
            </form>
          </div>
        </aside>
      </div>

      {/* Chunk Inspector Dialog */}
      {isInspectorOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-black/45 dark:bg-black/70 backdrop-blur-xs overscroll-contain"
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
            className="w-full max-w-3xl max-h-[88dvh] border border-ink/15 bg-canvas shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="px-6 py-4 border-b border-ink/10 flex justify-between items-center shrink-0">
              <div className="min-w-0 pr-3">
                <h2
                  id="chunk-inspector-title"
                  className="font-serif text-xl font-medium text-ink truncate"
                >
                  {selectedDocumentDetail?.document?.title ||
                    t(locale, "adminDocs.inspectorFallback")}
                </h2>
                {selectedDocumentDetail?.document && (
                  <p className="font-mono text-xs text-umber tabular-nums mt-0.5">
                    {t(locale, "adminDocs.inspectorMeta", {
                      chunks: selectedDocumentDetail.chunks?.length || 0,
                      pages: selectedDocumentDetail.document.page_count,
                    })}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label={t(locale, "adminDocs.closeInspectorAria")}
                onClick={() => {
                  setIsInspectorOpen(false);
                  clearDocumentDetail();
                }}
                className="p-1 text-umber hover:text-ink"
              >
                <X size={17} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-ink/10 px-6">
              {isDetailLoading ? (
                <div className="py-16 flex flex-col items-center gap-3">
                  <Loader2 className="animate-spin text-ink" size={22} />
                  <p className="text-xs text-umber">
                    {t(locale, "adminDocs.loadingChunks")}
                  </p>
                </div>
              ) : !selectedDocumentDetail?.chunks?.length ? (
                <p className="py-12 text-center text-sm text-umber">
                  {t(locale, "adminDocs.noChunks")}
                </p>
              ) : (
                selectedDocumentDetail.chunks.map((chunk) => (
                  <article key={chunk.chunk_id} className="py-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="text-bronze tabular-nums">
                        {t(locale, "adminDocs.chunkHeader", {
                          num: chunk.chunk_index + 1,
                          page: chunk.page_number,
                        })}
                        {chunk.section_heading
                          ? ` · ${chunk.section_heading}`
                          : ""}
                      </span>
                      <span className="text-umber tabular-nums">
                        {t(locale, "adminDocs.tokensEstimate", {
                          count: chunk.token_estimate,
                        })}{" "}
                        ·{" "}
                        {chunk.has_embedding
                          ? t(locale, "adminDocs.vectorReady")
                          : t(locale, "adminDocs.unembedded")}
                      </span>
                    </div>
                    <p className="font-sans text-[13.5px] text-prose whitespace-pre-line leading-relaxed">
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
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/45 dark:bg-black/70 backdrop-blur-xs overscroll-contain"
          onClick={() => !isDeleting && setDocToDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-doc-title"
            style={{ overscrollBehavior: "contain" }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm border border-ink/15 bg-canvas p-6 space-y-4 shadow-2xl"
          >
            <div>
              <h2
                id="delete-doc-title"
                className="font-serif text-xl font-medium text-ink"
              >
                {t(locale, "adminDocs.deleteTitle")}
              </h2>
              <p className="text-xs text-umber mt-1 leading-relaxed">
                {t(locale, "adminDocs.deleteDescPrefix")}{" "}
                <span className="font-medium text-ink">
                  &ldquo;{docToDelete.title}&rdquo;
                </span>{" "}
                {t(locale, "adminDocs.deleteDescSuffix")}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDocToDelete(null)}
                disabled={isDeleting}
                className="border border-ink/18 bg-surface px-4 py-2 text-xs font-medium text-ink hover:bg-stone"
              >
                {t(locale, "adminDocs.cancel")}
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={isDeleting}
                className="bg-danger-bg hover:bg-danger-hover px-4 py-2 text-xs font-medium text-white transition-colors disabled:opacity-50"
              >
                {isDeleting
                  ? t(locale, "adminDocs.removing")
                  : t(locale, "adminDocs.removePdf")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
