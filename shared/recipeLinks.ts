import type { Recipe } from "./types";

type RecipeLink = Pick<Recipe, "slug">;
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

export function recipePath(recipe: RecipeLink, mode: RecipeMode = "view"): string {
  return `/r/${encodeURIComponent(recipe.slug)}${mode === "view" ? "" : "/" + mode}`;
}

export function recipeRoute(path: string): { slug: string; mode: RecipeMode } | null {
  const match = /^\/r\/([^/]+)(?:\/(cook|edit))?\/?$/.exec(path);
  if (!match) return null;
  try {
    const slug = decodeURIComponent(match[1]!);
    if (!/^[\p{L}\p{M}\p{N}]+(?:-[\p{L}\p{M}\p{N}]+)*$/u.test(slug)) return null;
    return { slug, mode: (match[2] ?? "view") as RecipeMode };
  } catch {
    return null;
  }
}
