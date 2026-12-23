// Run with Node 22.18+ after applying 0002 to an existing database.
import { execFileSync } from "node:child_process";
import { recipeSlug } from "../shared/recipeLinks.ts";

const target = process.argv[2];
if (!["--local", "--remote"].includes(target)) throw new Error("Specify --local or --remote");
function query(sql) {
  const output = execFileSync("node_modules/.bin/wrangler", [
    "d1", "execute", "DB", target, "--json", "--command", sql,
  ], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  const results = JSON.parse(output);
  if (!results.every(r => r.success)) throw new Error("D1 query failed");
  return results[0].results;
}

const rows = query("SELECT rowid AS n, title, slug FROM recipes ORDER BY created_at, rowid");
const used = new Set(rows.map(row => row.slug));
const updates = [];
for (const { n, title, slug } of rows) {
  if (slug) continue;
  const base = recipeSlug(title);
  let value = base;
  for (let i = 2; used.has(value); i++) value = base + "-" + i;
  used.add(value);
  if (!Number.isSafeInteger(n)) throw new Error("Invalid row");
  updates.push(`UPDATE recipes SET slug='${value.replaceAll("'", "''")}' WHERE rowid=${n} AND slug IS NULL;`);
}
for (let i = 0; i < updates.length; i += 50) query(updates.slice(i, i + 50).join("\n"));
const [counts] = query("SELECT COUNT(*) AS total, COUNT(DISTINCT slug) AS unique_slugs FROM recipes");
console.log({ updated: updates.length, ...counts });
if (counts.total !== counts.unique_slugs) throw new Error("Incomplete slug backfill");
