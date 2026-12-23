export const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export async function session() {
  const [{ getApps, initializeApp }, auth] = await Promise.all([
    import("firebase/app"),
    import("firebase/auth"),
  ]);
  const app = getApps()[0] || initializeApp(config);
  const instance = auth.getAuth(app);
  await instance.authStateReady();
  return { app, auth, instance };
}
export async function account() {
  const { app, auth, instance } = await session();
  const user =
    instance.currentUser ||
    (await auth.signInWithPopup(instance, new auth.GoogleAuthProvider())).user;
  return { user, app };
}
