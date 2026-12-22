import { ChevronLeft, ChevronRight } from "lucide-react";

// On an RTL strip, the next item is on the left and enters on a rightward swipe.
export function Arrows({ move }: { move: (direction: number) => void }) {
  return (
    <div className="arrows">
      <button
        type="button"
        aria-label="الصورة السابقة"
        onClick={() => move(-1)}
      >
        <ChevronRight />
      </button>
      <button type="button" aria-label="الصورة التالية" onClick={() => move(1)}>
        <ChevronLeft />
      </button>
    </div>
  );
}

export function Dots({
  total,
  active,
  jump,
}: {
  total: number;
  active: number;
  jump: (n: number) => void;
}) {
  return (
    <div className="dots" role="group" aria-label="اختيار الصورة">
      {Array.from({ length: total }, (_, n) => (
        <button
          type="button"
          key={n}
          aria-current={active === n ? "true" : undefined}
          aria-label={"عرض الصورة " + (n + 1) + " من " + total}
          onClick={() => jump(n)}
        />
      ))}
    </div>
  );
}

export function swipe(dx: number, dy: number) {
  return Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0;
}
