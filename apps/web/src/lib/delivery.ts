import nodemailer from "nodemailer";
import { z } from "zod";
import { renderMail, type Mail } from "./email-template";

export function preview() {
  return (
    process.env.STRATA_EMAIL_MODE === "preview" &&
    process.env.STRATA_ENV_MODE === "local_dev" &&
    !process.env.VERCEL &&
    process.env.NODE_ENV !== "production"
  );
}
export function provider() {
  const e = process.env;
  if (preview()) return "preview";
  if (e.STRATA_TEST_ISOLATED === "1") {
    return !e.VERCEL &&
      e.STRATA_TEST_SMTP_PORT &&
      /^mongodb:\/\/127\.0\.0\.1:/.test(e.MONGODB_URI || "")
      ? "capture"
      : "disabled";
  }
  return e.EMAIL_PROVIDER === "capture" ? "disabled" : e.EMAIL_PROVIDER || "resend";
}
export function mailReady() {
  const e = process.env;
  if (!e.NEXT_PUBLIC_APP_URL) return false;
  switch (provider()) {
    case "gmail":
      return (
        z.string().email().safeParse(e.GMAIL_USER).success &&
        e.GMAIL_APP_PASSWORD?.replace(/\s/g, "").length === 16
      );
    case "resend":
      return !!(e.RESEND_API_KEY && e.EMAIL_FROM);
    case "capture":
      return true;
    default:
      return false;
  }
}
export function smtp() {
  const capture = provider() === "capture";
  if (!capture && (provider() !== "gmail" || !mailReady()))
    throw Error("SMTP configuration missing");
  return nodemailer.createTransport({
    host: capture ? "127.0.0.1" : "smtp.gmail.com",
    port: capture ? Number(process.env.STRATA_TEST_SMTP_PORT) : 465,
    secure: !capture,
    ignoreTLS: capture,
    auth: capture
      ? undefined
      : { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD!.replace(/\s/g, "") },
    connectionTimeout: 6000,
    greetingTimeout: 6000,
    socketTimeout: 10000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}
export type Result = "accepted" | "temporary" | "failed";
export async function sendMail(mail: Mail, id: string): Promise<Result> {
  if (!mailReady() || !z.string().email().safeParse(mail.to).success) return "failed";
  try {
    const body = renderMail(mail, process.env.NEXT_PUBLIC_APP_URL!);
    if (provider() === "resend") {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        redirect: "error",
        headers: {
          Authorization: "Bearer " + process.env.RESEND_API_KEY,
          "Content-Type": "application/json",
          "Idempotency-Key": id,
        },
        body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [mail.to], ...body }),
        signal: AbortSignal.timeout(7000),
      });
      return response.ok
        ? "accepted"
        : response.status === 429 || response.status >= 500
          ? "temporary"
          : "failed";
    }
    const transport = smtp();
    try {
      const result = await transport.sendMail({
        ...body,
        from: {
          name: "Strata",
          address: provider() === "capture" ? "strata@example.invalid" : process.env.GMAIL_USER!,
        },
        to: { name: "", address: mail.to },
        messageId: "<" + id + "@" + new URL(process.env.NEXT_PUBLIC_APP_URL!).hostname + ">",
      });
      return result.accepted.length === 1 ? "accepted" : "failed";
    } finally {
      transport.close();
    }
  } catch (err) {
    const e = err as { responseCode?: number; code?: string };
    return e.code === "EAUTH" || (e.responseCode || 0) >= 500 ? "failed" : "temporary";
  }
}
