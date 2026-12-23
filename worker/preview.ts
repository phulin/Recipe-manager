import { recipePath, recipeRoute } from "../shared/recipeLinks";
import type { Env } from "./env";
import { getImage } from "./store";

interface Preview {
  slug: string;
  title: string;
  image_key: string | null;
}

// Unauthenticated clients can see only the preview of an exact, current recipe link.
async function findPreview(env: Env, path: string) {
  const route = recipeRoute(path);
  if (!route) return null;
  const row = await env.DB.prepare("SELECT slug, title, image_key FROM recipes WHERE slug = ?")
    .bind(route.slug).first<Preview>();
  if (!row || recipePath(row, route.mode) !== path.replace(/\/$/, "")) return null;
  return row;
}

export function previewTags(origin: string, recipe: Preview): Record<string, string> {
  const url = origin + recipePath(recipe);
  const tags: Record<string, string> = {
    "og:url": url,
    "og:title": recipe.title,
    "twitter:title": recipe.title,
  };
  if (recipe.image_key) {
    const image = `${url}/photo/${recipe.image_key}`;
    tags["og:image"] = tags["twitter:image"] = image;
    tags["og:image:alt"] = tags["twitter:image:alt"] = recipe.title;
  }
  return tags;
}

export async function recipePreview(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const [path = "", key] = url.pathname.split("/photo/");
  const isPhoto = key !== undefined;
  const missing = () => new Response("Not found", { status: 404 });
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });
  try {
    const recipe = await findPreview(env, path);
    if (isPhoto) {
      if (!recipe || !key || key !== recipe.image_key || url.pathname !== recipePath(recipe) + "/photo/" + key) return missing();
      const image = await getImage(env, key);
      image.headers.set("Cache-Control", "public, max-age=300");
      image.headers.set("X-Content-Type-Options", "nosniff");
      image.headers.set("Content-Security-Policy", "default-src 'none'; sandbox");
      image.headers.set("X-Robots-Tag", "noindex");
      return image;
    }
    if (recipe) {
      const tags = previewTags(url.origin, recipe);
      const shell = await env.ASSETS.fetch(new URL("/", url));
      const html = new HTMLRewriter().on("meta", {
        element(el) {
          const name = el.getAttribute("property") ?? el.getAttribute("name") ?? "";
          if (Object.hasOwn(tags, name)) el.setAttribute("content", tags[name]!.replaceAll("&", "&amp;"));
          // The default artwork's dimensions and MIME type don't describe a recipe photo.
          if (recipe.image_key && ["og:image:type", "og:image:width", "og:image:height"].includes(name)) el.remove();
        },
      }).transform(shell);
      html.headers.delete("ETag");
      html.headers.set("Cache-Control", "no-store");
      return html;
    }
  } catch (error) {
    // Preview failures must not prevent the SPA from loading.
    console.error("Recipe preview unavailable", error);
    if (isPhoto) return missing();
  }
  return env.ASSETS.fetch(new URL("/", url));
}
