import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import SpreadSynthesisPanel from "../components/rag/SpreadSynthesisPanel";
import TarotWorkspace from "../components/reading/TarotWorkspace";
import useAuthStore from "../stores/authStore";
import useDrawerStore from "../stores/pileStore";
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

const SAMPLE_DECK = [
  {
    card_id: "card-1",
    card_name: "II - The High Priestess",
    card_suit: "Major Arcana",
    image_url: "",
    card_metadata: {
      upright_keywords: ["Intuition", "Stillness"],
      reversed_keywords: ["Secrets"],
      upright_meaning: "Quiet awareness precedes action.",
      reversed_meaning: "Trusting signal over noise.",
    },
  },
  {
    card_id: "card-2",
    card_name: "Two of Swords",
    card_suit: "Swords",
    image_url: "",
    card_metadata: {
      upright_keywords: ["Indecision", "Stalemate"],
      reversed_keywords: ["Release"],
      upright_meaning: "Weigh both sides calmly.",
      reversed_meaning: "Breaking a mental deadlock.",
    },
  },
  {
    card_id: "card-3",
    card_name: "Six of Wands",
    card_suit: "Wands",
    image_url: "",
    card_metadata: {
      upright_keywords: ["Momentum", "Recognition"],
      reversed_keywords: ["Delay"],
      upright_meaning: "Visible progress rewards effort.",
      reversed_meaning: "Seek validation internally.",
    },
  },
  {
    card_id: "card-4",
    card_name: "Eight of Pentacles",
    card_suit: "Pentacles",
    image_url: "",
    card_metadata: {
      upright_keywords: ["Craft", "Focus"],
      reversed_keywords: ["Perfectionism"],
      upright_meaning: "Steady practice builds mastery.",
      reversed_meaning: "Avoid busywork.",
    },
  },
  {
    card_id: "card-5",
    card_name: "The Star",
    card_suit: "Major Arcana",
    image_url: "",
    card_metadata: {
      upright_keywords: ["Hope", "Clarity"],
      reversed_keywords: ["Doubt"],
      upright_meaning: "Renewal follows honesty.",
      reversed_meaning: "Reconnect with purpose.",
    },
  },
  {
    card_id: "card-6",
    card_name: "Knight of Swords",
    card_suit: "Swords",
    image_url: "",
    card_metadata: {
      upright_keywords: ["Speed", "Resolve"],
      reversed_keywords: ["Haste"],
      upright_meaning: "Act decisively with focus.",
      reversed_meaning: "Pause before speaking.",
    },
  },
];

const ACTIVE_QUOTA = {
  is_enabled: true,
  daily_limit: 5,
  used_today: 0,
  remaining_today: 5,
  cooldown_seconds: 0,
  cooldown_remaining_seconds: 0,
  next_reset_utc: "2026-12-29T00:00:00Z",
  allow_guest_access: false,
  max_question_length: 300,
};

function resetDrawer(overrides = {}) {
  useDrawerStore.setState({
    fullDeck: SAMPLE_DECK,
    availableCards: [],
    numCards: 1,
    drawMode: "auto",
    allowReversed: false,
    drawnCards: [{ ...SAMPLE_DECK[0], isReversed: false }],
    slotMeta: [{ isClarifier: false, slotLabel: null }],
    flippedCards: { [SAMPLE_DECK[0].card_id]: true },
    clarifierRoundsUsed: 0,
    savedPileId: null,
    isFetchingDeck: false,
    isShuffling: false,
    isLoading: false,
    error: null,
    isSaved: false,
    ...overrides,
  });
}

