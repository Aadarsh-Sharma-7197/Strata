import { PublicHeader } from "@/components/public-header";
import { StatusPill } from "@strata/ui";

export const metadata = {
  title: "Privacy & Data Use",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-paper">
      <PublicHeader />
      <main id="main-content" className="mx-auto w-full max-w-[920px] px-[3%] py-14">
        <span className="strata-label-pill">Privacy guide</span>
        <h1 className="mt-4 text-[clamp(34px,4vw,56px)] font-normal leading-[1.05] tracking-[-0.045em] text-ink">
          How Strata uses your data.
        </h1>

        <div className="mt-10 space-y-8 border-t border-rule pt-8">
          <section>
            <h2 className="text-[20px] font-medium text-ink">Where your information goes</h2>
            <ul className="mt-3 space-y-2 text-[15px] leading-relaxed text-muted">
              <li>
                Accounts, sessions and shared work are stored in MongoDB. Project chat, tasks and
                documents are visible to members of the workspace.
              </li>
              <li>
                The public demo uses sample records. Keep private company information out of the
                demo.
              </li>
              <li>
                Optional services include Google and GitHub sign-in, Gmail SMTP or Resend for
                account email and Ably for update notifications.
              </li>
              <li>
                When enabled, Gemini receives the project brief you submit or a question with up to
                six matching excerpts. Google may use free-tier data to improve its products. Check
                your team’s rules before sharing.
              </li>
              <li>
                Google connections request read-only access. The browser previews upcoming events or
                starred mail snippets. Selected records become shared notes. Public GitHub commits
                can be imported manually or on an owner-authorized schedule. Dictation may process
                audio with your browser’s speech provider.
              </li>
              <li>
                Optional vector search indexing shares excerpts with Gemini. Owner-enabled weekly AI
                summaries use activity counts and up to six updates. Only share data you are allowed
                to send to these services.
              </li>
            </ul>
          </section>

          <section className="border-t border-rule pt-6">
            <h2 className="text-[20px] font-medium text-ink">Workspace access</h2>
            <p className="mt-2 max-w-[65ch] text-[15px] leading-relaxed text-muted">
              Share invitation links only with the intended recipient. Sign out on shared devices.
              Avoid confidential information during this pilot.
            </p>
          </section>

          <section className="border-t border-rule pt-6">
            <div className="flex items-center gap-3">
              <h2 className="text-[20px] font-medium text-ink">What agents refuse to do</h2>
              <StatusPill tone="risk" label="Hard boundary" />
            </div>
            <p className="mt-2 max-w-[65ch] text-[15px] leading-relaxed text-muted">
              Models never approve their own proposals, modify permissions, delete records, send
              external email, push code, or deploy software. Imported text is always treated as
              untrusted data.
            </p>
          </section>
        </div>
        <section className="my-8 space-y-3">
          <h2>Connected services and retention</h2>
          <p>
            Ably and Upstash handle updates and presence. Inngest schedules reports and delivery.
            Imported Gmail, Calendar and GitHub items are shared when you save them to a workspace.
            Disconnect access in your provider settings. Existing imports remain in the workspace.
          </p>
          <p>
            Workspace owners can export board data in Settings. Account deletion removes sign-in,
            profile and membership records. Shared work, operation history and archived personal
            workspaces remain stored. Delivery queues expire separately. Shared workspace ownership
            must be resolved first.
          </p>
          <a href="/terms">Usage terms</a>
        </section>
        <section className="privacy-guide" data-reveal>
          <span className="strata-label-pill">Data decisions</span>
          <h2>Before you paste a brief</h2>
          {[
            [
              "What should I leave out?",
              "Remove names, real customer details, API keys and private source code. Try the fictional Guest Checkout launch instead.",
            ],
            [
              "What does replay mean?",
              "A recognized sample can return a prepared extraction. The date calculations still run on the project graph.",
            ],
            [
              "Does moving a slider edit a project?",
              "No. The scenario lab calculates another possible finish. It never submits edits to the workspace.",
            ],
            [
              "Can I undo an approval?",
              "An approval changes the dates in the project. Check change history before correcting a date in task details.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
      </main>
    </div>
  );
}
