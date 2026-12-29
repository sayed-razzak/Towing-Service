import { useEffect, useRef, useState } from "react";
import { Maximize2, X } from "lucide-react";
import { Arrows, Dots, swipe } from "./PhotoControls";
import { displayPhoto, type Photo } from "./content";

const wrap = (i: number, size: number) => (i + size) % size;
export function Gallery({ photos: galleryPhotos }: { photos: Photo[] }) {
  const count = galleryPhotos.length;
  const strip = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(count);
  const [index, setIndex] = useState<number | null>(null);

  useEffect(() => {
    const row = strip.current!;
    function sync() {
      const stride =
        row.children[0].getBoundingClientRect().width +
        parseFloat(getComputedStyle(row).columnGap);
      const last = Math.round((row.scrollWidth - row.clientWidth) / stride);
      setPages(1 + last);
      setPage(Math.min(last, Math.round(Math.abs(row.scrollLeft) / stride)));
    }
    const observer = new ResizeObserver(sync);
    observer.observe(row);
    row.addEventListener("scroll", sync, { passive: true });
    return () => {
      observer.disconnect();
      row.removeEventListener("scroll", sync);
    };
  }, []);

  function jump(n: number) {
    const row = strip.current!;
    const first = row.children[0] as HTMLElement;
    const target = row.children[wrap(n, pages)] as HTMLElement;
    row.scrollTo({ left: target.offsetLeft - first.offsetLeft });
  }
  function flip(direction: number) {
    setIndex((i) => (i === null ? null : wrap(i + direction, count)));
  }
  return (
    <section
      className="wrap blockspace gallery"
      aria-labelledby="gallery-name"
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        const direction = e.key === "ArrowLeft" ? 1 : -1;
        if (index !== null) return flip(direction);
        const row = strip.current!;
        const current = Array.from(row.children).indexOf(
          document.activeElement!,
        );
        if (current === -1) return jump(page + direction);
        const next = wrap(current + direction, count);
        (row.children[next] as HTMLButtonElement).focus({
          preventScroll: true,
        });
        jump(Math.min(next, pages - 1));
      }}
    >
      <div className="flex justify-between items-center">
        <h2 id="gallery-name">معرض أعمالنا</h2>
        <Arrows move={(d) => jump(page + d)} />
      </div>
      <div className="strip" ref={strip}>
        {galleryPhotos.map((id, i) => (
          <button
            type="button"
            key={i}
            aria-haspopup="dialog"
            onClick={(e) => {
              opener.current = e.currentTarget;
              setIndex(i);
              dialog.current?.showModal();
            }}
          >
            <img
              {...displayPhoto(id, "gallery")}
              loading="lazy"
              draggable={false}
            />
            <Maximize2 size={20} />
          </button>
        ))}
      </div>
      <Dots total={pages} active={page} jump={jump} />
      <dialog
        ref={dialog}
        aria-label="عرض الصور بملء الشاشة"
        onClose={() => {
          setIndex(null);
          opener.current?.focus({ preventScroll: true });
        }}
      >
        <button
          type="button"
          className="close"
          aria-label="إغلاق"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        {index !== null && (
          <>
            <div
              className="full-photo"
              onPointerDown={(e) => {
                if (!e.isPrimary || e.button !== 0) return;
                start.current = { x: e.clientX, y: e.clientY };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerUp={(e) => {
                if (!e.isPrimary || !start.current) return;
                const delta = swipe(
                  e.clientX - start.current.x,
                  e.clientY - start.current.y,
                );
                if (delta) flip(delta);
              }}
              onLostPointerCapture={() => {
                start.current = null;
              }}
            >
              <img
                key={index}
                {...displayPhoto(galleryPhotos[index], "lightbox")}
                draggable={false}
              />
            </div>
            <div className="full-controls">
              <Arrows move={flip} />
              <span role="status">
                الصورة {index + 1} من {count}
              </span>
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}
