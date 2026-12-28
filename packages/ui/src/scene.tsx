"use client";
import { useEffect, useRef, useState } from "react";

export function useScene() {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, show] = useState(false);
  const [reduced, reduce] = useState(false);
  const [paused, pause] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let inside = false;
    const sync = () => {
      reduce(media.matches);
      show(inside && !document.hidden);
    };
    const observer = new IntersectionObserver(([entry]) => {
      inside = !!entry?.isIntersecting;
      sync();
    });
    if (ref.current) observer.observe(ref.current);
    sync();
    document.addEventListener("visibilitychange", sync);
    media.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      media.removeEventListener("change", sync);
    };
  }, []);
  return { ref, paused, pause, reduced, running: visible && !paused && !reduced };
}