describe("Milestone 4 — Reading Advisor UI, Live Tool Steps & Clarifier Loop", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useRagConsultationStore.getState().resetStore();
    useAuthStore.setState({
      user: { id: "user-ms4", name: "Minh", email: "minh@example.com" },
      token: "jwt-ms4",
    });
    ragStreamService.fetchRagQuotaStatus.mockResolvedValue(ACTIVE_QUOTA);
    resetDrawer();
  });

  afterEach(() => {
    useRagConsultationStore.getState().resetStore();
  });

  it("streams live agent steps in-place and collapses completed steps into the Retrieval Trace panel", async () => {
    const user = userEvent.setup();
    let emitEvent = null;
    let resolveStream = null;

    ragStreamService.streamRagConsultation.mockImplementation(
      (_endpoint, _body, { onEvent }) => {
        emitEvent = onEvent;
        return new Promise((resolve) => {
          resolveStream = resolve;
        });
      },
    );

    render(
      <MemoryRouter>
        <SpreadSynthesisPanel
          cards={[{ ...SAMPLE_DECK[0], position: 0 }]}
        />
      </MemoryRouter>,
    );

    await user.click(
      await screen.findByRole("button", { name: /Consult Archive/i }),
    );

    act(() => {
      emitEvent("step", {
        tool: "get_seeker_history",
        status: "running",
        label: "Checking your recent saved readings…",
      });
    });

    const liveRegion = await screen.findByTestId("agent-steps-live");
    expect(liveRegion).toHaveTextContent("Checking your recent saved readings…");

    act(() => {
      emitEvent("step", {
        tool: "get_seeker_history",
        status: "completed",
        label: "Found 1 recurring card across 3 recent readings.",
      });
    });

    // In-place upsert: running label replaced, no duplicate row
    expect(liveRegion).not.toHaveTextContent(
      "Checking your recent saved readings…",
    );
    expect(liveRegion).toHaveTextContent(
      "Found 1 recurring card across 3 recent readings.",
    );

    act(() => {
      emitEvent("meta", {
        mode: "Interpretation",
        cache_hit: false,
        degraded_retrieval_only: false,
        provider: "Gemini",
        retrieved_chunk_count: 1,
      });
      emitEvent("citations", [
        {
          document_id: "doc-1",
          title: "Tarot_Compendium",
          page_number: 4,
          section_heading: "High Priestess",
          score: 0.0412,
          excerpt: "Stillness sharpens perception.",
        },
      ]);
      emitEvent("delta", {
        text: "The High Priestess favors quiet observation before choosing.",
      });
      emitEvent("done", {
        remaining_today: 4,
        cooldown_seconds: 0,
        provider: "Gemini",
        latency_ms: 312,
        from_cache: false,
      });
      resolveStream();
    });

    // Live strip disappears once streaming completes
    await waitFor(() => {
      expect(screen.queryByTestId("agent-steps-live")).not.toBeInTheDocument();
    });
    expect(screen.getByText(/· 1 step/i)).toBeInTheDocument();

    // Expanding Inspect Retrieval Trace shows completed agent steps alongside citations
    await user.click(
      screen.getByRole("button", { name: /Inspect Retrieval Trace \(1\)/i }),
    );
    const tracePanel = await screen.findByTestId("retrieval-trace-panel");
    expect(tracePanel).toHaveTextContent("Agent Steps");
    expect(tracePanel).toHaveTextContent(
      "Found 1 recurring card across 3 recent readings.",
    );
    expect(tracePanel).toHaveTextContent("Tarot Compendium");
  });

  it("renders follow-up question buttons and sends sliding-window history on Turn 2", async () => {
    const user = userEvent.setup();
    const capturedBodies = [];

    ragStreamService.streamRagConsultation.mockImplementation(
      async (_endpoint, body, { onEvent }) => {
        capturedBodies.push(body);
        if (capturedBodies.length === 1) {
          onEvent("meta", {
            mode: "Interpretation",
            cache_hit: false,
            degraded_retrieval_only: false,
            provider: "Gemini",
            retrieved_chunk_count: 0,
          });
          onEvent("delta", {
            text: "First-turn synthesis grounded in The High Priestess.",
          });
          onEvent("advisor_action", {
            reason:
              "Clarifying whether this question is about work or a relationship sharpens the advice.",
            follow_up_questions: [
              "Focus on the career decision right now.",
              "Focus on the personal relationship.",
            ],
            recommended_card_count: 0,
            slot_labels: [],
          });
          onEvent("done", {
            remaining_today: 4,
            cooldown_seconds: 0,
            provider: "Gemini",
            latency_ms: 180,
            from_cache: false,
          });
        } else {
          onEvent("meta", {
            mode: "Interpretation",
            cache_hit: false,
            degraded_retrieval_only: false,
            provider: "Gemini",
            retrieved_chunk_count: 0,
          });
          onEvent("delta", {
            text: "Career-focused follow-up synthesis.",
          });
          onEvent("done", {
            remaining_today: 3,
            cooldown_seconds: 0,
            provider: "Gemini",
            latency_ms: 165,
            from_cache: false,
          });
        }
      },
    );

    render(
      <MemoryRouter>
        <SpreadSynthesisPanel
          cards={[{ ...SAMPLE_DECK[0], position: 0 }]}
        />
      </MemoryRouter>,
    );

    const input = await screen.findByLabelText(/Focus Question/i);
    await user.type(input, "What should I notice this week?");
    await user.click(screen.getByRole("button", { name: /^Send$/i }));

    const advisorBlock = await screen.findByTestId("reading-advisor-block");
    expect(advisorBlock).toHaveTextContent(/Reading Advisor/i);
    expect(advisorBlock).toHaveTextContent(
      /whether this question is about work or a relationship/i,
    );

    await user.click(
      screen.getByRole("button", {
        name: /Focus on the career decision right now\./i,
      }),
    );

    expect(
      await screen.findByText("Career-focused follow-up synthesis."),
    ).toBeInTheDocument();

    expect(capturedBodies).toHaveLength(2);
    expect(capturedBodies[0].history).toBeUndefined();
    expect(capturedBodies[0].turn_number).toBeUndefined();
    expect(capturedBodies[1]).toMatchObject({
      question: "Focus on the career decision right now.",
      turn_number: 2,
      history: [
        { role: "user", content: "What should I notice this week?" },
        {
          role: "assistant",
          content: "First-turn synthesis grounded in The High Priestess.",
        },
      ],
    });
  });

  it("deals labeled clarifier cards on one click in Auto mode and auto-triggers Turn 2 delta consultation", async () => {
    const user = userEvent.setup();
    const capturedBodies = [];

    ragStreamService.streamRagConsultation.mockImplementation(
      async (_endpoint, body, { onEvent }) => {
        capturedBodies.push(body);
        if (capturedBodies.length === 1) {
          onEvent("meta", {
            mode: "Interpretation",
            cache_hit: false,
            degraded_retrieval_only: false,
            provider: "Gemini",
            retrieved_chunk_count: 0,
          });
          onEvent("delta", {
            text: "The High Priestess pauses before choosing between two paths.",
          });
          onEvent("advisor_action", {
            reason:
              "Drawing two path clarifiers compares both options side by side.",
            follow_up_questions: [],
            recommended_card_count: 2,
            slot_labels: ["Path A", "Path B"],
          });
          onEvent("done", {
            remaining_today: 4,
            cooldown_seconds: 0,
            provider: "Gemini",
            latency_ms: 210,
            from_cache: false,
          });
        } else {
          onEvent("meta", {
            mode: "Interpretation",
            cache_hit: false,
            degraded_retrieval_only: false,
            provider: "Gemini",
            retrieved_chunk_count: 0,
          });
          onEvent("delta", {
            text: "Path A and Path B reveal the practical trade-off.",
          });
          onEvent("done", {
            remaining_today: 3,
            cooldown_seconds: 0,
            provider: "Gemini",
            latency_ms: 240,
            from_cache: false,
          });
        }
      },
    );

    render(
      <MemoryRouter>
        <TarotWorkspace />
      </MemoryRouter>,
    );

    const input = await screen.findByLabelText(/Focus Question/i);
    await user.type(input, "Should I take role A or role B?");
    await user.click(screen.getByRole("button", { name: /^Send$/i }));

    const drawBtn = await screen.findByRole("button", {
      name: /Draw 2 Clarifiers · Path A \/ Path B/i,
    });
    await user.click(drawBtn);

    // Button transitions cleanly to consumed disabled state
    expect(
      await screen.findByRole("button", {
        name: /Clarifiers Added · Path A \/ Path B/i,
      }),
    ).toBeDisabled();

    // Base card + Turn 1 text remain intact alongside 2 new labeled clarifier cards
    const stateAfterDeal = useDrawerStore.getState();
    expect(stateAfterDeal.drawnCards).toHaveLength(3);
    expect(stateAfterDeal.drawnCards[0].card_id).toBe("card-1");
    expect(stateAfterDeal.drawnCards[1]).toMatchObject({
      isClarifier: true,
      slotLabel: "Path A",
    });
    expect(stateAfterDeal.drawnCards[2]).toMatchObject({
      isClarifier: true,
      slotLabel: "Path B",
    });
    expect(
      screen.getByText(
        "The High Priestess pauses before choosing between two paths.",
      ),
    ).toBeInTheDocument();

    // Turn 2 delta consultation auto-fires with full card metadata & history
    expect(
      await screen.findByText(
        "Path A and Path B reveal the practical trade-off.",
      ),
    ).toBeInTheDocument();

    expect(capturedBodies).toHaveLength(2);
    expect(capturedBodies[1].clarifier_round).toBe(1);
    expect(capturedBodies[1].turn_number).toBe(2);
    expect(capturedBodies[1].cards).toHaveLength(3);
    expect(capturedBodies[1].cards[1]).toMatchObject({
      position: 1,
      is_clarifier: true,
      slot_label: "Path A",
    });
    expect(capturedBodies[1].cards[2]).toMatchObject({
      position: 2,
      is_clarifier: true,
      slot_label: "Path B",
    });
    expect(capturedBodies[1].history).toEqual([
      { role: "user", content: "Should I take role A or role B?" },
      {
        role: "assistant",
        content: "The High Priestess pauses before choosing between two paths.",
      },
    ]);
  });

  it("waits for manual clarifier selection and preserves Vietnamese inquiry language on Turn 2", async () => {
    const user = userEvent.setup();
    resetDrawer({ drawMode: "manual" });

    const capturedBodies = [];
    ragStreamService.streamRagConsultation.mockImplementation(
      async (_endpoint, body, { onEvent }) => {
        capturedBodies.push(body);
        if (capturedBodies.length === 1) {
          onEvent("meta", {
            mode: "Interpretation",
            cache_hit: false,
            degraded_retrieval_only: false,
            provider: "Gemini",
            retrieved_chunk_count: 0,
          });
          onEvent("delta", {
            text: "Lá The High Priestess nhắc bạn lắng nghe trực giác trước khi hành động.",
          });
          onEvent("advisor_action", {
            reason:
              "Rút thêm một lá làm rõ sẽ cho thấy bước hành động thực tế hơn.",
            follow_up_questions: [],
            recommended_card_count: 1,
            slot_labels: ["Bước thực tế"],
          });
          onEvent("done", {
            remaining_today: 4,
            cooldown_seconds: 0,
            provider: "Gemini",
            latency_ms: 190,
            from_cache: false,
          });
        } else {
          onEvent("meta", {
            mode: "Interpretation",
            cache_hit: false,
            degraded_retrieval_only: false,
            provider: "Gemini",
            retrieved_chunk_count: 0,
          });
          onEvent("delta", {
            text: "Lá làm rõ nhấn mạnh hành động chắc chắn từng bước.",
          });
          onEvent("done", {
            remaining_today: 3,
            cooldown_seconds: 0,
            provider: "Gemini",
            latency_ms: 205,
            from_cache: false,
          });
        }
      },
    );

    render(
      <MemoryRouter>
        <TarotWorkspace />
      </MemoryRouter>,
    );

    const input = await screen.findByLabelText(/Focus Question/i);
    await user.type(input, "Tôi nên làm gì tiếp theo?");
    await user.click(screen.getByRole("button", { name: /^Send$/i }));

    const drawBtn = await screen.findByRole("button", {
      name: /Draw 1 Clarifier · Bước thực tế/i,
    });
    await user.click(drawBtn);

    // Empty manual clarifier slot added; Turn 2 MUST wait for pickManualCard
    expect(useDrawerStore.getState().drawnCards).toHaveLength(2);
    expect(useDrawerStore.getState().drawnCards[1]).toBeNull();
    expect(
      await screen.findByText(
        /Select your clarifier card\(s\) on the table to continue the reading\./i,
      ),
    ).toBeInTheDocument();
    expect(capturedBodies).toHaveLength(1);

    // Pick a manual card from the pool
    act(() => {
      const pool = useDrawerStore.getState().availableCards;
      useDrawerStore.getState().pickManualCard(pool[0]);
    });

    expect(
      await screen.findByText(
        "Lá làm rõ nhấn mạnh hành động chắc chắn từng bước.",
      ),
    ).toBeInTheDocument();

    expect(capturedBodies).toHaveLength(2);
    expect(capturedBodies[1].question).toContain("Giải nghĩa lá bài làm rõ vừa rút");
    expect(capturedBodies[1].question).toContain("Bước thực tế");
    expect(capturedBodies[1].clarifier_round).toBe(1);
    expect(capturedBodies[1].turn_number).toBe(2);
    expect(capturedBodies[1].cards[1]).toMatchObject({
      position: 1,
      is_clarifier: true,
      slot_label: "Bước thực tế",
    });
  });
});
