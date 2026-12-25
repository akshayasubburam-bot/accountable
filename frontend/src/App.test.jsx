import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { RecordModal } from "./App";

const settings = {
  singular: "organization",
  fields: [
    { key: "name", label: "Name", required: true },
    { key: "industry", label: "Industry" },
  ],
};

describe("record form", () => {
  it("requires a name and sends optional values on save", () => {
    const onSave = vi.fn();
    render(
      <MemoryRouter>
        <RecordModal
          settings={settings}
          record={{}}
          organizations={[]}
          people={[]}
          onClose={() => {}}
          onSave={onSave}
        />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Lantern House" },
    });
    fireEvent.change(screen.getByLabelText("Industry"), {
      target: { value: "Design" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save organization" }));
    expect(onSave).toHaveBeenCalledWith({
      name: "Lantern House",
      industry: "Design",
    });
  });
});
