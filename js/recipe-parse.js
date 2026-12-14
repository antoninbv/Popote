// Extraction de recettes : données schema.org (JSON-LD) des sites de cuisine,
// texte libre collé, durées et minuteurs. Aucune dépendance au navigateur.
import { fold, cleanText, capitalize, normalizeServingsUnit } from './text.js';
import { parseIngredient } from './ingredients.js';

// ---------------------------------------------------------------------------
// Durées

/** « PT1H30M », 90, « 1 h 30 », « 45 min » → minutes (ou null). */
export function parseDuration(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return v > 0 ? Math.round(v) : null;
  const s = String(v).trim();
  const iso = s.match(/^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i);
  if (iso) {
    const min = +(iso[1] || 0) * 1440 + +(iso[2] || 0) * 60 + +(iso[3] || 0) + +(iso[4] || 0) / 60;
    return min > 0 ? Math.round(min) : null;
  }
  return parseHumanDuration(s);
}

export function parseHumanDuration(s) {
  const t = fold(s);
  let total = 0;
  let rest = t;
  const h = t.match(/(\d+(?:[.,]\d+)?)\s*(?:h|heures?|hours?|hrs?)(?![a-z])/);
  if (h) {
    total += parseFloat(h[1].replace(',', '.')) * 60;
    rest = t.slice(h.index + h[0].length);
    const m = rest.match(/^\s*(\d{1,2})(?!\s*(?:s|sec))/) || rest.match(/(\d+)\s*(?:min(?:utes?|s)?|mn|m)(?![a-z])/);
    if (m) total += +m[1];
  } else {
    const m = t.match(/(\d+)\s*(?:min(?:utes?|s)?|mn|m)(?![a-z])/);
    if (m) total += +m[1];
    else if (/^\d+$/.test(t)) total += +t;
  }
  return total > 0 ? Math.round(total) : null;
}

// ---------------------------------------------------------------------------
// Minuteurs repérés dans le texte des étapes

const TIMER_RE = /(\d+(?:[.,]\d+)?)(?:\s*(?:à|a|-|–|ou)\s*(\d+(?:[.,]\d+)?))?\s*(heures?|h|minutes?|min|mn|secondes?|sec)(?![\p{L}])(?:\s*(\d{1,2})(?![\d\p{L}]))?/giu;

