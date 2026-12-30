import { existsSync } from "node:fs";
import { provider, smtp, mailReady } from "../apps/web/src/lib/delivery";
if (existsSync(".env.local") && !process.env.VERCEL) process.loadEnvFile(".env.local");
if (provider() !== "gmail" || !mailReady()) {
  console.error(
    "Set EMAIL_PROVIDER=gmail, NEXT_PUBLIC_APP_URL, GMAIL_USER and a 16-character GMAIL_APP_PASSWORD. Disable preview mode for verification.",
  );
  process.exitCode = 1;
} else {
  const client = smtp();
  try {
    await client.verify();
    console.log(
      "Gmail accepted the secure connection and sender credentials. No message was sent.",
    );
  } catch {
    console.error("Gmail verification failed. Check the app password and network connectivity.");
    process.exitCode = 1;
  } finally {
    client.close();
  }
}
