import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RagUsageReport from '../pages/admin/RagUsageReport';
import useRagAdminStore from '../stores/ragAdminStore';

describe('RagUsageReport Admin Dashboard', () => {
  const sampleReport = {
    summary: {
      window_days: 7,
      default_daily_limit: 5,
      total_requests: 18,
      live_requests: 14,
      cached_requests: 4,
      failed_requests: 1,
      total_input_tokens: 32000,
      total_output_tokens: 18000,
      total_tokens: 50000,
      estimated_cost_usd: 0.0546,
      active_blocked_ips: 0,
      banned_users: 0,
      suspicious_user_count: 1,
      suspicious_ip_count: 1,
    },
    users: [
      {
        user_id: 'user-1',
        email: 'heavy@torooto.dev',
        name: 'Heavy Seeker',
        is_active: true,
        is_superuser: false,
        custom_daily_rag_limit: null,
        effective_daily_limit: 5,
        ban_reason: null,
        banned_at: null,
        total_requests: 15,
        live_requests: 12,
        cached_requests: 3,
        failed_requests: 0,
        requests_today: 4,
        input_tokens: 28000,
        output_tokens: 16000,
        total_tokens: 44000,
        estimated_cost_usd: 0.0484,
        distinct_ip_count: 2,
        last_activity_utc: '2026-12-06T08:00:00Z',
        risk_flags: ['HIGH_TOKEN_SPEND'],
      },
    ],
    ips: [
      {
        ip_hash: 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
        ip_preview: '203.113.45.x',
        is_blocked: false,
        block_reason: null,
        block_expires_at: null,
        distinct_user_count: 4,
        total_requests: 22,
        failed_requests: 2,
        input_tokens: 30000,
        output_tokens: 15000,
        total_tokens: 45000,
        estimated_cost_usd: 0.0465,
        last_seen_utc: '2026-12-06T08:10:00Z',
        risk_flags: ['MULTI_ACCOUNT'],
      },
    ],
    blocked_ips: [],
  };

  beforeEach(() => {
    useRagAdminStore.setState({
      report: null,
      isReportLoading: false,
      isModerating: false,
      error: null,
      clearError: () => useRagAdminStore.setState({ error: null }),
    });
  });

  it('displays token spenders, updates a custom user limit, and suspends/reinstates an account', async () => {
    const user = userEvent.setup();
    const fetchReport = vi.fn(async () => {
      useRagAdminStore.setState({ report: sampleReport });
      return { success: true, data: sampleReport };
    });
    const updateUserLimit = vi.fn(async (userId, limit) => {
      const updated = {
        ...sampleReport.users[0],
        custom_daily_rag_limit: limit,
        effective_daily_limit: limit ?? 5,
      };
      useRagAdminStore.setState({
        report: { ...sampleReport, users: [updated] },
      });
      return { success: true, data: updated };
    });
    const banUser = vi.fn(async (userId, reason) => {
      const updated = {
        ...sampleReport.users[0],
        is_active: false,
        ban_reason: reason,
      };
      useRagAdminStore.setState({
        report: { ...sampleReport, users: [updated] },
      });
      return { success: true, data: updated };
    });

    useRagAdminStore.setState({ fetchReport, updateUserLimit, banUser });

    render(
      <MemoryRouter>
        <RagUsageReport />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(fetchReport).toHaveBeenCalledWith(7);
    });

    expect(await screen.findByText('heavy@torooto.dev')).toBeInTheDocument();
    expect(screen.getByText('44,000')).toBeInTheDocument();
    expect(screen.getByText('High Token Spend')).toBeInTheDocument();

    const limitInput = screen.getByLabelText(/Custom daily limit for heavy@torooto\.dev/i);
    await user.clear(limitInput);
    await user.type(limitInput, '20');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(updateUserLimit).toHaveBeenCalledWith('user-1', 20);
    });

    await user.click(screen.getByRole('button', { name: 'Ban' }));
    await user.type(
      screen.getByPlaceholderText(/Automated token abuse/i),
      'Token drain',
    );
    await user.click(screen.getByRole('button', { name: 'Confirm Suspend' }));

    await waitFor(() => {
      expect(banUser).toHaveBeenCalledWith('user-1', 'Token drain');
    });
  });

  it('switches to IP & Abuse Signals tab and blocks a suspicious multi-account IP', async () => {
    const user = userEvent.setup();
    const fetchReport = vi.fn(async () => {
      useRagAdminStore.setState({ report: sampleReport });
      return { success: true, data: sampleReport };
    });
    const blockIp = vi.fn(async ({ ipHash, ipPreview, reason, expiresHours }) => {
      const blocked = {
        blocked_ip_id: 'blk-1',
        ip_hash: ipHash,
        ip_preview: ipPreview,
        reason,
        is_active: true,
        created_at: '2026-12-06T08:15:00Z',
        expires_at: null,
      };
      useRagAdminStore.setState({
        report: {
          ...sampleReport,
          ips: [{ ...sampleReport.ips[0], is_blocked: true }],
          blocked_ips: [blocked],
        },
      });
      return { success: true, data: blocked, expiresHours };
    });

    useRagAdminStore.setState({ fetchReport, blockIp });

    render(
      <MemoryRouter>
        <RagUsageReport />
      </MemoryRouter>,
    );

    await screen.findByText('heavy@torooto.dev');
    await user.click(screen.getByRole('button', { name: /IP & Abuse Signals/i }));

    expect(await screen.findByText('203.113.45.x')).toBeInTheDocument();
    expect(screen.getByText('Multi-Account IP')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Block IP' }));
    await user.type(
      screen.getByPlaceholderText(/Multi-account quota farming/i),
      'Sybil signup farm',
    );
    await user.click(screen.getByRole('button', { name: 'Confirm Block' }));

    await waitFor(() => {
      expect(blockIp).toHaveBeenCalledWith({
        ipHash: 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
        ipPreview: '203.113.45.x',
        reason: 'Sybil signup farm',
        expiresHours: 168,
      });
    });
  });
});
