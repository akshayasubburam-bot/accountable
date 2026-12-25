import { describe, expect, it } from "vitest";
import {
  followUpState,
  formatMoney,
  isLate,
  moveWithinStage,
  monthWonTotals,
  openValue,
  searchRecords,
  sortRecords,
  stageChange,
  weightedRevenue,
} from "./logic";

describe("CRM calculations and record helpers", () => {
  it("sums open value and weighted revenue while excluding closed deals", () => {
    const deals = [
      { id: 1, stage: "Proposal", value_usd: 100, probability: 60 },
      { id: 2, stage: "Won", value_usd: 50, probability: 100 },
    ];
    expect(openValue(deals)).toBe(100);
    expect(weightedRevenue(deals)).toBe(60);
  });
  it("marks only overdue open deals late", () => {
    const today = new Date(2026, 9, 19);
    expect(
      isLate({ stage: "New", expected_close_date: "2026-10-18" }, today),
    ).toBe(true);
    expect(
      isLate({ stage: "Won", expected_close_date: "2026-10-18" }, today),
    ).toBe(false);
    expect(
      isLate({ stage: "New", expected_close_date: "2026-10-19" }, today),
    ).toBe(false);
  });
  it("distinguishes upcoming, overdue, and completed follow-ups by local date", () => {
    const today = new Date(2026, 9, 19);
    expect(
      followUpState({ follow_up_date: "2026-10-18", done: false }, today),
    ).toBe("overdue");
    expect(
      followUpState({ follow_up_date: "2026-10-19", done: false }, today),
    ).toBe("upcoming");
    expect(
      followUpState({ follow_up_date: "2026-10-19", done: true }, today),
    ).toBe("done");
  });
  it("searches case-insensitively and sorts stably in either direction", () => {
    const rows = [
      { id: 2, name: "Atlas", value: 2 },
      { id: 1, name: "Atlas", value: 1 },
      { id: 3, name: "Kinfield", value: 4 },
    ];
    expect(searchRecords(rows, "ATLAS", ["name"])).toHaveLength(2);
    expect(sortRecords(rows, "name").map((row) => row.id)).toEqual([1, 2, 3]);
    expect(sortRecords(rows, "value", "desc")[0].id).toBe(3);
  });
  it("formats USD with cents and a currency marker", () =>
    expect(formatMoney(1250.5)).toBe("$1,250.50"));
  it("groups only won revenue into its close month", () => {
    const deals = [
      { stage: "Won", value_usd: 120.5, actual_close_date: "2026-10-04" },
      { stage: "Lost", value_usd: 90, actual_close_date: "2026-10-08" },
    ];
    expect(
      monthWonTotals(deals, [
        { key: "2026-10", revenue: 0 },
        { key: "2026-11", revenue: 0 },
      ]).map((row) => row.revenue),
    ).toEqual([120.5, 0]);
  });
  it("changes probability on a stage change and retains manual probability otherwise", () => {
    const manual = { id: 1, stage: "New", probability: 33 };
    expect(stageChange(manual, "New").probability).toBe(33);
    expect(stageChange(manual, "Negotiation")).toEqual({
      ...manual,
      stage: "Negotiation",
      probability: 80,
    });
  });
  it("moves cards within their stage and recalculates stable positions", () => {
    const deals = [
      { id: 1, stage: "New", position: 0 },
      { id: 2, stage: "New", position: 1 },
      { id: 3, stage: "Proposal", position: 0 },
    ];
    expect(
      moveWithinStage(deals, 1, 2)
        .filter((deal) => deal.stage === "New")
        .map((deal) => [deal.id, deal.position]),
    ).toEqual([
      [1, 1],
      [2, 0],
    ]);
    expect(moveWithinStage(deals, 1, 3)).toBe(deals);
  });
});
