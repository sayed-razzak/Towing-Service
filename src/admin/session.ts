import {
  initializeAuth,
  browserSessionPersistence,
  connectAuthEmulator,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore/lite";
import { app, db, local } from "../firebase";
const auth = initializeAuth(app, { persistence: browserSessionPersistence });
if (local)
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
export const login = (email: string, password: string) =>
  signInWithEmailAndPassword(auth, email, password);
export const reset = (email: string) => sendPasswordResetEmail(auth, email);
export const logout = () => signOut(auth);
export function observe(
  set: (state: "signedOut" | "allowed" | "denied") => void,
) {
  let generation = 0;
  return onAuthStateChanged(auth, async (user) => {
    const id = ++generation;
    if (!user) return set("signedOut");
    const allowed = await getDoc(doc(db, "admins", user.uid))
      .then((d) => d.data()?.active === true)
      .catch(() => false);
    if (id !== generation) return;
    if (!allowed) {
      set("denied");
      await logout();
    } else set("allowed");
  });
}
