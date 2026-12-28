export async function deliver(email: string, path: string, subject: string) {
  const { RESEND_API_KEY, EMAIL_FROM, NEXT_PUBLIC_APP_URL } = process.env;
  if (!RESEND_API_KEY || !EMAIL_FROM || !NEXT_PUBLIC_APP_URL) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + RESEND_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [email],
        subject,
        text:
          subject +
          "\n\n" +
          new URL(path, NEXT_PUBLIC_APP_URL).href +
          "\n\nIf you didn't request this, ignore this email.",
      }),
      signal: AbortSignal.timeout(6000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
export function preview() {
  return (
    process.env.STRATA_EMAIL_MODE === "preview" &&
    process.env.STRATA_ENV_MODE === "local_dev" &&
    !process.env.VERCEL &&
    process.env.NODE_ENV !== "production"
  );
}
