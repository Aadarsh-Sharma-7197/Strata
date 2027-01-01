import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { it, expect, afterEach, vi } from "vitest";
import { Lens } from "../../apps/web/src/components/lens";
import { ChangeMap } from "../../apps/web/src/components/workspace-kit";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("keeps the Lens preview tied to a record when reordered and falls back on collapse", () => {
  const rows = Array.from({ length: 9 }, (_, i) => ({
    name: "Task " + i,
    link: "/work/" + i,
    value: i,
    detail: "Notes " + i,
  }));
  const chart = (data: typeof rows) => (
    <Lens title="Timeline" description="By task" unit="days" rows={data} accent="#421471" />
  );
  const { rerender } = render(chart(rows));
  const select = (i: number) =>
    fireEvent.click(screen.getByRole("button", { name: "Task " + i + ", " + i + " days" }));
  const link = () => screen.getByRole("link", { name: "Open task" }).getAttribute("href");
  select(3);
  rerender(chart([...rows].reverse()));
  expect(link()).toBe("/work/3");
  rerender(chart(rows));
  for (let i = 0; i < 2; i++) {
    fireEvent.click(screen.getByText("Show all 9"));
    select(8);
    expect(link()).toBe("/work/8");
    fireEvent.click(screen.getByText("Show first 6 of 9"));
    expect(link()).toBe("/work/0");
  }
  rerender(chart([]));
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.getByText("No records to preview.")).toBeTruthy();
});
it("inspects direct dependency edges without submitting a decision", () => {
  vi.stubGlobal("React", React);
  const submit = vi.fn();
  const shared = { owner: "Design", from: "2027-02-04", to: "2027-02-05" };
  render(
    <form onSubmit={submit}>
      <ChangeMap
        nodes={[
          { ...shared, id: "a", name: "Assets", after: [] },
          { ...shared, id: "b", name: "Review", after: ["a"] },
        ]}
      />
    </form>,
  );
  expect(screen.getByText("Feeds into Review")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Review/ }));
  expect(screen.getByText("Depends on Assets")).toBeTruthy();
  expect(submit).not.toHaveBeenCalled();
});
