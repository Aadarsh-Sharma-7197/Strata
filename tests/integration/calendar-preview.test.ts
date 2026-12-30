import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Connections } from "../../apps/web/src/components/connections";
import { apply, empty, type Action } from "../../apps/web/src/lib/team";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function fixture(cancel = false) {
  vi.stubGlobal("React", React);
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "test.invalid");
  const init = vi.fn((params) => ({
    requestAccessToken: () =>
      cancel ? params.error_callback() : params.callback({ access_token: "dummy" }),
  }));
  vi.stubGlobal("google", { accounts: { oauth2: { initTokenClient: init } } });
  const fetcher = vi.fn().mockResolvedValue(
    Response.json({
      items: [
        {
          id: "planning",
          summary: "Strata Launch Planning",
          start: { dateTime: "2027-01-02T00:15:00+05:30" },
        },
        { id: "review", summary: "Backend API Review", start: { date: "2027-01-04" } },
        { id: "other", summary: "Unrelated event", start: { date: "2027-01-05" } },
      ],
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  const actor = { role: "owner", name: "Test", id: "owner" };
  const data = empty();
  const project = apply(data, { kind: "project", title: "Calendar Integration Test" }, actor, [
    actor,
  ]);
  const save = vi.fn(async (action: Action) => {
    apply(data, action, actor, [actor]);
  });
  const component = () =>
    React.createElement(Connections, {
      project,
      save,
      notes: data.notes,
      busy: false,
      owner: true,
    });
  const ui = render(component());
  fireEvent.click(screen.getByText("Load Google connections"));
  fireEvent.click(screen.getByText("Preview upcoming Google events"));
  return { init, fetcher, save, data, project, refresh: () => ui.rerender(component()) };
}

it("previews primary calendar privately and shares only checked events, retaining source dates", async () => {
  const { init, fetcher, data, save, project, refresh } = fixture();
  const planning = await screen.findByRole("checkbox", { name: /Strata Launch Planning/ });
  expect(init.mock.calls[0]![0]).toMatchObject({
    scope: "https://www.googleapis.com/auth/calendar.events.readonly",
    include_granted_scopes: false,
  });
  const url = new URL(fetcher.mock.calls[0]![0]);
  expect(url.pathname).toBe("/calendar/v3/calendars/primary/events");
  expect(url.searchParams.get("singleEvents")).toBe("true");
  expect(url.searchParams.has("timeMin")).toBe(true);
  expect(data.notes).toHaveLength(0);
  fireEvent.click(screen.getByText("Share selected items"));
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(planning);
  fireEvent.click(screen.getByRole("checkbox", { name: /Backend API Review/ }));
  fireEvent.click(screen.getByText("Share selected items"));
  expect(data.notes).toHaveLength(2);
  expect(data.notes[1]).toMatchObject({
    project,
    type: "Meetings",
    due: "2027-01-02",
    body: "2027-01-02T00:15:00+05:30",
  });
  expect(data.notes[0]).toMatchObject({ project, type: "Meetings", due: "2027-01-04" });
  refresh();
  expect(planning.hasAttribute("disabled")).toBe(true);
  expect(screen.getByRole("checkbox", { name: /Unrelated event/ }).hasAttribute("disabled")).toBe(
    false,
  );
});

it("cancelling Google consent leaves the project unchanged", async () => {
  const { save, fetcher, data } = fixture(true);
  await screen.findByText(/Google access was not granted.*approve read-only access/);
  expect(fetcher).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
  expect(data.notes).toHaveLength(0);
});
