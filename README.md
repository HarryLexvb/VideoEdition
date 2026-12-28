<div align="center">
  <h1>VideoCut Studio</h1>
  <p>A browser-based, non-destructive video editing workspace with a local media-processing API.</p>
  <p>
    <img src="https://img.shields.io/badge/Node.js-22.13%2B-339933?logo=nodedotjs&amp;logoColor=white" alt="Node.js 22.13 or newer">
    <img src="https://img.shields.io/badge/pnpm-11-F69220?logo=pnpm&amp;logoColor=white" alt="pnpm">
    <img src="https://img.shields.io/badge/React-19-149ECA?logo=react&amp;logoColor=white" alt="React 19">
    <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript">
    <img src="https://img.shields.io/badge/Fastify-5-202020?logo=fastify&amp;logoColor=white" alt="Fastify">
    <img src="https://img.shields.io/badge/FFmpeg-media-007808?logo=ffmpeg&amp;logoColor=white" alt="FFmpeg">
    <img src="https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&amp;logoColor=white" alt="Docker Compose">
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-green" alt="MIT License">
    </a>
  </p>
  <p>
    <a href="#features">Features</a> ·
    <a href="#screenshots">Screenshots</a> ·
    <a href="#quick-start">Quick start</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#development">Development</a> ·
    <a href="#server-deployment">Deployment</a> ·
    <a href="#documentation">Documentation</a>
  </p>
</div>

VideoCut Studio is a Spanish-language video editing workspace designed for reviewing media through an interactive timeline, selecting segments to keep or remove, and generating derived video, audio, image, and transcription artifacts.

The application combines a React-based browser editor with a local Fastify API responsible for media uploads, background processing, FFmpeg operations, and result generation.

Editing is non-destructive: timeline selections and editing decisions remain in the browser's editor state until an export or extraction job is submitted.

Local video preview and editing do not require the API. Server-side media processing requires the corresponding backend services.

