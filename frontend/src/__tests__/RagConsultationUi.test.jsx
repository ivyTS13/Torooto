import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import PileReadingModal from "../components/PileReadingModal";
import SpreadSynthesisPanel from "../components/rag/SpreadSynthesisPanel";
import UserNavbar from "../components/User/UserNavbar";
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

describe("Split Reading Studio & Chatbox UI", () => {
  const drawnCards = [
    {
      card_id: "card-fool",
      card_name: "0 - The Fool",
      card_suit: "Major Arcana",
      isReversed: false,
      card_metadata: {
        upright_keywords: ["Spontaneity", "Trust"],
        reversed_keywords: ["Recklessness"],
        upright_meaning: "Clean slate and quiet courage.",
        reversed_meaning: "Hesitation before the leap.",
      },
    },
    {
      card_id: "card-tower",
      card_name: "XVI - The Tower",
      card_suit: "Major Arcana",
      isReversed: true,
      card_metadata: {
        upright_keywords: ["Sudden upheaval"],
        reversed_keywords: ["Internal restructuring", "Delayed release"],
        upright_meaning: "Lightning clears false foundations.",
        reversed_meaning: "Quietly dismantling what no longer holds.",
      },
    },
  ];

  const activeQuota = {
    is_enabled: true,
    daily_limit: 3,
    used_today: 0,
    remaining_today: 3,
    cooldown_seconds: 30,
    cooldown_remaining_seconds: 0,
    next_reset_utc: "2026-12-06T00:00:00Z",
    allow_guest_access: false,
    max_question_length: 300,
  };

  beforeEach(() => {
    useRagConsultationStore.getState().resetStore();
    useAuthStore.setState({
      user: { id: "user-1", name: "Iris", email: "iris@example.com" },
      token: "jwt-token",
    });
    ragStreamService.fetchRagQuotaStatus.mockResolvedValue(activeQuota);
  });

  afterEach(() => {
    useRagConsultationStore.getState().resetStore();
  });

  it("switches cards in-place with active orientation first and bridges card questions into the chatbox", async () => {
    const user = userEvent.setup();

    ragStreamService.streamRagConsultation.mockImplementation(
      async (endpointPath, body, { onEvent }) => {
        expect(endpointPath).toBe("/rag/interpret");
        expect(body).toEqual({
          cards: [
            { card_id: "card-fool", reversed_card: false, position: 0 },
            { card_id: "card-tower", reversed_card: true, position: 1 },
          ],
          question:
            "What does XVI - The Tower (Reversed) in Position II mean within this spread?",
        });

        onEvent("meta", {
          mode: "Interpretation",
          cache_hit: false,
          degraded_retrieval_only: false,
          provider: "Gemini",
          retrieved_chunk_count: 1,
        });
        onEvent("citations", [
          {
            document_id: "doc-tarot-1",
            title: "Rider_Waite_Compendium",
            page_number: 12,
            section_heading: "The Tower",
            score: 0.0325,
            excerpt: "Reversed Tower softens outer shock into inner reform.",
          },
        ]);
        onEvent("delta", {
          text: "To read **The Tower Reversed**:\n\n1. **Inner shift:** Let old habits go [Rider_Waite_Compendium, p. 12] [Rider_Waite_Compendium, p. 12].",
        });
        onEvent("done", {
          remaining_today: 2,
          cooldown_seconds: 30,
          provider: "Gemini",
          latency_ms: 215,
          from_cache: false,
        });
      },
    );

    render(
      <MemoryRouter>
        <PileReadingModal drawnCards={drawnCards} />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: /Interpretations/i }));
    expect(
      await screen.findByText(/3 \/ 3 Left Today/i),
    ).toBeInTheDocument();

    // Card I (Upright) is selected initially; Card II's reversed meaning is NOT stacked below
    expect(
      screen.getByText("Clean slate and quiet courage."),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Quietly dismantling what no longer holds."),
    ).not.toBeInTheDocument();

    // Switch to Card II (Reversed) in the card strip
    const cardOptions = screen.getAllByRole("option");
    await user.click(cardOptions[1]);

    // Active Reversed meaning appears first; Upright meaning is collapsed until expanded
    expect(
      screen.getByText("Quietly dismantling what no longer holds."),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Lightning clears false foundations."),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Show Upright Meaning/i }),
    );
    expect(
      screen.getByText("Lightning clears false foundations."),
    ).toBeInTheDocument();

    // Click "Ask AI about XVI - The Tower" -> sends straight into right-pane chatbox
    await user.click(
      screen.getByRole("button", { name: /Ask AI about XVI - The Tower/i }),
    );

    expect(await screen.findByText("The Tower Reversed")).toBeInTheDocument();
    expect(screen.getByText("Inner shift:")).toBeInTheDocument();

    const inlineCitButtons = screen.getAllByRole("button", { name: "p. 12" });
    expect(inlineCitButtons).toHaveLength(1);
    expect(screen.getByText(/2 \/ 3 Left Today/i)).toBeInTheDocument();

    // Clicking the inline citation chip expands the Retrieval Trace inspector
    await user.click(inlineCitButtons[0]);
    const tracePanel = await screen.findByTestId("retrieval-trace-panel");
    expect(tracePanel).toHaveTextContent("Rider Waite Compendium");
    expect(tracePanel).toHaveTextContent("Page 12");
    expect(tracePanel).toHaveTextContent("RRF 0.0325");
  });

  it("displays Retrieval-Only degradation notice and gates anonymous guests cleanly", async () => {
    const user = userEvent.setup();

    ragStreamService.streamRagConsultation.mockImplementation(
      async (_path, _body, { onEvent }) => {
        onEvent("meta", {
          mode: "Interpretation",
          cache_hit: false,
          degraded_retrieval_only: true,
          provider: "RetrievalOnly",
          retrieved_chunk_count: 0,
        });
        onEvent("citations", []);
        onEvent("delta", {
          text: "**Curated Meaning:** Clean slate and quiet courage.",
        });
        onEvent("done", {
          remaining_today: 3,
          cooldown_seconds: 0,
          provider: "RetrievalOnly",
          latency_ms: 48,
          from_cache: false,
        });
      },
    );

    render(
      <MemoryRouter>
        <PileReadingModal drawnCards={drawnCards} />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: /Interpretations/i }));
    await user.click(
      await screen.findByRole("button", { name: /Consult Archive/i }),
    );

    expect(
      await screen.findByText(/Live model synthesis paused at capacity/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Retrieval Only/i)).toBeInTheDocument();

    useAuthStore.setState({ user: null, token: null });
    ragStreamService.fetchRagQuotaStatus.mockResolvedValue({
      ...activeQuota,
      allow_guest_access: false,
      daily_limit: 0,
      remaining_today: 0,
    });

    await useRagConsultationStore.getState().fetchQuota();
    expect(
      await screen.findByRole("link", { name: /Sign In Required/i }),
    ).toHaveAttribute("href", "/login");
  });

  it("opens Sanctuary Guide floating chatbox from UserNavbar, sends starter prompt, and closes on Escape", async () => {
    const user = userEvent.setup();

    ragStreamService.streamRagConsultation.mockImplementation(
      async (endpointPath, body, { onEvent }) => {
        expect(endpointPath).toBe("/rag/guide");
        expect(body).toEqual({ question: "How does spread saving work?" });

        onEvent("meta", {
          mode: "Guidance",
          cache_hit: false,
          degraded_retrieval_only: false,
          provider: "Groq",
          retrieved_chunk_count: 1,
        });
        onEvent("citations", [
          {
            document_id: "doc-guide-1",
            title: "Torooto_User_Manual",
            page_number: 2,
            section_heading: "Saving a Spread",
            score: 0.031,
            excerpt: "Open Spread controls and choose Save.",
          },
        ]);
        onEvent("delta", {
          text: "1. **Fill all spread slots** [Torooto_User_Manual, p. 2].\n2. **Save the reading** cleanly.",
        });
        onEvent("done", {
          remaining_today: 2,
          cooldown_seconds: 15,
          provider: "Groq",
          latency_ms: 190,
          from_cache: false,
        });
      },
    );

    render(
      <MemoryRouter>
        <UserNavbar currentPath="/" />
      </MemoryRouter>,
    );

    const guideButtons = screen.getAllByRole("button", { name: /Guide/i });
    await user.click(guideButtons[0]);

    expect(
      await screen.findByRole("dialog", { name: /Sanctuary Guide/i }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /How does spread saving work\?/i }),
    );

    expect(
      await screen.findByText("Fill all spread slots"),
    ).toBeInTheDocument();
    expect(screen.getByText("Torooto User Manual")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: /Sanctuary Guide/i }),
      ).not.toBeInTheDocument();
    });
  });

  it("does not invoke scrollIntoView on initial SpreadSynthesisPanel mount", () => {
    const scrollIntoViewMock = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewMock;

    render(
      <MemoryRouter>
        <SpreadSynthesisPanel cards={drawnCards} layoutMode="page" />
      </MemoryRouter>,
    );

    expect(scrollIntoViewMock).not.toHaveBeenCalled();
  });
});
