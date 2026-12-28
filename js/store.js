// Données de l'appli : recettes (en mémoire + IndexedDB), réglages, courses, planning, sauvegardes.
import { db, STORES } from './db.js';
import { uid } from './ui.js';
import { capitalize, searchKey } from './text.js';
import { allProducts, findProduct } from './pantry.js';
import {
  parseIngredient, ingredientKey, mergeQuantities, aisleFor, isSection, isNote, AISLES, UNITS,
} from './ingredients.js';
import { findSchemaRecipe, recipeFromSchema } from './recipe-parse.js';

// ---------------------------------------------------------------------------
// Réglages

export const DEFAULT_PROXIES = [
  'https://api.allorigins.win/raw?url={url}',
  'https://api.codetabs.com/v1/proxy?quest={url}',
  'https://corsproxy.io/?url={url}',
];

const DEFAULT_SETTINGS = {
  theme: 'auto',
  // Ajouts perso à la liste par défaut des produits toujours en stock (js/pantry.js).
  staples: '',
  // Mots-clés proposés, même s'ils ne sont encore utilisés par aucune recette (modifiable dans Réglages → Mots-clés).
  tagList: ['Entrée', 'Plat', 'Dessert', 'Apéritif', 'Soupe', 'Végétarien', 'Rapide', 'Facile', 'Batch cooking'],
  proxies: DEFAULT_PROXIES,
  aisleMap: {},
  // Magasins où faire certaines courses (liste modifiable dans les Réglages).
  stores: ['Marché', 'Grand Frais', 'Intermarché'],
  storeMap: {},
  // Produits ajoutés par l'utilisateur au catalogue (js/pantry.js), proposés dans la liste de courses.
  products: [],
  lastBackup: null,
  defaultServings: 4,
};

let settings = { ...DEFAULT_SETTINGS };
let recipes = new Map();

export async function loadAll() {
  const [saved, list] = await Promise.all([db.get('kv', 'settings'), db.all('recipes')]);
  settings = { ...DEFAULT_SETTINGS, ...(saved || {}) };
  // L'ancienne valeur par défaut est désormais comprise dans la liste par défaut.
  if (/^\s*eau\s*,\s*sel\s*,\s*poivre\s*$/i.test(settings.staples || '')) settings.staples = '';
  recipes = new Map(list.map((r) => [r.id, normalizeRecipe(r)]));
}

export function getSettings() {
  return settings;
}

export async function saveSettings(patch) {
  settings = { ...settings, ...patch };
  await db.put('kv', settings, 'settings');
  if ('theme' in patch) applyTheme(settings.theme);
  return settings;
}

export function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
  else delete root.dataset.theme;
  try {
    localStorage.setItem('popote-theme', JSON.stringify(theme));
  } catch {
    /* navigation privée */
  }
  const dark = theme === 'dark' || (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#161210' : '#FAF6F1');
}

// ---------------------------------------------------------------------------
// Recettes

export function normalizeRecipe(r) {
  return {
    id: r.id || uid(),
    title: r.title || 'Sans titre',
    description: r.description || '',
    servings: r.servings ?? null,
    servingsUnit: r.servingsUnit || '',
    prepTime: r.prepTime ?? null,
    cookTime: r.cookTime ?? null,
    restTime: r.restTime ?? null,
    totalTime: r.totalTime ?? null,
    ingredients: Array.isArray(r.ingredients) ? r.ingredients : [],
    steps: Array.isArray(r.steps) ? r.steps : [],
    tags: Array.isArray(r.tags) ? r.tags : [],
    notes: r.notes || '',
    source: r.source || '',
    imageUrl: r.imageUrl || null,
    thumb: r.thumb || null,
    rating: r.rating || 0,
    favorite: !!r.favorite,
    cookedCount: r.cookedCount || 0,
    lastCooked: r.lastCooked || null,
    createdAt: r.createdAt || Date.now(),
    updatedAt: r.updatedAt || Date.now(),
  };
}

export function allRecipes() {
  return [...recipes.values()];
}

export function getRecipe(id) {
  return recipes.get(id) || null;
}

export function totalTime(r) {
  if (r.totalTime) return r.totalTime;
  const t = (r.prepTime || 0) + (r.cookTime || 0) + (r.restTime || 0);
  return t || null;
}

