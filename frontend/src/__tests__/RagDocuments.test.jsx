import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RagDocuments from '../pages/admin/RagDocuments';
import useRagAdminStore from '../stores/ragAdminStore';
import useDeckStore from '../stores/deckStore';

describe('RagDocuments Admin PDF Library', () => {
  const sampleDocs = [
    {
      document_id: 'doc-1',
      title: 'Rider-Waite Companion',
      category: 'TarotInterpretation',
      deck_id: 'deck-1',
      deck_name: 'Rider Waite',
      sha256_hash: 'abc123',
      file_size_bytes: 204800,
      page_count: 18,
      chunk_count: 42,
      status: 'Indexed',
      failure_reason: null,
      last_processed_page: 18,
      created_at: '2026-12-05T10:00:00Z',
      updated_at: '2026-12-05T10:01:00Z',
    },
  ];

  const sampleDetail = {
    document: sampleDocs[0],
    chunks: [
      {
        chunk_id: 'ch-1',
        chunk_index: 0,
        page_number: 4,
        section_heading: 'Reversed Cups',
        content: 'Reversed cups signify emotional reflection.',
        token_estimate: 12,
        has_embedding: true,
      },
    ],
  };

  beforeEach(() => {
    useDeckStore.setState({
      decks: [{ deck_id: 'deck-1', deck_name: 'Rider Waite' }],
      fetchDecks: vi.fn(),
    });
    useRagAdminStore.setState({
      documents: [],
      selectedDocumentDetail: null,
      isDocumentsLoading: false,
      isDetailLoading: false,
      isUploading: false,
      error: null,
      clearError: () => useRagAdminStore.setState({ error: null }),
      clearDocumentDetail: () =>
        useRagAdminStore.setState({ selectedDocumentDetail: null }),
    });
  });

  it('lists knowledge documents and allows inspecting extracted chunks', async () => {
    const user = userEvent.setup();
    const fetchDocuments = vi.fn(async () => {
      useRagAdminStore.setState({ documents: sampleDocs });
      return { success: true, data: sampleDocs };
    });
    const fetchDocumentDetail = vi.fn(async () => {
      useRagAdminStore.setState({ selectedDocumentDetail: sampleDetail });
      return { success: true, data: sampleDetail };
    });
    useRagAdminStore.setState({ fetchDocuments, fetchDocumentDetail });

    render(
      <MemoryRouter>
        <RagDocuments />
      </MemoryRouter>,
    );

    expect(await screen.findAllByText('Rider-Waite Companion')).not.toHaveLength(0);

    const inspectButtons = screen.getAllByRole('button', {
      name: /Inspect chunks of Rider-Waite Companion/i,
    });
    await user.click(inspectButtons[0]);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(
      await screen.findByText(/Reversed cups signify emotional reflection/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/768d Vector/i)).toBeInTheDocument();
  });

  it('submits selected PDF file with category metadata', async () => {
    const user = userEvent.setup();
    const fetchDocuments = vi.fn(async () => {
      useRagAdminStore.setState({ documents: [] });
      return { success: true, data: [] };
    });
    const uploadDocument = vi.fn(async ({ title, category }) => {
      const queued = {
        document_id: 'doc-new',
        title: title || 'Tarot Guide',
        category,
        deck_id: null,
        deck_name: null,
        file_size_bytes: 1024,
        page_count: 0,
        chunk_count: 0,
        status: 'Pending',
        failure_reason: null,
      };
      useRagAdminStore.setState({ documents: [queued] });
      return { success: true, data: queued };
    });
    useRagAdminStore.setState({ fetchDocuments, uploadDocument });

    render(
      <MemoryRouter>
        <RagDocuments />
      </MemoryRouter>,
    );

    await user.type(
      screen.getByLabelText(/Document Title/i),
      'Torooto User Manual',
    );
    await user.selectOptions(
      screen.getByLabelText(/Knowledge Scope/i),
      'UserGuidance',
    );

    const pdfFile = new File(['%PDF-1.4'], 'guide.pdf', {
      type: 'application/pdf',
    });
    const fileInput = screen.getByLabelText(/Choose a text-based PDF file/i);
    await user.upload(fileInput, pdfFile);

    await user.click(screen.getByRole('button', { name: /Queue PDF/i }));

    await waitFor(() => {
      expect(uploadDocument).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Torooto User Manual',
          category: 'UserGuidance',
          file: pdfFile,
        }),
      );
    });

    expect(
      await screen.findByText(/Queued "Torooto User Manual"/i),
    ).toBeInTheDocument();
  });
});
