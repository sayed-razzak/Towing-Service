// Only public delivery information belongs here. The small local copies also
// cover CDN errors and visitors whose networks block third-party requests.
import published from "./cloudinary.json" with { type: "json" };
import media from "./client-media.json" with { type: "json" };

const photos = {
  "red-sports-car": "سيارة رياضية حمراء على منصة سطحة هيدروليكية منخفضة",
  "blue-coupe": "سيارة بورشه زرقاء مثبّتة على سطحة نقل",
  "luxury-car-night": "تحميل سيارة فارهة سوداء على سطحة ليلاً",
  "purple-supercar": "سطحة هيدروليك حمراء تحمل سيارة رياضية بنفسجية",
  "enclosed-racer": "سيارة سباق داخل سطحة مغلقة لنقل السيارات",
  "enclosed-sedan": "سيارة زرقاء فاتحة داخل ناقلة مغلقة بأبواب جانبية",
  "red-coupe-loading": "سيارة رياضية حمراء على سطح التحميل المائل",
  "enclosed-yellow": "سيارة رياضية صفراء داخل ناقلة مغلقة من الخلف",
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
export const originalPhotos: PhotoId[] = [
  "tow-truck-side-profile",
  "sports-car-transport",
  "pickup-transport",
  "tow-truck-fleet",
  "flatbed-rear",
  "luxury-suv-transport",
  "tow-truck-front-desert",
  "tow-truck-front-yard",
];

export const showcase: PhotoId[] = [
  "red-sports-car",
  "blue-coupe",
  "luxury-car-night",
  "purple-supercar",
  "enclosed-racer",
];
export const galleryPhotos: PhotoId[] = [
  ...showcase,
  "enclosed-sedan",
  "red-coupe-loading",
  "enclosed-yellow",
];

export const delivery: Partial<Record<PhotoId, string>> = {
  ...published,
  ...media.vehicles,
};

export const heroId = showcase[0];

export const servicePhotos: PhotoId[] = [
  "purple-supercar",
  "red-sports-car",
  "pickup-transport",
  "enclosed-racer",
  "flatbed-rear",
  "luxury-car-night",
  "tow-truck-side-profile",
  "blue-coupe",
];

// Keep the full composition for the lightbox, including portrait originals.
const originals: Partial<Record<PhotoId, [number, number]>> = {
  "red-sports-car": [1672, 941],
  "blue-coupe": [1600, 1200],
  "luxury-car-night": [1672, 941],
  "purple-supercar": [1600, 1200],
  "enclosed-racer": [1672, 941],
  "enclosed-sedan": [1280, 960],
  "red-coupe-loading": [1600, 1200],
  "enclosed-yellow": [3000, 4000],
};

const sizes = {
  hero: "(max-width:800px) 90vw, (max-width:1450px) 47vw, 680px",
  card: "(max-width:719px) 90vw, (max-width:1099px) 45vw, (max-width:1450px) 23vw, 315px",
  gallery:
    "(max-width:719px) 90vw, (max-width:1099px) 44vw, (max-width:1450px) 29vw, 416px",
  lightbox: "100vw",
};

export function responsiveImage(
  url: string,
  widths: number[],
  sizes: string,
  local: string,
) {
  const resized = (w: number) =>
    url.replace(
      "/image/upload/",
      "/image/upload/c_limit,w_" + w + ",f_auto,q_auto/",
    );
  const fallback = (img: HTMLImageElement) => {
    if (img.getAttribute("src") === local) return;
    img.removeAttribute("srcset");
    img.src = local;
  };
  return {
    src: resized(widths[Math.floor(widths.length / 2)]),
    sizes,
    srcSet: widths.map((w) => resized(w) + " " + w + "w").join(", "),
    onError: (e: { currentTarget: HTMLImageElement }) =>
      fallback(e.currentTarget),
    ref: (img: HTMLImageElement | null) => {
      if (img?.complete && !img.naturalWidth) fallback(img);
    },
  };
}

export const favicon = media.logo
  ? media.logo.replace(
      "/image/upload/",
      "/image/upload/c_limit,w_64,h_64,r_max,f_png/",
    )
  : "/mark.svg";

export const logoProps = media.logo
  ? {
      ...responsiveImage(
        media.logo,
        [64, 96, 144, 192, 256],
        "(max-width: 560px) 60px, 84px",
        "/photos/company.webp?v=green",
      ),
      width: 128,
      height: 128,
    }
  : { src: "/mark.svg", width: 128, height: 128 };

export const deliveryFolder = "satha-hydraulic-jeddah/website-images";

// Trim only the unused sky and ground in portrait thumbnails. The lightbox
// keeps the entire original. These offsets are for the supplied 1086 × 1448s.
const trimTop: Partial<Record<PhotoId, number>> = {
  "flatbed-rear": 320,
  "tow-truck-front-desert": 414,
  "tow-truck-front-yard": 260,
};

export function variants(id: PhotoId, frame: Frame, original: string) {
  const source = originals[id];
  if (source) {
    const full = frame === "lightbox";
    const widths = full
      ? [640, 960, 1280, 1600, 1920]
      : frame === "hero"
        ? [360, 480, 640, 768, 960, 1200, 1360]
        : [320, 360, 480, 640, 768];
    // Only crop unused sky and pavement in the small display frames.
    const crop = full
      ? "c_limit"
      : id === "enclosed-yellow"
        ? "c_crop,g_north,w_3000,h_1688,y_1000/c_limit"
        : "c_fill,g_center,ar_16:9";
    return widths
      .filter((w) => w <= source[0])
      .map((width) => ({
        width,
        url: original.replace(
          "/image/upload/",
          "/image/upload/" +
            crop +
            ",w_" +
            width +
            ",f_auto," +
            (full ? "q_auto:good" : "q_auto:eco") +
            "/",
        ),
      }));
  }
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
  const width = id === "tow-truck-fleet" ? 1152 : 768;
  const height = portrait
    ? 1024
    : id === "sports-car-transport"
      ? 384
      : (width * 9) / 16;
  const localSet = originals[id]
    ? local + " 768w"
    : [
        ...(frame === "lightbox" ? [] : [base + "-512.webp 512w"]),
        ...(id === "tow-truck-fleet" ? [base + "-768.webp 768w"] : []),
        local + " " + width + "w",
      ].join(", ");
  const dimensions = originals[id];
  const full = dimensions && frame === "lightbox";
  const original = delivery[id];
  const cdn = original ? variants(id, frame, original) : undefined;
  const srcSet = cdn
    ? cdn.map((v) => v.url + " " + v.width + "w").join(", ")
    : localSet;
  const src =
    cdn?.find((v) => v.width === 768)?.url ?? cdn?.at(-1)?.url ?? local;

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
    sizes: full
      ? "min(100vw, " +
        Math.round((100 * dimensions[0]) / dimensions[1]) +
        "vh)"
      : sizes[frame],
    decoding: "async" as const,
    alt: photos[id],
    width: full ? dimensions[0] : dimensions ? 768 : width,
    height: full ? dimensions[1] : dimensions ? 432 : height,
    "data-photo": id,
  };
}
