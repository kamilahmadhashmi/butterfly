import assert from "node:assert/strict";
import { initializeApp, deleteApp } from "firebase/app";
import { connectFirestoreEmulator, getFirestore, doc, setDoc, updateDoc, getDocFromServer, deleteDoc, terminate } from "firebase/firestore";

const projectId = "demo-butterfly";
const host = process.env.FIRESTORE_EMULATOR_HOST;
if (host !== "127.0.0.1:8088" && host !== "localhost:8088")
  throw Error("Run through the local Firestore emulator on port 8088.");
const apps = [];
function client(uid, email, verified = true) {
  const app = initializeApp({projectId, apiKey:"emulator-only", appId:"emulator-only"}, uid);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8088, {
    mockUserToken:{sub:uid, email, email_verified:verified, firebase:{sign_in_provider:"google.com"}},
  });
  apps.push({app,db});
  return db;
}
const denied = promise => assert.rejects(promise, e=>e.code === "permission-denied");
try {
  const owner = client("owner","owner@example.test");
  const editor = client("editor","editor@example.test");
  const viewer = client("viewer","viewer@example.test");
  const outsider = client("outsider","outsider@example.test");
  const unverified = client("unverified","owner@example.test",false);
  const studio = db => doc(db,"studios","synthetic-studio");
  await setDoc(studio(owner), {owner:"owner",editor:"editor@example.test",revision:1,
    payload:"first",author:"owner",approved:false});
  assert.equal((await getDocFromServer(studio(editor))).data().revision,1);
  await denied(getDocFromServer(studio(outsider)));
  await denied(getDocFromServer(studio(unverified)));
  await denied(getDocFromServer(studio(viewer)));
  await updateDoc(studio(owner), {viewer:"viewer@example.test"});
  assert.equal((await getDocFromServer(studio(viewer))).data().revision,1);
  const revision = {revision:2,payload:"second",author:"editor",approved:false,
    previous:"first",older:"",oldest:""};
  await denied(updateDoc(studio(viewer), {...revision,author:"viewer"}));
  await updateDoc(studio(editor), revision);
  await denied(updateDoc(studio(editor), revision)); // stale write cannot overwrite revision 2
  await denied(updateDoc(studio(editor), {approved:true}));
  await updateDoc(studio(owner), {approved:true});
  await updateDoc(studio(owner), {viewer:"",editor:""});
  await denied(getDocFromServer(studio(editor)));
  await denied(getDocFromServer(studio(viewer)));
  await denied(deleteDoc(studio(outsider)));
  await deleteDoc(studio(owner));
  console.log("Firestore emulator passed owner, editor, viewer, revocation, approval and stale revision checks.");
} finally {
  for (const {app,db} of apps) {await terminate(db); await deleteApp(app);}
}
