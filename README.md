# VideoCut Studio

Non-destructive video editor: a React + Vite web app and a Fastify API that runs FFmpeg and, optionally,
OpenAI Whisper. The user interface is in Spanish.

Author and maintainer: Harold Alejandro Villanueva Borda - https://github.com/HarryLexvb/VideoEdition

> Meant for local use. A server deployment needs the separate configuration in
> [Server deployment](#server-deployment) and has the limits listed there.

## Features

In the browser (no backend needed):

- Local video loading with Uppy, native preview and dark/light theme.
- Timeline with thumbnail and waveform tracks, cuts, keep/remove segments and undo/redo (`Ctrl+Z`, `Ctrl+Shift+Z`).
- Frame captures per segment, downloadable as a ZIP.
- Trim range markers and custom extraction ranges.
- Local audio track extraction for preview.

With the backend:

- Resumable upload through tusd (`VITE_TUS_ENDPOINT`).
- Video export of the kept segments without re-encoding.
- One MP3 per kept segment, Whisper transcription and a ZIP with audio, captures and `transcripcion.txt`.

When both ends of the trim range are set, exports and audio extraction are limited to it. Cuts are
made without re-encoding, so they land on the nearest keyframe rather than on the exact instant.

## Repository layout

| Path | Content |
|---|---|
| `src/` | Web app |
| `apps/api/` | HTTP API and media processing |
| `packages/contracts/` | Request and response types shared by both (types only) |
| `tests/web/`, `tests/components/` | Web model and store tests; React component tests |
| `docs/` | [Architecture](docs/architecture.md) and [HTTP contract](docs/contracts/api.md) |

Stack: React 19, TypeScript 5.9, Vite 8, Zustand, TanStack Query, Uppy, Tailwind CSS 3; Fastify 5,
fluent-ffmpeg, archiver; tusd and Nginx in Docker.

## Requirements and setup

- Node.js 22.13 or later. pnpm is pinned in `packageManager`; run `corepack enable`.
- FFmpeg and FFprobe on `PATH` to run the API outside Docker.

One `pnpm-lock.yaml` covers the workspace. Install from the root:

```bash
corepack enable
pnpm install --frozen-lockfile
```

Dependency install scripts are blocked. `pnpm-workspace.yaml` lists every package that declares one
(`core-js`, `esbuild`, `fsevents`) as `false`; none is needed, because esbuild ships its binary as an
optional dependency. An unlisted script makes the install fail until it is reviewed.

`plyr` is pinned to 3.8.4: 3.8.5 added a `preinstall` script that downloads and runs another package.

## Running

Web only:

```bash
pnpm run dev
# http://localhost:5173
```

API on the host (copy `apps/api/.env.example` to `apps/api/.env` first):

```bash
pnpm --filter videoedition-api run dev
```

API and upload server in Docker, web on the host:

```bash
docker compose up -d api tusd
pnpm run dev
```

`docker compose up --build -d` also starts the web app on `http://localhost`. Every port is published on
`127.0.0.1` only. Compose reads `apps/api/.env`, so create it first.

## Verification

```bash
pnpm run typecheck   # web, web tests and API (including its tests)
pnpm run lint        # ESLint, no warnings allowed
pnpm test            # web model tests, component tests, API tests
pnpm run build:all   # web bundle and API
pnpm audit
```

API tests that process media need FFmpeg on `PATH` and are skipped without it. There are no browser
end-to-end tests.

## Configuration

Copy `.env.example` to `.env` (web build and Compose) and `apps/api/.env.example` to `apps/api/.env` (API).
Both are git-ignored.

Every `VITE_*` value is embedded in the public JavaScript bundle. Never put a secret in one.

| Web build variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | API base URL; without it the backend actions are disabled |
| `VITE_TUS_ENDPOINT` | Upload endpoint; without it videos stay in the browser |

| API variable | Default | Purpose |
|---|---|---|
| `PORT`, `HOST` | `3000`, `127.0.0.1` | Listen address |
| `CORS_ORIGIN` | localhost and 127.0.0.1 on 5173 and 4173 | Allowed origins, comma separated; `*` is rejected |
| `API_AUTH_TOKEN` | empty | Bearer token for every request except `/health`; 32 characters or more |
| `ALLOW_UNAUTHENTICATED` | unset | `true` allows a non-loopback `HOST` without a token; only for loopback-published containers |
| `UPLOADS_DIR`, `RESULTS_DIR`, `TEMP_DIR` | `./uploads`, `./results`, `./temp` | Storage. Use directories dedicated to this app: old files in them are deleted |
| `FFMPEG_PATH`, `FFPROBE_PATH` | from `PATH` | Binaries |
| `PUBLIC_API_URL` | `http://localhost:3000` | Base of the result URLs |
| `OPENAI_API_KEY` | empty | Needed only for transcription; server side only |

## Limits

| Limit | Default | Variable |
|---|---|---|
| Upload size | 2 GiB (tusd and API; the browser check is fixed at 2 GiB) | `MAX_UPLOAD_BYTES` |
| Upload type | `video/*` declared, then checked with FFprobe (MP4/MOV, Matroska/WebM, AVI, MPEG, FLV, Ogg, ASF) | |
| Video duration | 4 hours, when the file reports one | `MAX_MEDIA_SECONDS` |
| Jobs running / waiting | 2 / 20, then `429` | `MAX_CONCURRENT_JOBS`, `MAX_QUEUED_JOBS` |
| Stored uploads and results | 10 GiB, checked when an upload is created | `MAX_STORAGE_BYTES` |
| Retention | uploads and results are deleted after 24 hours | `RETENTION_HOURS` |
| API request body | 1 MiB; a larger capture ZIP is built in the browser instead | |
| Timeline segments per job; items per list request | 1000; 500 | |

Files used by queued or running jobs are not deleted. The storage quota does not reserve space for
uploads in progress or for results still being written, so keep free disk above it.

## Server deployment

`docker-compose.remote.yml` puts TLS and a password in front of the web app, the API and uploads, and
stops publishing the API and tusd ports. It needs Docker Compose 2.24 or later.

1. Point a domain at the server and obtain a certificate for it (files under
   `/etc/letsencrypt/live/<domain>/`).
2. Create a password file: `htpasswd -B -c htpasswd <user>` (from `apache2-utils`).
3. In `.env` set `SERVER_NAME`, `API_AUTH_TOKEN` (`openssl rand -hex 32`), `HTPASSWD_FILE` and, if the
   certificates are elsewhere, `LETSENCRYPT_DIR`. Create `apps/api/.env`.
4. Start: `docker compose -f docker-compose.yml -f docker-compose.remote.yml up --build -d`.

Compose refuses to start without `HTPASSWD_FILE` or `API_AUTH_TOKEN`. Nginx adds the token to the requests
it forwards, so the browser only asks for the password.

This protects a small trusted group, not a public service: there are no user accounts, everyone with the
password shares the same storage and job queue, there is no rate limiting, jobs are lost on restart and
tusd runs as root inside its container. The Compose and Nginx files have been checked statically, not run
on a server.

## License

The original code of this project is licensed under the [MIT License](LICENSE),
Copyright (c) 2026 Harold Alejandro Villanueva Borda.

The license does not cover third-party software. Dependencies installed by pnpm keep their own licenses,
and so do the software in the container images: the API image installs FFmpeg from Alpine, which is
distributed under the GPL, next to Node.js, and the other images contain tusd and Nginx.
