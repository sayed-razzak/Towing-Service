import { b } from "./business";
import {
  delivery,
  galleryPhotos,
  photoProps,
  servicePhotos,
  showcase,
  type Frame,
  type PhotoId,
} from "./images";

export type Photo = { url: string; alt: string };
export const limits = { headline: 48, subheading: 48, description: 400 };
export const capacities = { slider: 8, services: 8, gallery: 12 };
export type Group = keyof typeof capacities;
export type Content = Record<keyof typeof limits, string> &
  Record<Group, Photo[]>;
export const initialPhoto = (id: PhotoId): Photo => ({
  url: delivery[id]!,
  alt: photoProps(id, "card").alt,
});
export const initial: Content = {
  headline: b.brand,
  subheading: "داخل وخارج جدة",
  description:
    "خدمة سحب ونقل السيارات داخل جدة وبين مدن المملكة بأمان وعناية، على مدار 24 ساعة.",
  slider: showcase.map(initialPhoto),
  services: servicePhotos.map(initialPhoto),
  gallery: galleryPhotos.map(initialPhoto),
};
export const isText = (v: unknown, n: number) =>
  typeof v === "string" && v.trim().length > 0 && v.length <= n;
// A versioned URL contains the full public ID. Derive it so they can't drift.
export function publicId(url: string) {
  return /^https:\/\/res\.cloudinary\.com\/ddxjgw0im\/image\/upload\/v[0-9]+\/(satha-hydraulic-jeddah\/(?:vehicles|gallery|website-images|admin)\/[a-z0-9_-]{1,80})\.(?:webp|jpe?g|png)$/.exec(
    url,
  )?.[1];
}
export function isPhoto(p: Photo) {
  return (
    !!p && typeof p.url === "string" && !!publicId(p.url) && isText(p.alt, 160)
  );
}
export function valid(c: Content) {
  return (
    !!c &&
    (Object.keys(limits) as (keyof typeof limits)[]).every((k) =>
      isText(c[k], limits[k]),
    ) &&
    (Object.keys(capacities) as Group[]).every(
      (k) =>
        Array.isArray(c[k]) &&
        c[k].length >= 1 &&
        c[k].length <= capacities[k] &&
        (k !== "services" || c[k].length === 8) &&
        c[k].every(isPhoto),
    )
  );
}
export function displayPhoto(p: Photo, frame: Frame) {
  const original = (Object.keys(delivery) as PhotoId[]).find(
    (id) => delivery[id] === p.url,
  );
  if (original) return { ...photoProps(original, frame), alt: p.alt };
  const full = frame === "lightbox";
  const source = (w: number) =>
    p.url.replace(
      "/upload/",
      "/upload/c_limit,w_" + w + ",f_auto,q_auto:good/",
    );
  const fallback = photoProps(
    frame === "card" ? servicePhotos[0] : showcase[0],
    frame,
  );
  return {
    src: source(768),
    srcSet: (full ? [640, 1080, 1600, 2048] : [320, 480, 768, 1080, 1440])
      .map((w) => source(w) + " " + w + "w")
      .join(", "),
    sizes: full ? "100vw" : fallback.sizes,
    alt: p.alt,
    width: 768,
    height: 432,
    decoding: "async" as const,
    style: { objectFit: "contain" as const },
    onError: fallback.onError,
    ref: fallback.ref,
    "data-photo": publicId(p.url),
  };
}
