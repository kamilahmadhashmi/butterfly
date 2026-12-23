import { useState } from "react";
import { Cloud } from "lucide-react";
import { config, session, account } from "../lib/cloud";
export default function CloudSync({
  workspace,
  restore,
  rev,
  revisionUid,
  setRevision,
}: {
  workspace: unknown;
  restore: (data: any) => void;
  rev: number;
  revisionUid: string;
  setRevision: (revision: number, uid?: string) => void;
}) {
  const [message, msg] = useState(""),
    [busy, wait] = useState(false);
  if (!Object.values(config).every(Boolean))
    return (
      <p>
        Local workspace · Cloud sync is not configured. Use JSON to transfer
        your branches.
      </p>
    );
  async function sync(action: string, file?: File) {
    wait(true);
    msg("Connecting…");
    try {
      if (action === "signout") {
        const { auth, instance } = await session();
        await auth.signOut(instance);
        setRevision(0);
        msg("Signed out. Your local copy remains on this device.");
        return;
      }
      const { user, app } = await account();
      if (action === "connect") {
        msg("Signed in as " + user.email);
        return;
      }
      if (["PUT", "GET", "DELETE"].includes(action)) {
        if (file && (!file.size || file.size > 3 * 1024 * 1024)) {
          msg("Choose a nonempty file up to 3 MiB.");
          return;
        }
        const r = await fetch("/api/archive", {
          method: action,
          headers: { authorization: "Bearer " + (await user.getIdToken()) },
          body: file,
        });
        if (r.status === 403)
          throw Object.assign(new Error(), { code: "permission-denied" });
        if (r.status === 404 && action === "GET") {
          msg("No private attachment yet.");
          return;
        }
        if (!r.ok) throw Error();
        if (action === "GET") {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(await r.blob());
          a.download = "private-source";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        }
        msg("Archive operation completed.");
        return;
      }
      const db = await import("firebase/firestore");
      const store = db.getFirestore(app),
        ref = db.doc(store, "users", user.uid, "scenarios", "current");
      if (action === "load") {
        const doc = await db.getDocFromServer(ref);
        if (!doc.exists()) {
          setRevision(0);
          msg("No cloud copy yet for " + user.email + ".");
          return;
        }
        if (
          confirm(
            "Replace the local workspace with the copy for " + user.email + "?",
          )
        ) {
          restore(JSON.parse(doc.data().payload));
          setRevision(doc.data().revision, user.uid);
          msg("Cloud revision " + doc.data().revision + " loaded.");
        } else msg("Local workspace unchanged.");
        return;
      }
      if (
        !confirm("Save this workspace and its ledger to " + user.email + "?")
      ) {
        msg("Nothing uploaded.");
        return;
      }
      const expected = revisionUid === user.uid ? rev : 0;
      await db.runTransaction(store, async (tx) => {
        const old = await tx.get(ref);
        if ((old.data()?.revision ?? 0) !== expected)
          throw new Error("conflict");
        tx.set(ref, {
          revision: expected + 1,
          payload: JSON.stringify(workspace),
        });
      });
      setRevision(expected + 1, user.uid);
      msg("Cloud revision " + (expected + 1) + " saved.");
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === "permission-denied") {
        msg(
          "Access denied. Use a verified Google account. Attachments are owner-only.",
        );
        return;
      }
      if (
        code === "auth/popup-blocked" ||
        code === "auth/popup-closed-by-user"
      ) {
        msg(
          "Sign-in was interrupted. Allow the Google sign-in window and try again.",
        );
        return;
      }
      msg(
        (e as Error).message === "conflict"
          ? "Cloud copy differs. Export your local work before loading."
          : "Could not complete cloud action. Check permissions or connectivity.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <h3>Private Google workspace</h3>
      {rev > 0 && <p>Local copy based on cloud revision {rev}.</p>}
      <p>
        Each account has its own cloud copy. On a new device, load before
        saving. Signing out leaves data in this browser. Use a separate browser
        profile on shared computers.
      </p>
      <div className="actions">
        {["connect", "save", "load", "signout"].map((s) => (
          <button key={s} disabled={busy} onClick={() => sync(s)}>
            {s === "save" ? <Cloud /> : null}
            {s === "connect"
              ? "Google sign-in"
              : s === "signout"
                ? "Sign out"
                : s}
          </button>
        ))}
      </div>
      {process.env.NEXT_PUBLIC_ARCHIVE === "yes" && (
        <>
          <label>
            Owner only · Replace private attachment (3 MiB max)
            <input
              type="file"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (
                  file &&
                  confirm("Upload original to your private cloud archive?")
                )
                  sync("PUT", file);
              }}
            />
          </label>
          <div className="actions">
            <button disabled={busy} onClick={() => sync("GET")}>
              Download file
            </button>
            <button
              disabled={busy}
              onClick={() => {
                if (confirm("Delete attachment?")) sync("DELETE");
              }}
            >
              Delete file
            </button>
          </div>
        </>
      )}
      <p role="status">{message}</p>
    </>
  );
}
