import Link from "next/link";
import { LaunchCity } from "@/components/launch-city";
import { Features } from "@/components/product-story";
import { PublicHeader } from "@/components/public-header";
import { MagneticArrowLink } from "@strata/ui";
import { ExampleReview } from "./demo/page-shared";
const people = [
  ["Startups", "Take a launch brief from rough idea to a first set of tasks."],
  ["Development teams", "Link the API, interface and tests to see what a delay affects."],
  ["Product managers", "Review trade-offs before changing a release date."],
  ["Designers", "Keep feedback with the task and record design decisions."],
  ["Student teams", "Divide the assignment and see who owns each part."],
  ["Agencies", "Separate client workspaces and organize meeting follow-ups."],
  ["Independent professionals", "Plan your week across projects in My tasks."],
];
export default function Landing() {
  return (
    <>
      <PublicHeader />
      <main id="main-content" className="product">
        <section className="opening" id="overview">
          <div>
            <small>Strata / Team workspace</small>
            <h1>
              Your team’s work,
              <br />
              <em>connected.</em>
            </h1>
            <p>
              Manage projects, chat about tasks and turn meeting notes into next steps. See what a
              delay affects before you change a deadline.
            </p>
            <div className="flex gap-3 items-center flex-wrap">
              <MagneticArrowLink href="/signup">Get started free</MagneticArrowLink>
              <Link className="border border-outline px-4 py-2.5 text-sm hover:bg-[#EEF3EC]" href="/tour">
                Take interactive tour
              </Link>
              <a className="underline underline-offset-4 text-sm" href="#story">
                See example ↓
              </a>
            </div>
            <p className="fine">Start with a blank project or draft a plan with AI when enabled.</p>
          </div>
          <LaunchCity />
        </section>
        <Features>
          <section id="platform">
            <small>03 / Explore the platform</small>
            <h2>How the pieces fit together.</h2>
            <ExampleReview platform />
          </section>
        </Features>
        <section>
          <small>05 / Who it’s for</small>
          <h2>What are you working on?</h2>
          {people.map(([label, text]) => (
            <div key={label} className="use-row">
              <strong>{label}</strong>
              <p>{text}</p>
            </div>
          ))}
        </section>
        <section className="closing">
          <h2>Start with one project.</h2>
          <MagneticArrowLink href="/signup">Create your workspace</MagneticArrowLink>
        </section>
        <footer className="flex flex-wrap gap-6 py-8 text-sm">
          <strong className="mr-auto">Strata</strong>
          <Link href="/tour">Interactive tour</Link>
          <Link href="/demo">Launch demo</Link>
          <Link href="/how-it-works">How it works</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/signin">Sign in</Link>
        </footer>
      </main>
    </>
  );
}
