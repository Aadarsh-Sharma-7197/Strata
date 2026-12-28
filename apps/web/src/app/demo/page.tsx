import {ActivityPad} from "@/components/launch-city";
import { PublicHeader } from "@/components/public-header";
import { ExampleReview } from "./page-shared";
import { ForecastLab } from "@/components/forecast-lab";
export const metadata = { title: "Guest Checkout Demo" };
export default function DemoPage() {
  return (
    <>
      <PublicHeader />
      <main id="main-content" className="mx-auto w-full max-w-public px-[3%] py-10">
        <ExampleReview />
        <ForecastLab /><ActivityPad/>
      </main>
    </>
  );
}
