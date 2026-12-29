import { initializeApp } from "firebase/app";
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  getDoc,
} from "firebase/firestore/lite";
import { valid, type Content, type Photo, type Group } from "./content";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
};
if (!Object.values(config).every(Boolean)) throw new Error("missing-config");
export const app = initializeApp(config);
export const db = getFirestore(app);
export const local =
  import.meta.env.DEV &&
  config.projectId === "demo-towing" &&
  ["localhost", "127.0.0.1"].includes(location.hostname);
if (local) connectFirestoreEmulator(db, "127.0.0.1", 8787);
export const homepage = doc(db, "websiteContent/homepage");
// Cloudinary IDs cannot contain pipes. Split once so alt text can.
type Stored = Omit<Content, Group> & Record<Group, string[]>;
export function encode(c: Content): Stored {
  const pack = (p: Photo) => p.url + "|" + p.alt.trim();
  return {
    ...c,
    slider: c.slider.map(pack),
    services: c.services.map(pack),
    gallery: c.gallery.map(pack),
  };
}
export function decode(c: Stored): Content {
  const unpack = (s: string) => ({
    url: s.slice(0, s.indexOf("|")),
    alt: s.slice(s.indexOf("|") + 1),
  });
  const result = {
    ...c,
    slider: c.slider.map(unpack),
    services: c.services.map(unpack),
    gallery: c.gallery.map(unpack),
  };
  if (!valid(result)) throw Error("invalid");
  return result;
}
export async function readHome(): Promise<Content | undefined> {
  const data = (await getDoc(homepage)).data()?.content;
  if (data) return decode(data);
}
