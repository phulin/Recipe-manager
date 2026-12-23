ALTER TABLE recipes ADD COLUMN slug TEXT;
CREATE UNIQUE INDEX idx_recipes_slug ON recipes(slug);
