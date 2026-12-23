import { formatIngredient, formatMinutes } from "../shared/ingredients";
import type { Env } from "./env";
import { getRecipe } from "./store";
import { escapeHtml as esc, HttpError } from "./util";
import { previewTags } from "./preview";

export async function manageShare(env: Env, id: string, method: string) {
  if (method === "POST") {
    await env.DB.prepare("UPDATE recipes SET share_key = COALESCE(share_key, ?) WHERE id = ?")
      .bind(crypto.randomUUID(), id).run();
  } else if (method === "DELETE") {
    await env.DB.prepare("UPDATE recipes SET share_key = NULL WHERE id = ?").bind(id).run();
  }
  const row = await env.DB.prepare("SELECT slug, share_key FROM recipes WHERE id = ?")
    .bind(id).first<{ slug: string; share_key: string | null }>();
  if (!row) throw new HttpError(404, "Recipe not found");
  return { path: row.share_key ? `/share/${encodeURIComponent(row.slug)}?key=${row.share_key}` : null };
}

// Render only the public fields. The household app and its offline cache never run here.
export async function sharedRecipe(request: Request, env: Env) {
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" };
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers });
  const url = new URL(request.url);
  const missing = () => new Response("This recipe link is unavailable or has been revoked.", { status: 404, headers });
  const key = url.searchParams.get("key");
  if (!key) return missing();
  let slug: string;
  try { slug = decodeURIComponent(url.pathname.slice("/share/".length)); } catch { return missing(); }
  const row = await env.DB.prepare("SELECT id FROM recipes WHERE slug = ? AND share_key = ?")
    .bind(slug, key).first<{ id: string }>();
  if (!row) return missing();
  const r = await getRecipe(env, row.id);
  const tags = previewTags(url.origin, { slug, title: r.title, image_key: r.imageUrl?.slice(5) ?? null });
  tags["og:url"] = url.origin + url.pathname + "?key=" + key;
  tags["og:description"] = tags["twitter:description"] = "A recipe shared from Recipe Box.";
  const section = (name?: string | null) => name ? `<h3 class="subsection">${esc(name)}</h3>` : "";
  const ingredients = r.ingredients.map((item, i) =>
    (item.section !== r.ingredients[i-1]?.section ? section(item.section) : "") +
    `<label><input type="checkbox"><span>${esc(formatIngredient(item))}</span></label>`).join("");
  const steps = r.steps.map((step, i) =>
    (step.section !== r.steps[i-1]?.section ? section(step.section) : "") +
    `<ol class="steps" start="${i+1}"><li><p>${esc(step.text)}</p></li></ol>`).join("");
  const stats = [["Serves", r.servings ?? r.yieldText], ["Prep", r.prepMinutes && formatMinutes(r.prepMinutes)],
    ["Cook", r.cookMinutes && formatMinutes(r.cookMinutes)], ["Total", r.totalMinutes && formatMinutes(r.totalMinutes)]]
    .map(([label, value]) => value ? `<div><dt>${label}</dt><dd>${esc(String(value))}</dd></div>` : "").join("");
  const markup = `<main class="main" style="max-width:1100px;overflow-wrap:anywhere">
    <div class="recipe-top"><strong>Recipe Box</strong><span class="muted">Shared recipe</span></div>
    <header class="hero" ${r.imageUrl ? "" : 'style="display:block"'}>
    ${r.imageUrl ? `<div class="photo"><img alt="" src="${esc(tags["og:image"]!)}"></div>` : ""}
    <div><h1>${esc(r.title)}</h1>${r.description ? `<p class="desc">${esc(r.description)}</p>` : ""}
    <dl class="stats">${stats}</dl></div></header>
    <div class="recipe-body"><section><h2 class="section-title">Ingredients</h2><div class="ing-list">${ingredients}</div></section>
    <section class="steps-section"><h2 class="section-title">Steps</h2>${steps}</section></div></main>`;
  const shell = await env.ASSETS.fetch(new URL("/", url));
  const html = new HTMLRewriter()
    .on("script, link[rel=manifest]", { element(el) { el.remove(); } })
    .on("title", { element(el) { el.setInnerContent(r.title + " · Recipe Box"); } })
    .on("#root", { element(el) { el.setInnerContent(markup, { html: true }); } })
    .on("meta", { element(el) {
      const name = el.getAttribute("property") ?? el.getAttribute("name") ?? "";
      if (Object.hasOwn(tags, name)) el.setAttribute("content", tags[name]!.replaceAll("&", "&amp;"));
      if (r.imageUrl && ["og:image:type", "og:image:width", "og:image:height"].includes(name)) el.remove();
    } }).transform(shell);
  html.headers.delete("ETag");
  for (const [name, value] of Object.entries(headers)) html.headers.set(name, value);
  html.headers.set("Content-Security-Policy", "script-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  return html;
}
