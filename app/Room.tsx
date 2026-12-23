import { useState } from "react";
import { account, config } from "../lib/cloud";
import { fileSchema, type Experiment } from "../lib/worlds";
export default function Room({
  data,
  restore,
}: {
  data: Experiment;
  restore: (x: Experiment) => void;
}) {
  const [id, set] = useState(""),
    [guest, invite] = useState(""),
    [note, write] = useState(""),
    [msg, say] = useState(""),
    [notes, list] = useState<string[]>([]),
    [busy, wait] = useState(false);
  async function action(mode: string) {
    wait(true);
    try {
      const { app, user } = await account(),
        db = await import("firebase/firestore"),
        store = db.getFirestore(app);
      if (mode === "create") {
        const email = guest.trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(email)) throw Error();
        if (
          !confirm(
            "Share the complete experiment and ledger with " + email + "?",
          )
        )
          return;
        const ref = await db.addDoc(db.collection(store, "reviews"), {
          owner: user.uid,
          guest: email,
          payload: JSON.stringify(data),
          notes: [],
        });
        set(ref.id);
        list([]);
        say("Snapshot created. Give the room ID to your reviewer privately.");
        return;
      }
      if (!/^[A-Za-z0-9]{20}$/.test(id)) throw Error();
      const ref = db.doc(store, "reviews", id);
      if (mode === "post" && note.trim()) {
        await db.updateDoc(ref, {
          notes: db.arrayUnion(
            (user.displayName || "Reviewer") + " · " + note.trim(),
          ),
        });
        write("");
      }
      if (mode === "revoke") {
        await db.updateDoc(ref, { guest: "" });
        say("Reviewer access removed.");
        return;
      }
      const doc = await db.getDocFromServer(ref),
        v = doc.data();
      if (!v) throw Error();
      list(v.notes);
      say(
        "Fetched review snapshot. Comments are self-reported. Refresh to see replies.",
      );
      if (mode === "open") restore(fileSchema.parse(JSON.parse(v.payload)));
    } catch {
      say(
        "Check sign-in, room ID and reviewer email. Rooms allow up to 40 comments.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <section className="world-panel">
      <h2>Review room</h2>
      <p>
        Share an immutable snapshot with one verified Google account. Edits stay
        local. Revoking access cannot recall downloaded copies.
      </p>
      {config.projectId ? (
        <fieldset disabled={busy}>
          <label>
            Reviewer email
            <input
              type="email"
              value={guest}
              onChange={(e) => invite(e.target.value)}
            />
          </label>
          <button onClick={() => action("create")}>Create snapshot</button>
          <label>
            Room ID
            <input
              value={id}
              onChange={(e) => {
                set(e.target.value);
                list([]);
              }}
            />
          </label>
          <button onClick={() => action("open")}>Open snapshot</button>
          <button onClick={() => action("refresh")}>Refresh</button>
          <button onClick={() => action("revoke")}>Revoke access</button>
          {notes.map((n, i) => (
            <p key={i}>{n}</p>
          ))}
          <label>
            Comment
            <input
              value={note}
              maxLength={360}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <button disabled={!note.trim()} onClick={() => action("post")}>
            Post comment
          </button>
        </fieldset>
      ) : (
        <p>Use the deployed site for Google sign-in.</p>
      )}
      <p role="status">{msg}</p>
    </section>
  );
}
