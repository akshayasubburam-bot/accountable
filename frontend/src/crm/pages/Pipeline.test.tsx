import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { META, mockApi, renderApp, user } from "../../test-utils";
import type { Deal } from "../queries";
import { Pipeline } from "./Pipeline";

const deals: Deal[] = [
  {
    id: 1,
    name: "Late renewal",
    organization_id: 2,
    organization_name: "Northwind",
    main_contact_id: 3,
    main_contact_name: "Morgan Vale",
    stage: "new",
    value: 10000,
    probability: 5,
    expected_revenue: 500,
    close_date: "2025-03-11",
    position: 0,
  },
  {
    id: 2,
    name: "Won support plan",
    organization_id: null,
    organization_name: null,
    main_contact_id: null,
    main_contact_name: null,
    stage: "won",
    value: 12000,
    probability: 100,
    expected_revenue: 12000,
    close_date: "2025-03-10",
    position: 0,
  },
];

describe("Pipeline", () => {
  it("shows all stages, open totals, deal details and late status", async () => {
    mockApi({ "GET /deals": deals });
    renderApp(<Pipeline />);

    expect((await screen.findByTestId("board-value")).textContent).toBe(
      "$10,000",
    );
    expect(screen.getByTestId("board-expected").textContent).toBe("$500");
    expect(screen.getByRole("region", { name: "Deal pipeline" })).toBeTruthy();
    expect(screen.getByText("Late renewal")).toBeTruthy();
    expect(screen.getByText("Late")).toBeTruthy();

    const won = within(screen.getByTestId("column-won"));
    expect(won.getByText("Won support plan")).toBeTruthy();
    expect(won.queryByTestId("column-expected")).toBeNull();
  });

  it("shows the empty state and opens Add deal for the chosen stage", async () => {
    mockApi({
      "GET /deals": [],
      "GET /meta": META,
      "GET /contacts": [],
      "GET /organizations": [],
    });
    renderApp(<Pipeline />);

    expect(
      await screen.findByText("No deals yet. Add the first one."),
    ).toBeTruthy();
    expect(screen.getByTestId("board-value").textContent).toBe("$0");
    await user().click(
      screen.getByRole("button", { name: "Add deal to Proposal" }),
    );
    expect(
      await screen.findByRole("dialog", { name: "Add deal" }),
    ).toBeTruthy();
  });

  it("keeps the board visible after a failed refresh", async () => {
    let reads = 0;
    mockApi({
      "GET /deals": () => {
        reads += 1;
        return reads === 1
          ? { status: 503, body: { detail: "Offline" } }
          : { body: deals };
      },
    });
    renderApp(<Pipeline />);

    await user().click(
      await screen.findByRole("button", { name: "Try again" }),
    );
    expect((await screen.findByTestId("board-value")).textContent).toBe(
      "$10,000",
    );
  });
});
