"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";

export function ScrollEngine() {
  const pathname = usePathname();
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let scroll: Lenis | undefined;
    let observer: IntersectionObserver | undefined;
    const targets = document.querySelectorAll<HTMLElement>(
      "main > section, main > div > section, [data-reveal]",
    );
    const setup = () => {
      scroll?.destroy();
      observer?.disconnect();
      targets.forEach((el) => el.classList.remove("await-entry"));
      if (preference.matches) return;
      scroll = new Lenis({
        autoRaf: true,
        lerp: 0.115,
        smoothWheel: true,
        syncTouch: false,
        prevent: (node) =>
          node.matches(
            "textarea, select, [role=dialog], [data-lenis-prevent], .overflow-y-auto, .overflow-auto",
          ),
      });
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.remove("await-entry");
            observer?.unobserve(entry.target);
          });
        },
        { rootMargin: "0px 0px 40px" },
      );
      targets.forEach((el) => {
        if (el.getBoundingClientRect().top < innerHeight) return;
        el.classList.add("await-entry");
        observer?.observe(el);
      });
    };
    setup();
    preference.addEventListener("change", setup);
    return () => {
      scroll?.destroy();
      observer?.disconnect();
      targets.forEach((el) => el.classList.remove("await-entry"));
      preference.removeEventListener("change", setup);
    };
  }, [pathname]);
  return null;
}
