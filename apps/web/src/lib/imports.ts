import { z } from "zod";
export const imported = z.object({
  ref: z.string().min(1).max(512),
  title: z.string().trim().min(1).max(200),
  body: z.string().max(12000),
  type: z.enum(["Meetings", "Documents"]),
  due: z.string().date().or(z.literal("")),
});
export type Imported = z.infer<typeof imported>;
export function commits(repo: string, input: unknown): Imported[] {
  const rows = z
    .array(
      z.object({
        sha: z.string().regex(/^[\da-f]{40}$/i),
        commit: z.object({
          message: z.string(),
          author: z.object({ name: z.string() }).nullable(),
        }),
      }),
    )
    .parse(input);
  return rows.map((c) => ({
    ref: "github:" + repo.toLowerCase() + ":" + c.sha,
    title: ("GitHub · " + c.commit.message.split("\n")[0]).slice(0, 200),
    body: (
      repo +
      " · " +
      (c.commit.author?.name || "Contributor") +
      "\nhttps://github.com/" +
      repo +
      "/commit/" +
      c.sha +
      "\n" +
      c.commit.message
    ).slice(0, 12000),
    type: "Documents",
    due: "",
  }));
}
export function events(input: unknown): Imported[] {
  const items = z
    .array(
      z.object({
        id: z.string(),
        summary: z.string().optional(),
        start: z.object({ dateTime: z.string().optional(), date: z.string().optional() }),
        htmlLink: z.string().optional(),
      }),
    )
    .parse(input);
  return items.map((e) => ({
    ref: "calendar:" + e.id,
    title: (e.summary || "Calendar event").slice(0, 200),
    type: "Meetings",
    due: (e.start.dateTime || e.start.date || "").slice(0, 10),
    body: [e.start.dateTime || e.start.date, e.htmlLink].filter(Boolean).join("\n"),
  }));
}
export function mail(input: unknown): Imported {
  const m = z
    .object({
      id: z.string(),
      snippet: z.string().default(""),
      payload: z.object({ headers: z.array(z.object({ name: z.string(), value: z.string() })) }),
    })
    .parse(input);
  return {
    ref: "gmail:" + m.id,
    title: (
      "Email · " +
      (m.payload.headers.find((h) => h.name.toLowerCase() === "subject")?.value || "No subject")
    ).slice(0, 200),
    body: m.snippet.slice(0, 1500),
    type: "Documents",
    due: "",
  };
}
export function localFile(text: string): Imported[] {
  const value = text.replace(/\r/g, "").replace(/\n[ \t]/g, "");
  if (value.includes("BEGIN:VCALENDAR")) {
    return value
      .split("BEGIN:VEVENT")
      .slice(1, 21)
      .map((raw) => {
        const s = raw.split("END:VEVENT")[0]!,
          start = s.match(/^DTSTART[^:]*:(\d{4})(\d{2})(\d{2})/m),
          uid = s.match(/^UID:(.+)$/m)?.[1];
        if (!start || !uid) throw Error("Expected a calendar event with a date and ID.");
        return imported.parse({
          title: s.match(/^SUMMARY:(.+)$/m)?.[1] || "Event",
          ref: "ics:" + uid,
          body: "Imported calendar event · " + start[0],
          type: "Meetings",
          due: start.slice(1, 4).join("-"),
        });
      });
  }
  const subject = value.match(/^Subject: (.+)$/im)?.[1],
    mid = value.match(/^Message-ID: (.+)$/im)?.[1];
  if (
    !subject ||
    !mid ||
    /Content-Type: (multipart|text\/html)|Content-Transfer-Encoding: (base64|quoted-printable)/i.test(
      value,
    )
  )
    throw Error("Choose an ICS calendar or plain-text EML with a Message-ID.");
  return [
    imported.parse({
      ref: "eml:" + mid,
      title: ("Email · " + subject).slice(0, 200),
      body: value.split("\n\n").slice(1).join("\n\n").slice(0, 3000),
      type: "Documents",
      due: "",
    }),
  ];
}

export const privateSource = (ref?: string) =>
  !!ref && /^(gmail|calendar|github-private):/.test(ref);
export function privateCommits(repo: string, raw: string) {
  if (!/^[\w-]+\/[\w.-]+$/.test(repo) || /\/\.{1,2}$/.test(repo) || raw.length > 750000)
    throw Error("Enter the repository and a JSON export up to 750,000 characters.");
  try {
    const rows = JSON.parse(raw);
    if (!Array.isArray(rows) || rows.length > 20) throw Error();
    return commits(repo, rows).map((r) => ({
      ...r,
      ref: r.ref.replace(/^github:/, "github-private:"),
    }));
  } catch {
    throw Error("Use the JSON array from the GitHub commits API with up to 20 commits.");
  }
}
