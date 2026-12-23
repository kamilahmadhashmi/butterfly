import { createRemoteJWKSet, jwtVerify } from "jose";
import { createHash } from "node:crypto";
const jwks = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);
export async function verifiedOwner(req: Request) {
  const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const ownerHash = process.env.OWNER_EMAIL_SHA256;
  if (
    !project ||
    !ownerHash ||
    !req.headers.get("authorization")?.startsWith("Bearer ")
  )
    return null;
  try {
    const { payload } = await jwtVerify(
      (req.headers.get("authorization") || "").replace(/^Bearer /, ""),
      jwks,
      {
        audience: project,
        issuer: "https://securetoken.google.com/" + project,
        algorithms: ["RS256"],
        requiredClaims: ["exp", "iat", "auth_time", "sub"],
      },
    );
    const now = Date.now() / 1000;
    if (
      typeof payload.sub !== "string" ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(payload.sub) ||
      typeof payload.iat !== "number" ||
      payload.iat > now ||
      typeof payload.auth_time !== "number" ||
      payload.auth_time > now ||
      (payload.firebase as { sign_in_provider?: string })?.sign_in_provider !==
        "google.com" ||
      payload.email_verified !== true ||
      typeof payload.email !== "string" ||
      createHash("sha256").update(payload.email).digest("hex") !== ownerHash
    )
      throw Error();
    return payload.sub;
  } catch {
    return null;
  }
}
