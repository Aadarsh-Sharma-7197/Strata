import { PublicHeader } from "@/components/public-header";
import { PublicTourSandbox } from "@/components/public-tour-sandbox";

export const metadata = {
  title: "Interactive Product Tour",
};

export default function TourPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <PublicHeader />
      <main id="main-content">
        <PublicTourSandbox />
      </main>
    </div>
  );
}
