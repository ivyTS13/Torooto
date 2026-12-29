import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import TarotWorkspace from "../components/reading/TarotWorkspace";
import ReadingRoom from "../pages/ReadingRoom";
import useDrawerStore from "../stores/pileStore";
import useAuthStore from "../stores/authStore";
import useRagConsultationStore from "../stores/ragConsultationStore";
import * as ragStreamService from "../services/ragStreamService";

vi.mock("../services/ragStreamService", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    fetchRagQuotaStatus: vi.fn(),
    streamRagConsultation: vi.fn(),
  };
});

const makeDeck = () => [
  {
    card_id: "card-moon",
    card_name: "XVIII - The Moon",
    card_suit: "Major Arcana",
    isReversed: false,
    card_metadata: {
      upright_keywords: ["Intuition", "Ambiguity"],
      upright_meaning: "Trust instincts while verifying facts.",
      reversed_meaning: "Confusion begins to clear.",
    },
  },
  {
    card_id: "card-swords-2",
    card_name: "II - Two of Swords",
    card_suit: "Swords",
    isReversed: false,
    card_metadata: {
      upright_keywords: ["Stalemate", "Indecision"],
      upright_meaning: "Postponing an uncomfortable choice.",
      reversed_meaning: "Deadlock finally breaks.",
    },
  },
  {
    card_id: "card-ace-pentacles",
    card_name: "Ace of Pentacles",
    card_suit: "Pentacles",
    isReversed: false,
    card_metadata: {
      upright_keywords: ["Grounded start"],
      upright_meaning: "A practical foundation arrives.",
      reversed_meaning: "Delayed opportunity.",
    },
  },
];

