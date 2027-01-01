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
    const signed = /^\/(app|w|onboarding|invite|signin|signup|verify-email|forgot-password|reset-password|confirm)(?:\/|$)/.test(pathname);
    const targets = signed ? [] : document.querySelectorAll<HTMLElement>(
      "main > section, main > div > section, [data-reveal]",
    );
    // Animate without writing class or style attributes into a hydrating subtree.
    const reveals = new Map<Element, Animation>();
    const clearReveals = () => {
      reveals.forEach((animation) => animation.cancel());
      reveals.clear();
    };
    const onFocus = (event: FocusEvent) => {
      if (!(event.target instanceof Element) || !event.target.matches(":focus-visible")) return;
      for (const [element, animation] of reveals) {
        if (element.contains(event.target)) {
          animation.cancel();
          reveals.delete(element);
          observer?.unobserve(element);
        }
      }
    };
    document.addEventListener("focusin", onFocus);
    const setup = () => {
      scroll?.destroy();
      observer?.disconnect();
      clearReveals();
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
            const element = entry.target;
            const waiting = reveals.get(element);
            if (!waiting) return;
            waiting.cancel();
            // Keep controls stationary after a jump to already-visible content.
            const atEdge = entry.boundingClientRect.top >= innerHeight - 48;
            const animation = element.animate(
              [
                { opacity: 0.12, translate: atEdge ? "0 24px" : "0 0" },
                { opacity: 1, translate: "0 0" },
              ],
              { duration: atEdge ? 700 : 350, easing },
            );
            reveals.set(element, animation);
            animation.onfinish = () => reveals.delete(element);
            observer?.unobserve(element);
          });
        },
        { rootMargin: "0px 0px 40px" },
      );
      const easing =
        getComputedStyle(document.documentElement).getPropertyValue("--ease-panel").trim() ||
        "ease-out";
      targets.forEach((el) => {
        if (el.getBoundingClientRect().top < innerHeight) return;
        if (el.matches(":focus-within") || !el.animate) return;
        const waiting = el.animate([{ opacity: 0.12 }, { opacity: 0.12 }], {
          duration: 1,
          fill: "both",
        });
        waiting.pause();
        reveals.set(el, waiting);
        observer?.observe(el);
      });
    };
    setup();
    preference.addEventListener("change", setup);
    return () => {
      scroll?.destroy();
      observer?.disconnect();
      clearReveals();
      document.removeEventListener("focusin", onFocus);
      preference.removeEventListener("change", setup);
    };
  }, [pathname]);
  return null;
}
