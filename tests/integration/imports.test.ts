import { privateCommits, privateSource } from "../../apps/web/src/lib/imports";
import { sources } from "../../apps/web/src/lib/answers";
import { it, expect } from "vitest";
import { empty, apply } from "../../apps/web/src/lib/team";
import { commits, events, localFile, mail } from "../../apps/web/src/lib/imports";
it("keeps read-only imports separate, linked and idempotent", () => {
  const actor = { role: "owner", name: "Ann", id: "a" },
    data = empty(),
    project = apply(data, { kind: "project", title: "Launch" }, actor, [actor]);
  const items = [
    ...commits("team/site", [
      { sha: "a".repeat(40), commit: { message: "STR-1 release", author: null } },
    ]),
    ...events([{ id: "demo", start: { dateTime: "2027-03-12T12:00:00Z" } }]),
    mail({
      id: "a",
      snippet: "Ready",
      payload: { headers: [{ name: "Subject", value: "Launch" }] },
    }),
  ];
  const a = { kind: "import" as const, project, items };
  apply(data, a, actor, [actor]);
  expect(data.notes).toHaveLength(3);
  expect(data.notes[1]?.due).toBe("2027-03-12");
  expect(data.notes[2]?.body).toContain("STR-1");
  expect(() => apply(data, a, actor, [actor])).toThrow(/already imported/);
});
it("parses calendar dates, limits mail to text, rejects malformed input", () => {
  expect(
    localFile(
      "BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:demo\nDTSTART:20270311T130000Z\nSUMMARY:Test\nEND:VEVENT",
    )[0]?.due,
  ).toBe("2027-03-11");
  expect(localFile("Subject: Hello\nMessage-ID: a\n\nHi")[0]?.body).toBe("Hi");
  expect(() => localFile("<html>")).toThrow();
});

it("keeps private commit imports out of model context", () => {
  const actor = { id: "1", name: "Lin", role: "owner" },
    data = empty(),
    project = apply(data, { kind: "project", title: "Team" }, actor, [actor]);
  const items = privateCommits(
    "team/site",
    JSON.stringify([{ sha: "b".repeat(40), commit: { message: "sensitive", author: null } }]),
  );
  expect(privateSource(items[0]?.ref)).toBe(true);
  apply(data, { kind: "import", items, project }, actor, [actor]);
  expect(sources(data, "sensitive")).toEqual([]);
  expect(() => privateCommits("team/site", "not JSON")).toThrow();
});
