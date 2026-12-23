# Security Policy

## Supported scope

Butterfly is a local-first decision simulator. By default it runs completely in the browser with no backend credentials, database, or external AI calls.

## Security architecture

- **Fail-closed optional routes:** `/api/investigate` and `/api/archive` return `403` or `404` unless explicitly enabled via environment variables.
- **Owner token verification:** `lib/owner.ts` verifies Firebase ID tokens against Google's RS256 JWKS, checks `audience`, `issuer`, `exp`, `iat`, `auth_time`, `sign_in_provider === "google.com"`, `email_verified === true`, and matches the lowercase hex SHA-256 of the owner email against `OWNER_EMAIL_SHA256`.
- **Origin pinning:** In Vercel production, `/api/investigate` accepts requests only from `https://butterfly-nova-studio.vercel.app`. Forked deployments must update that host check intentionally.
- **Data isolation:** `firestore.rules` restricts `/users/{uid}/scenarios/current` to its verified Google owner, `/reviews/{room}` to owner + invited guest with append-only notes, and `/studios/{studio}` to role-checked members with immutable revision history.
- **Local storage retention:** Signing out of an optional Google account does not erase `localStorage`. Use separate browser profiles on shared machines.
- **No secrets in source:** `.env.local` and all `.env*` files (except `.env.example`) are excluded via `.gitignore`.

## Reporting a vulnerability

If you discover a security issue, please open a private security advisory on GitHub rather than filing a public issue with exploit details. Include:

- A concise description of the issue and affected file/route.
- Steps to reproduce using synthetic data (never real credentials or private records).
- Expected vs. actual behavior.
