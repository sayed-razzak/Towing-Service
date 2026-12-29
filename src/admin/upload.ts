import { getAuth } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore/lite";
import { app } from "../firebase";
import { media } from "./store";
import { isPhoto, publicId, type Photo } from "../content";

export async function upload(
  file: File,
  progress: (value: number) => void,
): Promise<Photo> {
  if (
    !file.size ||
    file.size > 10000000 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    !/[.](jpe?g|png|webp)$/i.test(file.name)
  )
    throw Error("format");
  const buffer = await file.arrayBuffer();
  const head = String.fromCharCode(...new Uint8Array(buffer).slice(0, 12));
  const detected = head.startsWith("\xff\xd8\xff")
    ? "image/jpeg"
    : head.startsWith("\x89PNG\r\n\x1a\n")
      ? "image/png"
      : head.startsWith("RIFF") && head.slice(8) === "WEBP"
        ? "image/webp"
        : "";
  if (file.type !== detected) throw Error("format");
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", buffer)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  const ref = doc(media, hash);
  const saved = (await getDoc(ref)).data() as Photo;
  if (isPhoto(saved)) return saved;
  const url = import.meta.env.VITE_UPLOAD_SIGNER_URL;
  if (!url || new URL(url).protocol !== "https:") throw Error("config");
  const token = await getAuth(app).currentUser?.getIdToken();
  if (!token) throw Error("access");
  const res = await fetch(url, {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ hash, mime: file.type, bytes: file.size }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw Error(String(res.status));
  const params: Record<string, string> = await res.json();
  if (params.public_id !== "satha-hydraulic-jeddah/admin/" + hash)
    throw Error("invalid");
  const data = new FormData();
  Object.entries(params).forEach(([key, value]) => data.append(key, value));
  data.append("file", file);
  const photo = await new Promise<Photo>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "https://api.cloudinary.com/v1_1/ddxjgw0im/image/upload");
    xhr.timeout = 120000;
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.floor((e.loaded * 100) / e.total));
    };
    xhr.onerror = xhr.ontimeout = xhr.onabort = () => reject(Error("network"));
    xhr.onload = () => {
      const r = xhr.response;
      const p = { url: r?.secure_url, alt: "صورة نقل سيارة" };
      if (
        xhr.status !== 200 ||
        !isPhoto(p) ||
        publicId(p.url) !== params.public_id ||
        r.resource_type !== "image" ||
        !(r.bytes > 0 && r.bytes <= 10000000)
      )
        reject(Error("upload"));
      else resolve(p);
    };
    xhr.send(data);
  });
  await setDoc(ref, photo);
  return photo;
}
