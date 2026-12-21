import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { heroId, photoProps, servicePhotos } from "./images";

const photos = [
  heroId,
  ...servicePhotos.filter((id) => id !== heroId),
] as const;
const wrap = (index: number) => (index + photos.length) % photos.length;
const motion = "(prefers-reduced-motion: reduce)";

export function HeroCarousel() {
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    const media = matchMedia(motion);
    let inView = !window.IntersectionObserver;
    const update = () => {
      setReduced(media.matches);
      setVisible(inView && !document.hidden);
    };
    const observer =
      window.IntersectionObserver &&
      new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        update();
      });
    observer?.observe(viewport.current!);
    media.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      observer?.disconnect();
      media.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  useEffect(() => {
    if (!visible || reduced || hover || focus || pressed) return;
    const timer = window.setInterval(() => setStep(1), 5000);
    return () => window.clearInterval(timer);
  }, [visible, reduced, hover, focus, pressed]);

  // Translate one frame, then re-centre the same keyed image before paint.
  // Only the current photo and its immediate neighbours need to be mounted.
  useLayoutEffect(() => {
    if (!step) return;
    const row = track.current!;
    const next = row.querySelector<HTMLImageElement>(
      '[data-offset="' + step + '"] img',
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
        xPercent: step * 100,
        duration: 1.5,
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
  }, [index, step, reduced]);

  return (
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
      onFocus={(e) => setFocus(e.currentTarget.matches(":focus-visible"))}
      onBlur={() => setFocus(false)}
      onKeyDown={(e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        setFocus(true);
        if (!step) setStep(e.key === "ArrowRight" ? 1 : -1);
      }}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = { x: e.clientX, y: e.clientY };
        setPressed(true);
      }}
      onPointerUp={(e) => {
        if (!e.isPrimary || !start.current) return;
        const dx = e.clientX - start.current.x,
          dy = e.clientY - start.current.y;
        if (!step && Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy))
          setStep(Math.sign(dx));
      }}
      onLostPointerCapture={() => {
        start.current = null;
        setPressed(false);
      }}
    >
      <div ref={track} className="hero-track">
        {(visible || step ? [-1, 0, 1] : [0]).map((offset) => {
          const id = photos[wrap(index + offset)];
          return (
            <div
              key={id}
              data-offset={offset}
              data-fit={id === heroId ? undefined : "contain"}
              aria-hidden={offset !== 0}
              style={{ insetInlineStart: offset * 100 + "%" }}
            >
              <img
                {...photoProps(id, "hero")}
                draggable={false}
                onLoad={({ currentTarget: img }) => {
                  if (id === heroId) return;
                  // Reuse the decoded responsive photo behind any exposed edges.
                  img.parentElement?.style.setProperty(
                    "--backdrop",
                    'url("' + img.currentSrc + '")',
                  );
                }}
                fetchPriority={offset === 0 ? "high" : "low"}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
