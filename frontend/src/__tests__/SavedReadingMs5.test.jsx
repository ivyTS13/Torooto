import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

vi.mock("../services/api", () => {
  const mockApi = {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  };
  return { default: mockApi, api: mockApi };
});

vi.mock("../services/ragStreamService", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    fetchRagQuotaStatus: vi.fn(),
    streamRagConsultation: vi.fn(),
  };
});

import api from "../services/api";
import * as ragStreamService from "../services/ragStreamService";
import PileDetailView from "../components/piles/PileDetailView";
import useAuthStore from "../stores/authStore";
import usePileHistoryStore from "../stores/usePileHistoryStore";
import useRagConsultationStore from "../stores/ragConsultationStore";

describe("Milestone 5 — Saved Clarifiers & Consultation Hydration", () => {
  const pileId = "11111111-1111-1111-1111-111111111111";

  const savedPileDetail = {
    pile_id: pileId,
    user_id: "owner-1",
    drawn_at: "2026-12-28T02:00:00Z",
    is_deleted: false,
    cards: [
      {
        pile_content_id: "pc-1",
        card_id: "card-fool",
        card_name: "0 - The Fool",
        card_suit: "Major Arcana",
        image_url: "",
        reversed_card: false,
        position: 0,
        is_clarifier: false,
        slot_label: null,
        card_metadata: {
          upright_keywords: ["Curiosity"],
          upright_meaning: "Step openly into a fresh chapter.",
        },
      },
      {
        pile_content_id: "pc-2",
        card_id: "card-chariot",
        card_name: "VII - The Chariot",
        card_suit: "Major Arcana",
        image_url: "",
        reversed_card: false,
        position: 1,
        is_clarifier: true,
        slot_label: "Path A",
        card_metadata: {
          upright_keywords: ["Resolve"],
          upright_meaning: "Focused will directs momentum.",
        },
      },
    ],
    consultation_messages: [
      {
        role: "user",
        content: "Should I pursue Path A?",
        created_at_utc: "2026-12-28T02:01:00Z",
      },
      {
        role: "assistant",
        content: "The Chariot confirms Path A rewards disciplined commitment.",
        created_at_utc: "2026-12-28T02:01:05Z",
        provider: "Gemini",
        citations: [
          {
            document_id: "doc-1",
            title: "Tarot_Compendium",
            page_number: 7,
            section_heading: "The Chariot",
            score: 0.041,
            excerpt: "Steering opposing forces leads to progress.",
          },
        ],
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    useRagConsultationStore.getState().resetStore();
    usePileHistoryStore.setState({
      piles: [],
      currentPile: null,
      isLoadingPile: false,
      pileError: null,
    });
    useAuthStore.setState({
      user: { id: "owner-1", name: "Iris", email: "iris@example.com" },
      token: "jwt-ms5",
    });
    api.get.mockResolvedValue(savedPileDetail);
    api.put.mockResolvedValue({ pile_id: pileId });
    ragStreamService.fetchRagQuotaStatus.mockResolvedValue({
      is_enabled: true,
      daily_limit: 5,
      used_today: 1,
      remaining_today: 4,
      cooldown_seconds: 0,
      cooldown_remaining_seconds: 0,
      next_reset_utc: "2026-12-29T00:00:00Z",
      allow_guest_access: false,
      max_question_length: 300,
    });
  });

  afterEach(() => {
    useRagConsultationStore.getState().resetStore();
  });

  it("hydrates clarifier slot labels and saved multi-turn chat, and persists new follow-up turns", async () => {
    const user = userEvent.setup();

    ragStreamService.streamRagConsultation.mockImplementation(
      async (_endpoint, body, { onEvent }) => {
        expect(body.pile_id).toBe(pileId);
        onEvent("meta", {
          mode: "Interpretation",
          cache_hit: false,
          degraded_retrieval_only: false,
          provider: "Groq",
          retrieved_chunk_count: 0,
        });
        onEvent("delta", {
          text: "Start by defining one clear milestone this week.",
        });
        onEvent("done", {
          remaining_today: 3,
          cooldown_seconds: 0,
          provider: "Groq",
          latency_ms: 140,
          from_cache: false,
        });
      },
    );

    render(
      <MemoryRouter initialEntries={[`/piles/${pileId}`]}>
        <Routes>
          <Route path="/piles/:pileId" element={<PileDetailView />} />
        </Routes>
      </MemoryRouter>,
    );

    // Clarifier badge and label render in the card strip
    expect((await screen.findAllByText("+II")).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/· Path A/i)).toBeInTheDocument();

    // Hydrated consultation messages and provider label render immediately
    expect(screen.getByText("Should I pursue Path A?")).toBeInTheDocument();
    expect(
      screen.getByText(
        "The Chariot confirms Path A rewards disciplined commitment.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Gemini")).toBeInTheDocument();

    // Selecting the clarifier card shows Clarifier · Path A metadata
    const options = screen.getAllByRole("option");
    await user.click(options[1]);
    expect(screen.getByText("Clarifier · Path A")).toBeInTheDocument();

    // Sending a follow-up persists the updated transcript via PUT /piles/:pileId/consultation
    const input = screen.getByLabelText(/Focus Question/i);
    await user.type(input, "What is my first milestone?");
    await user.click(screen.getByRole("button", { name: /^Send$/i }));

    expect(
      await screen.findByText(
        "Start by defining one clear milestone this week.",
      ),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith(
        `/piles/${pileId}/consultation`,
        expect.objectContaining({
          consultation_messages: expect.arrayContaining([
            expect.objectContaining({
              role: "user",
              content: "Should I pursue Path A?",
            }),
            expect.objectContaining({
              role: "assistant",
              content: "Start by defining one clear milestone this week.",
              provider: "Groq",
            }),
          ]),
        }),
      );
    });
  });
});
