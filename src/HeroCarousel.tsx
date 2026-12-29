import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Pause, Play } from "lucide-react";
import { displayPhoto, type Photo } from "./content";
import { Arrows, Dots, swipe } from "./PhotoControls";

const motion = "(prefers-reduced-motion: reduce)";

export function HeroCarousel({ photos }: { photos: Photo[] }) {
  const wrap = useCallback(
    (index: number) => (index + photos.length) % photos.length,
    [photos.length],
  );

  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [hover, setHover] = useState(false);
  const [paused, setPaused] = useState(false);
  const [interaction, resetTimer] = useState(0);
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    const media = matchMedia(motion);
    let inView = !window.IntersectionObserver;
    const update = () => {
      setReduced(media.matches);
      setVisible(inView && !document.hidden);
    };
    const preference = () => {
      setPaused(media.matches);
      update();
    };
    const observer =
      window.IntersectionObserver &&
      new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        update();
      });
    observer?.observe(viewport.current!);
    media.addEventListener("change", preference);
    document.addEventListener("visibilitychange", update);
    preference();
    return () => {
      observer?.disconnect();
      media.removeEventListener("change", preference);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  useEffect(() => {
    if (photos.length < 2 || !visible || paused || hover || pressed) return;
    const timer = window.setInterval(() => {
      if (!document.querySelector(".intro")) setStep((current) => current || 1);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [visible, paused, hover, pressed, interaction, photos.length]);

  function move(delta: number) {
    resetTimer((n) => n + 1);
    if (!step && photos.length > 1) setStep(delta);
  }
  function jump(target: number) {
    const distance = wrap(target - index);
    move(distance > photos.length / 2 ? distance - photos.length : distance);
  }
  const direction = Math.sign(step);

  // Translate one frame, then re-centre the same keyed image before paint.
  // Only the current photo and its immediate neighbours need to be mounted.
  useLayoutEffect(() => {
    if (!step) return;
    const row = track.current!;
    const next = row.querySelector<HTMLImageElement>(
      '[data-offset="' + direction + '"] img',
    )!;
    let cancelled = false;
    let tween: gsap.core.Tween | undefined;
    const finish = () => {
      setIndex(wrap(index + step));
      setStep(0);
    };
    const slide = async () => {
      if (reduced) return finish();
      const library = await import("gsap").catch(() => null);
      if (cancelled) return;
      if (!library) return finish();
      tween = library.gsap.to(row, {
        xPercent: direction * 100,
        duration: 0.7,
        ease: "power2.inOut",
        onComplete: finish,
      });
    };
    if (next.complete && next.naturalWidth) void slide();
    else next.addEventListener("load", slide, { once: true });
    return () => {
      cancelled = true;
      next.removeEventListener("load", slide);
      tween?.revert();
    };
  }, [index, step, direction, reduced, wrap]);

  return (
    <div
      className="carousel"
      role="region"
      aria-roledescription="عارض صور"
      aria-label="صور نقل السيارات"
      onKeyDown={(e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        move(e.key === "ArrowLeft" ? 1 : -1);
      }}
      onFocus={() => resetTimer((n) => n + 1)}
    >
      <div
        className="photo"
        ref={viewport}
        tabIndex={0}
        role="group"
        aria-label="صور السطحات"
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") setHover(true);
        }}
        onPointerLeave={() => setHover(false)}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = { x: e.clientX, y: e.clientY };
          setPressed(true);
        }}
        onPointerUp={(e) => {
          if (!e.isPrimary || !start.current) return;
          move(swipe(e.clientX - start.current.x, e.clientY - start.current.y));
        }}
        onLostPointerCapture={() => {
          start.current = null;
          setPressed(false);
        }}
      >
        <div ref={track} className="hero-track">
          {((visible || step) && photos.length > 1 ? [-1, 0, 1] : [0]).map(
            (offset) => {
              const slot = wrap(index + (offset === direction ? step : offset));
              return (
                <div
                  key={photos.length < 3 ? offset : slot}
                  data-offset={offset}
                  aria-hidden={offset !== 0}
                  style={{ insetInlineStart: offset * 100 + "%" }}
                >
                  <img
                    {...displayPhoto(photos[slot], "hero")}
                    draggable={false}
                    fetchPriority={offset === 0 ? "high" : "low"}
                  />
                </div>
              );
            },
          )}
        </div>
      </div>
      {photos.length > 1 && (
        <div className="carousel-controls">
          <Arrows move={move} />
          <Dots total={photos.length} active={index} jump={jump} />
          <button
            type="button"
            className="playback"
            aria-label={
              paused ? "تشغيل العرض التلقائي" : "إيقاف العرض التلقائي"
            }
            onClick={() => setPaused(!paused)}
          >
            {paused ? (
              <Play size={17} fill="currentColor" />
            ) : (
              <Pause size={17} fill="currentColor" />
            )}
          </button>
        </div>
      )}
    </div>
  );
}
