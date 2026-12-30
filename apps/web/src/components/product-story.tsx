"use client";
import { useState, useEffect } from "react";
import { useScene } from "@strata/ui";
import { ArrowUpRight, Pause, Play, RotateCcw } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const steps = [
  [
    "Describe the project",
    "Paste a rough brief. Include what you know, even if the dates and owners are still unclear.",
    "We need guest checkout by March 12. Backend first, then the payment screen. Leave two days for testing.",
  ],
  [
    "Review a plan",
    "With Gemini connected, turn your brief into an editable list of tasks. Check the order before saving.",
    "Checkout API → Payment screen → Test checkout → Release",
  ],
  [
    "Assign the work",
    "Set owners and deadlines. Everyone can see their assignments in My tasks.",
    "Mina · Checkout API|Jon · Payment screen|Pri · Test checkout",
  ],
  [
    "Share a change",
    "A teammate posts an update on the API task. The conversation stays with the work.",
    "Mina · Team chat|The API is delayed until 2027-03-10.",
  ],
  [
    "See what’s at risk",
    "The payment screen needs the API. Testing needs the screen. Strata follows those connections.",
    "API → Payment screen → Testing|Marketing copy is unaffected.",
  ],
  [
    "Check the dates",
    "Review the suggested dates before changing the team’s schedule.",
    "Checkout API · Mar 3 → Mar 10|Payment screen · Mar 5 → Mar 12|Testing · Mar 9 → Mar 16",
  ],
  [
    "Make the decision",
    "A workspace owner reviews the change. The team can trace the decision back to the message.",
    "Maya · Workspace owner|Approved the revised dates",
  ],
  [
    "Work from the new schedule",
    "The project board and calendar reflect the approved dates. The original launch target stays visible.",
    "Release expected March 16|Two working days after the March 12 target.",
  ],
] as const;
export function Story() {
  const [index, set] = useState(0),
    scene = useScene();
  const [name, detail, example] = steps[index]!;
  useEffect(() => {
    if (!scene.running) return;
    const timer = setTimeout(() => set((n) => (n + 1) % steps.length), 6200);
    return () => clearTimeout(timer);
  }, [index, scene.running]);
  return (
    <div ref={scene.ref} className="story scene" data-still={!scene.running}>
      <div>
        <small>Illustrated example · Guest checkout</small>
        <h3>{name}</h3>
        <p>{detail}</p>
        <div className="flex flex-wrap gap-2 mt-6">
          {!scene.reduced && (
            <button onClick={() => scene.pause(!scene.paused)}>
              {scene.paused ? <Play /> : <Pause />}
              {scene.paused ? "Play" : "Pause"}
            </button>
          )}
          <button
            onClick={() => {
              set(0);
              scene.pause(false);
            }}
          >
            <RotateCcw />
            Replay
          </button>
        </div>
      </div>
      <div className="story-view">
        <small>0{index + 1} / 08</small>
        <div key={index}>
          {example.split("|").map((row) => (
            <div key={row}>{row}</div>
          ))}
        </div>
        <div className="grid grid-cols-8 gap-1">
          {steps.map(([title], i) => (
            <button
              key={title}
              aria-label={"Step " + (i + 1) + " " + title}
              aria-pressed={i === index}
              onClick={() => {
                set(i);
                scene.pause(true);
              }}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
const views = [
  ["Dashboard", "See today’s work and upcoming deadlines."],
  ["Project board", "Plan, assign and track tasks across a project."],
  ["Task details", "Give each task a clear owner and explain what needs to happen first."],
  ["Timeline", "See how one delay changes the next deadline."],
  ["Team chat", "Keep decisions and updates next to the work they affect."],
  ["Meetings", "Paste notes and review action items before turning them into tasks."],
  ["Documents", "Write project notes and find them again by title or content."],
  [
    "AI assistant",
    "Ask what changed and follow the answer back to the original update. AI drafting requires configuration.",
  ],
] as const;
const features = [
  "Projects & tasks",
  "Team communication",
  "Meetings",
  "Documents",
  "AI assistant",
  "Risk detection",
];
export function Features({ children }: { children: React.ReactNode }) {
  const [pick, set] = useState(1);
  return (
    <>
      <section id="features">
        <small>01 / What Strata does</small>
        <h2>One place to plan, talk and decide.</h2>
        <div className="feature-list">
          {[1, 4, 5, 6, 7, 3].map((idx, i) => (
            <a href="#preview" key={idx} onClick={() => set(idx)}>
              <svg viewBox="0 0 64 48" aria-hidden="true">
                {[0, 1, 2].map((j) => (
                  <g
                    key={j}
                    style={{ animationDelay: j * 0.08 + "s" }}
                    fill={["#2658df", "#16be89", "#ffc923", "#9c72e9", "#b0ed14", "#f48c55"][i]}
                  >
                    {i === 0 ? (
                      <rect x={5 + 19 * j} y={5 + j * 6} width="15" height={37 - j * 6} />
                    ) : i === 1 ? (
                      <path
                        transform={"translate(" + (j % 2) * 20 + " " + j * 13 + ")"}
                        d="M2 0h38v11H9l-7 5Z"
                      />
                    ) : i === 2 ? (
                      <circle cx={16 + j * 16} cy={24} r={13 - j * 2} stroke="#132617" />
                    ) : i === 3 ? (
                      <rect x={12 + j * 6} y={3 + j * 4} height="33" width="28" stroke="#18271e" />
                    ) : i === 4 ? (
                      <path
                        transform={"translate(" + j * 19 + " " + (j === 1 ? 0 : 12) + ")"}
                        d="M12 1Q13 16 23 17Q13 18 12 33Q11 18 1 17Q11 16 12 1"
                      />
                    ) : (
                      <path
                        transform={"translate(" + j * 16 + " " + j * 9 + ")"}
                        d="M3 3H25V8H3Z"
                      />
                    )}
                  </g>
                ))}
              </svg>
              <div>
                <h3>{features[i]}</h3>
                <p>
                  {i === 5
                    ? "See which deadlines depend on a delayed task and review the suggested changes."
                    : views[idx]![1]}
                </p>
              </div>
              <ArrowUpRight size={18} />
            </a>
          ))}
        </div>
        <a href="#story" className="inline-block mt-4 text-sm underline underline-offset-4">
          Explore interactive demo ↓
        </a>
      </section>
      <section id="story">
        <small>02 / See Strata in action</small>
        <h2>From a rough brief to a team decision.</h2>
        <Story />
      </section>
      {children}
      <section id="preview">
        <small>04 / Interactive preview · Sample content</small>
        <h2>Find your way around.</h2>
        <div className="preview-frame">
          <nav aria-label="Preview screens">
            {views.map(([v], i) => (
              <button key={v} aria-pressed={i === pick} onClick={() => set(i)}>
                {v}
              </button>
            ))}
          </nav>
          <div key={pick}>
            <small>Website project / {views[pick]![0]}</small>
            <h3>{views[pick]![1]}</h3>
            <a
              className="tour-shot"
              href={"/tour/" + pick + ".png"}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={"Open full-size screenshot of " + views[pick]![0]}
            >
              <Image
                src={"/tour/" + pick + ".png"}
                width={1440}
                height={900}
                alt={views[pick]![0] + " in the sample North Design Studio workspace"}
                unoptimized
              />
              <span>View full size ↗</span>
            </a>
            <Link className="inline-flex min-h-[44px] items-center underline underline-offset-4" href="/demo">
              Explore the launch forecast ↗
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
