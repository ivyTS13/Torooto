import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, X } from "lucide-react";
import useDeckStore from "../../stores/deckStore";
import useLocaleStore from "../../stores/localeStore";
import { t } from "../../i18n/translations";

export default function DeckManagement() {
  const navigate = useNavigate();
  const locale = useLocaleStore((state) => state.locale);
  const {
    decks,
    isLoading,
    error,
    fetchDecks,
    addDeck,
    updateDeck,
    deleteDeck,
    clearError,
  } = useDeckStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingDeck, setEditingDeck] = useState(null);
  const [deckToDelete, setDeckToDelete] = useState(null);

  const [formData, setFormData] = useState({
    deck_name: "",
    deck_type: "Tarot",
    deck_content: "",
  });

  useEffect(() => {
    fetchDecks();
  }, [fetchDecks]);

  useEffect(() => {
    if (!isModalOpen && !isDeleteModalOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !isSubmitting) {
        setIsModalOpen(false);
        setIsDeleteModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isModalOpen, isDeleteModalOpen, isSubmitting]);

  const handleOpenModal = (deck = null) => {
    clearError();
    if (deck) {
      setEditingDeck(deck);
      setFormData({
        deck_name: deck.deck_name,
        deck_type: deck.deck_type,
        deck_content: deck.deck_content,
      });
    } else {
      setEditingDeck(null);
      setFormData({ deck_name: "", deck_type: "Tarot", deck_content: "" });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    const result = editingDeck
      ? await updateDeck(editingDeck.deck_id, {
          deck_name: formData.deck_name,
          deck_content: formData.deck_content,
        })
      : await addDeck(formData);

    setIsSubmitting(false);
    if (result.success) setIsModalOpen(false);
  };

  const triggerDeleteRequest = (deck) => {
    setDeckToDelete(deck);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!deckToDelete) return;
    setIsSubmitting(true);
    const result = await deleteDeck(deckToDelete.deck_id);
    setIsSubmitting(false);
    if (result.success) setIsDeleteModalOpen(false);
  };

  const handleManageCards = (deckId) => {
    navigate(`/admin/decks/${deckId}/cards`);
  };

  return (
    <div className="w-full font-sans text-ink">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 sm:px-6 lg:px-8 py-5 border-b border-ink/10">
        <div>
          <h1 className="font-serif text-3xl font-normal tracking-[-0.01em] text-ink">
            {t(locale, "adminDecks.title")}
          </h1>
          <p className="text-sm text-umber mt-0.5">
            {t(locale, "adminDecks.subtitle")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleOpenModal()}
          className="w-full sm:w-auto px-4 py-2 bg-ink hover:bg-ink-hover text-canvas text-xs font-medium transition-colors shrink-0"
        >
          {t(locale, "adminDecks.newDeck")}
        </button>
      </header>

      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="border-b border-carmine/25 bg-carmine/[0.08] px-5 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4 text-carmine text-sm"
        >
          <span className="break-words">{error}</span>
          <button
            type="button"
            aria-label={t(locale, "adminDecks.dismissErrorAria")}
            onClick={clearError}
            className="text-umber hover:text-ink p-1 shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      )}

      <div className="w-full">
        {isLoading && decks.length === 0 ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3">
            <Loader2 className="animate-spin text-ink" size={24} strokeWidth={1.7} />
            <p className="text-xs text-umber">
              {t(locale, "adminDecks.loading")}
            </p>
          </div>
        ) : decks.length === 0 ? (
          <div className="py-20 text-center text-sm text-umber px-4">
            {t(locale, "adminDecks.empty")}
          </div>
        ) : (
          <>
            <div className="block md:hidden divide-y divide-ink/10 border-b border-ink/10">
              {decks.map((deck) => (
                <article key={deck.deck_id} className="px-5 py-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-sm font-medium text-ink break-words">
                        {deck.deck_name}
                      </h2>
                      <p className="font-mono text-xs text-umber mt-0.5 tabular-nums">
                        #{deck.deck_id.split("-")[0]}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-bronze">
                      {deck.deck_type}
                    </span>
                  </div>

                  {deck.deck_content && (
                    <p className="text-xs text-umber line-clamp-2">
                      {deck.deck_content}
                    </p>
                  )}

                  <div className="pt-2 flex flex-wrap items-center justify-end gap-4">
                    <button
                      type="button"
                      onClick={() => handleManageCards(deck.deck_id)}
                      className="text-xs font-medium text-ink hover:text-bronze"
                      aria-label={t(locale, "adminDecks.manageCardsAria", {
                        name: deck.deck_name,
                      })}
                    >
                      {t(locale, "adminDecks.cards")}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenModal(deck)}
                      className="text-xs font-medium text-umber hover:text-ink"
                      aria-label={t(locale, "adminDecks.editAria", {
                        name: deck.deck_name,
                      })}
                    >
                      {t(locale, "adminDecks.edit")}
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerDeleteRequest(deck)}
                      className="text-xs font-medium text-carmine"
                      aria-label={t(locale, "adminDecks.deleteAria", {
                        name: deck.deck_name,
                      })}
                    >
                      {t(locale, "adminDecks.delete")}
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="border-b border-ink/10 text-[11px] font-mono uppercase tracking-[0.12em] text-umber">
                  <tr>
                    <th className="px-6 lg:px-8 py-3.5 font-medium">
                      {t(locale, "adminDecks.colName")}
                    </th>
                    <th className="px-6 lg:px-8 py-3.5 font-medium">
                      {t(locale, "adminDecks.colType")}
                    </th>
                    <th className="px-6 lg:px-8 py-3.5 font-medium">
                      {t(locale, "adminDecks.colDescription")}
                    </th>
                    <th className="px-6 lg:px-8 py-3.5 font-medium text-right">
                      {t(locale, "adminDecks.colActions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/08 text-sm">
                  {decks.map((deck) => (
                    <tr
                      key={deck.deck_id}
                      className="hover:bg-stone/55 transition-colors"
                    >
                      <td className="px-6 lg:px-8 py-4">
                        <div className="font-medium text-ink">
                          {deck.deck_name}
                        </div>
                        <div className="font-mono text-xs text-umber mt-0.5 tabular-nums">
                          #{deck.deck_id.split("-")[0]}
                        </div>
                      </td>
                      <td className="px-6 lg:px-8 py-4 text-xs font-medium text-bronze">
                        {deck.deck_type}
                      </td>
                      <td className="px-6 lg:px-8 py-4 text-umber text-xs max-w-md truncate">
                        {deck.deck_content || "—"}
                      </td>
                      <td className="px-6 lg:px-8 py-4 text-right">
                        <div className="flex justify-end gap-5">
                          <button
                            type="button"
                            onClick={() => handleManageCards(deck.deck_id)}
                            className="text-xs font-medium text-ink hover:text-bronze"
                            aria-label={t(locale, "adminDecks.manageCardsAria", {
                              name: deck.deck_name,
                            })}
                          >
                            {t(locale, "adminDecks.cards")}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenModal(deck)}
                            className="text-xs font-medium text-umber hover:text-ink"
                            aria-label={t(locale, "adminDecks.editAria", {
                              name: deck.deck_name,
                            })}
                          >
                            {t(locale, "adminDecks.edit")}
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerDeleteRequest(deck)}
                            className="text-xs font-medium text-umber hover:text-carmine"
                            aria-label={t(locale, "adminDecks.deleteAria", {
                              name: deck.deck_name,
                            })}
                          >
                            {t(locale, "adminDecks.delete")}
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

      {isModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/45 dark:bg-black/70 backdrop-blur-xs overscroll-contain"
          onClick={() => !isSubmitting && setIsModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="deck-form-title"
            style={{ overscrollBehavior: "contain" }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] border border-ink/15 bg-canvas shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="px-6 py-4 border-b border-ink/10 flex justify-between items-center shrink-0">
              <h2
                id="deck-form-title"
                className="font-serif text-xl font-medium text-ink"
              >
                {editingDeck
                  ? t(locale, "adminDecks.editDeck")
                  : t(locale, "adminDecks.newDeck")}
              </h2>
              <button
                type="button"
                aria-label={t(locale, "adminDecks.closeDialogAria")}
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-umber hover:text-ink"
              >
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={handleSubmit}
              className="p-6 space-y-4 overflow-y-auto overscroll-contain"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="deck-name-input"
                  className="block text-xs font-medium text-ink"
                >
                  {t(locale, "adminDecks.fieldName")}
                </label>
                <input
                  id="deck-name-input"
                  required
                  value={formData.deck_name}
                  onChange={(e) =>
                    setFormData({ ...formData, deck_name: e.target.value })
                  }
                  className="w-full border border-ink/18 bg-surface px-3.5 py-2 text-base md:text-sm text-ink focus:outline-none focus:border-ink"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="deck-type-select"
                  className="block text-xs font-medium text-ink"
                >
                  {t(locale, "adminDecks.fieldType")}
                </label>
                <select
                  id="deck-type-select"
                  disabled={!!editingDeck}
                  value={formData.deck_type}
                  onChange={(e) =>
                    setFormData({ ...formData, deck_type: e.target.value })
                  }
                  className={`w-full border border-ink/18 bg-surface px-3.5 py-2 text-base md:text-sm text-ink focus:outline-none focus:border-ink ${
                    editingDeck ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
                  }`}
                >
                  <option value="Tarot">Tarot</option>
                  <option value="Oracle">Oracle</option>
                  <option value="Lenormand">Lenormand</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="deck-content-input"
                  className="block text-xs font-medium text-ink"
                >
                  {t(locale, "adminDecks.fieldDescription")}
                </label>
                <textarea
                  id="deck-content-input"
                  rows={3}
                  value={formData.deck_content}
                  onChange={(e) =>
                    setFormData({ ...formData, deck_content: e.target.value })
                  }
                  className="w-full border border-ink/18 bg-surface px-3.5 py-2 text-base md:text-sm text-ink resize-none focus:outline-none focus:border-ink"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="border border-ink/18 bg-surface px-4 py-2 text-xs font-medium text-ink hover:bg-stone"
                >
                  {t(locale, "adminDecks.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-ink hover:bg-ink-hover px-5 py-2 text-xs font-medium text-canvas transition-colors flex items-center gap-2"
                >
                  {isSubmitting ? (
                    <Loader2 className="animate-spin" size={15} />
                  ) : editingDeck ? (
                    <span>{t(locale, "adminDecks.saveChanges")}</span>
                  ) : (
                    <span>{t(locale, "adminDecks.createDeck")}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isDeleteModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/45 dark:bg-black/70 backdrop-blur-xs overscroll-contain"
          onClick={() => !isSubmitting && setIsDeleteModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-deck-title"
            style={{ overscrollBehavior: "contain" }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm border border-ink/15 bg-canvas p-6 space-y-4 shadow-2xl"
          >
            <div>
              <h2
                id="delete-deck-title"
                className="font-serif text-xl font-medium text-ink"
              >
                {t(locale, "adminDecks.deleteTitle")}
              </h2>
              <p className="text-xs text-umber mt-1 leading-relaxed">
                {t(locale, "adminDecks.deleteDescPrefix")}{" "}
                <span className="text-ink font-medium">
                  &ldquo;{deckToDelete?.deck_name}&rdquo;
                </span>
                ?
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={isSubmitting}
                className="border border-ink/18 bg-surface px-4 py-2 text-xs font-medium text-ink hover:bg-stone"
              >
                {t(locale, "adminDecks.cancel")}
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={isSubmitting}
                className="bg-danger-bg hover:bg-danger-hover px-4 py-2 text-xs font-medium text-white transition-colors disabled:opacity-50"
              >
                {isSubmitting
                  ? t(locale, "adminDecks.deleting")
                  : t(locale, "adminDecks.deleteDeck")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
