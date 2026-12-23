# Configuration & Deployment

Butterfly runs locally with **no environment variables set**. All variables below enable optional, owner-only integrations and are verified against source code.

## Environment variables

### Optional owner-only AI (`app/api/investigate/route.ts`)

| Variable | Scope | Required when | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_OWNER_AI` | Public | Enabling AI UI & route | Must equal `yes`. Any other value returns `403`. |
| `AI_PROVIDER` | Server | Enabling AI route | `gemini` (production) or `ollama` (local `127.0.0.1:11434`, model `qwen2.5:1.5b`). |
| `GEMINI_API_KEY` | Server secret | `AI_PROVIDER=gemini` | Restricted Generative Language API key from an unbilled Google Cloud project. |
| `CONFIRMED_FREE_PROJECT` | Server | `AI_PROVIDER=gemini` | Must equal `yes` to record that billing is disconnected. Does not query billing per request. |
| `OWNER_EMAIL_SHA256` | Server secret | Production AI & archive | Lowercase hex SHA-256 digest of the owner's verified Google email (UTF-8, no trailing newline). |

### Optional Firebase workspaces (`lib/cloud.ts`, `firestore.rules`)

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Public | Firebase web app API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Public | Authorized Google sign-in domain |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Public | Also used as JWT `audience` and `issuer` in `lib/owner.ts` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Public | Firebase web app identifier |

Publish [`firestore.rules`](../firestore.rules) with the Firebase CLI after configuring your project ID (no `.firebaserc` is committed in this repo).

### Optional private attachment archive (`app/api/archive/route.ts`)

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_ARCHIVE` | Public | Must equal `yes`. Otherwise `/api/archive` returns `404`. |
| `BLOB_READ_WRITE_TOKEN` | Server secret | Private Vercel Blob store token (`access: 'private'`). |
| `OWNER_EMAIL_SHA256` | Server secret | Same lowercase hex SHA-256 owner email hash used by `lib/owner.ts`. |

## API route reference

### `POST /api/investigate`

Generates a brief qualitative draft for the verified owner.

- **Auth:** Disabled (`403`) unless `NEXT_PUBLIC_OWNER_AI=yes`. In Vercel production, requires `AI_PROVIDER=gemini`, `host === "butterfly-nova-studio.vercel.app"`, matching `https://` origin, and a verified owner Bearer ID token.
- **Limits:** `90,000` byte `content-length` cap (`413`), `12,000 ms` per-instance cooldown (`429`), `22,000 ms` upstream timeout.
- **Body variants (strict Zod):**
  1. **Preset topic:** `{ plan, topic: "tradeoff" | "risk" | "hiring" | "launch" }`
  2. **NOVA conversation:** `{ plan, topic: "conversation", consent: "fictional-nova-only", question, history }` (max 3 turns)
  3. **Document analysis:** `{ plan, topic: "document", consent: "reviewed-nonconfidential-figures", figures, question, history }` (omits company `label`)
- **Output guardrails:** Preset responses must be `8–900` chars with no digits, `<`, `>`, or certainty words (`guarantee`, `ensure`, `risk-free`, `financial stability`, `certainly`, `definitely`).
- **Response:** `200 { provider, explanation }` with `Cache-Control: private, no-store`.

### `GET | PUT | DELETE /api/archive`

Manages one private binary attachment (`owners/<uid>/source.bin`) for the verified owner.

- **Auth:** Returns `404` when archive env vars are absent; `403` when `verifiedOwner(req)` fails.
- **`PUT` limits:** Requires integer `content-length` in `1..3145728` bytes (`413`), and body length must match `content-length` (`400`).
- **`GET` headers:** `Cache-Control: private,no-store`, `Content-Type: application/octet-stream`, `Content-Disposition: attachment; filename="source.bin"`, `X-Content-Type-Options: nosniff`.
- **Responses:** `GET` returns stream or `404`; `PUT`/`DELETE` return `204`; upstream failures return `503`.

## Local asset preparation (`scripts/assets.mjs`)

Run automatically via `predev` and `prebuild`. Copies 6 files from `node_modules` into `public/`:

- `pdfjs-dist/build/pdf.worker.min.mjs` → `public/pdf.worker.min.mjs`
- `tesseract.js/dist/worker.min.js` → `public/ocr/worker.min.js`
- `tesseract.js-core/tesseract-core-lstm.wasm.js` → `public/ocr/tesseract-core-lstm.wasm.js`
- `@huggingface/transformers/dist/transformers.min.js` → `public/ml/transformers.mjs`
- `onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.wasm` → `public/ml/ort-wasm-simd-threaded.asyncify.wasm`
- `onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.mjs` → `public/ml/ort-wasm-simd-threaded.asyncify.mjs`

## Deployment notes

- **Platform target:** Next.js preset on Vercel Hobby (`node 22.x`). Keep `npm ci --ignore-scripts` and `npm run build`.
- **Forking checklist:** Update the pinned host string in [`app/api/investigate/route.ts`](../app/api/investigate/route.ts) (`butterfly-nova-studio.vercel.app`) before deploying your own copy with AI enabled.
- **Keep billing off:** Unpaid Gemini free-tier inputs and outputs may be reviewed by Google. Never submit personal, confidential, or client records.
