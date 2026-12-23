import type { Recipe } from "./types";

type RecipeLink = Pick<Recipe, "id" | "title">;
export type RecipeMode = "view" | "cook" | "edit";

export function recipeSlug(title: string): string {
  const words = title.normalize("NFKD").toLowerCase()
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .replace(/['’]/g, "")
    .replace(/&/g, " and ")
    .match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? [];
  const slug = words.join("-");
  const chars = Array.from(slug);
  if (chars.length <= 64) return slug || "recipe";
  const prefix = chars.slice(0, 64).join("");
  const end = prefix.lastIndexOf("-");
  return end > 0 && chars[64] !== "-" ? prefix.slice(0, end) : prefix.replace(/-$/, "");
}

// Only the final segment after the last hyphen identifies a recipe. The title can change.
export function recipePath(recipe: RecipeLink, mode: RecipeMode = "view"): string {
  return `/r/${encodeURIComponent(recipeSlug(recipe.title))}-${recipe.id}${mode === "view" ? "" : "/" + mode}`;
}

export function recipeRoute(path: string): { id: string; mode: RecipeMode } | null {
  const match = /^\/r\/(?:[^/]+-)?([a-z0-9]{12})(?:\/(cook|edit))?\/?$/.exec(path);
  if (!match) return null;
  return { id: match[1]!, mode: (match[2] ?? "view") as RecipeMode };
}
