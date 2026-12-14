import { h, icon, iconButton, debounce, navigate, plural, haptic, refresh } from '../ui.js';
import { allRecipes, allTags, totalTime, getSettings, saveRecipe } from '../store.js';
import { searchKey, formatMinutes } from '../text.js';
import { openAddMenu, openImportSheet } from '../sheets.js';
import { SAMPLE_RECIPES } from '../samples.js';

// Filtres conservés quand on revient sur l'écran.
const state = { q: '', tag: null, fav: false, sort: 'recent' };

const SORTS = [
  ['recent', 'Plus récentes'],
  ['az', 'De A à Z'],
  ['rating', 'Mieux notées'],
  ['cooked', 'Plus cuisinées'],
  ['quick', 'Plus rapides'],
  ['forgotten', 'Pas faites depuis longtemps'],
];

function haystack(r) {
  return searchKey([r.title, r.description, r.tags.join(' '), r.ingredients.join(' '), r.notes].join(' '));
}

function filtered() {
  const tokens = searchKey(state.q).split(' ').filter(Boolean);
  let list = allRecipes().filter((r) => {
    if (state.fav && !r.favorite) return false;
    if (state.tag && !r.tags.includes(state.tag)) return false;
    if (!tokens.length) return true;
    const hs = haystack(r);
    return tokens.every((t) => hs.includes(t));
  });
  const byTitle = (a, b) => a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' });
  const sorters = {
    recent: (a, b) => b.createdAt - a.createdAt,
    az: byTitle,
    rating: (a, b) => b.rating - a.rating || byTitle(a, b),
    cooked: (a, b) => b.cookedCount - a.cookedCount || byTitle(a, b),
    quick: (a, b) => (totalTime(a) ?? 1e9) - (totalTime(b) ?? 1e9) || byTitle(a, b),
    forgotten: (a, b) => (a.lastCooked ?? 0) - (b.lastCooked ?? 0) || byTitle(a, b),
  };
  list = list.sort(sorters[state.sort] || sorters.recent);
  // Quand on cherche, les recettes dont le titre correspond passent devant.
  if (tokens.length) {
    const inTitle = (r) => tokens.every((t) => searchKey(r.title).includes(t));
    list = [...list.filter(inTitle), ...list.filter((r) => !inTitle(r))];
  }
  return list;
}

export function recipeCard(r) {
  const img = r.thumb || r.imageUrl;
  const t = totalTime(r);
  return h('a', { class: 'card', href: `#/recipe/${r.id}` },
    h('div', { class: `ph${img ? '' : ' empty'}`, style: img ? { backgroundImage: `url("${img}")` } : null },
      img ? null : h('span', {}, r.title.trim().charAt(0).toUpperCase()),
      r.favorite ? h('span', { class: 'fav-badge' }, icon('heart')) : null),
    h('div', { class: 'body' },
      h('h3', {}, r.title),
      h('div', { class: 'meta' },
        t ? h('span', {}, icon('clock', 'xs'), formatMinutes(t)) : null,
        r.rating ? h('span', { class: 'stars-mini' }, '★'.repeat(r.rating)) : null)));
}

