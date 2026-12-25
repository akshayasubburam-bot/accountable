import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderApp, user } from "../../test-utils";
import type { Dashboard as DashboardData } from "../queries";
import { Dashboard } from "./Dashboard";

vi.mock("../charts/geometry", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../charts/geometry")>()),
  useSize: () => ({
    ref: { current: null },
    size: { width: 640, height: 280 },
  }),
}));

const STAGES = [
  "new",
  "qualified",
  "proposal",
  "negotiation",
  "won",
  "lost",
] as const;

function figures(overrides: Partial<DashboardData> = {}): DashboardData {
  return {
    today: "2025-03-12",
    overdue_follow_ups: 1,
    late_deals: 2,
    revenue_this_month: 12500,
    revenue_last_month: 8000,
    deals_won_this_month: 2,
    deals_won_last_month: 1,
    open_pipeline: 50000,
    open_deals: 3,
    expected_revenue: 18000,
    expected_share: 36,
    months: Array.from({ length: 12 }, (_, index) => ({
      month: `2025-${String(index + 1).padStart(2, "0")}`,
      label: `Month ${index + 1}`,
      revenue: index === 11 ? 12500 : index === 10 ? 8000 : index * 100,
      deals: index === 11 ? 2 : index === 10 ? 1 : 0,
    })),
    band: STAGES.map((stage, index) => ({
      stage,
      value: index < 3 ? (index + 1) * 10000 : 0,
      count: index < 3 ? index + 1 : 0,
    })),
    funnel: STAGES.map((stage, index) => ({
      stage,
      value: index < 4 ? (4 - index) * 10000 : 0,
      carried: index < 3 ? 75 - index * 10 : null,
    })),
    follow_ups: {
      overdue: 1,
      upcoming: 1,
      items: [
        {
          id: 31,
          description: "Send the revised quote",
          follow_up_date: "2025-03-11",
          overdue: true,
          about: { kind: "deal", id: 7, name: "Renewal" },
        },
        {
          id: 32,
          description: "Check in tomorrow",
          follow_up_date: "2025-03-12",
          overdue: false,
          about: { kind: "contact", id: 4, name: "Ari Lane" },
        },
      ],
    },
    recent: [
      {
        kind: "activity",
        id: 8,
        at: "2025-03-12T11:30:00Z",
        type: "call",
        description: "Discussed the renewal",
        follow_up_date: null,
        follow_up_done: false,
        about: { kind: "deal", id: 7, name: "Renewal" },
      },
    ],
    ...overrides,
  };
}

describe("Dashboard", () => {
  beforeEach(() => {
    mockApi({
      "GET /dashboard": figures(),
      "PATCH /activities/31/follow-up": { done: true },
    });
  });

  it("shows figures, both charts, the funnel, follow-ups and recent activity", async () => {
    renderApp(<Dashboard />);

    expect(
      await screen.findByText("1 follow-up overdue and 2 deals running late."),
    ).toBeTruthy();
    expect(screen.getByTestId("revenue-this-month").textContent).toContain(
      "12,500",
    );
    expect(
      screen.getByRole("img", { name: /Revenue won per month/ }),
    ).toBeTruthy();
    expect(
      screen.getByRole("img", { name: /Deals won per month/ }),
    ).toBeTruthy();
    expect(screen.getByRole("img", { name: /Sales funnel/ })).toBeTruthy();
    expect(screen.getByTestId("pipeline-band").textContent).toContain("New");
    expect(screen.getAllByTestId("follow-up")).toHaveLength(2);
    expect(screen.getByText("Overdue")).toBeTruthy();
    expect(screen.getByTestId("recent-entry").textContent).toContain(
      "Discussed the renewal",
    );

    const months = screen.getByRole("table", {
      name: "Revenue and deals won per month",
    });
    expect(within(months).getAllByRole("row")).toHaveLength(13);

    await user().click(
      screen.getByRole("checkbox", {
        name: "Mark Send the revised quote done",
      }),
    );
  });

  it("explains the empty chart and list states", async () => {
    mockApi({
      "GET /dashboard": figures({
        overdue_follow_ups: 0,
        late_deals: 0,
        revenue_this_month: 0,
        deals_won_this_month: 0,
        months: figures().months.map((month) => ({
          ...month,
          revenue: 0,
          deals: 0,
        })),
        band: STAGES.map((stage) => ({ stage, value: 0, count: 0 })),
        funnel: STAGES.map((stage) => ({ stage, value: 0, carried: null })),
        follow_ups: { overdue: 0, upcoming: 0, items: [] },
        recent: [],
      }),
    });
    renderApp(<Dashboard />);

    expect(
      await screen.findByText("Revenue will show here once you've won a deal."),
    ).toBeTruthy();
    expect(
      screen.getByText("Wins will show here month by month."),
    ).toBeTruthy();
    expect(
      screen.getByText("Deals will show here once you've added some."),
    ).toBeTruthy();
    expect(screen.getByText("No follow-ups due.")).toBeTruthy();
    expect(screen.getByText("Nothing has happened yet.")).toBeTruthy();
    expect(
      screen.getByText("No follow-ups overdue and no deals running late."),
    ).toBeTruthy();
  });
});
