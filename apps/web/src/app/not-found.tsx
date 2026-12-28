import Link from "next/link";
import { StrataWordmark } from "@strata/ui";

export default function NotFound() {
  return (
    <main id="main-content" className="mx-auto flex min-h-[70vh] max-w-[680px] flex-col justify-center gap-5 px-6 py-16">
      <StrataWordmark />
      <h1 className="text-[40px] font-normal tracking-[-0.04em] text-ink">
        Page not found.
      </h1>
      <p className="text-[15px] text-muted">
        This resource does not exist or you do not have access to it.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center border border-ink bg-ink px-4 text-[14px] font-medium text-white hover:bg-[#1C2623]"
        >
          Back to Strata
        </Link>
        <Link
          href="/demo"
          className="inline-flex min-h-[44px] items-center border border-outline bg-paper px-4 text-[14px] font-medium text-ink hover:bg-[#EEF3EC]"
        >
          Open interactive demo
        </Link>
      </div>
    </main>
  );
}
