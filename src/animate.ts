import skyline from "./coast.svg?raw";
import { gsap } from "gsap";

import { b } from "./business";

function opening() {
  const device = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  try {
    if (
      sessionStorage.getItem("intro") ||
      location.hash ||
      scrollY ||
      performance.now() > 1000 ||
      (device.deviceMemory ?? 8) < 4 ||
      device.hardwareConcurrency < 3 ||
      device.connection?.saveData ||
      /2g|3g/.test(device.connection?.effectiveType || "")
    )
      return;
    sessionStorage.setItem("intro", "1");
  } catch {
    return;
  }
  const stage = document.createElement("div");
  stage.className = "intro";
  stage.innerHTML = `<button>تخطي</button><div aria-hidden="true">
 <div class="sky">${skyline}</div><div class="road"></div>
 <div class="rig"><img src="${innerWidth < 650 ? "/rig-small.webp" : "/rig.webp"}" alt=""><img class="wheel back" src="/wheel.webp" alt=""><img class="wheel front" src="/wheel.webp" alt=""><img class="decal" src="/full.svg" alt=""></div>
 <div class="reveal">${b.brand}</div></div>`;
  let ended = false;
  const timeline = gsap.timeline({ paused: true });
  const timer = setTimeout(close, 440);
  function close() {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    timeline.kill();
    stage.remove();
    window.removeEventListener("scroll", close);
    window.removeEventListener("keydown", close);
  }
  Promise.all([...stage.querySelectorAll("img")].map((img) => img.decode()))
    .then(() => {
      if (
        ended ||
        scrollY ||
        document.hidden ||
        document.activeElement !== document.body
      )
        return close();
      clearTimeout(timer);
      document.body.prepend(stage);
      window.addEventListener("scroll", close, { once: true });
      window.addEventListener("keydown", close, { once: true });
      stage.querySelector("button")!.onclick = close;
      const truck = stage.querySelector<HTMLElement>(".rig")!;
      const width = truck.offsetWidth;
      const center = (innerWidth - width) / 2;
      const travel = innerWidth + width;
      const progress = { x: -width };
      const move = gsap.quickSetter(truck, "x", "px");
      const rotate = gsap.quickSetter(".wheel", "rotation", "deg");
      const road = gsap.quickSetter(".road", "x", "px");
      const sky = gsap.quickSetter(".sky", "x", "px");
      // Tie wheel angle to distance travelled relative to the scrolling pavement.
      function drive() {
        const distance = progress.x + width + timeline.time() * width * 0.72;
        move(progress.x);
        rotate(((distance / ((width * 93) / 1536)) * 180) / Math.PI);
        road(-timeline.time() * width * 0.72);
        sky(-distance * 0.09);
      }
      drive();
      timeline
        .eventCallback("onUpdate", drive)
        .eventCallback("onComplete", close)
        .from(stage, { opacity: 0, duration: 0.13 }, 0)
        .to(
          progress,
          { x: center - width * 0.045, duration: 1.04, ease: "power2.out" },
          0.04,
        )
        .to(
          progress,
          { x: center + width * 0.045, duration: 0.91, ease: "none" },
          1.08,
        )
        .to(
          progress,
          { x: travel - width, duration: 0.65, ease: "power2.in" },
          1.99,
        )
        .from(".decal", { opacity: 0, duration: 0.28 }, 0.65)
        .from(".reveal", { opacity: 0, y: 22, duration: 0.48 }, 0.98)
        .to(stage, { opacity: 0, duration: 0.35 }, 2.38)
        .play();
    })
    .catch(close);
  return close;
}

export function start() {
  const close = opening();
  let stopped = false;
  const context = gsap.context(() => {
    gsap.from(".copy", { x: 12, duration: 0.5, clearProps: "transform" });
  });
  async function sections() {
    const { ScrollTrigger } = await import("gsap/ScrollTrigger");
    if (stopped) return;
    gsap.registerPlugin(ScrollTrigger);
    context.add(() => {
      gsap.utils.toArray<HTMLElement>(".blockspace").forEach((section) => {
        gsap.from(section.querySelectorAll("h2, article, .night svg, .strip"), {
          scrollTrigger: { trigger: section, start: "top 94%", once: true },
          y: 14,
          opacity: 0.9,
          duration: 0.48,
          stagger: 0.045,
          clearProps: "transform,opacity",
        });
      });
    });
  }
  window.addEventListener("scroll", sections, { once: true, passive: true });
  return () => {
    stopped = true;
    window.removeEventListener("scroll", sections);
    close?.();
    context.revert();
  };
}
