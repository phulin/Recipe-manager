import { describe, expect, it } from "vitest";
import { recipePath, recipeRoute, recipeSlug } from "../shared/recipeLinks";

const recipe = { slug: recipeSlug("Chef’s Crème Brûlée & Berries") };

describe("recipe links", () => {
  it("formats titles and removes punctuation without introducing extra path segments", () => {
    expect(recipePath(recipe)).toBe("/r/chefs-creme-brulee-and-berries");
    expect(recipeSlug("  15-minute / Pasta?! #2  ")).toBe("15-minute-pasta-2");
    expect(recipeSlug("🍳!!!")).toBe("recipe");
    expect(recipeSlug("Mac & Cheese")).toBe("mac-and-cheese");
  });

  it("preserves non-Latin names and bounds long slugs", () => {
    expect(decodeURIComponent(recipePath({ slug: recipeSlug("麻婆豆腐") }))).toBe("/r/麻婆豆腐");
    expect(recipeSlug("A delicious " + "soup ".repeat(30))).toMatch(/^a-delicious(-soup){10}$/);
    expect(recipeSlug("a".repeat(80))).toHaveLength(64);
  });

  it.each(["view", "edit", "cook"] as const)("round trips %s URLs with stored slugs", (mode) => {
    for (const title of ["Chili", "볶음밥", "Chili 123", "A new name"]) {
      const path = recipePath({ slug: recipeSlug(title) }, mode);
      expect(recipeRoute(new URL(path, "https://example.org").pathname)).toEqual({ slug: recipeSlug(title), mode });
    }
  });

  it("distinguishes identical titles and rejects unexpected route shapes", () => {
    expect(recipePath({ slug: "soup-2" })).toBe("/r/soup-2");
    expect(recipeRoute(recipePath(recipe) + "/photo/key")).toBeNull();
    expect(recipeRoute("/r/invalid--slug")).toBeNull();
    expect(recipeRoute("/r/abc%2F/def")).toBeNull();
  });
});
