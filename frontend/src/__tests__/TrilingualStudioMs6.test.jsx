import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import UserNavbar from "../components/User/UserNavbar";
import DockedReadingPanel from "../components/reading/DockedReadingPanel";
import TarotWorkspace from "../components/reading/TarotWorkspace";
import ProfileView from "../components/profile/ProfileView";
import Sidebar from "../components/SidebarTorooto";
import CardManagement from "../pages/admin/CardManagement";
import RagSettings from "../pages/admin/RagSettings";
import useAuthStore from "../stores/authStore";
import useCardStore from "../stores/cardStore";
import useDeckStore from "../stores/deckStore";
import useDrawerStore from "../stores/pileStore";
import useLocaleStore from "../stores/localeStore";
import usePileHistoryStore from "../stores/usePileHistoryStore";
import useRagAdminStore from "../stores/ragAdminStore";
import useRagConsultationStore from "../stores/ragConsultationStore";
import useThemeStore from "../stores/themeStore";
import * as ragStreamService from "../services/ragStreamService";
import translationsSource from "../i18n/translations.js?raw";

vi.mock("../services/ragStreamService", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    fetchRagQuotaStatus: vi.fn(),
    streamRagConsultation: vi.fn(),
  };
});

describe("MS6 Trilingual Studio, Profile Preferences & No 12-Card Cap", () => {
  const makeTrilingualDeck = (count = 15) =>
    Array.from({ length: count }, (_, idx) => ({
      card_id: `card-${idx}`,
      card_name: idx === 0 ? "0 - The Fool" : `Card ${idx}`,
      card_suit: idx === 0 ? "Major Arcana" : "Wands",
      card_position: idx,
      isReversed: false,
      card_metadata: {
        upright_keywords: idx === 0 ? "Beginnings, Leap" : "Energy",
        upright_meaning: idx === 0 ? "Step forward with trust." : "Active flow.",
        reversed_keywords: "Hesitation",
        reversed_meaning: "Pause before acting.",
        element_zodiac: idx === 0 ? "Air / Uranus" : "Fire",
        i18n: {
          vi: {
            card_name: idx === 0 ? "0 - Kẻ Khờ" : `Lá ${idx}`,
            upright_keywords: "Khởi đầu, Tin tưởng",
            upright_meaning: "Bước tiếp với niềm tin.",
            reversed_keywords: "Do dự",
            reversed_meaning: "Chậm lại quan sát.",
          },
          "zh-TW": {
            card_name: idx === 0 ? "0 - 愚者" : `牌 ${idx}`,
            upright_keywords: "起點、信任",
            upright_meaning: "帶著信任踏出第一步。",
            reversed_keywords: "猶豫",
            reversed_meaning: "放慢腳步再行動。",
          },
        },
      },
    }));

  const activeQuota = {
    is_enabled: true,
    daily_limit: 5,
    used_today: 0,
    remaining_today: 5,
    cooldown_seconds: 0,
    cooldown_remaining_seconds: 0,
    next_reset_utc: "2026-12-30T00:00:00Z",
    allow_guest_access: true,
    max_question_length: 300,
  };

  beforeEach(() => {
    window.localStorage.clear();
    useLocaleStore.getState().setLocale("en");
    useThemeStore.getState().setTheme("light");
    useRagConsultationStore.getState().resetStore();
    useAuthStore.setState({
      user: {
        id: "u-1",
        name: "Lin",
        email: "lin@example.com",
        birthday: "1996-03-14",
        is_active: true,
        is_superuser: false,
      },
      token: "jwt-ms6",
    });
    usePileHistoryStore.setState({
      piles: [],
      isLoading: false,
      fetchPiles: vi.fn(),
    });
    ragStreamService.fetchRagQuotaStatus.mockResolvedValue(activeQuota);
    ragStreamService.streamRagConsultation.mockReset();
  });

  afterEach(() => {
    useLocaleStore.getState().setLocale("en");
    useThemeStore.getState().setTheme("light");
    useRagConsultationStore.getState().resetStore();
  });

  it("keeps top navbar uncluttered and exposes Appearance & Language inside signed-in account menu", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <UserNavbar currentPath="/" />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: "Reading" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "繁中" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Night" })).not.toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");

    await user.click(screen.getByRole("button", { name: "Open account menu" }));

    await user.click(screen.getByRole("button", { name: "Night" }));
    expect(useThemeStore.getState().theme).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    await user.click(screen.getByRole("button", { name: "繁中" }));
    expect(useLocaleStore.getState().locale).toBe("zh-TW");
    expect(document.documentElement.lang).toBe("zh-Hant");
    expect(screen.getByRole("link", { name: "占卜室" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "VI" }));
    expect(useLocaleStore.getState().locale).toBe("vi");
    expect(document.documentElement.lang).toBe("vi");
    expect(screen.getByRole("link", { name: "Trải bài" })).toBeInTheDocument();
  });

  it("exposes a compact Preferences icon menu next to Sign in for logged-out guests", async () => {
    const user = userEvent.setup();
    useAuthStore.setState({ user: null, token: null });

    render(
      <MemoryRouter>
        <UserNavbar currentPath="/" />
      </MemoryRouter>,
    );

    expect(screen.queryByRole("button", { name: "繁中" })).not.toBeInTheDocument();
    const prefsBtn = screen.getByRole("button", { name: "Preferences" });
    expect(prefsBtn).toBeInTheDocument();

    await user.click(prefsBtn);
    await user.click(screen.getByRole("button", { name: "繁中" }));

    expect(useLocaleStore.getState().locale).toBe("zh-TW");
    expect(screen.getByRole("link", { name: "登入" })).toBeInTheDocument();
  });

  it("renders full Preferences controls on both user and admin Profile pages", async () => {
    const user = userEvent.setup();

    const { unmount } = render(
      <MemoryRouter>
        <ProfileView isAdmin={false} />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Account & profile" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Preferences" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Night" }));
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    await user.click(screen.getByRole("button", { name: "繁體中文" }));
    expect(screen.getByRole("heading", { name: "帳號與個人檔案" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "偏好設定" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Tiếng Việt" }));
    expect(screen.getByRole("heading", { name: "Tài khoản & hồ sơ" })).toBeInTheDocument();
    unmount();

    useAuthStore.setState({
      user: {
        id: "a-1",
        name: "Admin",
        email: "admin@example.com",
        is_active: true,
        is_superuser: true,
      },
      token: "jwt-admin",
    });

    render(
      <MemoryRouter>
        <ProfileView isAdmin={true} />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Hồ sơ quản trị" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "English" }));
    expect(screen.getByRole("heading", { name: "Admin profile" })).toBeInTheDocument();
  });

  it("localizes Admin Sidebar and RagSettings and preserves card_metadata.i18n when editing a card", async () => {
    const user = userEvent.setup();
    const deck = makeTrilingualDeck(2);
    const updateCardMock = vi.fn(async () => ({ success: true }));

    useAuthStore.setState({
      user: { id: "a-1", name: "Admin", email: "admin@example.com", is_superuser: true },
      token: "jwt-admin",
    });
    useDeckStore.setState({
      decks: [{ deck_id: "deck-1", deck_name: "Rider Waite" }],
      fetchDecks: vi.fn(),
    });
    useCardStore.setState({
      cards: [deck[0]],
      isLoading: false,
      error: null,
      fetchCards: vi.fn(),
      updateCard: updateCardMock,
      clearError: vi.fn(),
    });
    useRagAdminStore.setState({
      policy: {
        is_enabled: true,
        daily_limit_per_user: 3,
        global_daily_limit: 300,
        cooldown_seconds: 30,
        allow_guest_access: false,
        guest_daily_limit_per_ip: 1,
        max_question_length: 300,
        top_k: 5,
        min_similarity_threshold: 0.55,
        max_output_tokens: 1500,
        max_pdf_size_mb: 5,
        max_pdf_pages: 80,
        primary_provider: "Gemini",
        enable_fallback: true,
        knowledge_version: 2,
        updated_at: "2026-12-28T00:00:00Z",
      },
      isLoading: false,
      isSaving: false,
      error: null,
      fetchPolicy: vi.fn(async () => ({ success: true, data: useRagAdminStore.getState().policy })),
      clearError: vi.fn(),
    });

    useLocaleStore.getState().setLocale("zh-TW");

    const { unmount } = render(
      <MemoryRouter initialEntries={["/admin/rag/settings"]}>
        <Sidebar isOpen={true} onClose={vi.fn()} />
        <RagSettings />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: "牌組註冊表" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "AI 與 RAG 設定" })).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter initialEntries={["/admin/decks/deck-1/cards"]}>
        <Routes>
          <Route path="/admin/decks/:deckId/cards" element={<CardManagement />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("0 - 愚者")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "編輯 0 - 愚者" }));
    expect(screen.getByText(/多語言翻譯資料/)).toBeInTheDocument();

    const meaningInput = screen.getByLabelText("正位牌義");
    await user.clear(meaningInput);
    await user.type(meaningInput, "Updated English upright meaning.");
    await user.click(screen.getByRole("button", { name: "更新牌卡" }));

    await waitFor(() => expect(updateCardMock).toHaveBeenCalledTimes(1));
    const savedPayload = updateCardMock.mock.calls[0][1];
    expect(savedPayload.card_metadata.upright_meaning).toBe(
      "Updated English upright meaning.",
    );
    expect(savedPayload.card_metadata.i18n.vi.card_name).toBe("0 - Kẻ Khờ");
    expect(savedPayload.card_metadata.i18n["zh-TW"].card_name).toBe("0 - 愚者");
  });

  it("contains zero Simplified-only characters inside the zh-TW dictionary", () => {
    const startIdx = translationsSource.indexOf('"zh-TW": {');
    const endIdx = translationsSource.indexOf("export function t(");
    expect(startIdx).toBeGreaterThan(-1);
    expect(endIdx).toBeGreaterThan(startIdx);
    const zhBlock = translationsSource.slice(startIdx, endIdx);
    const simplifiedOnlyRe = /[体国设个们这为发开闭书录页删编统护户规库显选据对时实动产电数机过进还长里]/;
    expect(zhBlock.match(simplifiedOnlyRe)).toBeNull();
  });

  it("renders localized Card Notes, sends locale to /rag/interpret, and uses Traditional Chinese delta prompt", async () => {
    const user = userEvent.setup();
    const deck = makeTrilingualDeck(4);
    const receivedBodies = [];

    ragStreamService.streamRagConsultation.mockImplementation(
      async (endpointPath, body, { onEvent }) => {
        receivedBodies.push({ endpointPath, body });
        onEvent("meta", { mode: "Interpretation", provider: "Gemini", cache_hit: false });
        if (receivedBodies.length === 1) {
          onEvent("delta", { text: "愚者提醒你保持開放。" });
          onEvent("advisor_action", {
            reason: "補抽一張能看見具體阻力。",
            follow_up_questions: [],
            recommended_card_count: 1,
            slot_labels: ["現實阻力"],
          });
        } else {
          onEvent("delta", { text: "補充牌指向具體行動。" });
        }
        onEvent("done", { remaining_today: 4, cooldown_seconds: 0, provider: "Gemini", latency_ms: 120, from_cache: false });
      },
    );

    useLocaleStore.getState().setLocale("zh-TW");

    const Wrapper = () => {
      const [cards, setCards] = React.useState([deck[0]]);
      const flipped = Object.fromEntries(cards.map((c) => [c.card_id, true]));
      return (
        <MemoryRouter>
          <DockedReadingPanel
            drawnCards={cards}
            slotMeta={cards.map((c) => ({ isClarifier: Boolean(c.isClarifier), slotLabel: c.slotLabel || null }))}
            flippedCards={flipped}
            canAddClarifier={true}
            onRequestClarifiers={({ count, slotLabels }) => {
              const added = deck.slice(1, 1 + count).map((c, idx) => ({
                ...c,
                isClarifier: true,
                slotLabel: slotLabels[idx] || null,
              }));
              setCards((prev) => [...prev, ...added]);
              return { added: added.length, cards: added };
            }}
          />
        </MemoryRouter>
      );
    };

    render(<Wrapper />);

    await user.click(screen.getByRole("button", { name: "單牌筆記" }));
    expect(screen.getAllByText("0 - 愚者").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("帶著信任踏出第一步。")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "開始解讀" }));
    await waitFor(() => expect(receivedBodies).toHaveLength(1));
    expect(receivedBodies[0].endpointPath).toBe("/rag/interpret");
    expect(receivedBodies[0].body.locale).toBe("zh-TW");

    const drawClarifierBtn = await screen.findByRole("button", {
      name: /補抽 1 張補充牌 · 現實阻力/,
    });
    await user.click(drawClarifierBtn);

    await waitFor(() => expect(receivedBodies).toHaveLength(2));
    expect(receivedBodies[1].body.locale).toBe("zh-TW");
    expect(receivedBodies[1].body.question).toContain("請解讀剛補抽的補充牌");
    expect(receivedBodies[1].body.question).toContain("現實阻力");
    expect(receivedBodies[1].body.cards).toHaveLength(2);

    act(() => {
      useLocaleStore.getState().setLocale("vi");
    });
    expect((await screen.findAllByText("0 - Kẻ Khờ")).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Bước tiếp với niềm tin.")).toBeInTheDocument();
  });

  it("allows adding clarifier cards past 12 cards inside TarotWorkspace when deck has remaining cards", async () => {
    const user = userEvent.setup();
    const deck = makeTrilingualDeck(15);
    const drawn = deck.slice(0, 12);
    useDrawerStore.setState({
      fullDeck: deck,
      numCards: 10,
      drawMode: "auto",
      allowReversed: false,
      drawnCards: drawn,
      slotMeta: drawn.map(() => ({ isClarifier: false, slotLabel: null })),
      flippedCards: Object.fromEntries(drawn.map((c) => [c.card_id, true])),
      availableCards: deck.slice(12),
      isFetchingDeck: false,
      isShuffling: false,
      error: null,
    });

    render(
      <MemoryRouter>
        <TarotWorkspace />
      </MemoryRouter>,
    );

    const clarifierButtons = screen.getAllByRole("button", { name: "Clarifier" });
    expect(clarifierButtons[0]).toBeEnabled();
    await user.click(clarifierButtons[0]);

    await waitFor(() => {
      expect(useDrawerStore.getState().drawnCards).toHaveLength(13);
    });
  });
});
