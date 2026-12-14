// Feuilles réutilisées par plusieurs écrans.
import { h, icon, openSheet, openMenu, toast, navigate, plural } from './ui.js';
import { importFromUrl } from './importer.js';
import { recipeFromText, extractUrl } from './recipe-parse.js';
import {
  scaleLine, isSection, isStaple, sectionTitle, parseIngredient, isNote,
} from './ingredients.js';
import { stapleList } from './pantry.js';
import { formatServings } from './text.js';
import { setDraft, addToShopping, getSettings, savePlanEntry } from './store.js';

/** Menu du bouton « + » */
export function openAddMenu() {
  openMenu('Ajouter une recette', [
    { icon: 'link', label: 'Depuis un site web', hint: 'Collez le lien de la recette', onClick: () => openImportSheet({ mode: 'url' }) },
    { icon: 'text', label: 'Depuis un texte', hint: 'Copié d’un message, d’une note…', onClick: () => openImportSheet({ mode: 'text' }) },
    { icon: 'edit', label: 'Saisir moi-même', hint: 'Formulaire vierge', onClick: () => navigate('#/new') },
  ]);
}

export function openImportSheet({ mode = 'url', url = '', autostart = false } = {}) {
  let current = mode;
  const status = h('p', { class: 'hint' });
  const urlInput = h('input', {
    class: 'input', type: 'url', inputmode: 'url', placeholder: 'https://…', autocomplete: 'off',
  });
  urlInput.value = url;
  const textInput = h('textarea', {
    class: 'input', rows: 10,
    placeholder: 'Collez ici le texte de la recette : titre, ingrédients, étapes…',
  });
  const paste = h('button', {
    class: 'btn small', type: 'button',
    onclick: async () => {
      try {
        const t = await navigator.clipboard.readText();
        if (current === 'url') urlInput.value = extractUrl(t) || t.trim();
        else textInput.value = t;
      } catch {
        toast('Collez avec un appui long dans le champ.');
      }
    },
  }, icon('copy'), 'Coller');

  const tabs = h('div', { class: 'segmented' });
  const panel = h('div');
  const go = h('button', { class: 'btn primary block', type: 'button', onclick: () => run() }, 'Importer');

  function renderTabs() {
    tabs.replaceChildren(
      h('button', { type: 'button', class: current === 'url' ? 'active' : '', onclick: () => { current = 'url'; renderTabs(); } }, 'Lien web'),
      h('button', { type: 'button', class: current === 'text' ? 'active' : '', onclick: () => { current = 'text'; renderTabs(); } }, 'Texte'),
    );
    panel.replaceChildren(
      current === 'url'
        ? h('div', {}, h('label', { class: 'field' }, h('span', {}, 'Adresse de la page de la recette'), urlInput),
          h('p', { class: 'hint' }, 'Fonctionne avec la plupart des sites de cuisine. Astuce Android : depuis le navigateur, « Partager » → Popote.'))
        : h('div', {}, h('label', { class: 'field' }, h('span', {}, 'Texte de la recette'), textInput),
          h('p', { class: 'hint' }, 'Mettez si possible des titres « Ingrédients » et « Préparation » : le découpage sera meilleur.')),
    );
    status.textContent = '';
  }

  async function run() {
    if (current === 'text') {
      const t = textInput.value.trim();
      if (!t) return;
      const d = recipeFromText(t);
      setDraft(d);
      await sheet.close();
      navigate('#/new?draft=1');
      return;
    }
    const u = extractUrl(urlInput.value) || (urlInput.value.trim() ? `https://${urlInput.value.trim()}` : '');
    if (!u) return;
    go.disabled = true;
    go.replaceChildren(h('span', { class: 'spinner' }), 'Import en cours…');
    status.textContent = '';
    try {
      const d = await importFromUrl(u);
      setDraft(d);
      await sheet.close();
      navigate('#/new?draft=1');
    } catch (e) {
      status.textContent = `${e.message} Vous pouvez copier le texte de la page et utiliser l’onglet « Texte ».`;
      status.classList.add('error');
    } finally {
      go.disabled = false;
      go.replaceChildren('Importer');
    }
  }

  const sheet = openSheet({
    title: 'Importer une recette',
    content: h('div', {}, tabs, panel, h('div', { class: 'row-end' }, paste), status, go),
  });
  renderTabs();
  if (autostart && url) run();
  return sheet;
}

/**
 * Choix des ingrédients à ajouter aux courses.
 * groups : [{ title, lines: [texte déjà mis à l'échelle] }]
 */
