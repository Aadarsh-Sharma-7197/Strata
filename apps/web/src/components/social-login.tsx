"use client";
import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
export function SocialLogin() {
  const [list, set] = useState<string[]>([]),
    [error, fail] = useState(false);
  useEffect(() => {
    if (location.search.includes("error=")) fail(true);
    fetch("/api/auth/options")
      .then((r) => r.json())
      .then((data) => set(data.providers))
      .catch(() => set([]));
  }, []);
  return (
    <>
      {error && (
        <p role="alert">Social sign-in failed. Try the original method you used to register.</p>
      )}
      {list.length > 0 && (
        <div className="mt-5 grid gap-2">
          {list.map((id) => (
            <button
              type="button"
              key={id}
              className="p-3 border border-outline hover:bg-white"
              onClick={() => signIn(id)}
            >
              Continue with {id === "google" ? "Google" : "GitHub"}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
