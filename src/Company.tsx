import { useRef, useState } from "react";
import {
  CarFront,
  ChevronDown,
  Clock3,
  Gauge,
  MapPin,
  Play,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { b } from "./business";
import media from "./client-media.json" with { type: "json" };
import { responsiveImage } from "./images";

const heading = "شاهد خدماتنا على أرض الواقع";

function PromoVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<
    "idle" | "loading" | "playing" | "failed"
  >("idle");
  const showPoster = status !== "playing";

  function play() {
    const player = video.current!;
    setStatus("loading");
    // Start from the user's tap, including on iOS. No media requests on page load.
    player.src = media.video;
    player
      .play()
      .then(() => {
        setStatus("playing");
        player.focus({ preventScroll: true });
      })
      .catch(() => setStatus("failed"));
  }

  return (
    <section className="promo" aria-labelledby="promo-heading">
      <h2 id="promo-heading">{heading}</h2>
      <div className="player">
        <video
          ref={video}
          aria-label={heading}
          width="1024"
          height="576"
          playsInline
          preload="none"
          controls={!showPoster}
          tabIndex={showPoster ? -1 : 0}
          crossOrigin="anonymous"
          onError={() => setStatus("failed")}
          onEnded={() => setStatus("idle")}
        >
          <track
            kind="captions"
            srcLang="ar"
            label="العربية"
            src="/promo-ar.vtt"
          />
        </video>
        {showPoster && (
          <button
            type="button"
            onClick={play}
            aria-label={
              status === "failed"
                ? "إعادة محاولة تشغيل الفيديو 0:24"
                : "تشغيل فيديو خدماتنا 0:24"
            }
            disabled={status === "loading"}
          >
            <img
              {...responsiveImage(
                media.poster,
                [360, 480, 768, 1024],
                "(max-width: 900px) 90vw, 46vw",
                "/photos/video-poster.webp",
              )}
              width="1024"
              height="576"
              loading="lazy"
              fetchPriority="low"
              alt="سطحة هيدروليكية حمراء في جدة"
            />
            <span className="play-symbol">
              <Play fill="currentColor" />
            </span>
            <bdi dir="ltr">0:24</bdi>
            {status === "failed" && (
              <span className="video-note" role="alert">
                تعذّر تشغيل الفيديو، اضغط للمحاولة مرة أخرى
              </span>
            )}
            {status === "loading" && (
              <span className="video-note" role="status">
                جارٍ تشغيل الفيديو…
              </span>
            )}
          </button>
        )}
      </div>
    </section>
  );
}

const highlights = [
  [CarFront, b.introduction.types],
  [Truck, b.introduction.handling],
  [Gauge, b.introduction.response],
] as const;

export function Company() {
  return (
    <div className="company wrap blockspace">
      <PromoVideo />
      <section className="about">
        <h2>
          <Clock3 aria-hidden="true" />
          {b.introduction.lead}
        </h2>
        <p className="assurance">
          <ShieldCheck aria-hidden="true" />
          {b.introduction.headline}
        </p>
        {highlights.map(([Icon, text]) => (
          <p key={text}>
            <Icon aria-hidden="true" />
            {text}
          </p>
        ))}
      </section>
    </div>
  );
}

// Keep the previous service destinations available alongside the client's list.
const cities = [...new Set([...b.cities, ...b.destinations])];
function Places({
  places,
  local = false,
}: {
  places: string[];
  local?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <section className="places">
      <h3>{local ? "نغطي جميع أحياء جدة" : "نغطي جميع مدن المملكة"}</h3>
      <ul id={local ? "neighborhoods" : "cities"} data-expanded={expanded}>
        {places.map((place) => (
          <li key={place}>{place}</li>
        ))}
      </ul>
      {local && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="neighborhoods"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "عرض أقل" : "عرض جميع الأحياء"}
          <ChevronDown size={18} />
        </button>
      )}
    </section>
  );
}

export function Coverage({ children }: { children: React.ReactNode }) {
  return (
    <section id="coverage" className="blockspace">
      <div className="wrap">
        <h2>مناطق الخدمة</h2>
        <p>
          نقدم خدمات سحب ونقل السيارات داخل جدة وخارجها، ونقل السيارات بين مدن
          المملكة العربية السعودية.
        </p>
        <strong className="flex gap-2 mt-5">
          <MapPin />
          {b.area}
        </strong>
        <div className="areas">
          <Places places={cities} />
          <Places places={b.neighborhoods} local />
        </div>
        {children}
      </div>
    </section>
  );
}
