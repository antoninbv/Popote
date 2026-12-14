// Import d'une recette depuis une page web, et traitement des photos.
//
// Un navigateur ne peut pas lire directement une page d'un autre site (règle CORS) :
// la page est donc récupérée via un « proxy CORS », configurable dans les Réglages.
import { findSchemaRecipe, recipeFromSchema } from './recipe-parse.js';
import { cleanText } from './text.js';
import { getSettings } from './store.js';

async function fetchWithTimeout(url, ms, opts = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal, credentials: 'omit' });
  } finally {
    clearTimeout(t);
  }
}

function proxied(template, url) {
  return template.includes('{url}') ? template.replace('{url}', encodeURIComponent(url)) : template + encodeURIComponent(url);
}

/** Essaie l'accès direct, puis chaque proxy configuré, dans l'ordre. */
async function fetchThroughProxies(url, kind) {
  const proxies = (getSettings().proxies || []).filter(Boolean);
  const attempts = [url, ...proxies.map((p) => proxied(p, url))];
  let lastError = null;
  for (const [i, target] of attempts.entries()) {
    try {
      const res = await fetchWithTimeout(target, i === 0 ? 6000 : 20000);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (kind === 'blob') {
        const blob = await res.blob();
        if (!blob.type.startsWith('image/') && blob.size < 2000) throw new Error('Pas une image');
        return blob;
      }
      const text = await res.text();
      if (text.length < 300) throw new Error('Page vide');
      return text;
    } catch (e) {
      lastError = e;
    }
  }
  throw new Error(`Impossible de récupérer la page (${lastError?.message || 'erreur réseau'}).`);
}

function absolute(u, base) {
  if (!u) return null;
  try {
    return new URL(u, base).href;
  } catch {
    return null;
  }
}

function meta(doc, ...names) {
  for (const n of names) {
    const el = doc.querySelector(`meta[property="${n}"], meta[name="${n}"]`);
    if (el?.content) return el.content;
  }
  return '';
}

function parseJsonLoose(text) {
  try {
    return JSON.parse(text);
  } catch {
    try {
      return JSON.parse(text.replace(/[\u0000-\u001F]+/g, ' '));
    } catch {
      return null;
    }
  }
}

/** Lit les microdonnées itemprop d'un bloc schema.org/Recipe. */
function microdataRecipe(root) {
  const props = {};
  const add = (k, v) => {
    if (v == null || v === '') return;
    (props[k] ||= []).push(v);
  };
  for (const el of root.querySelectorAll('[itemprop]')) {
    const name = el.getAttribute('itemprop');
    let v;
    if (el.tagName === 'META') v = el.content;
    else if (el.tagName === 'IMG') v = el.currentSrc || el.getAttribute('src');
    else if (el.tagName === 'LINK' || el.tagName === 'A') v = el.getAttribute('href');
    else if (el.tagName === 'TIME') v = el.getAttribute('datetime') || el.textContent;
    else if (name === 'recipeInstructions' && el.querySelectorAll('li').length) {
      v = [...el.querySelectorAll('li')].map((li) => li.textContent);
    } else v = el.getAttribute('content') || el.innerText || el.textContent;
    add(name, v);
  }
  const one = (k) => props[k]?.[0];
  return {
    '@type': 'Recipe',
    name: one('name'),
    description: one('description'),
    image: one('image'),
    recipeYield: one('recipeYield'),
    prepTime: one('prepTime'),
    cookTime: one('cookTime'),
    totalTime: one('totalTime'),
    recipeIngredient: [...(props.recipeIngredient || []), ...(props.ingredients || [])],
    recipeInstructions: (props.recipeInstructions || []).flat(),
    recipeCategory: props.recipeCategory,
    recipeCuisine: props.recipeCuisine,
    keywords: one('keywords'),
  };
}

/** Extrait une recette d'un document HTML déjà analysé. */
export function extractRecipeFromDocument(doc, url) {
  let r = null;
  for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
    const node = findSchemaRecipe(parseJsonLoose(s.textContent.trim()));
    if (node) {
      r = recipeFromSchema(node, url);
      break;
    }
  }
  if (!r) {
    const md = doc.querySelector('[itemtype*="schema.org/Recipe" i]');
    if (md) r = recipeFromSchema(microdataRecipe(md), url);
  }
  if (!r || (!r.ingredients.length && !r.steps.length)) {
    const title = cleanText(meta(doc, 'og:title', 'twitter:title') || doc.title || '');
    if (!title && !r) return null;
    r = {
      ...(r || {}),
      title: r?.title || title,
      description: r?.description || cleanText(meta(doc, 'og:description', 'description')),
      imageUrl: r?.imageUrl || meta(doc, 'og:image', 'twitter:image'),
      ingredients: r?.ingredients || [],
      steps: r?.steps || [],
      tags: r?.tags || [],
      source: url,
      partial: true,
    };
  }
  if (!r.imageUrl) r.imageUrl = meta(doc, 'og:image', 'twitter:image') || null;
  r.imageUrl = absolute(r.imageUrl, url);
  r.source = url;
  return r;
}

export async function importFromUrl(url) {
  const html = await fetchThroughProxies(url, 'text');
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const draft = extractRecipeFromDocument(doc, url);
  if (!draft) throw new Error('Aucune recette trouvée sur cette page.');
  if (draft.imageUrl) {
    try {
      const blob = await fetchThroughProxies(draft.imageUrl, 'blob');
      draft.imageData = await makeImageSet(blob);
    } catch {
      // On garde l'adresse de l'image : elle s'affichera quand le téléphone est connecté.
    }
  }
  return draft;
}

// ---------------------------------------------------------------------------
// Photos : redimensionnées et compressées pour ne pas remplir le téléphone.

async function decode(blob) {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(blob, { imageOrientation: 'from-image' });
    } catch {
      /* repli ci-dessous */
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function resize(source, max, quality) {
  const w0 = source.width;
  const h0 = source.height;
  const s = Math.min(1, max / Math.max(w0, h0));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w0 * s));
  c.height = Math.max(1, Math.round(h0 * s));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(source, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality);
}

/** Fichier/Blob → { full, thumb } en data-URL JPEG. */
export async function makeImageSet(blob) {
  const img = await decode(blob);
  return { full: resize(img, 1400, 0.82), thumb: resize(img, 480, 0.74) };
}
