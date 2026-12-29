import { useEffect, useState } from "react";
import { initial, valid } from "./content";
export function useHomepage() {
  const [content, set] = useState(initial);
  useEffect(() => {
    const project = import.meta.env.VITE_FIREBASE_PROJECT_ID;
    if (!project) return;
    const key = "homepage-v1-" + project;
    let active = true;
    function show(data: typeof initial) {
      if (active && valid(data))
        set((current) =>
          JSON.stringify(current) === JSON.stringify(data) ? current : data,
        );
    }
    try {
      show(JSON.parse(localStorage.getItem(key) || "null"));
    } catch {
      /* Storage may be disabled. */
    }
    import("./firebase")
      .then((m) => m.readHome())
      .then((data) => {
        if (!active || !data) return;
        show(data);
        localStorage.setItem(key, JSON.stringify(data));
      })
      .catch(() => {
        /* Keep the last valid page or prerendered content. */
      });
    return () => {
      active = false;
    };
  }, []);
  return content;
}
