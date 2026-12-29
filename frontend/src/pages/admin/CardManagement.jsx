import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { Loader2, X, ChevronLeft } from "lucide-react";
import useCardStore from "../../stores/cardStore";
import useDeckStore from "../../stores/deckStore";
import useLocaleStore from "../../stores/localeStore";
import { getLocalizedCard, t } from "../../i18n/translations";
import { toRomanNumeral } from "../../utils/romanNumerals";

const RITUAL_EASE = [0.22, 1, 0.36, 1];

export default function CardManagement() {
  const { deckId } = useParams();
  const navigate = useNavigate();
  const locale = useLocaleStore((state) => state.locale);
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
        ...(selectedCard?.card_metadata || {}),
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
      showSuccess(
        selectedCard
          ? t(locale, "adminCards.updatedToast")
          : t(locale, "adminCards.addedToast"),
      );
    }
  };

  const confirmDelete = async () => {
    setIsSubmitting(true);
    const result = await softDeleteCard(selectedCard.card_id);
    setIsSubmitting(false);
    if (result.success) {
      setActiveModal(null);
      showSuccess(t(locale, "adminCards.archivedToast"));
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
      showSuccess(t(locale, "adminCards.artworkToast"));
    }
  };

  const localizedSelected = selectedCard
    ? getLocalizedCard(selectedCard, locale)
    : null;

  return (
    <div className="w-full font-sans text-ink">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end px-5 sm:px-6 lg:px-8 py-5 border-b border-ink/10 gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => navigate("/admin/decks")}
            className="inline-flex items-center gap-1 text-xs font-medium text-umber hover:text-ink transition-colors mb-1"
          >
            <ChevronLeft size={14} />
            <span>{t(locale, "adminCards.backToDecks")}</span>
          </button>
          <h1 className="font-serif text-3xl font-normal text-ink">
            {currentDeck?.deck_name || t(locale, "adminCards.fallbackTitle")}
          </h1>
          <p className="text-sm text-umber">
            {t(locale, "adminCards.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <button
            type="button"
            onClick={() => handleOpenForm("add")}
            className="px-4 py-2 bg-ink hover:bg-ink-hover text-canvas text-xs font-medium transition-colors"
          >
            {t(locale, "adminCards.addCard")}
          </button>

          <label className="px-3.5 py-2 border border-ink/18 bg-surface hover:bg-stone cursor-pointer text-xs font-medium text-ink transition-colors">
            <span>{t(locale, "adminCards.importCsv")}</span>
            <input
              type="file"
              accept=".csv"
              aria-label={t(locale, "adminCards.importCsvAria")}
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
            aria-label={t(locale, "adminCards.csvTemplateAria")}
            className="px-3 py-2 border border-ink/18 bg-surface text-xs font-medium text-umber hover:text-ink hover:bg-stone transition-colors"
          >
            {t(locale, "adminCards.csvTemplate")}
          </button>
        </div>
      </header>

      <div className="px-5 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-7 2xl:grid-cols-8 gap-x-4 gap-y-6">
          <AnimatePresence>
            {cards.map((card) => {
              const displayName =
                locale !== "en"
                  ? getLocalizedCard(card, locale)?.cardName || card.card_name
                  : card.card_name;
              return (
              <Motion.article
                layout
                key={card.card_id}
                className="group flex flex-col"
              >
                <div className="relative aspect-[3/5] w-full overflow-hidden border border-ink/12 bg-stone">
                  {card.image_url ? (
                    <img
                      src={card.image_url}
                      alt={displayName}
                      width={300}
                      height={500}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <span className="font-serif text-lg text-umber">
                        {toRomanNumeral(card.card_position ?? 0)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-2">
                  <span className="block font-mono text-[10px] text-bronze truncate">
                    {card.card_suit}
                  </span>
                  <h3 className="text-xs font-medium text-ink truncate mt-0.5">
                    {displayName}
                  </h3>
                </div>

                <div className="mt-1.5 pt-1.5 border-t border-ink/10 flex items-center justify-between text-[11px] font-medium">
                  <label
                    title={t(locale, "adminCards.uploadArtTitle")}
                    className="text-umber hover:text-ink cursor-pointer"
                  >
                    <span>{t(locale, "adminCards.art")}</span>
                    <input
                      type="file"
                      className="sr-only"
                      accept="image/*"
                      aria-label={t(locale, "adminCards.uploadArtAria", {
                        name: card.card_name,
                      })}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleImageUpload(card.card_id, file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    aria-label={`${t(locale, "adminCards.view")} ${displayName}`}
                    onClick={() => {
                      setSelectedCard(card);
                      setActiveModal("detail");
                    }}
                    className="text-umber hover:text-ink"
                  >
                    {t(locale, "adminCards.view")}
                  </button>
                  <button
                    type="button"
                    aria-label={`${t(locale, "adminCards.edit")} ${displayName}`}
                    onClick={() => handleOpenForm("edit", card)}
                    className="text-umber hover:text-ink"
                  >
                    {t(locale, "adminCards.edit")}
                  </button>
                  <button
                    type="button"
                    aria-label={`${t(locale, "adminCards.delete")} ${displayName}`}
                    onClick={() => {
                      setSelectedCard(card);
                      setActiveModal("delete");
                    }}
                    className="text-umber hover:text-carmine"
                  >
                    {t(locale, "adminCards.del")}
                  </button>
                </div>
              </Motion.article>
              );
            })}
          </AnimatePresence>
        </div>

        {isLoading && cards.length === 0 && (
          <div className="py-24 flex flex-col items-center gap-3">
            <Loader2 className="animate-spin text-ink" size={24} strokeWidth={1.7} />
            <p className="text-xs text-umber">
              {t(locale, "adminCards.loading")}
            </p>
          </div>
        )}
      </div>

      {/* Toast Notifications */}
      <div
        aria-live="polite"
        className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 z-[100] space-y-2.5 sm:max-w-sm sm:w-full"
      >
        <AnimatePresence>
          {error && (
            <Motion.div
              role="alert"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="border border-carmine/30 bg-surface p-4 flex items-start justify-between gap-3 shadow-xl"
            >
              <div>
                <p className="text-xs font-semibold text-carmine">
                  {t(locale, "adminCards.actionFailed")}
                </p>
                <p className="text-xs text-umber mt-0.5">{error}</p>
              </div>
              <button
                type="button"
                aria-label={t(locale, "adminCards.dismissErrorAria")}
                onClick={clearError}
                className="text-umber hover:text-ink p-1"
              >
                <X size={15} />
              </button>
            </Motion.div>
          )}
          {successMessage && (
            <Motion.div
              role="status"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="border border-ink/15 bg-ink text-canvas p-3.5 shadow-xl"
            >
              <span className="text-xs font-medium">{successMessage}</span>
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
              className="absolute inset-0 bg-black/45 dark:bg-black/70 backdrop-blur-xs"
            />

            <Motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="card-modal-title"
              initial={{ scale: 0.98, opacity: 0, y: 8 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.98, opacity: 0, y: 6 }}
              transition={{ duration: 0.2, ease: RITUAL_EASE }}
              style={{ overscrollBehavior: "contain" }}
              className="relative w-full max-w-4xl border border-ink/15 bg-canvas shadow-2xl overflow-hidden max-h-[88dvh] flex flex-col"
            >
              <div className="flex justify-between items-center gap-3 px-5 sm:px-6 py-3.5 border-b border-ink/10 shrink-0">
                <h2
                  id="card-modal-title"
                  className="font-serif text-xl font-medium text-ink truncate min-w-0"
                >
                  {activeModal === "add" && t(locale, "adminCards.newCardTitle")}
                  {activeModal === "edit" &&
                    t(locale, "adminCards.editCardTitle", {
                      name: selectedCard?.card_name || "",
                    })}
                  {activeModal === "detail" &&
                    (locale !== "en"
                      ? localizedSelected?.cardName
                      : selectedCard?.card_name)}
                  {activeModal === "delete" &&
                    t(locale, "adminCards.deleteCardTitle")}
                </h2>
                <button
                  type="button"
                  aria-label={t(locale, "adminCards.closeDialogAria")}
                  onClick={() => setActiveModal(null)}
                  className="p-1 shrink-0 text-umber hover:text-ink"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6">
                {activeModal === "delete" ? (
                  <div className="py-4 text-center max-w-sm mx-auto space-y-4">
                    <div>
                      <h3 className="font-serif text-xl font-medium text-ink">
                        {t(locale, "adminCards.removeTitle")}
                      </h3>
                      <p className="text-sm text-umber mt-1.5 leading-relaxed">
                        {t(locale, "adminCards.removeDescPrefix")}{" "}
                        <span className="text-ink font-medium">
                          &ldquo;{selectedCard?.card_name}&rdquo;
                        </span>{" "}
                        {t(locale, "adminCards.removeDescSuffix")}
                      </p>
                    </div>
                    <div className="flex gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => setActiveModal(null)}
                        className="flex-1 py-2 border border-ink/18 bg-surface text-xs font-medium text-ink hover:bg-stone"
                      >
                        {t(locale, "adminCards.cancel")}
                      </button>
                      <button
                        type="button"
                        onClick={confirmDelete}
                        disabled={isSubmitting}
                        className="flex-1 py-2 bg-danger-bg hover:bg-danger-hover text-xs font-medium text-white transition-colors"
                      >
                        {isSubmitting
                          ? t(locale, "adminCards.removing")
                          : t(locale, "adminCards.delete")}
                      </button>
                    </div>
                  </div>
                ) : activeModal === "detail" ? (
                  <div className="flex flex-col lg:flex-row gap-8">
                    <div className="w-40 sm:w-52 lg:w-60 aspect-[3/5] shrink-0 self-center lg:self-start border border-ink/15 bg-surface p-1.5 shadow-cast">
                      {selectedCard?.image_url ? (
                        <img
                          src={selectedCard.image_url}
                          width={360}
                          height={600}
                          decoding="async"
                          className="w-full h-full object-cover"
                          alt={localizedSelected?.cardName || selectedCard.card_name}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-stone">
                          <span className="font-serif text-2xl text-umber">
                            {toRomanNumeral(selectedCard?.card_position ?? 0)}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0 divide-y divide-ink/10">
                      <p className="pb-4 font-mono text-xs text-umber tabular-nums">
                        {selectedCard?.card_suit} ·{" "}
                        {toRomanNumeral(selectedCard?.card_position ?? 0)} (#
                        {selectedCard?.card_position})
                      </p>
                      <MeaningBlock
                        title={t(locale, "adminCards.uprightMeaning")}
                        text={localizedSelected?.uprightMeaning}
                        keywords={localizedSelected?.uprightKeywords}
                        fallbackText={t(locale, "adminCards.noDescription")}
                        type="upright"
                      />
                      <MeaningBlock
                        title={t(locale, "adminCards.reversedMeaning")}
                        text={localizedSelected?.reversedMeaning}
                        keywords={localizedSelected?.reversedKeywords}
                        fallbackText={t(locale, "adminCards.noDescription")}
                        type="reversed"
                      />
                    </div>
                  </div>
                ) : (
                  <form id="card-editor-form" onSubmit={handleSubmit} className="space-y-4">
                    {selectedCard?.card_metadata?.i18n && (
                      <p className="border-l-2 border-bronze bg-stone/60 px-3 py-2 text-xs text-umber">
                        {t(locale, "adminCards.i18nPreservedNote")}
                      </p>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <InputField
                        id="card-name-input"
                        label={t(locale, "adminCards.fieldName")}
                        value={formData.card_name}
                        onChange={(v) =>
                          setFormData({ ...formData, card_name: v })
                        }
                        placeholder="The High Priestess"
                      />
                      <InputField
                        id="card-suit-input"
                        label={t(locale, "adminCards.fieldSuit")}
                        value={formData.card_suit}
                        onChange={(v) =>
                          setFormData({ ...formData, card_suit: v })
                        }
                        placeholder="Major Arcana"
                      />
                      <InputField
                        id="card-position-input"
                        label={t(locale, "adminCards.fieldPosition")}
                        type="number"
                        value={formData.card_position}
                        onChange={(v) =>
                          setFormData({ ...formData, card_position: v })
                        }
                        placeholder="2"
                      />
                    </div>

                    <div className="space-y-3 border-t border-ink/10 pt-4">
                      <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-bronze">
                        {t(locale, "adminCards.uprightSection")}
                      </h3>
                      <InputField
                        id="card-upright-keywords"
                        label={t(locale, "adminCards.fieldUprightKeywords")}
                        value={formData.upright_keywords}
                        onChange={(v) =>
                          setFormData({ ...formData, upright_keywords: v })
                        }
                      />
                      <TextAreaField
                        id="card-upright-meaning"
                        label={t(locale, "adminCards.fieldUprightMeaning")}
                        value={formData.upright_meaning}
                        onChange={(v) =>
                          setFormData({ ...formData, upright_meaning: v })
                        }
                      />
                    </div>

                    <div className="space-y-3 border-t border-ink/10 pt-4">
                      <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-carmine">
                        {t(locale, "adminCards.reversedSection")}
                      </h3>
                      <InputField
                        id="card-reversed-keywords"
                        label={t(locale, "adminCards.fieldReversedKeywords")}
                        value={formData.reversed_keywords}
                        onChange={(v) =>
                          setFormData({ ...formData, reversed_keywords: v })
                        }
                      />
                      <TextAreaField
                        id="card-reversed-meaning"
                        label={t(locale, "adminCards.fieldReversedMeaning")}
                        value={formData.reversed_meaning}
                        onChange={(v) =>
                          setFormData({ ...formData, reversed_meaning: v })
                        }
                      />
                    </div>

                    <InputField
                      id="card-element-input"
                      label={t(locale, "adminCards.fieldElement")}
                      value={formData.element_zodiac}
                      onChange={(v) =>
                        setFormData({ ...formData, element_zodiac: v })
                      }
                      placeholder="Water / Moon"
                    />
                  </form>
                )}
              </div>

              {(activeModal === "add" || activeModal === "edit") && (
                <div className="shrink-0 flex justify-end gap-2.5 px-5 sm:px-6 py-3.5 border-t border-ink/10 bg-canvas">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="border border-ink/18 bg-surface px-4 py-2 text-xs font-medium text-ink hover:bg-stone"
                  >
                    {t(locale, "adminCards.cancel")}
                  </button>
                  <button
                    type="submit"
                    form="card-editor-form"
                    disabled={isSubmitting}
                    className="bg-ink hover:bg-ink-hover px-5 py-2 text-xs font-medium text-canvas transition-colors"
                  >
                    {isSubmitting ? (
                      <Loader2 className="animate-spin" size={16} />
                    ) : selectedCard ? (
                      t(locale, "adminCards.updateCard")
                    ) : (
                      t(locale, "adminCards.addCard")
                    )}
                  </button>
                </div>
              )}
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
    <label htmlFor={id} className="block text-xs font-medium text-ink">
      {label}
    </label>
    <input
      id={id}
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      required
      className="w-full border border-ink/18 bg-surface px-3.5 py-2 text-base md:text-sm text-ink placeholder:text-muted focus:outline-none focus:border-ink"
    />
  </div>
);

const TextAreaField = ({ id, label, value, onChange }) => (
  <div className="space-y-1.5">
    <label htmlFor={id} className="block text-xs font-medium text-ink">
      {label}
    </label>
    <textarea
      id={id}
      rows={3}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full border border-ink/18 bg-surface px-3.5 py-2 text-base md:text-sm text-ink resize-none focus:outline-none focus:border-ink"
    />
  </div>
);

const MeaningBlock = ({ title, text, keywords, fallbackText, type }) => (
  <div className="py-5 space-y-2">
    <h4
      className={`font-mono text-[11px] uppercase tracking-[0.12em] ${
        type === "upright" ? "text-bronze" : "text-carmine"
      }`}
    >
      {title}
    </h4>
    {keywords && <p className="text-xs font-medium text-umber">{keywords}</p>}
    <p className="text-[14px] text-prose leading-[1.7]">
      {text || fallbackText}
    </p>
  </div>
);
