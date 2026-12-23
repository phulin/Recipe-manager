import { describe, expect, it } from "vitest";
import { recipePath, recipeRoute, recipeSlug } from "../shared/recipeLinks";

const recipe = { id: "a1b2c3d4e5f6", title: "Chef’s Crème Brûlée & Berries" };

describe("recipe links", () => {
  it("formats titles and removes punctuation without introducing extra path segments", () => {
    expect(recipePath(recipe)).toBe("/r/chefs-creme-brulee-and-berries-a1b2c3d4e5f6");
    expect(recipeSlug("  15-minute / Pasta?! #2  ")).toBe("15-minute-pasta-2");
    expect(recipeSlug("🍳!!!")).toBe("recipe");
    expect(recipeSlug("Mac & Cheese")).toBe("mac-and-cheese");
  });

  it("preserves non-Latin names and bounds long slugs", () => {
    expect(decodeURIComponent(recipePath({ ...recipe, title: "麻婆豆腐" }))).toBe("/r/麻婆豆腐-" + recipe.id);
    expect(recipeSlug("A delicious " + "soup ".repeat(30))).toMatch(/^a-delicious(-soup){10}$/);
    expect(recipeSlug("a".repeat(80))).toHaveLength(64);
  });

  it.each(["view", "edit", "cook"] as const)("round trips %s URLs through a rename", (mode) => {
    for (const title of [recipe.title, "볶음밥", "Chili 123", "A new name"]) {
      const path = recipePath({ ...recipe, title }, mode);
      expect(recipeRoute(new URL(path, "https://example.org").pathname)).toEqual({ id: recipe.id, mode });
    }
  });

  it("distinguishes identical titles and rejects unexpected route shapes", () => {
    expect(recipePath(recipe)).not.toBe(recipePath({ ...recipe, id: "zyxwvutsrqpo" }));
    expect(recipeRoute(recipePath(recipe) + "/photo/key")).toBeNull();
    expect(recipeRoute("/r/a-slug-without-id")).toBeNull();
    expect(recipeRoute("/r/abc%2F/def")).toBeNull();
  });
});