export async function homeView({ query } = {}) {
  if (query?.get('tag')) {
    state.tag = query.get('tag');
    state.fav = false;
    state.q = '';
  }
  const total = allRecipes().length;
  const el = h('div', { class: 'home' });

  const surprise = () => {
    const list = filtered();
    if (!list.length) return;
    haptic(20);
    navigate(`#/recipe/${list[Math.floor(Math.random() * list.length)].id}`);
  };

  el.append(h('header', { class: 'topbar' },
    h('h1', {}, 'Mes recettes'),
    total ? iconButton('shuffle', 'Une recette au hasard', surprise) : null));

  if (!total) {
    el.append(emptyState());
    el.append(h('button', { class: 'fab', type: 'button', 'aria-label': 'Ajouter une recette', onclick: openAddMenu }, icon('plus')));
    return { el };
  }

  // Rappel de sauvegarde : les données ne vivent que sur ce téléphone.
  const { lastBackup } = getSettings();
  if (total >= 5 && (!lastBackup || Date.now() - lastBackup > 30 * 864e5)) {
    el.append(h('a', { class: 'banner', href: '#/settings' }, icon('download'),
      h('span', {}, lastBackup ? 'Dernière sauvegarde il y a plus d’un mois. ' : 'Pensez à sauvegarder vos recettes. ', h('u', {}, 'Sauvegarder'))));
  }

  const input = h('input', { type: 'search', placeholder: 'Titre, ingrédient, mot-clé…', enterkeyhint: 'search', 'aria-label': 'Rechercher' });
  input.value = state.q;
  const clear = h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Effacer', onclick: () => { input.value = ''; state.q = ''; update(); input.focus(); } }, icon('x'));
  const search = h('label', { class: 'search' }, icon('search'), input, clear);
  input.addEventListener('input', debounce(() => { state.q = input.value; update(); }, 120));

  const chips = h('div', { class: 'chips' });
  const sortSel = h('select', { class: 'sort', 'aria-label': 'Trier' }, SORTS.map(([v, l]) => h('option', { value: v, selected: v === state.sort }, l)));
  sortSel.addEventListener('change', () => { state.sort = sortSel.value; update(); });
  const countEl = h('span', { class: 'count' });
  const grid = h('div', { class: 'grid' });

  function renderChips() {
    const tags = allTags();
    if (state.tag && !tags.includes(state.tag)) state.tag = null;
    chips.replaceChildren(
      h('button', { type: 'button', class: `chip${!state.tag && !state.fav ? ' active' : ''}`, onclick: () => { state.tag = null; state.fav = false; update(); } }, 'Toutes'),
      h('button', { type: 'button', class: `chip${state.fav ? ' active' : ''}`, onclick: () => { state.fav = !state.fav; update(); } }, icon('heart', 'xs'), 'Favoris'),
      ...tags.map((t) => h('button', { type: 'button', class: `chip${state.tag === t ? ' active' : ''}`, onclick: () => { state.tag = state.tag === t ? null : t; update(); } }, t)),
      h('a', { class: 'chip ghost-chip', href: '#/tags' }, icon('edit', 'xs'), 'Gérer'),
    );
  }

  function update() {
    clear.hidden = !state.q;
    renderChips();
    const list = filtered();
    countEl.textContent = plural(list.length, 'recette', 'recettes');
    grid.replaceChildren(...list.map(recipeCard));
    if (!list.length) grid.append(h('p', { class: 'muted center span-all' }, 'Aucune recette ne correspond.'));
  }

  el.append(search, chips, h('div', { class: 'list-head' }, countEl, sortSel), grid,
    h('button', { class: 'fab', type: 'button', 'aria-label': 'Ajouter une recette', onclick: openAddMenu }, icon('plus')));
  update();
  return { el };
}

function emptyState() {
  return h('div', { class: 'empty' },
    h('div', { class: 'empty-icon' }, icon('chef')),
    h('h2', {}, 'Votre carnet est vide'),
    h('p', {}, 'Importez une recette depuis un site de cuisine, collez un texte, ou saisissez-la vous-même.'),
    h('button', { class: 'btn primary', type: 'button', onclick: () => openImportSheet({ mode: 'url' }) }, icon('link'), 'Importer depuis un lien'),
    h('button', { class: 'btn', type: 'button', onclick: () => navigate('#/new') }, icon('edit'), 'Saisir une recette'),
    h('button', {
      class: 'btn ghost', type: 'button',
      onclick: async () => {
        for (const r of SAMPLE_RECIPES) await saveRecipe({ ...r, createdAt: Date.now() });
        refresh();
      },
    }, icon('sparkles'), 'Ajouter 3 recettes d’exemple'));
}
