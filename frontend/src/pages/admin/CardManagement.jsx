import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { Loader2, X, ChevronLeft } from "lucide-react";
import useCardStore from "../../stores/cardStore";
import useDeckStore from "../../stores/deckStore";
import { toRomanNumeral } from "../../utils/romanNumerals";

const RITUAL_EASE = [0.22, 1, 0.36, 1];

export default function CardManagement() {
  const { deckId } = useParams();
  const navigate = useNavigate();
  const toastTimerRef = useRef(null);
  const {
    cards,
    isLoading,
    error,
    fetchCards,
    addCard,
    updateCard,
    updateCardImage,
    uploadCards,
    softDeleteCard,
    clearError,
  } = useCardStore();
  const { decks, fetchDecks } = useDeckStore();

  const [activeModal, setActiveModal] = useState(null);
  const [selectedCard, setSelectedCard] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const [formData, setFormData] = useState({
    card_name: "",
    card_suit: "",
    card_position: "",
    upright_meaning: "",
    reversed_meaning: "",
    upright_keywords: "",
    reversed_keywords: "",
    element_zodiac: "",
  });

  const currentDeck = decks.find((d) => d.deck_id === deckId);

  useEffect(() => {
    if (deckId) fetchCards(deckId);
    if (decks.length === 0) fetchDecks();
  }, [deckId, fetchCards, fetchDecks, decks.length]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!activeModal) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !isSubmitting) {
        setActiveModal(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeModal, isSubmitting]);

  const showSuccess = (msg) => {
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    setSuccessMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setSuccessMessage("");
      toastTimerRef.current = null;
    }, 3000);
  };

  const handleOpenForm = (mode, card = null) => {
    clearError();
    setSelectedCard(card);
    if (card) {
      setFormData({
        card_name: card.card_name,
        card_suit: card.card_suit,
        card_position: card.card_position,
        upright_meaning: card.card_metadata?.upright_meaning || "",
        reversed_meaning: card.card_metadata?.reversed_meaning || "",
        upright_keywords: card.card_metadata?.upright_keywords || "",
        reversed_keywords: card.card_metadata?.reversed_keywords || "",
        element_zodiac: card.card_metadata?.element_zodiac || "",
      });
    } else {
      setFormData({
        card_name: "",
        card_suit: "",
        card_position: "",
        upright_meaning: "",
        reversed_meaning: "",
        upright_keywords: "",
        reversed_keywords: "",
        element_zodiac: "",
      });
    }
    setActiveModal(mode);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    const payload = {
      card_name: formData.card_name,
      card_suit: formData.card_suit,
      card_position: parseInt(formData.card_position, 10),
      card_metadata: {
        upright_meaning: formData.upright_meaning,
        reversed_meaning: formData.reversed_meaning,
        upright_keywords: formData.upright_keywords,
        reversed_keywords: formData.reversed_keywords,
        element_zodiac: formData.element_zodiac,
      },
    };
    const result = selectedCard
      ? await updateCard(selectedCard.card_id, payload)
      : await addCard(deckId, payload);
    setIsSubmitting(false);
    if (result.success) {
      setActiveModal(null);
      showSuccess(selectedCard ? "Card updated" : "Card added");
    }
  };

  const confirmDelete = async () => {
    setIsSubmitting(true);
    const result = await softDeleteCard(selectedCard.card_id);
    setIsSubmitting(false);
    if (result.success) {
      setActiveModal(null);
      showSuccess("Card moved to archive");
    }
  };

  const downloadExampleCsv = () => {
    const headers = ["Card Number & Name", "suit", "image_url", "position"];
    const exampleRows = [
      ["0 The Fool", "Major Arcana", "https://example.com/fool.jpg", "0"],
      [
        "1 The Magician",
        "Major Arcana",
        "https://example.com/magician.jpg",
        "1",
      ],
    ];
    const csvContent = [headers, ...exampleRows]
      .map((row) => row.join(","))
      .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "example_cards.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImageUpload = async (cardId, file) => {
    if (!file) return;
    setIsSubmitting(true);
    const result = await updateCardImage(cardId, file);
    setIsSubmitting(false);
    if (result.success) {
      showSuccess("Card artwork updated");
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-2 sm:p-4 lg:p-6 font-sans text-[#EDE7DC] space-y-6">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end pb-5 border-b border-white/[0.08] gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => navigate("/admin/decks")}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9E9689] hover:text-[#DFC285] transition-colors rounded py-0.5 mb-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
          >
            <ChevronLeft size={15} />
            <span>Back to Decks</span>
          </button>
          <h1 className="font-display text-2xl sm:text-3xl tracking-[0.06em] uppercase text-[#F7F3EB]">
            {currentDeck?.deck_name || "Card Registry"}
          </h1>
          <p className="text-sm text-[#9E9689]">
            Manage card artwork, correspondence metadata, and interpretations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <button
            type="button"
            onClick={() => handleOpenForm("add")}
            className="px-4 py-2 rounded-sm bg-[#C5A059] hover:bg-[#D2B06B] text-[#0B0A0E] text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8E2D5]"
          >
            Add Card
          </button>

          <label className="px-3.5 py-2 rounded-sm border border-white/[0.12] bg-[#131217] hover:border-[#C5A059]/60 cursor-pointer text-xs font-medium text-[#F5F0E6] transition-colors focus-within:ring-1 focus-within:ring-[#C5A059]">
            <span>Import CSV</span>
            <input
              type="file"
              accept=".csv"
              aria-label="Import cards CSV file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) uploadCards(deckId, file);
                e.target.value = "";
              }}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            onClick={downloadExampleCsv}
            aria-label="Download sample CSV template"
            className="px-3 py-2 rounded-sm border border-white/[0.12] bg-[#131217] text-xs font-medium text-[#9E9689] hover:text-[#DFC285] hover:border-[#C5A059]/60 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
          >
            CSV Template
          </button>
        </div>
      </header>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
        <AnimatePresence>
          {cards.map((card) => (
            <Motion.article
              layout
              key={card.card_id}
              className="group relative rounded-sm border border-white/[0.08] bg-[#131217] overflow-hidden hover:border-[#C5A059]/55 transition-colors flex flex-col p-1.5"
            >
              <div className="relative aspect-[3/5] w-full overflow-hidden rounded-[2px] border border-white/[0.08] bg-[#0B0A0E]">
                {card.image_url ? (
                  <img
                    src={card.image_url}
                    alt={card.card_name}
                    width={300}
                    height={500}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center bg-[#18161F]">
                    <span className="font-mono text-sm text-[#C5A059]">
                      {toRomanNumeral(card.card_position ?? 0)}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-1.5 px-1 pt-1">
                <span className="block font-mono text-[10px] text-[#DFC285] truncate">
                  {card.card_suit}
                </span>
                <h3 className="text-xs font-medium text-[#F5F0E6] truncate mt-0.5">
                  {card.card_name}
                </h3>
              </div>

              <div className="mt-2 pt-1.5 border-t border-white/[0.07] grid grid-cols-4 gap-1 text-[11px] font-medium">
                <label
                  title="Upload card artwork"
                  className="flex items-center justify-center py-1 rounded-sm text-[#9E9689] hover:text-[#DFC285] hover:bg-white/[0.04] cursor-pointer transition-colors"
                >
                  <span>Art</span>
                  <input
                    type="file"
                    className="sr-only"
                    accept="image/*"
                    aria-label={`Upload image for ${card.card_name}`}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleImageUpload(card.card_id, file);
                      e.target.value = "";
                    }}
                  />
                </label>
                <button
                  type="button"
                  aria-label={`View ${card.card_name}`}
                  onClick={() => {
                    setSelectedCard(card);
                    setActiveModal("detail");
                  }}
                  className="py-1 rounded-sm text-[#9E9689] hover:text-[#DFC285] hover:bg-white/[0.04] transition-colors"
                >
                  View
                </button>
                <button
                  type="button"
                  aria-label={`Edit ${card.card_name}`}
                  onClick={() => handleOpenForm("edit", card)}
                  className="py-1 rounded-sm text-[#9E9689] hover:text-[#F5F0E6] hover:bg-white/[0.04] transition-colors"
                >
                  Edit
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${card.card_name}`}
                  onClick={() => {
                    setSelectedCard(card);
                    setActiveModal("delete");
                  }}
                  className="py-1 rounded-sm text-[#9E9689] hover:text-[#E4B8B0] hover:bg-[#5E1914]/35 transition-colors"
                >
                  Del
                </button>
              </div>
            </Motion.article>
          ))}
        </AnimatePresence>
      </div>

      {isLoading && cards.length === 0 && (
        <div className="py-20 flex flex-col items-center gap-3">
          <Loader2
            className="animate-spin text-[#C5A059]"
            size={26}
            strokeWidth={1.7}
          />
          <p className="text-xs text-[#9E9689]">Loading cards…</p>
        </div>
      )}

      {/* Toast Notifications */}
      <div
        aria-live="polite"
        className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 z-[100] space-y-2.5 sm:max-w-sm sm:w-full"
      >
        <AnimatePresence>
          {error && (
            <Motion.div
              role="alert"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="rounded-sm border border-[#8B3A32] bg-[#241111] p-4 flex items-start justify-between gap-3 shadow-2xl"
            >
              <div>
                <p className="text-xs font-semibold text-[#F7F3EB]">
                  Action failed
                </p>
                <p className="text-xs text-[#E4B8B0] mt-0.5">{error}</p>
              </div>
              <button
                type="button"
                aria-label="Dismiss error"
                onClick={clearError}
                className="text-[#9E9689] hover:text-[#F5F0E6] p-1"
              >
                <X size={15} />
              </button>
            </Motion.div>
          )}
          {successMessage && (
            <Motion.div
              role="status"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="rounded-sm border border-[#C5A059]/45 bg-[#15141B] p-4 shadow-2xl"
            >
              <span className="text-xs font-medium text-[#DFC285]">
                {successMessage}
              </span>
            </Motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Modal Dialog System */}
      <AnimatePresence>
        {activeModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 overscroll-contain">
            <Motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isSubmitting && setActiveModal(null)}
              className="absolute inset-0 bg-black/80"
            />

            <Motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="card-modal-title"
              initial={{ scale: 0.97, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.97, opacity: 0, y: 8 }}
              transition={{ duration: 0.25, ease: RITUAL_EASE }}
              style={{ overscrollBehavior: "contain" }}
              className="relative w-full max-w-4xl rounded-sm border border-[#C5A059]/25 bg-[#131218] shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col"
            >
              <div className="flex justify-between items-center gap-3 px-5 py-4 border-b border-white/[0.08] bg-[#17161E] shrink-0">
                <h2
                  id="card-modal-title"
                  className="text-base sm:text-lg font-semibold text-[#F7F3EB] truncate min-w-0"
                >
                  {activeModal === "add" && "New Card"}
                  {activeModal === "edit" && `Edit ${selectedCard?.card_name}`}
                  {activeModal === "detail" && selectedCard?.card_name}
                  {activeModal === "delete" && "Delete Card"}
                </h2>
                <button
                  type="button"
                  aria-label="Close card dialog"
                  onClick={() => setActiveModal(null)}
                  className="p-1.5 shrink-0 rounded-sm text-[#9E9689] hover:text-[#F5F0E6] hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-7">
                {activeModal === "delete" ? (
                  <div className="py-4 text-center max-w-sm mx-auto space-y-4">
                    <div>
                      <h3 className="text-base font-semibold text-[#F7F3EB]">
                        Remove card?
                      </h3>
                      <p className="text-sm text-[#9E9689] mt-1.5 leading-relaxed">
                        Soft-delete{" "}
                        <span className="text-[#F5F0E6] font-medium">
                          &ldquo;{selectedCard?.card_name}&rdquo;
                        </span>{" "}
                        from this deck?
                      </p>
                    </div>
                    <div className="flex gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => setActiveModal(null)}
                        className="flex-1 py-2 rounded-sm border border-white/[0.12] bg-[#1A1821] text-xs font-medium text-[#CFC7BA] hover:text-[#F5F0E6]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={confirmDelete}
                        disabled={isSubmitting}
                        className="flex-1 py-2 rounded-sm border border-[#8B3A32] bg-[#5E1914] hover:bg-[#74211B] text-xs font-medium text-[#F5F0E6] transition-colors"
                      >
                        {isSubmitting ? "Removing…" : "Delete"}
                      </button>
                    </div>
                  </div>
                ) : activeModal === "detail" ? (
                  <div className="flex flex-col lg:flex-row gap-6 md:gap-8">
                    <div className="w-40 sm:w-52 lg:w-60 aspect-[3/5] shrink-0 self-center lg:self-start rounded-sm overflow-hidden border border-[#C5A059]/35 bg-[#0B0A0E] p-1.5 shadow-cast">
                      {selectedCard?.image_url ? (
                        <img
                          src={selectedCard.image_url}
                          width={360}
                          height={600}
                          decoding="async"
                          className="w-full h-full object-cover rounded-[2px]"
                          alt={selectedCard.card_name}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-[#18161F]">
                          <span className="font-mono text-xl text-[#C5A059]">
                            {toRomanNumeral(selectedCard?.card_position ?? 0)}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-4">
                      <p className="font-mono text-xs text-[#DFC285] tabular-nums">
                        {selectedCard?.card_suit} ·{" "}
                        {toRomanNumeral(selectedCard?.card_position ?? 0)} (#
                        {selectedCard?.card_position})
                      </p>
                      <MeaningBlock
                        title="Upright Meaning"
                        text={selectedCard?.card_metadata?.upright_meaning}
                        keywords={selectedCard?.card_metadata?.upright_keywords}
                        type="upright"
                      />
                      <MeaningBlock
                        title="Reversed Meaning"
                        text={selectedCard?.card_metadata?.reversed_meaning}
                        keywords={selectedCard?.card_metadata?.reversed_keywords}
                        type="reversed"
                      />
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <InputField
                        id="card-name-input"
                        label="Card Name"
                        value={formData.card_name}
                        onChange={(v) =>
                          setFormData({ ...formData, card_name: v })
                        }
                        placeholder="The High Priestess"
                      />
                      <InputField
                        id="card-suit-input"
                        label="Suit"
                        value={formData.card_suit}
                        onChange={(v) =>
                          setFormData({ ...formData, card_suit: v })
                        }
                        placeholder="Major Arcana"
                      />
                      <InputField
                        id="card-position-input"
                        label="Position Index"
                        type="number"
                        value={formData.card_position}
                        onChange={(v) =>
                          setFormData({ ...formData, card_position: v })
                        }
                        placeholder="2"
                      />
                    </div>

                    <div className="space-y-4 border-t border-white/[0.08] pt-5">
                      <h3 className="text-xs font-semibold text-[#DFC285]">
                        Upright Interpretation
                      </h3>
                      <InputField
                        id="card-upright-keywords"
                        label="Upright Keywords (comma separated)"
                        value={formData.upright_keywords}
                        onChange={(v) =>
                          setFormData({ ...formData, upright_keywords: v })
                        }
                      />
                      <TextAreaField
                        id="card-upright-meaning"
                        label="Upright Meaning"
                        value={formData.upright_meaning}
                        onChange={(v) =>
                          setFormData({ ...formData, upright_meaning: v })
                        }
                      />
                    </div>

                    <div className="space-y-4 border-t border-white/[0.08] pt-5">
                      <h3 className="text-xs font-semibold text-[#E4B8B0]">
                        Reversed / Shadow Interpretation
                      </h3>
                      <InputField
                        id="card-reversed-keywords"
                        label="Reversed Keywords"
                        value={formData.reversed_keywords}
                        onChange={(v) =>
                          setFormData({ ...formData, reversed_keywords: v })
                        }
                      />
                      <TextAreaField
                        id="card-reversed-meaning"
                        label="Reversed Meaning"
                        value={formData.reversed_meaning}
                        onChange={(v) =>
                          setFormData({ ...formData, reversed_meaning: v })
                        }
                      />
                    </div>

                    <InputField
                      id="card-element-input"
                      label="Zodiac / Element"
                      value={formData.element_zodiac}
                      onChange={(v) =>
                        setFormData({ ...formData, element_zodiac: v })
                      }
                      placeholder="Water / Moon"
                    />

                    <div className="flex justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => setActiveModal(null)}
                        className="rounded-sm border border-white/[0.12] bg-[#1A1821] px-4 py-2.5 text-xs font-medium text-[#CFC7BA] hover:text-[#F5F0E6]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="rounded-sm bg-[#C5A059] hover:bg-[#D2B06B] px-5 py-2.5 text-xs font-semibold text-[#0B0A0E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8E2D5]"
                      >
                        {isSubmitting ? (
                          <Loader2 className="animate-spin" size={16} />
                        ) : selectedCard ? (
                          "Update Card"
                        ) : (
                          "Add Card"
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </Motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

const InputField = ({
  id,
  label,
  value,
  onChange,
  type = "text",
  placeholder,
}) => (
  <div className="space-y-1.5">
    <label htmlFor={id} className="block text-xs font-medium text-[#CFC7BA]">
      {label}
    </label>
    <input
      id={id}
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      required
      className="w-full rounded-sm border border-white/[0.1] bg-[#0B0A0E] px-3.5 py-2 text-sm text-[#F5F0E6] placeholder:text-[#7A7267] focus:outline-none focus:border-[#C5A059]"
    />
  </div>
);

const TextAreaField = ({ id, label, value, onChange }) => (
  <div className="space-y-1.5">
    <label htmlFor={id} className="block text-xs font-medium text-[#CFC7BA]">
      {label}
    </label>
    <textarea
      id={id}
      rows={3}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-sm border border-white/[0.1] bg-[#0B0A0E] px-3.5 py-2 text-sm text-[#F5F0E6] resize-none focus:outline-none focus:border-[#C5A059]"
    />
  </div>
);

const MeaningBlock = ({ title, text, keywords, type }) => (
  <div
    className={`p-4 rounded-sm border ${
      type === "upright"
        ? "bg-[#18161F] border-white/[0.08]"
        : "bg-[#5E1914]/20 border-[#8B3A32]/65"
    }`}
  >
    <h4
      className={`text-xs font-semibold mb-2 ${
        type === "upright" ? "text-[#DFC285]" : "text-[#E4B8B0]"
      }`}
    >
      {title}
    </h4>
    {keywords && (
      <p className="text-xs text-[#9E9689] mb-2.5">
        {keywords}
      </p>
    )}
    <p className="text-[14px] text-[#EDE7DC] leading-[1.68]">
      {text || "No description recorded."}
    </p>
  </div>
);
