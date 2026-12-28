import type { Data, Task } from "./team";
const concepts = new Map<string, string>();
for (const group of [
  "auth login signin authentication signon",
  "delay late delayed delays slip slipped postponed",
  "bug bugs defect defects error errors regression",
  "qa testing tests test validation",
  "deploy deployment release ship launch",
  "billing payment payments checkout",
  "meeting meetings standup sync",
  "docs document documents documentation",
  "ux design designs",
  "api endpoint endpoints backend",
  "mobile android ios",
  "blocker blockers blocked blocking",
  "due deadline deadlines",
  "fix repair resolve",
  "build create implement add",
  "email mail inbox",
  "remove delete",
  "review inspect audit",
]) {
  const terms = group.split(" ");
  for (const word of terms) concepts.set(word, terms[0]!);
}
const stop = new Set(
  "a an and at for in is of on the to was with what are how my we i do by it this".split(" "),
);
export function terms(input: string) {
  const words =
    input
      .normalize("NFKC")
      .toLowerCase()
      .replace(/sign[ -]in/g, "signin")
      .match(/[\p{L}\p{N}]+/gu) || [];
  return [...new Set(words.filter((w) => !stop.has(w)).map((w) => concepts.get(w) || w))].slice(
    0,
    128,
  );
}
export type RecordText = { id: string; title: string; body: string };
export function records(d: Data): RecordText[] {
  const titles = new Map(d.tasks.map((t) => [t.id, t.title]));
  return [
    ...d.projects,
    ...d.notes,
    ...d.tasks.map((t) => ({ ...t, title: t.key + " " + t.title })),
    ...d.messages.map((m) => ({ ...m, title: titles.get(m.task) || "Team chat" })),
    ...d.risks.map((r) => ({
      ...r,
      title: r.state + " · " + titles.get(r.task) + " · " + r.until,
    })),
  ].map(({ id, title, body }) => ({ id, title, body }));
}
export function cosine(a: string[], b: string[]) {
  if (!a.length || !b.length) return 0;
  const set = new Set(a);
  return b.filter((x) => set.has(x)).length / Math.sqrt(a.length * b.length);
}
export function rank(items: RecordText[], query: string) {
  const tokens = terms(query),
    q = query.trim().toLowerCase();
  if (!q) return [];
  return items
    .map((item) => {
      const title = item.title.toLowerCase(),
        body = item.body.toLowerCase();
      const score =
        (title.includes(q) ? 3 : body.includes(q) ? 2 : 0) +
        cosine(tokens, terms(title)) * 1.5 +
        cosine(tokens, terms(body));
      return { ...item, score };
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 30);
}
export function duplicates(tasks: Task[]) {
  const groups = new Map<string, number[]>(),
    vectors = tasks.map((t) => terms(t.title));
  const pairs: { left: Task; right: Task; score: number; shared: string[] }[] = [];
  tasks.forEach((item, i) => {
    const v = vectors[i]!,
      seen = new Set<number>();
    for (const term of v) {
      const group = groups.get(term) || [];
      for (const j of group.slice(-80)) {
        if (seen.has(j)) continue;
        seen.add(j);
        const other = tasks[j]!,
          score = cosine(v, vectors[j]!);
        const shared = v.filter((t) => vectors[j]!.includes(t));
        if (
          score >= 0.74 &&
          (shared.length >= 2 || item.title.toLowerCase() === other.title.toLowerCase())
        )
          pairs.push({ left: item, right: other, score, shared });
      }
      group.push(i);
      groups.set(term, group);
    }
  });
  return pairs.sort((a, b) => b.score - a.score).slice(0, 20);
}
