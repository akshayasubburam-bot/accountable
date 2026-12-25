import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./api";

describe("API client", () => {
  afterEach(() => vi.restoreAllMocks());

  it("returns successful JSON responses", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    await expect(api("/health")).resolves.toEqual({ ok: true });
  });

  it("reports validation details and server failures", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: "Name is required" }), {
          status: 422,
        }),
      )
      .mockResolvedValueOnce(new Response("Unavailable", { status: 503 }));
    await expect(api("/organizations", { method: "POST" })).rejects.toThrow(
      "Name is required",
    );
    await expect(api("/dashboard")).rejects.toThrow("Request failed (503)");
  });

  it("handles empty success responses", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 204 }),
    );
    await expect(
      api("/activities/1", { method: "DELETE" }),
    ).resolves.toBeNull();
  });
});