> [!IMPORTANT]
> The default configuration binds local services to loopback. The optional remote configuration provides TLS and shared password protection for a small trusted group, but does not implement user accounts, per-user storage, or rate limiting. Review [Server deployment](#server-deployment) before exposing the application to a network.

## Features

### Browser-based editing

| Feature | Description |
| --- | --- |
| Local media preview | Load and preview a video directly in the browser. |
| Interactive timeline | Inspect and navigate the video timeline. |
| Thumbnail track | Review video frames through visual thumbnails. |
| Audio waveform | Inspect audio activity through a waveform track. |
| Segment selection | Mark video segments to keep or remove. |
| Undo and redo | Revert or restore editing decisions. |
| Trim range | Define start and end boundaries for processing. |
| Frame captures | Capture individual video frames. |
| Local audio preview | Extract an audio track locally for preview. |
| Non-destructive editing | Preserve the original media while maintaining editor state. |

### API-powered processing

| Feature | Description |
| --- | --- |
| Resumable uploads | Upload media through the tus protocol and tusd service. |
| Video export | Export selected segments as an MP4 using stream copy. |
| Audio extraction | Generate an MP3 for each retained segment. |
| Transcription | Optionally transcribe audio using OpenAI Whisper. |
| Result packaging | Generate ZIP archives containing applicable processing results. |
| Background processing | Execute media operations through a bounded job queue. |
| Job monitoring | Poll processing state from the browser. |
| Result downloads | Download generated media and other output artifacts. |
| Storage retention | Remove expired files according to the configured retention policy. |

### Editing and export behavior

Video exports use FFmpeg stream copy rather than video re-encoding.

This avoids unnecessary video re-encoding, but cut boundaries depend on keyframe placement and are not guaranteed to be frame-exact.

When both trim-range markers are defined, server-side video exports and audio extraction are clipped to that range.

## Screenshots

### Video editing workspace

<p align="center">
  <img src="https://github.com/user-attachments/assets/618a3b23-e180-46d3-bf15-2ab028e26027" alt="VideoCut Studio browser editor showing its initial empty workspace" width="100%">
</p>

<p align="center">
  <em>Initial editing interface. No media has been loaded, and the capture does not demonstrate a completed editing, extraction, or export workflow.</em>
</p>

## Quick start

### Requirements

- Node.js 22.13 or newer.
- Corepack.
- The pnpm version pinned in the root `package.json`.
- Docker Compose 2.24 or newer for the containerized API and tusd services.
- Alternatively, FFmpeg and FFprobe available on `PATH` when running the API directly on the host.

### 1. Install workspace dependencies

From the repository root:

```bash
corepack enable
pnpm install --frozen-lockfile
```

The repository includes a checked-in `pnpm-lock.yaml` to support reproducible dependency installation.

Dependency lifecycle scripts are denied by default. The `pnpm-workspace.yaml` configuration explicitly identifies reviewed packages that declare installation scripts.

Installation stops for review when an unreviewed dependency lifecycle script is encountered.

### 2. Start the browser editor

```bash
pnpm run dev
```

Open the application in your browser:

[http://localhost:5173](http://localhost:5173)

The browser editor can load and preview local media without the API.

Backend-dependent operations remain unavailable until the corresponding API and upload endpoints are configured.

### 3. Prepare environment configuration

The workspace uses separate environment files for web and API configuration.

<details open>
  <summary><strong>Windows — PowerShell</strong></summary>

```powershell
Copy-Item .env.example .env
Copy-Item apps/api/.env.example apps/api/.env
```

</details>

<details>
  <summary><strong>Linux / Bash</strong></summary>

```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
```

</details>

Review the generated environment files before starting the backend services.

Both environment files are ignored by Git.

### 4. Start the API and upload service

The API and tusd upload service can run in Docker containers while the browser editor runs directly on the host.

```bash
docker compose up -d api tusd
```

Keep the frontend development server running:

```bash
pnpm run dev
```

Ensure the frontend endpoints match the API and upload-service configuration.

### 5. Run the API directly on the host

Alternatively, install FFmpeg and FFprobe on the host and configure:

```text
apps/api/.env
```

Start the API:

```bash
pnpm --filter videoedition-api run dev
```

The resumable upload service must also be available and configured for upload-dependent functionality.

### 6. Start the complete local stack

The complete containerized local stack can be started with:

```bash
docker compose up --build -d
```

By default, published service ports bind to `127.0.0.1`.

See [Operations](docs/operations.md) for service configuration, ports, environment variables, and local execution requirements.

## Architecture

VideoCut Studio follows a modular workspace architecture that separates the browser editor, API, resumable uploads, background jobs, media processing, and shared contracts.

The web editor owns transient editing and timeline state.

The API owns request validation, processing bounds, background jobs, media operations, and generated artifacts.

### Technology stack

| Component | Technology |
| --- | --- |
| Frontend framework | React 19 |
| Programming language | TypeScript 5.9 |
| Frontend build tool | Vite 8 |
| Editor state management | Zustand |
| Server-state management | TanStack Query |
| Upload interface | Uppy |
| Resumable uploads | tus protocol and tusd |
| Audio waveform | wavesurfer.js |
| Media playback | Plyr |
| Backend runtime | Node.js 22.13+ |
| API framework | Fastify 5 |
| Video and audio processing | FFmpeg and FFprobe |
| Archive generation | archiver |
| Optional transcription | OpenAI Whisper |
| Shared contracts | TypeScript workspace declarations |
| Container orchestration | Docker Compose |
| Reverse proxy | Nginx |
| Package management | pnpm workspace |
| Frontend testing | Vitest |
| API testing | Node.js test runner |
| Code quality | ESLint and TypeScript |

### System architecture

```mermaid
flowchart TD
    User["Browser user"]
    Web["React video editor"]
    State["Zustand editor state"]
    API["Fastify API"]
    Tus["tusd upload service"]
    Validate["Runtime validation and security"]
    Queue["Bounded in-memory job queue"]
    Media["FFmpeg / FFprobe services"]
    Storage[("Local uploads, results, and temporary files")]
    Contracts["Shared TypeScript contracts"]

    User --> Web
    Web <--> State

    Web -->|"HTTP requests and job polling"| API
    Web -->|"Resumable uploads"| Tus

    Tus -->|"Pre-create hook"| API

    API --> Validate
    Validate --> Queue
    Queue --> Media
    Media --> Storage

    Tus --> Storage
    API --> Storage

    Web -.-> Contracts
    API -.-> Contracts
```

The shared TypeScript contracts align frontend and API payload shapes at compile time.

They do not replace runtime validation. The API independently validates untrusted request data.

### Component responsibilities

| Component | Responsibility |
| --- | --- |
| React editor | Media preview, timeline interaction, editing decisions, and job submission. |
| Zustand | Transient application and editor state. |
| TanStack Query | API-related server-state management and job polling. |
| Fastify API | Request validation, authorization, job management, media operations, and result access. |
| tusd | Resumable media uploads. |
| Job queue | Bounded in-memory processing and job scheduling. |
| FFmpeg services | Video export, audio extraction, and media processing. |
| Local storage | Uploaded media, temporary files, and generated results. |
| Shared contracts | Compile-time request and response definitions. |

See [Architecture documentation](docs/architecture.md) for detailed component boundaries, trust boundaries, and data flow.

## Processing workflow

```mermaid
flowchart TD
    A["Load local video"] --> B["Preview timeline"]
    B --> C["Mark segments and trim range"]
    C --> D{"Select operation"}

    D -->|"Local preview or capture"| E["Browser processing"]

    D -->|"Server-side processing"| F["Resumable media upload"]
    F --> G["Submit API job"]
    G --> H["Validate request and configured limits"]
    H --> I["Queue processing job"]

    I --> J{"Processing operation"}

    J --> K["MP4 video export"]
    J --> L["MP3 audio extraction"]
    J --> M["Optional transcription"]

    K --> N["Generated artifacts"]
    L --> N
    M --> N

    N --> O["Download results"]
```

Browser-based editing does not modify the original source file.

Server-side jobs generate derived output artifacts according to the submitted selection and processing operation.

## Configuration

The application uses environment variables for frontend settings, API configuration, storage directories, and operational limits.

| Configuration file | Purpose |
| --- | --- |
| `.env.example` | Reference configuration for the frontend and Compose environment. |
| `.env` | Local frontend and Compose configuration. |
| `apps/api/.env.example` | Reference configuration for the API. |
| `apps/api/.env` | Local API configuration and optional provider credentials. |

### Environment security

Variables prefixed with `VITE_` are embedded in the browser build and must not contain secrets.

The OpenAI API key must be configured on the API side using `OPENAI_API_KEY`.

The OpenAI key is only required when using optional transcription functionality.

See [Operations and configuration](docs/operations.md) for the complete environment-variable reference.

## Storage management

The API stores media and generated artifacts in dedicated local directories.

| Variable | Purpose |
| --- | --- |
| `UPLOADS_DIR` | Uploaded source media. |
| `RESULTS_DIR` | Generated video, audio, and result artifacts. |
| `TEMP_DIR` | Temporary media-processing files. |

Use directories dedicated exclusively to VideoCut Studio.

Startup retention cleanup removes expired files from the configured storage locations.

The default retention period is 24 hours.

### Default processing limits

| Resource | Default limit |
| --- | --- |
| Maximum upload size | 2 GiB |
| Maximum media duration | 4 hours, when duration information is available |
| Concurrent active jobs | 2 |
| Queued jobs | 20 |
| Storage cap | 10 GiB |
| File retention | 24 hours |

These limits are configurable through the API environment.

The storage quota does not reserve capacity for uploads in progress or result files being generated. Actual storage usage may therefore temporarily exceed the configured cap.

See [Operations](docs/operations.md) for storage configuration and operational behavior.

## Development

### Type checking

```bash
pnpm run typecheck
```

### Linting

```bash
pnpm run lint
```

### Automated tests

```bash
pnpm test
```

### Build all workspace applications

```bash
pnpm run build:all
```

### Dependency audit

```bash
pnpm audit
```

### Testing scope

The test suite includes:

- Web application models.
- React components.
- API behavior.

API media-processing tests require FFmpeg to be available on `PATH`.

Browser end-to-end testing is not currently included.

The presence of automated tests does not independently establish compatibility with every media format or production deployment environment.

## Server deployment

### Local deployment

The default Docker Compose configuration is intended for local execution.

Published ports bind to:

```text
127.0.0.1
```

This configuration is intended to prevent default service exposure to other machines.

### Optional remote deployment

The `docker-compose.remote.yml` configuration places Nginx in front of the web application, Fastify API, and tusd upload service.

It adds:

- TLS termination.
- Shared HTTP Basic authentication.
- Reverse-proxy routing.
- Restricted direct exposure of backend services.

The remote configuration requires:

| Requirement | Purpose |
| --- | --- |
| Domain | Network access through the configured hostname. |
| TLS certificates | Encrypted HTTPS communication. |
| `SERVER_NAME` | Configured server hostname. |
| `API_AUTH_TOKEN` | API authorization token containing at least 32 characters. |
| `HTPASSWD_FILE` | Shared HTTP Basic authentication credentials. |

The Fastify API and tusd service ports are not published directly by the remote topology.

### Deployment limitations

The remote configuration is intended only for a small trusted group.

It does not provide:

- Individual user accounts.
- Per-user storage isolation.
- Per-user processing queues.
- Rate limiting.
- Persistent background jobs across API restarts.

The job queue is maintained in memory, so queued and active jobs do not survive an API restart.

The tusd process runs as root inside its container.

> [!WARNING]
> The remote Compose and Nginx configurations have been checked as configuration files, but have not been validated in a real server environment. Do not treat VideoCut Studio as a production-ready public multi-user service.

See [Operations documentation](docs/operations.md) before configuring remote deployment.

## Security and data privacy

VideoCut Studio distinguishes between browser-local editing operations and server-side processing.

### Browser-local processing

Local media preview, timeline interaction, frame captures, and editing decisions can be performed without uploading media to the API.

### Server-side processing

Operations such as server-side video export, audio extraction, and transcription require media to be processed through the configured backend services.

Uploaded source media and generated artifacts are stored in the configured local storage directories until they expire or are removed.

### Optional external services

When optional OpenAI transcription is used, the relevant audio data is sent to the external transcription provider.

This integration requires a user-configured API key and is not required for ordinary video editing or export.

### Security considerations

- Keep secrets out of frontend environment variables.
- Use dedicated directories for uploads, results, and temporary files.
- Do not commit environment files containing credentials.
- Restrict access to uploaded media and generated artifacts.
- Review retention settings before processing sensitive content.
- Use the local deployment configuration unless remote access is required.
- Do not expose backend services directly without reviewing their security boundaries.

See [Operations](docs/operations.md) and the [HTTP API contract](docs/contracts/api.md) for configuration, authorization, and request validation details.

## Known limitations

- Stream-copy exports are not guaranteed to provide frame-exact cuts.
- API-dependent features are unavailable without the corresponding backend services.
- Background jobs are stored in memory and do not survive API restarts.
- Storage quotas do not reserve capacity for in-progress operations.
- Remote deployment does not implement individual user accounts or per-user isolation.
- Browser end-to-end test coverage is not currently included.
- The remote deployment topology has not been validated in a real server environment.

## Project layout

```text
src/
    React editing workspace
    Editor state
    Media models
    API client
    User interface components

apps/api/
    Fastify API
    Request validation
    Background job services
    Local storage
    Media processing

packages/contracts/
    Shared TypeScript request and response declarations

tests/
    Web model tests
    React component tests
    API tests

docker-compose*.yml
    Local and optional remote deployment topologies

docs/
    Architecture documentation
    Operational documentation
    HTTP API contracts
```

## Documentation

| Document | Description |
| --- | --- |
| [Architecture](docs/architecture.md) | Component boundaries, data flow, trust boundaries, and architectural constraints. |
| [Operations](docs/operations.md) | Environment configuration, storage, processing limits, local execution, and remote deployment. |
| [HTTP API contract](docs/contracts/api.md) | API routes, request validation, authorization, background jobs, uploads, and responses. |

## License

The original project code is distributed under the [MIT License](LICENSE).

Third-party packages, container images, and bundled software retain their respective licensing terms. See the corresponding package metadata and container notices.

Copyright (c) 2026 Harold Alejandro Villanueva Borda.

## Author

**Harold Alejandro Villanueva Borda**

[GitHub](https://github.com/HarryLexvb) · [Email](mailto:harrylex8@gmail.com)
