// Only public delivery information belongs here. The small local copies also
// cover CDN errors and visitors whose networks block third-party requests.
import published from "./cloudinary.json" with { type: "json" };

const photos = {
  "tow-truck-fleet": "مجموعة من السطحات الحمراء في الساحة",
  "tow-truck-side-profile": "منظر جانبي لسطحة هيدروليكية حمراء",
  "sports-car-transport": "سيارة رياضية بيضاء على سطحة حمراء",
  "pickup-transport": "سيارة بيك أب بيضاء على سطحة",
  "luxury-suv-transport": "سيارات دفع رباعي فارهة على السطحات",
  "flatbed-rear": "منصة السطحة الفارغة من الخلف",
  "tow-truck-front-desert": "واجهة سطحة حمراء على أرض رملية",
  "tow-truck-front-yard": "واجهة سطحة حمراء في الساحة",
};

export type PhotoId = keyof typeof photos;
export type Frame = "hero" | "card" | "gallery" | "lightbox";
export const heroId = "tow-truck-fleet";
export const servicePhotos: PhotoId[] = [
  "tow-truck-side-profile",
  "sports-car-transport",
  "pickup-transport",
  "tow-truck-fleet",
  "flatbed-rear",
  "luxury-suv-transport",
  "tow-truck-front-desert",
  "tow-truck-front-yard",
];

const sizes = {
  hero: "(max-width:800px) 100vw, 57vw",
  card: "(max-width:1023px) 44vw, (max-width:1450px) 21vw, 290px",
  gallery: "(max-width:800px) 70vw, (max-width:1450px) 29vw, 416px",
  lightbox: "(max-width:828px) 92vw, 762px",
};

const delivery: Partial<Record<PhotoId, string>> = published;
export const deliveryFolder = "satha-hydraulic-jeddah/website-images";

// Trim only the unused sky and ground in portrait thumbnails. The lightbox
// keeps the entire original. These offsets are for the supplied 1086 × 1448s.
const trimTop: Partial<Record<PhotoId, number>> = {
  "flatbed-rear": 320,
  "tow-truck-front-desert": 414,
  "tow-truck-front-yard": 260,
};

export function variants(id: PhotoId, frame: Frame, original: string) {
  const widths =
    frame === "hero" || frame === "lightbox"
      ? [360, 480, 768, 1080, 1600]
      : [240, 360, 480, 768, 1080];
  const offset = trimTop[id];
  const crop =
    offset !== undefined && frame !== "lightbox"
      ? "c_crop,g_north,y_" +
        offset +
        (frame === "hero" ? ",w_1086" : "") +
        ",h_856/"
      : "";
  return widths
    .filter((w) => offset === undefined || w <= 1080)
    .map((width) => ({
      width,
      url: original.replace(
        "/image/upload/",
        "/image/upload/" + crop + "c_limit,w_" + width + ",f_auto,q_auto/",
      ),
    }));
}

export function photoProps(id: PhotoId, frame: Frame) {
  const base = "/photos/" + id;
  const local = base + ".webp";
  const portrait = trimTop[id] !== undefined;
  const width = id === heroId ? 1152 : 768;
  const height = portrait
    ? 1024
    : id === "sports-car-transport"
      ? 384
      : (width * 9) / 16;
  const localSet = [
    ...(frame === "lightbox" ? [] : [base + "-512.webp 512w"]),
    ...(id === heroId ? [base + "-768.webp 768w"] : []),
    local + " " + width + "w",
  ].join(", ");
  const original = delivery[id];
  const cdn = original ? variants(id, frame, original) : undefined;
  const srcSet = cdn
    ? cdn.map((v) => v.url + " " + v.width + "w").join(", ")
    : localSet;
  const src = cdn?.find((v) => v.width === 768)?.url ?? local;

  function fallback(img: HTMLImageElement) {
    if (img.getAttribute("src") === local) return;
    img.srcset = localSet;
    img.src = local;
  }
  return {
    src,
    srcSet,
    ...(cdn && {
      onError: (event: { currentTarget: HTMLImageElement }) =>
        fallback(event.currentTarget),
      // An eager image can fail before React has hydrated the static markup.
      ref: (img: HTMLImageElement | null) => {
        if (img?.complete && !img.naturalWidth) fallback(img);
      },
    }),
    sizes: sizes[frame],
    alt: photos[id],
    width,
    height,
    "data-photo": id,
  };
}