export function allTags() {
  const counts = new Map();
  for (const r of recipes.values()) {
    for (const t of r.tags) counts.set(t, (counts.get(t) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')).map(([t]) => t);
}

/** Tous les mots-clés : ceux de la liste + ceux utilisés dans les recettes, avec leur nombre d'utilisations. */
export function knownTags() {
  const byKey = new Map();
  for (const t of settings.tagList || []) byKey.set(searchKey(t), { name: t, count: 0 });
  for (const r of recipes.values()) {
    for (const t of r.tags) {
      const k = searchKey(t);
      if (!byKey.has(k)) byKey.set(k, { name: t, count: 0 });
      byKey.get(k).count += 1;
    }
  }
  return [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
}

export async function addTagToList(name) {
  const t = capitalize(name.trim());
  if (!t) return null;
  if (!(settings.tagList || []).some((x) => searchKey(x) === searchKey(t))) {
    await saveSettings({ tagList: [...(settings.tagList || []), t] });
  }
  return t;
}

/**
 * Renomme un mot-clé partout (liste + recettes). Si le nouveau nom existe déjà, les deux sont fusionnés.
 * Retourne le nombre de recettes modifiées.
 */
export async function renameTag(oldName, newName) {
  const from = searchKey(oldName);
  const to = capitalize(newName.trim());
  if (!to) return 0;
  const existing = knownTags().find((t) => searchKey(t.name) === searchKey(to) && searchKey(t.name) !== from);
  const finalName = existing ? existing.name : to;
  const list = (settings.tagList || []).filter((t) => searchKey(t) !== from && searchKey(t) !== searchKey(finalName));
  await saveSettings({ tagList: [...list, finalName] });
  let n = 0;
  for (const r of [...recipes.values()]) {
    if (!r.tags.some((t) => searchKey(t) === from)) continue;
    const tags = [];
    for (const t of r.tags.map((x) => (searchKey(x) === from ? finalName : x))) {
      if (!tags.some((x) => searchKey(x) === searchKey(t))) tags.push(t);
    }
    await saveRecipe({ ...r, tags });
    n += 1;
  }
  return n;
}

/** Supprime un mot-clé de la liste et de toutes les recettes. Retourne le nombre de recettes modifiées. */
export async function deleteTag(name) {
  const k = searchKey(name);
  await saveSettings({ tagList: (settings.tagList || []).filter((t) => searchKey(t) !== k) });
  let n = 0;
  for (const r of [...recipes.values()]) {
    if (!r.tags.some((t) => searchKey(t) === k)) continue;
    await saveRecipe({ ...r, tags: r.tags.filter((t) => searchKey(t) !== k) });
    n += 1;
  }
  return n;
}

export async function saveRecipe(r) {
  const rec = normalizeRecipe({ ...r, updatedAt: Date.now() });
  await db.put('recipes', rec);
  recipes.set(rec.id, rec);
  return rec;
}

export async function deleteRecipe(id) {
  await db.del('recipes', id);
  await db.del('images', id);
  recipes.delete(id);
  // Les repas planifiés deviennent des notes libres plutôt que de disparaître.
  const plan = await db.all('plan');
  const touched = plan.filter((p) => p.recipeId === id);
  for (const p of touched) p.recipeId = null;
  if (touched.length) await db.putMany('plan', touched);
}

export async function getImage(id) {
  return (await db.get('images', id))?.data || null;
}

export async function setImage(id, data) {
  if (data) await db.put('images', { id, data });
  else await db.del('images', id);
}

export async function markCooked(id) {
  const r = getRecipe(id);
  if (!r) return null;
  return saveRecipe({ ...r, cookedCount: (r.cookedCount || 0) + 1, lastCooked: Date.now() });
}

// Brouillon transmis d'un import vers l'écran d'édition.
let draft = null;
export function setDraft(d) {
  draft = d;
}
export function takeDraft() {
  const d = draft;
  draft = null;
  return d;
}

// ---------------------------------------------------------------------------
// Liste de courses

export async function listShopping() {
  const items = await db.all('shopping');
  return items.sort((a, b) => a.createdAt - b.createdAt);
}

export function guessAisle(name) {
  const learned = settings.aisleMap?.[ingredientKey(name)];
  return learned && AISLES.includes(learned) ? learned : aisleFor(name);
}

/** lines : [{ text, source }] — fusionne avec les articles déjà présents quand c'est possible. */
export async function addToShopping(lines) {
  const items = await listShopping();
  const changed = new Set();
  const touched = new Set();
  let added = 0;
  let merged = 0;
  for (const { text, source } of lines) {
    if (!text || isSection(text) || isNote(text)) continue;
    const p = parseIngredient(text);
    const name = (p.name || p.raw).trim();
    if (!name) continue;
    const key = ingredientKey(name);
    // On n'achète pas « 2⅓ gousses » : les pièces et contenants sont arrondis au-dessus.
    let qty = p.qtyMax ?? p.qty;
    if (qty != null && qty > 1 && (!p.unit || UNITS[p.unit]?.word)) qty = Math.ceil(qty - 0.05);
    const existing = items.find((i) => !i.checked && i.key === key);
    if (existing) {
      const m = mergeQuantities(existing, { qty, unit: p.unit });
      if (m || qty == null || existing.qty == null) {
        if (m) Object.assign(existing, m);
        else if (existing.qty == null) Object.assign(existing, { qty, unit: p.unit });
        if (source && !existing.sources.includes(source)) existing.sources.push(source);
        if (p.comment && !(existing.note || '').includes(p.comment)) {
          existing.note = existing.note ? `${existing.note} · ${p.comment}` : p.comment;
        }
        changed.add(existing);
        touched.add(existing);
        merged += 1;
        continue;
      }
    }
    const item = {
      id: uid(),
      key,
      name: capitalize(name),
      qty,
      unit: p.unit,
      aisle: guessAisle(name),
      store: guessStore(name),
      note: p.comment || '',
      checked: false,
      sources: source ? [source] : [],
      createdAt: Date.now() + added,
    };
    items.push(item);
    changed.add(item);
    touched.add(item);
    added += 1;
  }
  await db.putMany('shopping', [...changed]);
  return { added, merged, items: [...touched] };
}

export async function updateShoppingItem(item) {
  await db.put('shopping', item);
}

export async function deleteShoppingItems(ids) {
  await db.delMany('shopping', ids);
}

/** Magasin habituel pour cet ingrédient (appris quand on en choisit un), sinon aucun. */
export function guessStore(name) {
  const s = settings.storeMap?.[ingredientKey(name)];
  return s && (settings.stores || []).includes(s) ? s : null;
}

export async function rememberStore(name, store) {
  const map = { ...(settings.storeMap || {}) };
  const k = ingredientKey(name);
  if (store) map[k] = store;
  else delete map[k];
  await saveSettings({ storeMap: map });
}

/** Produits proposés à la saisie : ceux de l'utilisateur d'abord, puis le catalogue. */
export function knownProducts() {
  const custom = settings.products || [];
  return [...custom, ...allProducts().filter((p) => !custom.some((c) => searchKey(c) === searchKey(p)))];
}

/** Ajoute un produit à la liste générale s'il n'y est pas déjà. Retourne vrai s'il est nouveau. */
export async function rememberProduct(name) {
  const n = capitalize(name.trim());
  if (!ingredientKey(n) || findProduct(n, knownProducts())) return false;
  await saveSettings({ products: [n, ...(settings.products || [])] });
  return true;
}

/** Retire un produit de la liste générale, avec le magasin et le rayon retenus. */
export async function forgetProduct(name) {
  const k = ingredientKey(name);
  const storeMap = { ...(settings.storeMap || {}) };
  const aisleMap = { ...(settings.aisleMap || {}) };
  delete storeMap[k];
  delete aisleMap[k];
  await saveSettings({ products: (settings.products || []).filter((p) => p !== name), storeMap, aisleMap });
}

export async function addStore(name) {
  const n = capitalize(name.trim());
  if (!n) return null;
  const same = (settings.stores || []).find((s) => searchKey(s) === searchKey(n));
  if (same) return same;
  await saveSettings({ stores: [...(settings.stores || []), n] });
  return n;
}

/** Fusion d'une sauvegarde : reprend les produits et magasins appris ailleurs, sans écraser les choix de cet appareil. */
async function mergeLearned(from) {
  const storeMap = { ...(from.storeMap || {}), ...(settings.storeMap || {}) };
  const used = new Set(Object.values(storeMap));
  const stores = [...(settings.stores || [])];
  for (const s of from.stores || []) if (used.has(s) && !stores.includes(s)) stores.push(s);
  await saveSettings({ storeMap, stores, aisleMap: { ...(from.aisleMap || {}), ...(settings.aisleMap || {}) } });
  for (const p of [...(from.products || [])].reverse()) await rememberProduct(p);
}

export async function rememberAisle(name, aisle) {
  const map = { ...(settings.aisleMap || {}), [ingredientKey(name)]: aisle };
  await saveSettings({ aisleMap: map });
}

// ---------------------------------------------------------------------------
// Planning des repas : { id, date: 'AAAA-MM-JJ', slot, recipeId, text, servings }

export async function listPlan() {
  return db.all('plan');
}

export async function savePlanEntry(e) {
  const entry = { id: e.id || uid(), createdAt: e.createdAt || Date.now(), ...e };
  await db.put('plan', entry);
  return entry;
}

export async function deletePlanEntry(id) {
  await db.del('plan', id);
}

// ---------------------------------------------------------------------------
// Sauvegarde / restauration

export async function exportData() {
  const [recipesList, images, shopping, plan] = await Promise.all(['recipes', 'images', 'shopping', 'plan'].map((s) => db.all(s)));
  return {
    app: 'popote',
    format: 1,
    exportedAt: new Date().toISOString(),
    recipes: recipesList,
    images,
    shopping,
    plan,
    settings,
  };
}

/**
 * Restaure une sauvegarde Popote, ou importe un fichier JSON de recettes au format schema.org.
 * mode 'merge' : garde la version la plus récente de chaque recette. 'replace' : efface tout avant.
 */
export async function importData(data, mode = 'merge') {
  if (data && data.app === 'popote' && Array.isArray(data.recipes)) {
    if (mode === 'replace') {
      for (const s of STORES) if (s !== 'kv') await db.clear(s);
    }
    const existing = new Map((await db.all('recipes')).map((r) => [r.id, r]));
    const keep = data.recipes
      .map(normalizeRecipe)
      .filter((r) => !existing.has(r.id) || (existing.get(r.id).updatedAt || 0) <= (r.updatedAt || 0));
    const keepIds = new Set(keep.map((r) => r.id));
    await db.putMany('recipes', keep);
    await db.putMany('images', (data.images || []).filter((i) => i && keepIds.has(i.id)));
    await db.putMany('shopping', (data.shopping || []).filter((i) => i && i.id));
    await db.putMany('plan', (data.plan || []).filter((i) => i && i.id));
    if (mode === 'replace' && data.settings) await saveSettings({ ...data.settings });
    else if (data.settings) await mergeLearned(data.settings);
    await loadAll();
    return { recipes: keep.length };
  }

  // Fichier JSON-LD / schema.org (une recette ou une liste)
  const list = Array.isArray(data) ? data : [data];
  const found = list.map((d) => findSchemaRecipe(d)).filter(Boolean);
  if (!found.length) throw new Error("Ce fichier n'est pas une sauvegarde Popote ni un fichier de recettes reconnu.");
  const recs = found.map((o) => normalizeRecipe({ ...recipeFromSchema(o), id: uid() }));
  await db.putMany('recipes', recs);
  await loadAll();
  return { recipes: recs.length };
}

export async function wipeAll() {
  for (const s of STORES) await db.clear(s);
  settings = { ...DEFAULT_SETTINGS };
  recipes = new Map();
}

export async function storageInfo() {
  const out = { persisted: null, usage: null, quota: null };
  try {
    out.persisted = await navigator.storage?.persisted?.();
    const e = await navigator.storage?.estimate?.();
    if (e) Object.assign(out, { usage: e.usage, quota: e.quota });
  } catch {
    /* non disponible */
  }
  return out;
}

/** Demande au navigateur de ne pas effacer les données en cas de manque de place. */
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) return await navigator.storage.persist();
    return true;
  } catch {
    return false;
  }
}
