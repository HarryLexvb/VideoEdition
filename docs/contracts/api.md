# HTTP API contract

Types: [`packages/contracts/index.d.ts`](../../packages/contracts/index.d.ts).
Base URL: `http://localhost:3000`, or `/api` behind the Nginx container.
Error bodies are `{ "error": string }`. Error messages are in Spanish.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | `{ ok, timestamp }` |
| POST | `/jobs/export` | Queue an MP4 of the kept segments |
| POST | `/jobs/extract-audio` | Queue one MP3 per kept segment |
| POST | `/jobs/transcribe` | Queue Whisper transcription of result files |
| GET | `/jobs/:jobId` | Job state |
| GET | `/results/:filename` | Download a result |
| POST | `/results/zip-segments` | ZIP with one folder per segment |
| POST | `/results/zip` | Flat ZIP of result files |
| POST | `/hooks/upload` | tusd hook: accepts or rejects new uploads, logs id and size of finished ones |

Bodies over 1 MiB are rejected with `413`.

## Access

- A request with an `Origin` header outside `CORS_ORIGIN` is `403`.
- When `API_AUTH_TOKEN` is set, every request except `OPTIONS` and `/health` needs
  `Authorization: Bearer <token>`, or is `401`.

## Export and audio extraction

```json
{
  "source": { "fileName": "video.mp4", "mimeType": "video/mp4", "size": 104857600, "uploadId": "24e533e02ec3bc40" },
  "timeline": [{ "id": "seg-1", "start": 0, "end": 10.5, "disposition": "keep" }],
  "trimRange": { "start": 1, "end": 9 },
  "meta": { "duration": 10.5, "keepSegmentCount": 1, "removeSegmentCount": 0 }
}
```

The API reads `source.uploadId`, `timeline`, `trimRange` and `meta.duration`; other fields are ignored.

`trimRange` applies only when both `start` and `end` are numbers: segments are clipped to it and those left
empty are dropped. If it is absent, `null` or has one end unset, the whole timeline is used.

`400` when:

- `uploadId` is missing, or is not letters, digits, `_` or `-` (up to 256, starting with a letter or digit);
- `timeline` is empty, has more than 1000 items, or an item lacks a string `id`, finite `0 <= start < end`
  or `disposition` of `keep` or `remove`;
- `trimRange` is not an object, a bound is not a finite number of at least 0, `end` is not greater than
  `start`, `end` exceeds `meta.duration` by more than 0.05 s, or no kept segment falls inside it.

Success is `202` with `{ "jobId", "status": "queued", "message" }`; `429` when the queue is full. A missing
or unsupported upload, a timeline with no kept segment, or a range starting after the real end of the video
is reported later, as a `failed` job.

## Transcription

```json
{ "segments": [{ "filename": "audio_01_segundo_00_a_segundo_03.mp3", "start": 0, "end": 3 }] }
```

1 to 500 items; `filename` must be a bare file name. Without `OPENAI_API_KEY` the job fails.

## Job state

`status` is `queued`, `processing`, `completed` or `failed`. The response can also carry `progress` (0-100),
`resultUrl`, `resultUrls`, `transcriptionSegments` and `error`. An unknown `jobId` is `404`.

## Results

- `GET /results/:filename`: `404` for unknown names and for anything that is not a bare file name.
- `POST /results/zip` with `{ "filenames": [...] }` (1 to 500): `400` for unsafe names, `404` for missing files.
- `POST /results/zip-segments` with `{ "segments": [...], "transcriptionText"? }` (1 to 500 segments):

```json
{
  "segments": [{
    "folderName": "segmento1",
    "audioFilename": "audio_01_segundo_00_a_segundo_03.mp3",
    "segmentStart": 0,
    "segmentEnd": 3,
    "captures": [{ "name": "frame.png", "data": "data:image/png;base64,..." }]
  }]
}
```

Unknown or unsafe audio names are skipped. Folder and capture names are sanitized.

## Upload hook

For `pre-create`, the answer is `200` with `{}` to accept, or with `RejectUpload: true` and an
`HTTPResponse` that tusd returns to the client: `400` size not declared, `413` over `MAX_UPLOAD_BYTES`,
`415` not `video/*`, `507` storage quota reached. With a token configured, tusd must forward the client's
`Authorization` header. A missing or wrong token rejects a `pre-create` with `401`; any other hook call
without it is answered `401`.
