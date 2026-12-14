// Point d'entrée : routage entre les écrans, barre d'onglets, partage depuis d'autres applis.
import { h, icon, countNavigation } from './ui.js';
import { loadAll, getSettings, applyTheme } from './store.js';
import { extractUrl } from './recipe-parse.js';
import { initTimers } from './timers.js';
import { registerServiceWorker } from './sw-client.js';
import { openImportSheet } from './sheets.js';
import { homeView } from './views/home.js';
import { recipeView } from './views/recipe.js';
import { editView } from './views/edit.js';
import { cookView } from './views/cook.js';
import { shoppingView } from './views/shopping.js';
import { planView } from './views/planner.js';
import { settingsView } from './views/settings.js';
import { tagsView } from './views/tags.js';

const ROUTES = [
  { re: /^\/?$/, view: homeView, tab: 'home', keepScroll: true },
  { re: /^\/recipe\/([^/]+)$/, view: recipeView, tab: 'home' },
  { re: /^\/new$/, view: editView, nav: false },
  { re: /^\/edit\/([^/]+)$/, view: editView, nav: false },
  { re: /^\/cook\/([^/]+)$/, view: cookView, nav: false },
  { re: /^\/plan$/, view: planView, tab: 'plan', keepScroll: true },
  { re: /^\/shopping$/, view: shoppingView, tab: 'shopping', keepScroll: true },
  { re: /^\/settings$/, view: settingsView, tab: 'settings' },
  { re: /^\/tags$/, view: tagsView, tab: 'settings' },
];

const TABS = [
  { id: 'home', href: '#/', icon: 'book', label: 'Recettes' },
  { id: 'plan', href: '#/plan', icon: 'calendar', label: 'Planning' },
  { id: 'shopping', href: '#/shopping', icon: 'cart', label: 'Courses' },
  { id: 'settings', href: '#/settings', icon: 'sliders', label: 'Réglages' },
];

const scrollMemory = new Map();
let current = null;
let cleanup = null;
let renderToken = 0;

async function render() {
  const token = ++renderToken;
  countNavigation();
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  const route = ROUTES.find((r) => r.re.test(path)) || ROUTES[0];
  const params = (path.match(route.re) || []).slice(1).map(decodeURIComponent);

  if (current?.route.keepScroll) scrollMemory.set(current.path, window.scrollY);

  let result;
  try {
    result = await route.view({ params, query: new URLSearchParams(qs || '') });
  } catch (e) {
    console.error(e);
    result = { el: h('div', { class: 'empty' }, h('h2', {}, 'Oups…'), h('p', {}, e.message), h('a', { class: 'btn', href: '#/' }, 'Accueil')) };
  }
  if (token !== renderToken) return; // un autre écran a été demandé entre-temps

  try {
    cleanup?.();
  } catch {
    /* ignoré */
  }
  cleanup = result.cleanup || null;
  document.getElementById('view').replaceChildren(result.el);
  document.body.classList.toggle('no-tabbar', route.nav === false);
  for (const a of document.querySelectorAll('.tabbar a')) a.classList.toggle('active', a.dataset.tab === route.tab);

  const samePath = current?.path === path;
  current = { route, path };
  if (!samePath) window.scrollTo(0, route.keepScroll ? scrollMemory.get(path) || 0 : 0);
}

function buildTabbar() {
  const nav = document.getElementById('tabbar');
  nav.replaceChildren(...TABS.map((t) => h('a', { href: t.href, 'data-tab': t.id }, icon(t.icon), h('span', {}, t.label))));
  // Un appui sur l'onglet actif remonte en haut de la page.
  nav.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (a?.classList.contains('active') && location.hash.replace(/\?.*$/, '') === a.getAttribute('href')) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });
}

/** Partage d'une page depuis le navigateur vers Popote (Android : « Partager » → Popote). */
function sharedUrl() {
  const p = new URLSearchParams(location.search);
  if (![...p.keys()].length) return null;
  const url = extractUrl(p.get('url')) || extractUrl(p.get('text')) || extractUrl(p.get('title'));
  history.replaceState(null, '', location.pathname + (location.hash || '#/'));
  return url;
}

async function start() {
  await loadAll();
  applyTheme(getSettings().theme);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme(getSettings().theme));
  buildTabbar();
  initTimers();
  const shared = sharedUrl();
  window.addEventListener('hashchange', render);
  await render();
  if (shared) openImportSheet({ mode: 'url', url: shared, autostart: true });
  registerServiceWorker();
}

start().catch((e) => {
  console.error(e);
  document.getElementById('view').replaceChildren(h('div', { class: 'empty' },
    h('h2', {}, 'Impossible de démarrer'),
    h('p', {}, `${e.message}. Si vous êtes en navigation privée, ouvrez l’appli dans une fenêtre normale.`)));
});