/** Trouve « 10 min », « 1 h 30 », « 20 à 25 minutes »… → [{ index, length, seconds, label }] */
export function findTimers(text) {
  const out = [];
  for (const m of String(text ?? '').matchAll(TIMER_RE)) {
    const n = parseFloat(m[1].replace(',', '.'));
    const unit = m[3].toLowerCase();
    let seconds;
    if (unit.startsWith('h')) seconds = n * 3600 + (m[4] ? +m[4] * 60 : 0);
    else if (unit.startsWith('s')) seconds = n;
    else seconds = n * 60;
    if (!(seconds > 0) || seconds > 48 * 3600) continue;
    out.push({ index: m.index, length: m[0].length, seconds: Math.round(seconds), label: m[0].trim() });
  }
  return out;
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  return h ? `${h}:${mm}:${String(sec).padStart(2, '0')}` : `${mm}:${String(sec).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// schema.org/Recipe (JSON-LD ou microdonnées)

export function findSchemaRecipe(node, depth = 0) {
  if (!node || depth > 10) return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const r = findSchemaRecipe(n, depth + 1);
      if (r) return r;
    }
    return null;
  }
  if (typeof node !== 'object') return null;
  const types = [].concat(node['@type'] ?? []);
  if (types.some((t) => typeof t === 'string' && /(^|[/:#])Recipe$/i.test(t))) return node;
  for (const k of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item', 'about']) {
    if (node[k] && typeof node[k] === 'object') {
      const r = findSchemaRecipe(node[k], depth + 1);
      if (r) return r;
    }
  }
  return null;
}

function firstImage(img) {
  if (!img) return null;
  if (typeof img === 'string') return img.trim() || null;
  if (Array.isArray(img)) {
    for (const i of img) {
      const u = firstImage(i);
      if (u) return u;
    }
    return null;
  }
  return firstImage(img.url || img.contentUrl || null);
}

function asList(v) {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

function stripStepNumber(s) {
  return s.replace(/^(?:[ée]tape|step)\s*\d+\s*[:.)-]?\s*/i, '').replace(/^\d{1,2}\s*[.)-]\s+/, '').trim();
}

function splitStepText(s) {
  const t = cleanText(s, true);
  let parts = t.split('\n');
  if (parts.length === 1 && t.length > 200 && /\s\d{1,2}[.)]\s/.test(t)) {
    parts = t.split(/\s(?=\d{1,2}[.)]\s)/);
  }
  return parts.map(stripStepNumber).filter((p) => p && !/^(?:[ée]tape|step)\s*\d*$/i.test(p));
}

function mapInstructions(ins) {
  const out = [];
  const walk = (x) => {
    if (!x) return;
    if (typeof x === 'string') {
      out.push(...splitStepText(x));
      return;
    }
    if (Array.isArray(x)) {
      x.forEach(walk);
      return;
    }
    if (typeof x !== 'object') return;
    const type = asList(x['@type']).join(' ');
    if (/HowToSection|ItemList/i.test(type) || (x.itemListElement && !x.text)) {
      if (x.name) out.push(`# ${cleanText(x.name)}`);
      walk(x.itemListElement);
      return;
    }
    const txt = x.text || x.name || x.description;
    if (txt) out.push(...splitStepText(txt));
  };
  walk(ins);
  return out;
}

function mapYield(y) {
  const arr = asList(y).map((v) => cleanText(v));
  for (const v of arr) {
    const m = v.match(/\d+/);
    if (m) {
      const unit = v.replace(/^.*?\d+\s*/, '').replace(/^(?:x|×)\s*/i, '').trim();
      return { servings: +m[0], servingsUnit: unit && unit.length < 25 ? normalizeServingsUnit(unit) : '' };
    }
  }
  return { servings: null, servingsUnit: '' };
}

function mapTags(o) {
  const raw = [...asList(o.recipeCategory), ...asList(o.recipeCuisine), ...asList(o.keywords)]
    .flatMap((k) => String(k).split(','));
  const seen = new Set();
  const tags = [];
  for (const t of raw) {
    const c = capitalize(cleanText(t));
    const k = fold(c);
    if (!c || c.length > 30 || seen.has(k)) continue;
    seen.add(k);
    tags.push(c);
    if (tags.length >= 6) break;
  }
  return tags;
}

/** Convertit un objet schema.org/Recipe en brouillon de recette Popote. */
export function recipeFromSchema(o, sourceUrl = '') {
  const prep = parseDuration(o.prepTime);
  const cook = parseDuration(o.cookTime);
  const total = parseDuration(o.totalTime);
  const ingredients = asList(o.recipeIngredient ?? o.ingredients)
    .flatMap((i) => (typeof i === 'string' ? i.split('\n') : [i?.name || i?.text || '']))
    .map((i) => cleanText(i))
    .filter(Boolean);
  return {
    title: cleanText(o.name || o.headline || ''),
    description: cleanText(o.description || ''),
    imageUrl: firstImage(o.image),
    ...mapYield(o.recipeYield ?? o.yield),
    prepTime: prep,
    cookTime: cook,
    totalTime: total && total !== (prep || 0) + (cook || 0) ? total : null,
    ingredients,
    steps: mapInstructions(o.recipeInstructions),
    tags: mapTags(o),
    source: sourceUrl || (typeof o.url === 'string' ? o.url : ''),
  };
}

// ---------------------------------------------------------------------------
// Texte libre (copié depuis un livre, un message, une note…)

