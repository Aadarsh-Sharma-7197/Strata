"use client";
import { PendingRows } from "./workspace-loading";
import { useState } from "react";
import { privateCommits, commits, events, mail, localFile, type Imported } from "@/lib/imports";
import type { Save } from "./work-forms";
import type { Note } from "@/lib/team";
type Identity = {
  accounts: {
    oauth2: {
      initTokenClient: (settings: {
        client_id: string;
        scope: string;
        include_granted_scopes: boolean;
        callback: (r: { access_token?: string }) => void;
        error_callback: (error?: { type?: string }) => void;
      }) => { requestAccessToken: () => void };
    };
  };
};
function google() {
  return (window as Window & { google?: Identity }).google;
}
async function json(url: string, token?: string) {
  const res = await fetch(url, {
    headers: token ? { Authorization: "Bearer " + token } : {},
    signal: AbortSignal.timeout(12000),
    referrerPolicy: "no-referrer",
  });
  if (!res.ok)
    throw Error("We couldn't connect to this service right now. Please check your access and try again.");
  return res.json();
}
export function Connections({
  project,
  save,
  notes,
  busy,
  owner,
  repo,
}: {
  owner: boolean;
  repo?: string;
  project: string;
  save: Save;
  notes: Note[];
  busy: boolean;
}) {
  const [items, set] = useState<Imported[]>([]),
    [msg, show] = useState(""),
    [loading, wait] = useState(false),
    [ready, enable] = useState(false);
  const client = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  async function run(fn: () => Promise<Imported[]>) {
    wait(true);
    show("");
    set([]);
    try {
      const rows = await fn();
      set(rows);
      show("");
      if (!rows.length) show("No records found. Try another source.");
    } catch (e) {
      show((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function load() {
    if (google()) {
      enable(true);
      return;
    }
    const tag = document.createElement("script");
    tag.src = "https://accounts.google.com/gsi/client";
    tag.onload = () => enable(true);
    tag.onerror = () => show("Could not load Google sign-in.");
    document.head.appendChild(tag);
  }
  async function connect(calendar: boolean) {
    if (!client) return [];
    const scope =
      "https://www.googleapis.com/auth/" +
      (calendar ? "calendar.events.readonly" : "gmail.readonly");
    show("Complete the read-only request in the Google window. Nothing is imported until you select items.");
    const token = await new Promise<string>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(Error("Google approval timed out. Close the sign-in window and try again.")), 120000);
      const cancel = (error?: { type?: string }) => {
        window.clearTimeout(timer);
        reject(Error(error?.type === "popup_failed_to_open"
          ? "Allow pop-ups for Strata, then try the Google preview again."
          : "Google access was not granted. Reopen the preview and approve read-only access to see your items."));
      };
      google()!
        .accounts.oauth2.initTokenClient({
          client_id: client,
          scope,
          include_granted_scopes: false,
          callback: (r) => {
            window.clearTimeout(timer);
            if (r.access_token) resolve(r.access_token);
            else cancel();
          },
          error_callback: cancel,
        })
        .requestAccessToken();
    });
    show("");
    if (calendar)
      return events(
        (
          await json(
            "https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=15&singleEvents=true&orderBy=startTime&timeMin=" +
              encodeURIComponent(new Date().toISOString()),
            token,
          )
        ).items || [],
      );
    const list = await json(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=5&labelIds=STARRED",
      token,
    );
    return Promise.all(
      (list.messages || []).map(async (m: { id: string }) =>
        mail(
          await json(
            "https://gmail.googleapis.com/gmail/v1/users/me/messages/" +
              encodeURIComponent(m.id) +
              "?format=full&fields=id,snippet,payload(headers)",
            token,
          ),
        ),
      ),
    );
  }
  return (
    <section>
      <h2>Bring updates into this project</h2>
      <p>
        Preview each source privately. Only the items you select will be shared with all workspace
        members. Refresh a source manually to see new items. Existing notes stay untouched.
      </p>
      <fieldset disabled={loading || busy}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const repo = String(new FormData(e.currentTarget).get("repo")).trim();
            if (!/^[\w-]+\/[\w.-]+$/.test(repo) || repo.endsWith("/..")) {
              show("Enter owner/repository");
              return;
            }
            void run(async () =>
              commits(
                repo,
                await json("https://api.github.com/repos/" + repo + "/commits?per_page=12"),
              ),
            );
          }}
        >
          <label>
            Public GitHub repository
            <input name="repo" placeholder="owner/repository" required />
          </label>
          <button>Preview commits</button>
        </form>
        <details>
          <summary>Private GitHub repository</summary>
            <p>
              Upload a commit export from your private repository. Strata previews it locally and
              keeps these items out of AI search.
            </p>
            <details>
              <summary>How to export commits (optional)</summary>
              <code>gh api &apos;repos/OWNER/REPO/commits?per_page=12&apos;</code>
            </details>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              void run(async () =>
                privateCommits(String(form.get("source")).trim(), String(form.get("commits"))),
              );
              e.currentTarget.reset();
            }}
          >
            <label>
              Private repository
              <input required name="source" placeholder="owner/repository" />
            </label>
            <label>
              Commit export
              <textarea name="commits" maxLength={750000} required rows={4} />
            </label>
            <button>Preview private commits</button>
          </form>
        </details>
        {owner && (
          <details>
            <summary>Automatic GitHub import</summary>
            <p>
              Share up to 12 recent public commits each day as project notes. Include a task key
              like STR-1 in a commit message to link it automatically. Daily scheduled imports
              aren&apos;t switched on for this workspace yet.
            </p>
            {repo ? (
              <button onClick={() => save({ kind: "repo", project, repo: "" })}>
                Stop importing {repo}
              </button>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void save({
                    kind: "repo",
                    project,
                    repo: String(new FormData(e.currentTarget).get("repository")).trim(),
                  });
                }}
              >
                <label>
                  Repository for daily import
                  <input required name="repository" placeholder="owner/repository" />
                </label>
                <button>Authorize daily import</button>
              </form>
            )}
          </details>
        )}
        <label>
          Import calendar (.ics) or plain email (.eml)
          <input
            type="file"
            accept=".ics,.eml"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f)
                void run(async () => {
                  if (f.size > 500000) throw Error("Choose a file below 500 KB.");
                  return localFile(await f.text());
                });
            }}
          />
        </label>
        {client ? (
          <div className="actions">
            {!ready ? (
              <button onClick={load}>Load Google connections</button>
            ) : (
              <>
                <button onClick={() => run(() => connect(true))}>
                  Preview upcoming Google events
                </button>
                <button onClick={() => run(() => connect(false))}>
                  Preview five starred Gmail snippets
                </button>
              </>
            )}
          </div>
        ) : (
          <p>
            Google account imports need a configured web client. You can use file import without
            connecting an account.
          </p>
        )}
        {loading && !msg && <PendingRows count={2} />}
        <p role="status">{loading && !msg ? "Fetching updates…" : msg}</p>
        {items.length > 0 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const chosen = new FormData(e.currentTarget)
                .getAll("row")
                .map((i) => items[Number(i)]!);
              if (!chosen.length) {
                show("Choose a new item first.");
                return;
              }
              void save({ kind: "import", project, items: chosen });
            }}
          >
            {items.map((x, i) => {
              const exists = notes.some((n) => n.project === project && n.ref === x.ref);
              return (
                <div key={i}>
                  <label>
                    <input disabled={exists} type="checkbox" name="row" value={i} /> {x.title} ·{" "}
                    {exists ? "Already imported" : x.type + " " + x.due}
                  </label>
                  <p>{x.body}</p>
                </div>
              );
            })}
            <button className="primary">Share selected items</button>
          </form>
        )}
      </fieldset>
    </section>
  );
}
