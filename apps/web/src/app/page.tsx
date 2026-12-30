import { ArrowRight } from "lucide-react";
import { LaunchCity } from "@/components/launch-city";
import { Features } from "@/components/product-story";
import { PublicHeader } from "@/components/public-header";
import { MagneticArrowLink } from "@strata/ui";
import { ExampleReview } from "./demo/page-shared";
import { LaunchFooter } from "@/components/launch-footer";
import "./landing.css";
const paths = [
  ["Project planning", "#story"],
  ["Dependencies", "/demo"],
  ["Forecasting", "/demo"],
  ["Feedback", "#preview"],
  ["Task owners", "#features"],
  ["Meetings", "/tour"],
  ["My tasks", "#preview"],
] as const;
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
      <main id="main-content" className="product landing">
        <section className="opening" id="overview">
          <h1>
            Your team’s work.
            <br />
            <em>See how it all fits together.</em>
          </h1>
          <div className="city-stage">
            <div className="city-intro">
              <p>
                Strata brings projects, tasks, chat and meeting notes into one workspace. Turn a
                launch brief into a plan, assign owners and connect dependencies. When a teammate
                reports a delay, see which deadlines are at risk and review the revised schedule
                before anything changes.
              </p>
              <div>
                <MagneticArrowLink href="/signup">Get started free</MagneticArrowLink>
                <a href="/tour">
                  Take interactive tour <ArrowRight size={21} aria-hidden="true" />
                </a>
              </div>
            </div>
            <LaunchCity />
          </div>
        </section>
        <Features>
          <section id="platform">
            <small>03 / Explore the platform</small>
            <h2>Explore the five layers of Strata.</h2>
            <ExampleReview platform />
          </section>
        </Features>
        <section id="teams">
          <small>05 / Who it’s for</small>
          <h2>What are you working on?</h2>
          {people.map(([label, text], i) => (
            <a key={label} className="team-line" href={paths[i]![1]}>
              <span>0{i + 1}</span>
              <div>
                <strong>{label}</strong>
                <p>{text}</p>
              </div>
              <small>{paths[i]![0]}</small>
              <span aria-hidden="true">→</span>
            </a>
          ))}
        </section>
      </main>
      <LaunchFooter year={new Date().getUTCFullYear()} />
    </>
  );
}
