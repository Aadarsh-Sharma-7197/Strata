export type MailKind =
  "verify" | "reset" | "welcome" | "invite" | "deadline" | "weekly" | "approval";
export type Mail = {
  kind: MailKind;
  to: string;
  path: string;
  workspace?: string;
  details?: string[];
  outcome?: "Approved" | "Rejected" | "Pending";
};
const palette = ["#caff39", "#d2e2ff", "#ffefad", "#ebd3ff"];
const copy = {
  verify: [
    "Account",
    "Verify your Strata email",
    "Confirm your email.",
    "Use this link to confirm your email address and continue to Strata.",
    "Verify email",
    "This single-use link expires in 24 hours. If you didn’t create this account, ignore this email.",
    0,
  ],
  reset: [
    "Security",
    "Reset your Strata password",
    "Choose a new password.",
    "Use this secure link to change your password. Once you do, Strata will sign you out on every device.",
    "Reset password",
    "This single-use link expires in 30 minutes. If you didn’t request it, ignore this email.",
    2,
  ],
  welcome: [
    "Getting started",
    "Welcome to Strata",
    "Welcome to Strata.",
    "Start with a project. Assign a task, connect it to the work that depends on it and invite your team.",
    "Open Strata",
    "You’re receiving this because your email address was verified.",
    0,
  ],
  invite: [
    "Invitation",
    "You’re invited to a Strata workspace",
    "Join your team.",
    "Sign in with the address that received this invitation to review and accept it.",
    "Review invitation",
    "This invitation expires in seven days. If you weren’t expecting it, ignore this email.",
    3,
  ],
  deadline: [
    "My tasks",
    "Your Strata tasks due today",
    "Due today.",
    "Here’s the work assigned to you that’s due today in your workspace’s time zone.",
    "View my tasks",
    "You’re receiving this reminder because you own these tasks.",
    2,
  ],
  weekly: [
    "Weekly review",
    "Your weekly Strata report",
    "Your week in review.",
    "Here’s what changed across your workspace and what still needs attention.",
    "Open overview",
    "This snapshot reflects the previous seven days and current project status.",
    1,
  ],
  approval: [
    "Schedule",
    "A schedule change needs review",
    "Review the new dates.",
    "A reported delay may affect other tasks. Check the dependencies and proposed dates before deciding.",
    "Review changes",
    "Opening this email never changes a deadline.",
    3,
  ],
} as const;
const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
export function renderMail(mail: Mail, origin: string) {
  const base = new URL(origin);
  const url = new URL(mail.path, base);
  if (
    !/^https?:$/.test(base.protocol) ||
    !mail.path.startsWith("/") ||
    url.origin !== base.origin ||
    url.username ||
    url.password
  )
    throw Error("Invalid email destination");
  const [label, subject, heading, body, action, note, tone] = copy[mail.kind];
  const decision =
    mail.kind === "approval" && mail.outcome && mail.outcome !== "Pending"
      ? mail.outcome.toLowerCase()
      : null;
  const title = decision ? "Schedule change " + decision + "." : heading;
  const intro = decision
    ? "Your team has reviewed the proposed dates. Open the decision to see the outcome."
    : body;
  const cta = decision ? "View decision" : action;
  const details = (mail.details || []).slice(0, 8).map((s) => s.slice(0, 220));
  const prefs = ["deadline", "approval", "weekly"].includes(mail.kind) ? new URL(url.href) : null;
  if (prefs) prefs.hash = "Inbox";
  const link = escape(url.href);
  const text = [
    title,
    mail.workspace,
    intro,
    ...details,
    cta + " → " + url.href,
    note,
    prefs ? "Email preferences · " + prefs.href : "",
    "Strata · Team workspace",
  ]
    .filter(Boolean)
    .join("\n\n");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
 <style>@media only screen and (max-width:520px){.pad{padding:24px 20px!important}.headline{font-size:36px!important;letter-spacing:-1.5px!important}.brand{font-size:64px!important}.shell{padding:8px!important}}</style></head>
 <body style="margin:0;background:#f1f4ef;color:#0a100d;font-family:Arial,Helvetica,sans-serif"><div style="display:none;max-height:0;overflow:hidden">${escape(intro)}</div>
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f1f4ef"><tr><td align="center" class="shell" style="padding:32px 12px">
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;text-align:left;border:1px solid #dbe2da">
 <tr><td class="pad" style="padding:25px 36px;border-bottom:1px solid #dce4dc"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
 <td style="font-size:23px;letter-spacing:-1px"><span style="background:#0a100d;color:#caff39;padding:4px 7px;font:700 20px monospace">&gt;_</span>&nbsp; Strata</td>
 <td align="right" style="font:11px monospace;text-transform:uppercase;letter-spacing:1px"><span style="background:${palette[tone]};padding:6px 9px">▪ ${label}</span></td></tr></table></td></tr>
 <tr><td class="pad" style="padding:40px 36px">
 ${mail.workspace ? '<div style="font:13px monospace;color:#47574d;margin-bottom:15px;word-break:break-word">' + escape(mail.workspace.slice(0, 80)) + "</div>" : ""}
 <h1 class="headline" style="font:400 48px/1.04 Arial,sans-serif;letter-spacing:-2.4px;margin:0 0 20px">${title}</h1>
 <p style="font-size:17px;line-height:1.5;color:#384b41;margin:0 0 24px">${intro}</p>
 ${details.length ? '<table role="presentation" cellspacing="0" cellpadding="0" width="100%" style="margin-bottom:24px">' + details.map((s, i) => '<tr><td width="34" style="padding:12px 0;border-top:1px solid #dde5dd;font:12px monospace;color:#56675d">0' + (i + 1) + '</td><td style="padding:12px 0;border-top:1px solid #dde5dd;word-break:break-word;font-size:15px;line-height:1.5">' + escape(s) + "</td></tr>").join("") + "</table>" : ""}
 <table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="#0a100d" style="mso-padding-alt:16px 22px"><a href="${link}" style="display:inline-block;padding:16px 22px;color:white;text-decoration:none;font:bold 15px Arial,sans-serif">${cta}&nbsp;&nbsp;&nbsp; <span style="color:#caff39">→</span></a></td></tr></table>
 <p style="margin:24px 0 0;color:#57665e;font-size:13px;line-height:1.6">${note}</p>
 ${prefs ? '<a style="font-size:13px;color:#384b41" href="' + escape(prefs.href) + '">Email preferences</a>' : ""}
 </td></tr>
 <tr><td bgcolor="#caff39" style="padding:8px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#0a100d"><tr>${palette.map((c) => '<td width="25%" bgcolor="' + c + '" style="line-height:5px;font-size:5px">&nbsp;</td>').join("")}</tr>
 <tr><td colspan="4" style="padding:20px 22px;color:#caff39"><div style="font:11px monospace;letter-spacing:1px;color:#c0cfc6;border-bottom:1px solid #374039;padding-bottom:12px">▪ TEAM WORKSPACE</div><div class="brand" style="font:400 84px/1.15 Arial,sans-serif;letter-spacing:-5px">Strata</div></td></tr></table></td></tr>
 </table></td></tr></table></body></html>`;
  return { subject: decision ? title : subject, html, text };
}
