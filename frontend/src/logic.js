export const STAGES = [
  "New",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
  "Lost",
];
export const DEFAULT_PROBABILITY = {
  New: 20,
  Qualified: 40,
  Proposal: 60,
  Negotiation: 80,
  Won: 100,
  Lost: 0,
};

export function weightedRevenue(deals) {
  return deals
    .filter((deal) => !["Won", "Lost"].includes(deal.stage))
    .reduce(
      (sum, deal) =>
        sum + (Number(deal.value_usd) * Number(deal.probability)) / 100,
      0,
    );
}

export function openValue(deals) {
  return deals
    .filter((deal) => !["Won", "Lost"].includes(deal.stage))
    .reduce((sum, deal) => sum + Number(deal.value_usd), 0);
}

export function isLate(deal, today = new Date()) {
  return (
    !["Won", "Lost"].includes(deal.stage) &&
    Boolean(deal.expected_close_date) &&
    new Date(`${deal.expected_close_date}T00:00:00`) <
      new Date(today.getFullYear(), today.getMonth(), today.getDate())
  );
}

export function followUpState(activity, today = new Date()) {
  if (activity.done) return "done";
  if (!activity.follow_up_date) return "none";
  const due = new Date(`${activity.follow_up_date}T00:00:00`);
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return due < now ? "overdue" : "upcoming";
}

export function searchRecords(records, query, fields) {
  const value = query.trim().toLocaleLowerCase();
  if (!value) return records;
  return records.filter((record) =>
    fields.some((field) =>
      String(record[field] ?? "")
        .toLocaleLowerCase()
        .includes(value),
    ),
  );
}

export function sortRecords(records, field, direction = "asc") {
  const multiplier = direction === "desc" ? -1 : 1;
  return [...records].sort((a, b) => {
    const av = a[field] ?? "";
    const bv = b[field] ?? "";
    const compare =
      typeof av === "number" && typeof bv === "number"
        ? av - bv
        : String(av).localeCompare(String(bv));
    return compare * multiplier || Number(a.id ?? 0) - Number(b.id ?? 0);
  });
}

export function formatMoney(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value || 0);
}

export function monthWonTotals(deals, months) {
  return months.map((month) => ({
    ...month,
    revenue: deals
      .filter(
        (deal) =>
          deal.stage === "Won" &&
          deal.actual_close_date?.slice(0, 7) === month.key,
      )
      .reduce((sum, deal) => sum + Number(deal.value_usd), 0),
  }));
}

export function moveWithinStage(deals, dealId, targetId) {
  const source = deals.find((deal) => deal.id === dealId);
  const target = deals.find((deal) => deal.id === targetId);
  if (!source || !target || source.stage !== target.stage) return deals;
  const stageDeals = deals
    .filter((deal) => deal.stage === source.stage)
    .sort((a, b) => a.position - b.position);
  const from = stageDeals.findIndex((deal) => deal.id === dealId);
  const to = stageDeals.findIndex((deal) => deal.id === targetId);
  const [moved] = stageDeals.splice(from, 1);
  stageDeals.splice(to, 0, moved);
  const positions = new Map(stageDeals.map((deal, index) => [deal.id, index]));
  return deals.map((deal) =>
    positions.has(deal.id)
      ? { ...deal, position: positions.get(deal.id) }
      : deal,
  );
}

export function stageChange(deal, stage) {
  return stage === deal.stage
    ? deal
    : { ...deal, stage, probability: DEFAULT_PROBABILITY[stage] };
}
