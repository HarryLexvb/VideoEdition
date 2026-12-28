# Operations and configuration

This guide describes the supported local setup and the current boundary of the optional remote Compose configuration. It does not claim that the application has been validated as a public service.

## Prerequisites

- Node.js 22.13 or later and the pnpm version pinned in `package.json`.
- Docker Compose 2.24 or later for the containerized API and tusd services.
- For a host-run API, FFmpeg and FFprobe on `PATH`.
- An OpenAI API key only when transcription is needed.

Install the workspace from its root:

```bash
corepack enable
pnpm install --frozen-lockfile
```

Copy `.env.example` to `.env` and `apps/api/.env.example` to `apps/api/.env` as needed. Both files are ignored by Git. Keep secrets out of browser `VITE_*` settings because the build embeds those values into public JavaScript.

## Local workflow

Start the browser app:

```bash
pnpm run dev
```

Start the containerized API and upload service in another terminal:

```bash
docker compose up -d api tusd
```

The browser uses `VITE_API_BASE_URL` and `VITE_TUS_ENDPOINT` to locate backend services. Without those values the local editor still opens, but backend export and upload actions are unavailable. To run the API on the host instead, configure `apps/api/.env` and run `pnpm --filter videoedition-api run dev`.

The default Compose file publishes services on loopback only. Use dedicated storage directories because expired uploads and results are deleted during retention cleanup.

## Environment variables

### Browser and Compose (`.env`)

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | API URL compiled into the browser bundle; do not place a secret here |
| `VITE_TUS_ENDPOINT` | tusd upload endpoint compiled into the browser bundle |
| `SERVER_NAME` | Hostname used by the optional remote Nginx configuration |
| `API_AUTH_TOKEN` | Shared bearer token required by remote API requests; use at least 32 random characters |
| `HTPASSWD_FILE` | Path to the shared HTTP Basic password file for remote Nginx |
| `LETSENCRYPT_DIR` | Optional override for the certificate directory |

### API (`apps/api/.env`)

| Variable | Default | Purpose |
|---|---|---|
| `HOST` / `PORT` | `127.0.0.1` / `3000` | API bind address and port |
| `CORS_ORIGIN` | Local Vite and preview origins | Comma-separated browser origins; wildcard `*` is rejected |
| `API_AUTH_TOKEN` | Empty for loopback local use | Bearer token for API routes except health and preflight |
| `ALLOW_UNAUTHENTICATED` | Unset | Allows a non-loopback bind only for the loopback-published container topology |
| `UPLOADS_DIR` | `./uploads` | Uploaded source files |
| `RESULTS_DIR` | `./results` | Generated media and archives |
| `TEMP_DIR` | `./temp` | Temporary processing files |
| `FFMPEG_PATH` / `FFPROBE_PATH` | Resolved from `PATH` | Optional explicit media-tool paths |
| `PUBLIC_API_URL` | `http://localhost:3000` | Base URL used in result links |
| `OPENAI_API_KEY` | Empty | Server-side key used only for optional transcription |
| `MAX_UPLOAD_BYTES` | 2 GiB | Per-upload size limit |
| `MAX_MEDIA_SECONDS` | 4 hours | Maximum reported media duration |
| `MAX_CONCURRENT_JOBS` | 2 | Active jobs |
| `MAX_QUEUED_JOBS` | 20 | Waiting jobs; excess requests receive `429` |
| `MAX_STORAGE_BYTES` | 10 GiB | Storage check at upload creation |
| `RETENTION_HOURS` | 24 | Age-based removal of uploads and results |

The API also caps request bodies at 1 MiB, timeline segments at 1,000, and list items at 500. The storage check does not reserve capacity for in-progress uploads or results being written.

## Remote configuration

The remote Compose overlay adds TLS and shared HTTP Basic authentication and does not publish API or tusd ports directly. Configure a DNS name and certificates first, then provide `SERVER_NAME`, `API_AUTH_TOKEN`, and `HTPASSWD_FILE` in `.env`. A password file can be created with `htpasswd -B -c htpasswd <user>` when `apache2-utils` is installed.

Start the configuration with:

```bash
docker compose -f docker-compose.yml -f docker-compose.remote.yml up --build -d
```

This remains a small trusted-group setup. It does not provide identities, per-user access control, rate limiting, durable jobs, or tenant-isolated storage. Jobs are kept in memory and are lost when the API restarts. tusd runs as root in its container. The Nginx and remote Compose configuration have not been exercised on a real server.

## Operational checks

Before relying on the local stack, verify the configured URLs, confirm FFmpeg/FFprobe are available to the API, and inspect the health endpoint at `/health`. For a deployment review, separately validate TLS termination, proxy headers, upload authorization, backup and retention policy, resource limits, and access control in the target environment.

See [Architecture](architecture.md) for request and job flow and [HTTP API contract](contracts/api.md) for route behavior and validation responses.
