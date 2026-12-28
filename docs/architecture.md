# Architecture

## Module map

```text
packages/contracts        HTTP payload types, used by both sides (no runtime code)

src/features/editor
  pages/EditorPage        composition of the screen
  components/             presentation; timeline/ holds the parts of the timeline
  hooks/                  upload, backend jobs, custom extraction, audio preview, shortcuts
  store/                  editor state (Zustand) and undo history
  model/                  pure rules: segments, ranges, payloads, results, readiness
  api/                    HTTP client, query hooks, ZIP fallback chain

apps/api/src
  server.ts, app.ts       process start; application composition
  routes/                 HTTP only
  http/validation.ts      untrusted bodies to typed values
  domain/                 pure rules: kept segments, output names, safe identifiers
  services/               job queue, runner and store, FFmpeg, media checks, archives, transcription, retention
  http/security.ts        allowed origins and optional token
  config.ts               settings; unsafe combinations stop the process
  storage/local.ts        directories and paths
```

## Dependency direction

- Web: `pages -> components, hooks -> store, api, model`. `model` imports no React, store or network code
  (only type imports of request and response shapes from `api`).
- API: `routes -> validation, services -> domain, storage`. `domain` does no I/O.
- Both sides import `@videoedition/contracts` with `import type` only.

## Data and control flow

1. The browser loads the file as an object URL and, if `VITE_TUS_ENDPOINT` is set, uploads it to tusd.
2. Editing changes only the store; nothing is re-encoded.
3. Export or extraction posts the timeline, `uploadId` and trim range. The API validates them, clips the
   timeline to the range, queues a job and answers `202`.
4. The job runner checks the file with FFprobe, calls FFmpeg and records progress in memory; the web app polls `GET /jobs/:jobId`.
5. Results are files in `RESULTS_DIR`, downloaded one by one or as a ZIP.

## Trust boundaries

- `uploadId` and result file names must match a strict pattern before they are joined to a directory
  (`domain/names.ts`).
- Request bodies are checked in `http/validation.ts`; counts and body size are bounded.
- The OpenAI key is read only by the API.
- Uploaded content is untrusted: playlist formats are refused and FFmpeg may only open local files.
- The API accepts listed browser origins. With `API_AUTH_TOKEN` set it also requires the token.
- tusd asks the API before creating an upload. Its other routes are not checked by the API, so a server
  deployment must keep tusd unpublished behind the authenticating proxy.

## Known constraints

- Cuts are stream copies, so they are keyframe-accurate, not frame-accurate.
- Retention deletes uploads and results by age; a project reopened after that needs a new upload.
- Capturing a frame is not an undo step, so undoing an earlier edit can also discard later captures.
- "Reset" does not clear the rows of the custom extraction form.
- Audio result names depend on the time range; a repeated range gets a random suffix.