export function openAddToShoppingSheet(groups, { title = 'Ajouter aux courses' } = {}) {
  const staples = stapleList(getSettings().staples);
  const rows = [];
  const content = h('div', { class: 'pick-list' });
  for (const g of groups) {
    if (groups.length > 1) content.append(h('h3', { class: 'pick-group' }, g.title));
    for (const line of g.lines) {
      if (!line.trim() || isNote(line)) continue;
      if (isSection(line)) {
        content.append(h('div', { class: 'pick-section' }, sectionTitle(line)));
        continue;
      }
      const p = parseIngredient(line);
      const cb = h('input', { type: 'checkbox', checked: !isStaple(p.name || line, staples) });
      rows.push({ cb, text: line, source: g.title });
      content.append(h('label', { class: 'pick' }, cb,
        h('span', {}, p.raw, p.comment ? h('small', { class: 'ing-comment' }, p.comment) : null)));
    }
  }
  if (!rows.length) {
    toast('Aucun ingrédient à ajouter.');
    return null;
  }
  const count = h('span');
  const update = () => {
    const n = rows.filter((r) => r.cb.checked).length;
    count.textContent = n ? `Ajouter ${plural(n, 'article', 'articles')}` : 'Rien à ajouter';
  };
  content.addEventListener('change', update);
  update();

  const toggle = h('button', {
    class: 'btn small', type: 'button',
    onclick: () => {
      const all = rows.every((r) => r.cb.checked);
      rows.forEach((r) => (r.cb.checked = !all));
      update();
    },
  }, 'Tout cocher / décocher');

  const sheet = openSheet({
    title,
    content: h('div', {}, h('p', { class: 'hint' }, 'Les produits qu’on a généralement chez soi (sel, huile, épices, farine…) sont décochés.'), h('div', { class: 'row-end' }, toggle), content),
    actions: [
      h('button', {
        class: 'btn primary block', type: 'button',
        onclick: async () => {
          const chosen = rows.filter((r) => r.cb.checked).map((r) => ({ text: r.text, source: r.source }));
          if (!chosen.length) return;
          const res = await addToShopping(chosen);
          await sheet.close();
          const msg = res.merged
            ? `${plural(res.added, 'article ajouté', 'articles ajoutés')}, ${res.merged} regroupé${res.merged > 1 ? 's' : ''}`
            : plural(res.added, 'article ajouté', 'articles ajoutés');
          toast(msg, { action: 'Voir', onAction: () => navigate('#/shopping') });
        },
      }, icon('cart'), count),
    ],
  });
  return sheet;
}

/** Lignes d'ingrédients d'une recette pour un nombre de portions donné. */
export function scaledIngredients(recipe, servings) {
  const factor = recipe.servings && servings ? servings / recipe.servings : 1;
  return recipe.ingredients.map((l) => scaleLine(l, factor));
}

// ---------------------------------------------------------------------------
// Planification

export const SLOTS = [
  { id: 'midi', label: 'Midi' },
  { id: 'soir', label: 'Soir' },
  { id: 'autre', label: 'Autre' },
];

export function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function dateFromIso(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function dayLabel(d, short = false) {
  const today = new Date();
  const t = isoDate(today);
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  if (isoDate(d) === t) return short ? 'Auj.' : "Aujourd'hui";
  if (isoDate(d) === isoDate(tomorrow)) return short ? 'Demain' : 'Demain';
  return d.toLocaleDateString('fr-FR', short ? { weekday: 'short', day: 'numeric' } : { weekday: 'long', day: 'numeric', month: 'long' });
}

export function openPlanSheet(recipe, { servings } = {}) {
  let date = isoDate(new Date());
  let slot = new Date().getHours() < 14 ? 'midi' : 'soir';
  let portions = servings || recipe.servings || getSettings().defaultServings || 4;

  const days = h('div', { class: 'chips wrap' });
  const slots = h('div', { class: 'segmented' });
  const portionsEl = h('b');
  const render = () => {
    const base = new Date();
    days.replaceChildren(...Array.from({ length: 14 }, (_, i) => {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
      const iso = isoDate(d);
      return h('button', { type: 'button', class: `chip${iso === date ? ' active' : ''}`, onclick: () => { date = iso; render(); } }, dayLabel(d, true));
    }));
    slots.replaceChildren(...SLOTS.map((s) => h('button', { type: 'button', class: s.id === slot ? 'active' : '', onclick: () => { slot = s.id; render(); } }, s.label)));
    portionsEl.textContent = formatServings(portions, recipe.servingsUnit);
  };
  render();

  const stepper = h('div', { class: 'stepper' },
    h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Moins', onclick: () => { portions = Math.max(1, portions - 1); render(); } }, icon('minus')),
    portionsEl,
    h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Plus', onclick: () => { portions += 1; render(); } }, icon('plus')));

  openSheet({
    title: 'Planifier ce repas',
    content: h('div', {},
      h('p', { class: 'sheet-sub' }, recipe.title),
      h('div', { class: 'field' }, h('span', {}, 'Jour'), days),
      h('div', { class: 'field' }, h('span', {}, 'Repas'), slots),
      h('div', { class: 'field' }, h('span', {}, 'Portions'), stepper)),
    actions: [{
      label: 'Ajouter au planning',
      primary: true,
      onClick: async (sh) => {
        await savePlanEntry({ date, slot, recipeId: recipe.id, text: '', servings: portions });
        await sh.close();
        toast(`Planifié : ${dayLabel(dateFromIso(date)).toLowerCase()}`, { action: 'Voir', onAction: () => navigate(`#/plan?d=${date}`) });
      },
    }],
  });
}
