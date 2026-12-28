// Request states of backend jobs: what the user sees while starting, failing and finishing.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FeedbackBanners } from '../../src/features/editor/components/FeedbackBanners';
import { ResultBanners } from '../../src/features/editor/components/ResultBanners';
import { useEditorJobs } from '../../src/features/editor/hooks/useEditorJobs';
import { useEditorStore } from '../../src/features/editor/store/useEditorStore';

function Harness() {
  const jobs = useEditorJobs(false);
  const segments = useEditorStore((state) => state.segments);
  return (
    <>
      <button onClick={jobs.runExport}>export</button>
      <button onClick={jobs.runExtractAudio}>audio</button>
      <FeedbackBanners error={jobs.error} message={jobs.message} />
      <ResultBanners jobs={jobs} segments={segments} />
    </>
  );
}

const renderHarness = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Harness />
    </QueryClientProvider>,
  );

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const fetchMock = vi.fn<typeof fetch>();

function loadVideo(uploadId?: string): void {
  useEditorStore.getState().setVideo({
    id: 'v', fileName: 'demo.mp4', mimeType: 'video/mp4', size: 1, localUrl: 'blob:demo', duration: 10, uploadId,
  });
}

beforeEach(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test');
  vi.stubGlobal('fetch', fetchMock);
  useEditorStore.getState().resetProject();
});

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('backend job states', () => {
  it('explains why it cannot start without a video, without calling the API', async () => {
    renderHarness();
    click('export');
    expect(await screen.findByText(/Carga un video/)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows the message of a refused request', async () => {
    loadVideo('upload1');
    fetchMock.mockResolvedValueOnce(reply({ message: 'El servidor esta ocupado. Intenta mas tarde.' }, 429));
    renderHarness();
    click('export');
    expect(await screen.findByText(/El servidor esta ocupado/)).toBeTruthy();
  });

  it('shows why a job failed', async () => {
    loadVideo('upload1');
    fetchMock.mockImplementation(async (url) =>
      String(url).endsWith('/jobs/export')
        ? reply({ jobId: 'j1' }, 202)
        : reply({ jobId: 'j1', status: 'failed', progress: 0, error: 'El archivo no es un video valido' }),
    );
    renderHarness();
    click('export');
    expect(await screen.findByText(/no es un video valido/)).toBeTruthy();
  });

  it('announces a completed job and offers its download', async () => {
    loadVideo('upload1');
    useEditorStore.getState().setTrimStart(2);
    useEditorStore.getState().setTrimEnd(5);
    fetchMock.mockImplementation(async (url) =>
      String(url).endsWith('/jobs/export')
        ? reply({ jobId: 'j2' }, 202)
        : reply({ jobId: 'j2', status: 'completed', progress: 100, resultUrl: 'http://api.test/results/out.mp4' }),
    );
    renderHarness();
    click('export');
    expect(await screen.findByText(/Proceso completado/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Descargar ZIP/ })).toBeTruthy();
    const sent = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(sent.trimRange).toEqual({ start: 2, end: 5 });
  });

  it('keeps local audio extraction when the backend is unavailable', async () => {
    loadVideo('upload1');
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    renderHarness();
    click('audio');
    await waitFor(() => expect(screen.getByText(/Backend no disponible/)).toBeTruthy());
    expect(useEditorStore.getState().audioExtracted).toBe(true);
  });
});