const ING_HEADER = /^(ingredients?|ce qu.il (?:vous )?faut|liste des ingredients|il vous faut)(?: pour .*)?$/;
const STEP_HEADER = /^(preparation|instructions?|etapes?|deroulement|methode|method|directions|steps|recette|la recette|realisation)(?: de la recette)?$/;

function looksLikeIngredient(line) {
  if (/^[-–•*·▪◦]/.test(line)) return line.length < 90;
  const p = parseIngredient(line);
  return p.qty != null && line.length < 70 && !/[.!?]$/.test(line);
}

/** Transforme un texte collé en brouillon de recette. */
export function recipeFromText(text) {
  const lines = String(text ?? '').replace(/\r/g, '').split('\n').map((l) => l.trim());
  const head = [];
  const ing = [];
  const steps = [];
  let mode = 'head';
  let sawHeader = false;
  const meta = { servings: null, servingsUnit: '', prepTime: null, cookTime: null, totalTime: null };

  for (const line of lines) {
    if (!line) continue;
    const n = fold(line).replace(/[\s:.]+$/, '').replace(/^[#*\s]+/, '');
    if (!/\d/.test(n) && ING_HEADER.test(n)) {
      mode = 'ing';
      sawHeader = true;
      continue;
    }
    if (!/\d/.test(n) && STEP_HEADER.test(n)) {
      mode = 'steps';
      sawHeader = true;
      continue;
    }
    if (mode !== 'steps' && readMeta(line, meta)) continue;
    if (mode === 'head') head.push(line);
    else if (mode === 'ing') ing.push(line.replace(/^[-–•*·▪◦]\s*/, ''));
    else steps.push(line);
  }

  const title = head.shift() || '';
  let description = head;
  if (!sawHeader) {
    description = [];
    for (const l of head) {
      if (looksLikeIngredient(l)) ing.push(l.replace(/^[-–•*·▪◦]\s*/, ''));
      else if (ing.length || l.length > 80) steps.push(l);
      else description.push(l);
    }
  }

  return {
    title: title.replace(/^#+\s*/, ''),
    description: description.join(' '),
    imageUrl: null,
    ...meta,
    ingredients: ing,
    steps: steps.map(stripStepNumber).filter((s) => s && !/^(?:[ée]tape|step)\s*\d*$/i.test(s)),
    tags: [],
    source: '',
  };
}

function readMeta(line, meta) {
  const t = fold(line);
  if (line.length > 80) return false;
  let hit = false;
  const serv = t.match(/(?:pour|portions?|parts?|servings?|serves|nombre de personnes)\s*:?\s*(\d+)\s*([a-z]*)/) ||
    t.match(/^(\d+)\s*(personnes?|parts?|portions?|pers\.?)$/);
  if (serv) {
    meta.servings = +serv[1];
    const u = serv[2] && !/^pour$/.test(serv[2]) ? serv[2] : '';
    meta.servingsUnit = normalizeServingsUnit(u.startsWith('pers') ? 'personnes' : u);
    hit = true;
  }
  const prep = t.match(/(?:preparation|prep)\s*:?\s*(.+)$/);
  if (prep && /\d/.test(prep[1])) {
    meta.prepTime = parseHumanDuration(prep[1].split(/[|/,]/)[0]);
    hit = true;
  }
  const cook = t.match(/cuisson\s*:?\s*(.+)$/);
  if (cook && /\d/.test(cook[1])) {
    meta.cookTime = parseHumanDuration(cook[1].split(/[|/,]/)[0]);
    hit = true;
  }
  const total = t.match(/(?:temps total|total)\s*:?\s*(.+)$/);
  if (total && /\d/.test(total[1])) {
    meta.totalTime = parseHumanDuration(total[1]);
    hit = true;
  }
  return hit;
}

/** Repère la première URL dans un texte partagé (« Regarde ça https://… »). */
export function extractUrl(text) {
  const m = String(text ?? '').match(/https?:\/\/[^\s<>"']+/i);
  return m ? m[0].replace(/[),.;!?]+$/, '') : null;
}
