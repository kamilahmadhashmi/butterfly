# Contributing

Contributions that keep Butterfly deterministic, fast, and private by default are welcome.

## Local setup

Requires Node `22.x` (`22.18+`) and npm `11`.

```sh
npm ci --ignore-scripts
npm run dev -- --hostname 127.0.0.1
```

## Before opening a pull request

Run the verification suite locally:

```sh
npm run check   # TypeScript type-check (tsc --noEmit)
npm test        # 36 Node tests via tsx --test
npm run build   # Asset preparation + production Next.js build
```

For UI or document-import changes, also run `npm run smoke` and `npm run documents` against a running local server (`APP_URL=http://127.0.0.1:3243`).

## Guidelines

- **Keep arithmetic exact:** Use integer-scaled values (`1e7` per ₹ lakh) in `lib/engine.ts` rather than unscaled floating-point accumulation.
- **Preserve fail-closed defaults:** Optional cloud/AI features must remain disabled when env vars are absent.
- **No secrets or personal data:** Never commit `.env.local`, API keys, emails, or real financial records. Use fictional data in tests and docs.
- **Third-party assets:** Record new model weights, fonts, or WASM runtimes in `THIRD-PARTY.md` and preserve required license notices in `public/notices/`.
- **Minimal dependencies:** Do not add production packages for tasks handled cleanly by existing dependencies or standard Web APIs.
