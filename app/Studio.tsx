import { useState, useEffect, useRef } from "react";
import { account, config } from "../lib/cloud";
import { fileSchema, run, type Experiment } from "../lib/worlds";
import { money } from "../lib/engine";
import { mergeExperiments } from "../lib/evidence";
import type { DocumentReference } from "firebase/firestore";
type Snapshot = {
  revision: number;
  approved: boolean;
  data: Experiment;
  owner: string;
  history: string[];
  viewer: string;
  editor: string;
  readOnly: boolean;
};
export default function Studio({
  data,
  restore,
}: {
  data: Experiment;
  restore: (x: Experiment) => boolean;
}) {
  const [address, email] = useState(""),
    [viewer, invite] = useState(""),
    [id, set] = useState(""),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  const [live, show] = useState<Snapshot>(),
    [base, edit] = useState(0),
    [uid, identify] = useState("");
  const ref = useRef<DocumentReference | null>(null),
    original = useRef<Experiment | null>(null),
    stop = useRef(() => {}),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stop.current();
    };
  }, []);
  function leave() {
    stop.current();
    ref.current = null;
    original.current = null;
    show(undefined);
    edit(0);
    say("Disconnected.");
  }
  async function action(mode: string) {
    wait(true);
    try {
      const { user, app } = await account(),
        db = await import("firebase/firestore"),
        store = db.getFirestore(app);
      if (!alive.current) return;
      identify(user.uid);
      const payload = JSON.stringify(data),
        author = user.uid,
        editor = address.trim().toLowerCase();
      if (mode === "create" || mode === "join") {
        if (
          mode === "create" &&
          (!/^\S+@\S+\.\S+$/.test(editor) ||
            !confirm(
              "Give " +
                editor +
                " read and editing access to every branch, the full ledger and projection evidence notes? No message will be sent.",
            ))
        )
          return;
        if (mode === "join" && !/^[A-Za-z0-9]{20}$/.test(id)) throw Error();
        const doc =
          mode === "create"
            ? await db.addDoc(db.collection(store, "studios"), {
                owner: author,
                editor,
                revision: 1,
                author,
                payload,
                approved: false,
              })
            : db.doc(store, "studios", id);
        if (!alive.current) return;
        leave();
        set(doc.id);
        ref.current = doc;
        edit(mode === "create" ? 1 : 0);
        if (mode === "create") original.current = data;
        say("Connecting…");
        stop.current = db.onSnapshot(
          doc,
          { includeMetadataChanges: true },
          (s) => {
            if (s.metadata.fromCache || s.metadata.hasPendingWrites) return;
            try {
              if (!s.exists()) throw Error();
              const v = s.data(),
                parsed = fileSchema.parse(JSON.parse(v.payload));
              show({
                editor: v.editor,
                viewer: v.viewer || "",
                readOnly: v.owner !== author && v.editor !== user.email,
                history: [v.previous, v.older, v.oldest].filter(Boolean),
                revision: v.revision,
                owner: v.owner,
                data: parsed,
                approved: v.approved,
              });
              say(
                "Following published changes. Your local copy stays separate.",
              );
            } catch {
              leave();
              say("Studio missing or invalid.");
            }
          },
          () => {
            leave();
            say("Connection closed. Check permissions.");
          },
        );
        return;
      }
      const doc = ref.current;
      if (!live || !doc || uid !== author) throw Error();
      if (mode === "viewer" || mode === "revoke") {
        const who = viewer.trim().toLowerCase();
        if (mode === "viewer" && !/^\S+@\S+\.\S+$/.test(who)) throw Error();
        if (
          !confirm(
            mode === "viewer"
              ? "Give " +
                  who +
                  " read access to this studio and its three previous versions, replacing any prior viewer?"
              : "Remove editor and viewer access? Saved copies remain.",
          )
        )
          return;
        await db.updateDoc(
          doc,
          mode === "viewer" ? { viewer: who } : { viewer: "", editor: "" },
        );
        invite("");
        return;
      }
      if (mode === "delete") {
        if (
          confirm(
            "Permanently delete this shared studio and end access for both members? Local copies remain.",
          )
        ) {
          await db.deleteDoc(doc);
          leave();
        }
        return;
      }
      if (
        mode === "publish" &&
        (!base ||
          base !== live.revision ||
          !confirm(
            "Publish the complete current Lab ledger, branches and projection evidence notes to this studio?",
          ))
      )
        return;
      await db.runTransaction(store, async (tx) => {
        const s = await tx.get(doc);
        if (s.data()?.revision !== live.revision) throw Error();
        tx.update(
          doc,
          mode === "approve"
            ? { approved: true }
            : {
                revision: base + 1,
                approved: false,
                payload,
                author,
                previous: s.data()!.payload,
                older: s.data()!.previous || "",
                oldest: s.data()!.older || "",
              },
        );
      });
      if (mode === "publish") {
        edit(base + 1);
        original.current = data;
      }
    } catch {
      say(
        "Could not complete. Check sign-in, email and studio ID. Load the latest revision before publishing.",
      );
    } finally {
      wait(false);
    }
  }
  if (!config.projectId) return null;
  return (
    <section className="world-panel">
      <h3>Live studio</h3>
      <p>
        One invited editor. Changes appear here when either member publishes.
        Save a local checkpoint before loading another revision. Keep the studio
        ID to reconnect.
      </p>
      <fieldset disabled={busy}>
        {!live && (
          <>
            <label>
              Editor email
              <input
                type="email"
                value={address}
                onChange={(e) => email(e.target.value)}
              />
            </label>
            <button disabled={!address.trim()} onClick={() => action("create")}>
              Create shared studio
            </button>
          </>
        )}
        <label>
          Studio ID
          <input
            readOnly={!!live}
            value={id}
            onChange={(e) => set(e.target.value.trim())}
          />
        </label>
        {!live ? (
          <button disabled={!id} onClick={() => action("join")}>
            Connect
          </button>
        ) : (
          <>
            <p>
              {live.data.ledger.label} · Revision {live.revision} ·{" "}
              {live.approved ? "Approved" : "Pending review"}
            </p>
            {live.data.branches.map((b, i) => (
              <p key={i}>
                {b.name} · {money(run(live.data.ledger, b.p)[11].cash)}
              </p>
            ))}
            <button
              onClick={() => {
                if (restore(live.data)) {
                  edit(live.revision);
                  original.current = live.data;
                }
              }}
            >
              Load revision
            </button>
            {!live.readOnly && original.current && base !== live.revision && (
              <button
                onClick={() => {
                  try {
                    const merged = mergeExperiments(
                      original.current!,
                      data,
                      live.data,
                    );
                    if (restore(merged)) {
                      edit(live.revision);
                      original.current = live.data;
                      say(
                        "Merged locally. Check the result before publishing.",
                      );
                    }
                  } catch (e) {
                    say(
                      ((e as Error).message || "Conflicting edits").slice(
                        0,
                        140,
                      ) + ". Save a checkpoint and reconcile manually.",
                    );
                  }
                }}
              >
                Merge concurrent edits
              </button>
            )}
            {live.history.map((raw, i) => (
              <button
                key={i}
                onClick={() => {
                  try {
                    if (restore(fileSchema.parse(JSON.parse(raw)))) {
                      original.current = live.data;
                      edit(live.revision);
                    }
                  } catch {
                    say("Cannot restore this revision.");
                  }
                }}
              >
                Load revision {live.revision - i - 1}
              </button>
            ))}
            <button
              disabled={live.readOnly || base !== live.revision}
              onClick={() => action("publish")}
            >
              Publish local edits
            </button>
            {uid === live.owner && (
              <>
                <p>
                  Editor · {live.editor || "None"} · Viewer ·{" "}
                  {live.viewer || "None"}
                </p>
                <label>
                  Read-only viewer
                  <input
                    value={viewer}
                    type="email"
                    onChange={(e) => invite(e.target.value)}
                  />
                </label>
                <button disabled={!viewer} onClick={() => action("viewer")}>
                  Set viewer
                </button>
                <button onClick={() => action("revoke")}>
                  Revoke team access
                </button>
                <button
                  disabled={live.approved}
                  onClick={() => action("approve")}
                >
                  Approve revision
                </button>
                <button onClick={() => action("delete")}>Delete studio</button>
              </>
            )}
            <button onClick={leave}>Disconnect</button>
          </>
        )}
      </fieldset>
      <p role="status">{msg}</p>
    </section>
  );
}
