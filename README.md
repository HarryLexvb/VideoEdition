# VideoCut Studio

<p align="center">
  <strong>A browser-based, non-destructive video editing workspace with a local media-processing API.</strong><br>
  Mark the segments to keep, review the timeline, then export video, audio, captures, or transcription.
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-2563eb.svg"></a>
  <img alt="Node.js 22+" src="https://img.shields.io/badge/Node.js-22%2B-339933.svg">
  <img alt="pnpm 11" src="https://img.shields.io/badge/pnpm-11-F69220.svg">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149ECA.svg">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.9-3178C6.svg">
</p>

<p align="center">
  <a href="#overview">Overview</a> · <a href="#screenshots">Screenshots</a> · <a href="#capabilities">Capabilities</a> ·
  <a href="#architecture">Architecture</a> · <a href="#quick-start">Quick start</a> · <a href="#documentation">Documentation</a>
</p>

> **Deployment boundary:** the default setup binds local services to loopback. The optional remote Compose configuration adds TLS and shared password protection for a small trusted group; it does not provide user accounts, per-user storage, or rate limiting. Review [Server deployment](#server-deployment) before exposing anything to a network.

## Overview

VideoCut Studio is a Spanish-language editing workspace for reviewing a video as a timeline, marking ranges to keep or remove, and producing derived media. Editing is non-destructive in the browser: the timeline and decisions are stored as editor state until an export or extraction job is submitted to the API.

The browser can preview and edit a local video without the API. Upload, server-side export, audio extraction, and transcription use the local Fastify API and tusd upload service.

## Screenshots

<p align="center">
  <img src="https://github.com/user-attachments/assets/618a3b23-e180-46d3-bf15-2ab028e26027" alt="VideoCut Studio browser editor in its initial empty state" width="100%">
</p>
<p align="center"><em>Initial interface only: no media has been loaded and no editing or export workflow is shown.</em></p>

## Capabilities

| In the browser | With the API |
|---|---|
| Load and preview a local video | Resumable upload through tusd |
| Inspect thumbnail and waveform tracks | Export kept segments as an MP4 without re-encoding |
| Mark segments to keep or remove; undo and redo | Extract one MP3 for each kept segment |
| Set a trim range and take frame captures | Optional Whisper transcription and result ZIPs |
| Extract an audio track locally for preview | Poll job state and download results |

Cuts use stream copy and therefore align to the nearest keyframe, rather than guaranteeing frame-exact boundaries. When both trim-range markers are set, server exports and audio extraction are clipped to that range.

## Technology stack

| Area | Technologies |
|---|---|
| Web application | React 19, TypeScript 5.9, Vite 8 |
| Editor state and data | Zustand, TanStack Query |
| Upload and media UI | Uppy, tus protocol, wavesurfer.js, Plyr |
| API | Node.js 22+, Fastify 5, TypeScript |
| Media and artifacts | FFmpeg / FFprobe, archiver, optional OpenAI Whisper |
| Shared API contracts | Workspace TypeScript declarations in `packages/contracts` |
| Local infrastructure | Docker Compose, tusd, Nginx |
| Package management and checks | pnpm workspace, ESLint, TypeScript, Node test runner, Vitest |

## Architecture

```mermaid
flowchart LR
    User[Browser user] --> Web[React editor]
    Web --> State[Zustand editor state]
    Web -->|HTTP jobs and polling| API[Fastify API]
    Web -->|Resumable upload| Tus[tusd]
    Tus -->|pre-create hook| API
    API --> Validate[Validation and security]
    Validate --> Queue[Bounded in-memory job queue]
    Queue --> Media[FFmpeg / FFprobe services]
    Media --> Storage[Local upload and result directories]
    API --> Contracts[Shared TypeScript contracts]
    Web --> Contracts
```

The web editor owns transient timeline state. The API validates request data, enforces configured bounds, queues work in memory, and writes artifacts to dedicated local directories. Shared contracts keep the browser and API payload shapes aligned at compile time; the API still validates all untrusted runtime input.

See [Architecture](docs/architecture.md) for module boundaries, trust boundaries, data flow, and known constraints.

## Quick start

### Requirements

- Node.js 22.13 or later
- The pnpm version pinned in the root `package.json` through Corepack
- Docker Compose 2.24+ for the API and tusd containers, or FFmpeg and FFprobe on `PATH` for a host API

### Install the workspace

```bash
corepack enable
pnpm install --frozen-lockfile
```

The checked-in `pnpm-lock.yaml` is the workspace lock. Install lifecycle scripts are denied by default; `pnpm-workspace.yaml` explicitly records the reviewed packages that declare install scripts. If a dependency adds an unreviewed script, installation stops for review.

### Run the browser editor

```bash
pnpm run dev
```

Open `http://localhost:5173`. The editor can load a local video and show the initial editing workspace without the API. Backend actions remain unavailable until their endpoints are configured.

### Run the API and upload service locally

For the Docker-backed API and tusd, create the ignored environment file first:

```bash
Copy-Item apps/api/.env.example apps/api/.env
docker compose up -d api tusd
```

Then keep the web app on the host with `pnpm run dev`. To run the API directly on the host, install FFmpeg and FFprobe, configure `apps/api/.env`, and run:

```bash
pnpm --filter videoedition-api run dev
```

The full local stack can also be started with `docker compose up --build -d`; by default, published ports bind to `127.0.0.1`.

## Configuration and storage

Copy `.env.example` to `.env` for web build and Compose settings, and `apps/api/.env.example` to `apps/api/.env` for API settings. These files are ignored by Git. Never put secrets in `VITE_*` variables; Vite embeds them in the browser bundle. `OPENAI_API_KEY` belongs on the API side and is only needed for transcription.

Uploads, results, and temporary media live in `UPLOADS_DIR`, `RESULTS_DIR`, and `TEMP_DIR`. Use directories dedicated to this application: startup retention cleanup removes expired files. Default retention is 24 hours. See [Operations and configuration](docs/operations.md) and the [HTTP API contract](docs/contracts/api.md).

Important defaults include a 2 GiB upload limit, a four-hour media duration limit when duration is available, two active jobs, twenty queued jobs, and a 10 GiB storage cap. These values are configurable in the API environment. The quota does not reserve space for in-progress uploads or results being written.

## Quality checks

```bash
pnpm run typecheck
pnpm run lint
pnpm test
pnpm run build:all
pnpm audit
```

The test suite covers web models, React components, and API behavior. API media tests need FFmpeg on `PATH`; browser end-to-end coverage is not currently included.

## Server deployment

`docker-compose.remote.yml` places TLS and shared HTTP Basic authentication in front of the web application, API, and upload service. It requires a domain, certificates, `SERVER_NAME`, `API_AUTH_TOKEN` (at least 32 characters), and `HTPASSWD_FILE`. The API and tusd ports are not published directly by that configuration.

This mode is designed only for a small trusted group. It has no user accounts, per-user storage, or rate limiting; the queue is in memory and jobs are lost on restart; tusd runs as root in its container. The remote Compose and Nginx configuration have been checked as configuration, but have not been validated in a real server environment. Do not treat this project as a public multi-user service.

## Repository map

```text
src/                    React editor, state, model, API client, and UI components
apps/api/               Fastify API, validation, job services, storage, and media processing
packages/contracts/     Shared request and response types
tests/                  Web model, component, and API tests
docker-compose*.yml     Local and optional remote deployment topologies
docs/                   Architecture and HTTP contract
```

## Documentation

| Guide | Purpose |
|---|---|
| [Architecture](docs/architecture.md) | Component boundaries, flow, trust boundaries, and constraints |
| [Operations](docs/operations.md) | Environment, storage, limits, local operation, and remote deployment |
| [HTTP API contract](docs/contracts/api.md) | Routes, validation, authorization, job and upload behavior |

## License and attribution

Original project code is licensed under the [MIT License](LICENSE). Copyright (c) 2026 Harold Alejandro Villanueva Borda. Third-party packages, container images, and bundled tools retain their own terms; see the relevant package metadata and container notices.

Maintainer: [HarryLexvb](https://github.com/HarryLexvb).
