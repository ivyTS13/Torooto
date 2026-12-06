import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RagSettings from '../pages/admin/RagSettings';
import useRagAdminStore from '../stores/ragAdminStore';

describe('RagSettings Admin Panel', () => {
  const samplePolicy = {
    setting_id: '00000000-0000-0000-0000-000000000001',
    is_enabled: true,
    daily_limit_per_user: 3,
    global_daily_limit: 300,
    cooldown_seconds: 30,
    allow_guest_access: false,
    guest_daily_limit_per_ip: 1,
    max_question_length: 300,
    top_k: 5,
    min_similarity_threshold: 0.55,
    max_output_tokens: 700,
    max_pdf_size_mb: 5,
    max_pdf_pages: 80,
    primary_provider: 'Gemini',
    enable_fallback: true,
    knowledge_version: 1,
    updated_at: '2026-12-05T10:00:00Z',
  };

  beforeEach(() => {
    useRagAdminStore.setState({
      policy: null,
      isLoading: false,
      isSaving: false,
      error: null,
      clearError: () => useRagAdminStore.setState({ error: null }),
    });
  });

  it('loads and displays active policy guardrails and disables save until modified', async () => {
    const fetchPolicy = vi.fn(async () => {
      useRagAdminStore.setState({ policy: samplePolicy });
      return { success: true, data: samplePolicy };
    });
    useRagAdminStore.setState({ fetchPolicy });

    render(
      <MemoryRouter>
        <RagSettings />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(fetchPolicy).toHaveBeenCalledTimes(1);
    });

    expect(await screen.findByText(/Knowledge v1/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Daily Limit \/ User/i)).toHaveValue(3);
    expect(screen.getByLabelText(/Global Daily Cap/i)).toHaveValue(300);
    expect(screen.getByRole('button', { name: /Save Rules/i })).toBeDisabled();
  });

  it('submits updated snake_case rules when admin modifies guardrails and saves', async () => {
    const user = userEvent.setup();
    const fetchPolicy = vi.fn(async () => {
      useRagAdminStore.setState({ policy: samplePolicy });
      return { success: true, data: samplePolicy };
    });
    const updatePolicy = vi.fn(async (payload) => {
      const next = { ...samplePolicy, ...payload };
      useRagAdminStore.setState({ policy: next });
      return { success: true, data: next };
    });
    useRagAdminStore.setState({ fetchPolicy, updatePolicy });

    render(
      <MemoryRouter>
        <RagSettings />
      </MemoryRouter>,
    );

    const userLimitInput = await screen.findByLabelText(/Daily Limit \/ User/i);
    await user.clear(userLimitInput);
    await user.type(userLimitInput, '6');

    const killSwitch = screen.getByRole('switch', {
      name: /Enable AI Archive Consultations/i,
    });
    await user.click(killSwitch);

    const saveButton = screen.getByRole('button', { name: /Save Rules/i });
    expect(saveButton).toBeEnabled();
    await user.click(saveButton);

    await waitFor(() => {
      expect(updatePolicy).toHaveBeenCalledWith(
        expect.objectContaining({
          is_enabled: false,
          daily_limit_per_user: 6,
          primary_provider: 'Gemini',
        }),
      );
    });

    expect(
      await screen.findByText(/Archive AI rules updated and synced to cache/i),
    ).toBeInTheDocument();
  });

  it('displays error banner when policy loading fails', async () => {
    const fetchPolicy = vi.fn(async () => {
      useRagAdminStore.setState({ error: 'Access denied loading rules.' });
      return { success: false, error: 'Access denied loading rules.' };
    });
    useRagAdminStore.setState({ fetchPolicy });

    render(
      <MemoryRouter>
        <RagSettings />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Access denied loading rules.',
    );
  });
});
