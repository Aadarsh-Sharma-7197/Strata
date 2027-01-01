import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Connections } from "../../apps/web/src/components/connections";
import { apply, empty, type Action } from "../../apps/web/src/lib/team";
import { sources } from "../../apps/web/src/lib/answers";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function setup(mode: "ok" | "cancel" | "empty" | "denied" | "expired") {
  vi.stubGlobal("React", React);
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "test.invalid");
  const init = vi.fn((params) => ({
    requestAccessToken: () =>
      mode === "cancel"
        ? params.error_callback()
        : params.callback({ access_token: "fixture-only" }),
  }));
  vi.stubGlobal("google", { accounts: { oauth2: { initTokenClient: init } } });
  const request = vi.fn(async (url: string, options: RequestInit) => {
    const endpoint = new URL(url);
    expect(endpoint.origin).toBe("https://gmail.googleapis.com");
    expect(url).not.toContain("fixture-only");
    expect(options.headers).toEqual({ Authorization: "Bearer fixture-only" });
    expect(options.method ?? "GET").toBe("GET");
    if (mode === "denied" || mode === "expired")
      return new Response(null, { status: mode === "denied" ? 403 : 401 });
    if (endpoint.pathname.endsWith("/messages")) {
      expect(endpoint.searchParams.get("maxResults")).toBe("5");
      expect(endpoint.searchParams.get("labelIds")).toBe("STARRED");
      return Response.json(
        mode === "empty" ? {} : { messages: [{ id: "sample" }, { id: "other" }] },
      );
    }
    expect(endpoint.searchParams.get("fields")).toBe("id,snippet,payload(headers)");
    const id = endpoint.pathname.split("/").pop();
    return Response.json({
      id,
      snippet: "privateneedle",
      payload: {
        headers: [
          { name: "subject", value: id === "sample" ? "Launch test" : "Other message" },
          { name: "From", value: "sender@example.invalid" },
        ],
      },
    });
  });
  vi.stubGlobal("fetch", request);
  const actor = { id: "1", name: "Tester", role: "owner" };
  const data = empty();
  const project = apply(data, { kind: "project", title: "Sandbox" }, actor, [actor]);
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
  fireEvent.click(screen.getByText("Preview five starred Gmail snippets"));
  return { init, request, data, save, project, refresh: () => ui.rerender(component()) };
}

it("previews starred email privately, saves only the chosen document and blocks duplicates", async () => {
  const { init, request, data, save, project, refresh } = setup("ok");
  const item = await screen.findByRole("checkbox", { name: /Launch test/ });
  expect(init.mock.calls[0]![0]).toMatchObject({
    scope: "https://www.googleapis.com/auth/gmail.readonly",
    include_granted_scopes: false,
  });
  expect(request).toHaveBeenCalledTimes(3);
  expect(data.notes).toHaveLength(0);
  fireEvent.click(screen.getByText("Share selected items"));
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(item);
  fireEvent.click(screen.getByText("Share selected items"));
  expect(data.notes).toHaveLength(1);
  expect(data.notes[0]).toMatchObject({
    ref: "gmail:sample",
    title: "Email · Launch test",
    body: "privateneedle",
    type: "Documents",
    project,
  });
  expect(JSON.stringify(data)).not.toMatch(/sender@example|Other message|fixture-only/);
  expect(sources(data, "privateneedle")).toHaveLength(0);
  refresh();
  expect(item.hasAttribute("disabled")).toBe(true);
  expect(screen.getByRole("checkbox", { name: /Other message/ }).hasAttribute("disabled")).toBe(
    false,
  );
  fireEvent.click(screen.getByText("Share selected items"));
  expect(save).toHaveBeenCalledTimes(1);
});
it.each(["cancel", "empty", "denied", "expired"] as const)(
  "handles %s without writing to the project",
  async (mode) => {
    const { request, data, save } = setup(mode);
    await screen.findByText(
      mode === "cancel"
        ? /Google access was not granted/
        : mode === "empty"
          ? /No records found/
          : /We couldn't connect to this service right now/,
    );
    expect(request).toHaveBeenCalledTimes(mode === "cancel" ? 0 : 1);
    expect(data.notes).toHaveLength(0);
    expect(save).not.toHaveBeenCalled();
  },
);
