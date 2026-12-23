import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const admin = read("../js/admin.js");
const main = read("../js/main.js");
const migration = read("../supabase/migration_security_hardening.sql");
const config = read("../js/supabase.js");

test("aucune clé serveur n'est intégrée au client navigateur", () => {
  assert.doesNotMatch(config, /service_role\s*[:=]\s*["']/i);
  assert.match(config, /sb_publishable_/);
});

test("les téléchargements sont signés et le bucket est privé", () => {
  assert.match(main, /createSignedUrl\(project\.file_path,\s*300/);
  assert.match(migration, /set public = false/i);
  assert.match(migration, /project\.published = true/i);
});

test("les fichiers ont une liste de formats, une taille maximale et pas d'upsert", () => {
  assert.match(admin, /const DOWNLOAD_TYPES/);
  assert.match(admin, /MAX_FILE_SIZE = 50 \* 1024 \* 1024/);
  assert.match(admin, /upsert:\s*false/);
});

test("les écritures Storage sont réservées à l'administrateur", () => {
  assert.match(migration, /SENIX admins upload project files/);
  assert.match(migration, /SENIX admins update project files/);
  assert.match(migration, /SENIX admins delete project files/);
  assert.match(migration, /private\.is_senix_admin\(\)/);
});

test("la migration ajoute index et mise à jour automatique de updated_at", () => {
  assert.match(migration, /set_projects_updated_at/);
  assert.match(migration, /projects_published_created_at_idx/);
  assert.match(migration, /projects_file_path_idx/);
});


test("le site applique une politique CSP et une politique de referrer", () => {
  const index = read("../index.html");
  const dashboard = read("../admin/dashboard.html");
  assert.match(index, /Content-Security-Policy/);
  assert.match(dashboard, /Content-Security-Policy/);
  assert.match(dashboard, /no-referrer/);
});

test("l'administration propose recherche, filtres, tri et publication rapide", () => {
  const dashboard = read("../admin/dashboard.html");
  assert.match(dashboard, /project-search/);
  assert.match(dashboard, /publication-filter/);
  assert.match(dashboard, /status-filter/);
  assert.match(dashboard, /sort-projects/);
  assert.match(admin, /togglePublication/);
});
