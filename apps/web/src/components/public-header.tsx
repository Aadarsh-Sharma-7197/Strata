"use client";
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
export function PublicHeader() {
  const path = usePathname(),
    router = useRouter();
  return (
    <header className="public-nav">
      <div>
        <Link href="/" aria-label="Strata home">
          <StrataWordmark size={28} />
        </Link>
        <nav aria-label="Primary">
          {routes.slice(0, 4).map(([href, label]) => (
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
            Get started free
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
