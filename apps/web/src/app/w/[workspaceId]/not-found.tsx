import Link from "next/link";
import { Quiet } from "@/components/workspace-kit";
export default function Missing() {
  return (
    <Quiet scene="missing">
      <h1>Record unavailable</h1>
      <p>This link may be outdated or you may need access.</p>
      <Link className="clarity-link" href="/app">
        Return to workspace →
      </Link>
    </Quiet>
  );
}
