import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { mockApi, renderApp, user } from "../../test-utils";
import type { ContactRow, Deal, OrganizationRow } from "../queries";
import { Contacts } from "./Contacts";
import { Deals } from "./Deals";
import { Organizations } from "./Organizations";

const organizations: OrganizationRow[] = [
  {
    id: 1,
    name: "Northwind",
    website: "https://northwind.example",
    industry: "Manufacturing",
    notes: null,
    contact_count: 2,
    open_deal_count: 1,
    open_value: 45000,
    last_activity: null,
  },
  {
    id: 6,
    name: "Pine Street Studio",
    website: null,
    industry: null,
    notes: "",
    contact_count: 0,
    open_deal_count: 0,
    open_value: 0,
    last_activity: "2025-03-11T10:30:00Z",
  },
];

const contacts: ContactRow[] = [
  {
    id: 2,
    name: "Morgan Vale",
    email: "morgan@example.com",
    phone: null,
    job_title: "Buyer",
    organization_id: 1,
    organization_name: "Northwind",
    status: "customer",
    last_activity: "2025-03-11T10:30:00Z",
  },
  {
    id: 5,
    name: "Riley Snow",
    email: null,
    phone: "555-0120",
    job_title: null,
    organization_id: null,
    organization_name: null,
    status: "lead",
    last_activity: null,
  },
];

const deals: Deal[] = [
  {
    id: 3,
    name: "Northwind renewal",
    organization_id: 1,
    organization_name: "Northwind",
    main_contact_id: 2,
    main_contact_name: "Morgan Vale",
    stage: "proposal",
    value: 45000,
    probability: 40,
    expected_revenue: 18000,
    close_date: "2025-03-20",
    position: 1,
  },
  {
    id: 4,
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

describe("record tables", () => {
  it("shows organization details and an external website link", async () => {
    mockApi({ "GET /organizations": organizations });
    renderApp(<Organizations />);

    expect(await screen.findByText("Northwind")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "northwind.example" })
        .getAttribute("href"),
    ).toBe("https://northwind.example");
    expect(screen.getByText("Manufacturing")).toBeTruthy();
    expect(screen.getByText("$45,000")).toBeTruthy();
  });

  it("shows contact organization, status and last activity", async () => {
    mockApi({ "GET /contacts": contacts });
    renderApp(<Contacts />);

    expect(await screen.findByText("Morgan Vale")).toBeTruthy();
    expect(screen.getByText("Northwind")).toBeTruthy();
    expect(screen.getByText("Buyer")).toBeTruthy();
    expect(screen.getAllByText("Customer")).toHaveLength(2);
    expect(screen.getByText("Mar 11, 2025")).toBeTruthy();

    await user().click(screen.getByRole("button", { name: /^Customer/ }));
    expect(screen.queryByText("Riley Snow")).toBeNull();
    expect(screen.getAllByRole("row")).toHaveLength(2);
    await user().click(screen.getByRole("button", { name: /^All/ }));
    expect(screen.getAllByRole("row")).toHaveLength(3);
  });

  it("shows open and closed deal values, links and late dates", async () => {
    mockApi({ "GET /deals": deals });
    renderApp(<Deals />);

    expect(await screen.findByText("Northwind renewal")).toBeTruthy();
    expect(screen.getByText("Morgan Vale")).toBeTruthy();
    expect(screen.getByText("Proposal")).toBeTruthy();
    expect(screen.getByText("Late")).toBeTruthy();
    expect(screen.getByText("Won support plan")).toBeTruthy();
    expect(screen.getAllByText("None").length).toBeGreaterThan(0);
  });

  it("can clear a stage filter from the deal table", async () => {
    mockApi({ "GET /deals": deals });
    renderApp(<Deals />, ["/deals?stage=won"]);

    expect(await screen.findByText("Won support plan")).toBeTruthy();
    expect(screen.queryByText("Northwind renewal")).toBeNull();
    await user().click(
      screen.getByRole("button", { name: "Show every stage" }),
    );
    expect(screen.getByText("Northwind renewal")).toBeTruthy();
  });
});
