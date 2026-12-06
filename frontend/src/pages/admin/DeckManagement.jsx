import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, X } from "lucide-react";
import useDeckStore from "../../stores/deckStore";

export default function DeckManagement() {
  const navigate = useNavigate();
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
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto font-sans text-[#EDE7DC] space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl tracking-[0.06em] uppercase text-[#F7F3EB]">
            Deck Registry
          </h1>
          <p className="text-sm text-[#9E9689] mt-1">
            Create and manage Tarot, Oracle, and Lenormand deck editions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleOpenModal()}
          className="w-full sm:w-auto px-4 py-2.5 rounded-sm bg-[#C5A059] hover:bg-[#D2B06B] text-[#0B0A0E] text-xs font-semibold transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8E2D5]"
        >
          New Deck
        </button>
      </header>

      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="border-l-2 border-[#8B3A32] bg-[#5E1914]/25 px-4 py-3 flex items-center justify-between gap-4 text-[#F2DCD8] text-sm"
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

      <div className="rounded-sm border border-white/[0.08] bg-[#131217] overflow-hidden">
        {isLoading && decks.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2
              className="animate-spin text-[#C5A059]"
              size={26}
              strokeWidth={1.7}
            />
            <p className="text-xs text-[#9E9689]">Loading decks…</p>
          </div>
        ) : decks.length === 0 ? (
          <div className="py-16 text-center text-sm text-[#9E9689] px-4">
            No decks created yet. Click New Deck above to get started.
          </div>
        ) : (
          <>
            <div className="block md:hidden divide-y divide-white/[0.07]">
              {decks.map((deck) => (
                <article key={deck.deck_id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-sm font-medium text-[#F5F0E6] break-words">
                        {deck.deck_name}
                      </h2>
                      <p className="font-mono text-xs text-[#8E867B] mt-0.5 tabular-nums">
                        #{deck.deck_id.split("-")[0]}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-[#DFC285]">
                      {deck.deck_type}
                    </span>
                  </div>

                  {deck.deck_content && (
                    <p className="text-xs text-[#9E9689] line-clamp-2">
                      {deck.deck_content}
                    </p>
                  )}

                  <div className="pt-2.5 border-t border-white/[0.07] flex flex-wrap items-center justify-end gap-4">
                    <button
                      type="button"
                      onClick={() => handleManageCards(deck.deck_id)}
                      className="text-xs font-medium text-[#DFC285] hover:text-[#F7F3EB] transition-colors"
                      aria-label={`Manage cards in ${deck.deck_name}`}
                    >
                      Cards
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenModal(deck)}
                      className="text-xs font-medium text-[#CFC7BA] hover:text-[#F5F0E6] transition-colors"
                      aria-label={`Edit ${deck.deck_name}`}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerDeleteRequest(deck)}
                      className="text-xs font-medium text-[#E4B8B0] hover:text-[#F7F3EB] transition-colors"
                      aria-label={`Delete ${deck.deck_name}`}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="border-b border-white/[0.08] bg-[#17161D] text-xs font-medium text-[#9E9689]">
                  <tr>
                    <th className="px-6 py-3.5">Deck Name</th>
                    <th className="px-6 py-3.5">Type</th>
                    <th className="px-6 py-3.5">Description</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {decks.map((deck) => (
                    <tr
                      key={deck.deck_id}
                      className="hover:bg-white/[0.025] transition-colors"
                    >
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-[#F5F0E6]">
                          {deck.deck_name}
                        </div>
                        <div className="font-mono text-xs text-[#8E867B] mt-0.5 tabular-nums">
                          #{deck.deck_id.split("-")[0]}
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-xs font-medium text-[#DFC285]">
                        {deck.deck_type}
                      </td>
                      <td className="px-6 py-3.5 text-[#9E9689] text-xs max-w-xs truncate">
                        {deck.deck_content || "—"}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="flex justify-end gap-4">
                          <button
                            type="button"
                            onClick={() => handleManageCards(deck.deck_id)}
                            className="text-xs font-medium text-[#DFC285] hover:text-[#F7F3EB] transition-colors rounded-sm px-1.5 py-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                            aria-label={`Manage cards in ${deck.deck_name}`}
                          >
                            Cards
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenModal(deck)}
                            className="text-xs font-medium text-[#CFC7BA] hover:text-[#F5F0E6] transition-colors rounded-sm px-1.5 py-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                            aria-label={`Edit ${deck.deck_name}`}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerDeleteRequest(deck)}
                            className="text-xs font-medium text-[#9E9689] hover:text-[#E4B8B0] transition-colors rounded-sm px-1.5 py-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                            aria-label={`Delete ${deck.deck_name}`}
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

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 overscroll-contain"
          onClick={() => !isSubmitting && setIsModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="deck-form-title"
            style={{ overscrollBehavior: "contain" }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] rounded-sm border border-[#C5A059]/25 bg-[#131218] shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="px-5 py-4 border-b border-white/[0.08] bg-[#17161E] flex justify-between items-center shrink-0">
              <h2
                id="deck-form-title"
                className="text-base font-semibold text-[#F7F3EB]"
              >
                {editingDeck ? "Edit Deck" : "New Deck"}
              </h2>
              <button
                type="button"
                aria-label="Close deck dialog"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-sm text-[#9E9689] hover:text-[#F5F0E6] hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
              >
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={handleSubmit}
              className="p-5 space-y-4 overflow-y-auto overscroll-contain"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="deck-name-input"
                  className="block text-xs font-medium text-[#CFC7BA]"
                >
                  Deck Name
                </label>
                <input
                  id="deck-name-input"
                  required
                  value={formData.deck_name}
                  onChange={(e) =>
                    setFormData({ ...formData, deck_name: e.target.value })
                  }
                  className="w-full rounded-sm border border-white/[0.1] bg-[#0B0A0E] px-3.5 py-2 text-sm text-[#F5F0E6] focus:outline-none focus:border-[#C5A059]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="deck-type-select"
                  className="block text-xs font-medium text-[#CFC7BA]"
                >
                  Deck Type
                </label>
                <select
                  id="deck-type-select"
                  disabled={!!editingDeck}
                  value={formData.deck_type}
                  onChange={(e) =>
                    setFormData({ ...formData, deck_type: e.target.value })
                  }
                  className={`w-full rounded-sm border border-white/[0.1] bg-[#0B0A0E] px-3.5 py-2 text-sm text-[#F5F0E6] focus:outline-none focus:border-[#C5A059] ${
                    editingDeck
                      ? "opacity-50 cursor-not-allowed"
                      : "cursor-pointer"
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
                  className="block text-xs font-medium text-[#CFC7BA]"
                >
                  Description
                </label>
                <textarea
                  id="deck-content-input"
                  rows={3}
                  value={formData.deck_content}
                  onChange={(e) =>
                    setFormData({ ...formData, deck_content: e.target.value })
                  }
                  className="w-full rounded-sm border border-white/[0.1] bg-[#0B0A0E] px-3.5 py-2 text-sm text-[#F5F0E6] resize-none focus:outline-none focus:border-[#C5A059]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-sm border border-white/[0.12] bg-[#1A1821] px-4 py-2 text-xs font-medium text-[#CFC7BA] hover:text-[#F5F0E6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-sm bg-[#C5A059] hover:bg-[#D2B06B] px-5 py-2 text-xs font-semibold text-[#0B0A0E] transition-colors flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8E2D5]"
                >
                  {isSubmitting ? (
                    <Loader2 className="animate-spin" size={15} />
                  ) : editingDeck ? (
                    <span>Save Changes</span>
                  ) : (
                    <span>Create Deck</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isDeleteModalOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 overscroll-contain"
          onClick={() => !isSubmitting && setIsDeleteModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-deck-title"
            style={{ overscrollBehavior: "contain" }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-sm border border-[#C5A059]/25 bg-[#131218] p-6 space-y-4 shadow-2xl"
          >
            <div>
              <h2
                id="delete-deck-title"
                className="text-base font-semibold text-[#F7F3EB]"
              >
                Delete deck?
              </h2>
              <p className="text-xs text-[#9E9689] mt-0.5">
                This hides cards from active readings. Soft-delete{" "}
                <span className="text-[#F5F0E6] font-medium">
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
                className="rounded-sm border border-white/[0.12] bg-[#1A1821] px-4 py-2 text-xs font-medium text-[#CFC7BA] hover:text-[#F5F0E6]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={isSubmitting}
                className="rounded-sm border border-[#8B3A32] bg-[#5E1914] hover:bg-[#74211B] px-4 py-2 text-xs font-medium text-[#F5F0E6] transition-colors disabled:opacity-50"
              >
                {isSubmitting ? "Deleting…" : "Delete Deck"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
