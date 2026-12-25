import type { Stage } from "../queries";

export const STAGE_COLORS: Record<Stage, { fill: string; ink: string }> = {
  new: { fill: "var(--color-sea-green)", ink: "var(--color-stage-ink)" },
  qualified: { fill: "var(--color-marigold)", ink: "var(--color-stage-ink)" },
  proposal: { fill: "var(--color-coral)", ink: "var(--color-stage-ink)" },
  negotiation: { fill: "var(--color-cerulean)", ink: "#ffffff" },
  won: {
    fill: "var(--color-stage-won-fill)",
    ink: "var(--color-stage-won-ink)",
  },
  lost: { fill: "var(--color-raspberry)", ink: "#ffffff" },
};
