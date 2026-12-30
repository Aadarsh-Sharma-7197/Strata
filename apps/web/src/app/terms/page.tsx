import { PublicHeader } from "@/components/public-header";
export default function Terms() {
  return (
    <div className="min-h-screen bg-paper">
      <PublicHeader />
      <main className="mx-auto max-w-[760px] px-6 py-14 space-y-6">
        <h1 className="text-4xl">Strata usage terms</h1>
        <p>
          This portfolio project is for evaluation with synthetic data. Use only accounts,
          recordings, repositories and content you have permission to share. Get permission from
          everyone before transcribing.
        </p>
        <p>
          Workspace members can see shared work. Review AI suggestions and forecasts before
          approving changes. Keep your own exports. Availability and quotas depend on external
          providers.
        </p>
        <p>
          Do not upload credentials or sensitive data, interfere with other workspaces or bypass
          usage limits. You retain rights to your work and authorize processing to provide the
          selected features.
        </p>
        <p>
          For data handling and account controls, see the{" "}
          <a href="/privacy" className="underline">
            privacy guide
          </a>
          .
        </p>
      </main>
    </div>
  );
}
