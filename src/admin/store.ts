import {
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  limit,
  orderBy,
  runTransaction,
  serverTimestamp,
  type Timestamp,
} from "firebase/firestore/lite";
import { db, homepage, encode, decode } from "../firebase";
import { initial, valid, isPhoto, type Content, type Photo } from "../content";
export type Publication = {
  content: Content;
  version: number;
  updatedAt: Timestamp;
};
const history = collection(db, "contentHistory");
export const media = collection(db, "media");
export async function current() {
  let page = await getDoc(homepage);
  if (!page.exists()) {
    await runTransaction(db, async (tx) => {
      if (!(await tx.get(homepage)).exists())
        tx.set(homepage, {
          content: encode(initial),
          version: 1,
          updatedAt: serverTimestamp(),
        });
    });
    page = await getDoc(homepage);
  }
  return unpack(page.data()!);
}
function unpack(
  data: import("firebase/firestore/lite").DocumentData,
): Publication {
  return {
    version: data.version,
    updatedAt: data.updatedAt,
    content: decode(data.content),
  };
}
export async function publish(version: number, content: Content) {
  if (!valid(content)) throw Error("invalid");
  await runTransaction(db, async (tx) => {
    const old = (await tx.get(homepage)).data();
    if (old?.version !== version) throw Error("conflict");
    tx.set(doc(history, String(version)), old);
    tx.set(homepage, {
      content: encode(content),
      version: version + 1,
      updatedAt: serverTimestamp(),
    });
    if (version > 5) tx.delete(doc(history, String(version - 5)));
  });
}
export async function versions() {
  const result = await getDocs(
    query(history, orderBy("version", "desc"), limit(5)),
  );
  return result.docs
    .map((d) => unpack(d.data()))
    .filter((p) => valid(p.content));
}
export async function uploads() {
  return (await getDocs(media)).docs
    .map((d) => d.data() as Photo)
    .filter(isPhoto);
}