describe("Milestone 1 Split Reading Workspace & Clarifiers", () => {
  beforeEach(() => {
    useRagConsultationStore.getState().resetStore();
    useAuthStore.setState({
      user: { id: "user-1", name: "Seeker", email: "seeker@example.com" },
      token: "jwt-token",
    });
    ragStreamService.fetchRagQuotaStatus.mockResolvedValue({
      is_enabled: true,
      daily_limit: 5,
      used_today: 0,
      remaining_today: 5,
      cooldown_seconds: 0,
      cooldown_remaining_seconds: 0,
      next_reset_utc: "2026-12-28T00:00:00Z",
      allow_guest_access: false,
      max_question_length: 300,
    });

    const deck = makeDeck();
    useDrawerStore.setState({
      fullDeck: deck,
      availableCards: [],
      numCards: 2,
      drawMode: "auto",
      allowReversed: false,
      drawnCards: [deck[0], deck[1]],
      slotMeta: [
        { isClarifier: false, slotLabel: null },
        { isClarifier: false, slotLabel: null },
      ],
      flippedCards: {},
      isFetchingDeck: false,
      isShuffling: false,
      isLoading: false,
      error: null,
      isSaved: false,
      clarifierRoundsUsed: 0,
      savedPileId: null,
    });
  });

  afterEach(() => {
    useRagConsultationStore.getState().resetStore();
    vi.restoreAllMocks();
  });

  it("docks the Reading Desk beside the cards without a modal and keeps face-down cards unspoiled until revealed", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <TarotWorkspace />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("complementary", {
        name: /Reading and AI companion panel/i,
      }),
    ).toBeInTheDocument();

    // Notes bar should not spoil face-down card meaning before flip
    await user.click(screen.getByRole("button", { name: /Card Notes/i }));
    expect(
      screen.getByText(/This card is still face down on the table\./i),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Trust instincts while verifying facts."),
    ).not.toBeInTheDocument();

    // Reveal All flips both cards and reveals the curated meaning
    await user.click(screen.getAllByRole("button", { name: "Reveal All" })[0]);
    expect(
      await screen.findByText("Trust instincts while verifying facts."),
    ).toBeInTheDocument();
  });

  it("appends a clarifier card without wiping existing cards or the ongoing chat thread", async () => {
    const user = userEvent.setup();

    ragStreamService.streamRagConsultation.mockImplementation(
      async (_endpoint, _body, { onEvent }) => {
        onEvent("meta", {
          mode: "Interpretation",
          cache_hit: false,
          degraded_retrieval_only: false,
          provider: "Groq",
          retrieved_chunk_count: 0,
        });
        onEvent("citations", []);
        onEvent("delta", {
          text: "The Moon paired with Two of Swords points to hesitation.",
        });
        onEvent("done", {
          remaining_today: 4,
          cooldown_seconds: 0,
          provider: "Groq",
          latency_ms: 120,
          from_cache: false,
        });
      },
    );

    useDrawerStore.setState({
      flippedCards: { "card-moon": true, "card-swords-2": true },
    });

    render(
      <MemoryRouter>
        <TarotWorkspace />
      </MemoryRouter>,
    );

    // Send an initial reading message in the docked chat
    await user.click(
      await screen.findByRole("button", {
        name: /What central tension connects these cards\?/i,
      }),
    );

    expect(
      await screen.findByText(
        "The Moon paired with Two of Swords points to hesitation.",
      ),
    ).toBeInTheDocument();

    // Click "+ Clarifier" -> appends Ace of Pentacles without wiping base cards or chat message
    await user.click(screen.getAllByRole("button", { name: /Clarifier/i })[0]);

    await waitFor(() => {
      expect(useDrawerStore.getState().drawnCards).toHaveLength(3);
    });
    expect(useDrawerStore.getState().drawnCards[2].card_id).toBe(
      "card-ace-pentacles",
    );
    expect(screen.getByText("+ Clarifier")).toBeInTheDocument();
    expect(
      screen.getByText(
        "The Moon paired with Two of Swords points to hesitation.",
      ),
    ).toBeInTheDocument();
  });

  it("renders ReadingRoom full-bleed without max-w-7xl and triggers a draw from the pre-draw state", async () => {
    const user = userEvent.setup();
    const deck = makeDeck();
    useDrawerStore.setState({
      fullDeck: deck,
      availableCards: [],
      drawnCards: [],
      slotMeta: [],
      flippedCards: {},
      numCards: 3,
      drawMode: "auto",
      allowReversed: true,
      isFetchingDeck: false,
      isShuffling: false,
      error: null,
    });

    render(
      <MemoryRouter>
        <ReadingRoom />
      </MemoryRouter>,
    );

    const main = screen.getByRole("main");
    expect(main).not.toHaveClass("max-w-7xl");
    expect(
      screen.getByRole("heading", { name: /Lay the spread across the table\./i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/3 cards · Automatic deal · Reversals active/i),
    ).toBeInTheDocument();

    const drawBtn = screen.getByRole("button", { name: "Draw Cards" });
    await user.click(drawBtn);

    await waitFor(() => {
      expect(
        useDrawerStore.getState().isShuffling ||
          useDrawerStore.getState().drawnCards.length > 0,
      ).toBe(true);
    });
  });

  it("exposes inline spread controls without popup settings or moon phase dial", async () => {
    const user = userEvent.setup();
    useDrawerStore.setState({
      fullDeck: makeDeck(),
      drawnCards: [],
      numCards: 3,
      drawMode: "auto",
      allowReversed: false,
      isFetchingDeck: false,
      isShuffling: false,
    });

    render(
      <MemoryRouter>
        <TarotWorkspace />
      </MemoryRouter>,
    );

    // No moon phase dial or popup Spread Settings button
    expect(
      screen.queryByRole("button", { name: /Lunar telemetry/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Open spread settings/i }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Increase card count/i }),
    );
    expect(useDrawerStore.getState().numCards).toBe(4);
    expect(useDrawerStore.getState().drawnCards).toEqual([]);

    await user.click(
      screen.getByRole("button", { name: /Decrease card count/i }),
    );
    expect(useDrawerStore.getState().numCards).toBe(3);

    await user.click(screen.getByRole("button", { name: "Manual" }));
    expect(useDrawerStore.getState().drawMode).toBe("manual");
    expect(useDrawerStore.getState().drawnCards).toEqual([]);

    await user.click(
      screen.getByRole("switch", { name: /Toggle reversed cards/i }),
    );
    expect(useDrawerStore.getState().allowReversed).toBe(true);
  });

  it("switches cleanly between Table and Reading & Chat tabs without hiding the Table tab and keeps composer >=16px on mobile", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <TarotWorkspace />
      </MemoryRouter>,
    );

    expect(
      screen.queryByRole("button", { name: /How the Reading Room works/i }),
    ).not.toBeInTheDocument();

    const composerInput = await screen.findByPlaceholderText(
      /Ask about your spread/i,
    );
    expect(composerInput).toHaveClass("text-base", "md:text-sm");

    const chatTab = screen.getByRole("tab", { name: /Reading & Chat/i });
    const tableTab = screen.getByRole("tab", { name: /Table \(2\/2\)/i });

    await user.click(chatTab);
    expect(chatTab).toHaveAttribute("aria-selected", "true");
    expect(tableTab).toBeInTheDocument();
    expect(tableTab).toBeVisible();
    expect(tableTab).toBeEnabled();

    await user.click(tableTab);
    expect(tableTab).toHaveAttribute("aria-selected", "true");
    expect(chatTab).toHaveAttribute("aria-selected", "false");
  });
});
