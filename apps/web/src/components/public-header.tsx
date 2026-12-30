"use client";
import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { OriginMenu, StrataWordmark } from "@strata/ui";
const routes = [
  ["/", "Overview"],
  ["/tour", "Product tour"],
  ["/how-it-works", "How it works"],
  ["/demo", "Launch demo"],
  ["/signin", "Sign in"],
] as const;
const landingRoutes = [
  ["#features", "Features"],
  ["#story", "Story"],
  ["#platform", "Platform"],
  ["#preview", "Previews"],
  ["#teams", "Teams"],
  ["/demo", "Demo"],
] as const;
export function PublicHeader() {
  const path = usePathname(),
    router = useRouter();
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = header.current;
    if (path !== "/" || !element) return;
    let previous = window.scrollY;
    function update() {
      const next = window.scrollY;
      if (Math.abs(next - previous) < 7 && next > 80) return;
      element?.toggleAttribute("data-away", next > 80 && next > previous);
      previous = next;
    }
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      element.removeAttribute("data-away");
    };
  }, [path]);
  return (
    <header ref={header} className="public-nav">
      <div>
        <Link href="/" aria-label="Strata home">
          <StrataWordmark size={28} />
        </Link>
        <nav aria-label="Primary">
          {(path === "/" ? landingRoutes : routes.slice(0, 4)).map(([href, label]) => (
            <Link key={href} aria-current={href === path ? "page" : undefined} href={href}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/signin" className="hidden md:block px-3 text-sm">
            Sign in
          </Link>
          <Link className="bg-ink text-white px-3 py-3 text-sm" href="/signup">
            Get started free {path === "/" && <ArrowRight size={20} aria-hidden="true" />}
          </Link>
          <div className="md:hidden">
            <OriginMenu
              triggerLabel="Menu"
              items={routes.map(([href, label]) => ({ label, onSelect: () => router.push(href) }))}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
