import { h, icon, iconButton, openSheet, toast, debounce } from '../ui.js';
import {
  listPlan, savePlanEntry, deletePlanEntry, getRecipe, allRecipes, getSettings,
} from '../store.js';
import {
  SLOTS, isoDate, dateFromIso, dayLabel, openAddToShoppingSheet, scaledIngredients,
} from '../sheets.js';
import { searchKey, formatServings } from '../text.js';

let weekStart = mondayOf(new Date());

function mondayOf(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
function addDays(d, n) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

export async function planView({ query }) {
  if (query.get('d')) weekStart = mondayOf(dateFromIso(query.get('d')));
  const el = h('div', { class: 'planner' });
  const days = h('div');
  const weekLabel = h('b');

  el.append(
    h('header', { class: 'topbar' }, h('h1', {}, 'Planning')),
    h('div', { class: 'week-nav' },
      iconButton('back', 'Semaine précédente', () => { weekStart = addDays(weekStart, -7); render(); }),
      h('button', { class: 'link-btn', type: 'button', onclick: () => { weekStart = mondayOf(new Date()); render(); } }, weekLabel),
      iconButton('next', 'Semaine suivante', () => { weekStart = addDays(weekStart, 7); render(); })),
    h('div', { class: 'week-actions' },
      h('button', { class: 'btn small', type: 'button', onclick: weekToShopping }, icon('cart'), 'Courses de la semaine')),
    days,
  );

  let entries = [];

  async function render() {
    entries = await listPlan();
    const end = addDays(weekStart, 6);
    const thisWeek = isoDate(mondayOf(new Date())) === isoDate(weekStart);
    weekLabel.textContent = thisWeek
      ? 'Cette semaine'
      : `${weekStart.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
    const today = isoDate(new Date());
    days.replaceChildren(...Array.from({ length: 7 }, (_, i) => {
      const d = addDays(weekStart, i);
      const iso = isoDate(d);
      const dayEntries = entries
        .filter((e) => e.date === iso)
        .sort((a, b) => SLOTS.findIndex((s) => s.id === a.slot) - SLOTS.findIndex((s) => s.id === b.slot) || a.createdAt - b.createdAt);
      return h('section', { class: `day${iso === today ? ' today' : ''}${iso < today ? ' past' : ''}` },
        h('header', {},
          h('h3', {}, d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })),
          iconButton('plus', `Ajouter un repas le ${dayLabel(d)}`, () => addEntry(iso), 'sm')),
        dayEntries.length ? dayEntries.map(entryRow) : h('p', { class: 'muted small' }, 'Rien de prévu'));
    }));
  }

  function entryRow(e) {
    const r = e.recipeId ? getRecipe(e.recipeId) : null;
    const slot = SLOTS.find((s) => s.id === e.slot)?.label || '';
    const img = r?.thumb || r?.imageUrl;
    return h('div', { class: 'entry' },
      h('div', { class: `thumb${img ? '' : ' empty'}`, style: img ? { backgroundImage: `url("${img}")` } : null }, img ? null : (r ? r.title[0] : '✎')),
      h(r ? 'a' : 'div', { class: 'entry-txt', href: r ? `#/recipe/${r.id}` : null },
        h('small', { class: 'slot' }, slot),
        h('div', {}, r ? r.title : e.text || 'Recette supprimée'),
        r && e.servings ? h('small', { class: 'muted' }, formatServings(e.servings, r.servingsUnit)) : null),
      iconButton('x', 'Retirer', async () => {
        await deletePlanEntry(e.id);
        render();
        toast('Repas retiré.', {
          action: 'Annuler',
          onAction: async () => {
            await savePlanEntry(e);
            render();
          },
        });
      }, 'sm'));
  }

  function addEntry(date) {
    let slot = 'soir';
    const slots = h('div', { class: 'segmented' });
    const renderSlots = () => slots.replaceChildren(...SLOTS.map((s) => h('button', {
      type: 'button', class: s.id === slot ? 'active' : '', onclick: () => { slot = s.id; renderSlots(); },
    }, s.label)));
    renderSlots();

    const search = h('input', { class: 'input', type: 'search', placeholder: 'Chercher une recette…' });
    const results = h('div', { class: 'pick-recipes' });
    const free = h('input', { class: 'input', type: 'text', placeholder: 'Ex. : restes, resto, pizza maison…' });

    const renderResults = () => {
      const q = searchKey(search.value);
      const list = allRecipes()
        .filter((r) => !q || searchKey(`${r.title} ${r.tags.join(' ')}`).includes(q))
        .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.title.localeCompare(b.title, 'fr'))
        .slice(0, 40);
      results.replaceChildren(...list.map((r) => {
        const img = r.thumb || r.imageUrl;
        return h('button', {
          type: 'button', class: 'pick-recipe',
          onclick: async () => {
            await savePlanEntry({ date, slot, recipeId: r.id, text: '', servings: r.servings || getSettings().defaultServings });
            await sheet.close();
            render();
          },
        }, h('span', { class: `thumb${img ? '' : ' empty'}`, style: img ? { backgroundImage: `url("${img}")` } : null }, img ? null : r.title[0]),
        h('span', {}, r.title));
      }));
      if (!list.length) results.append(h('p', { class: 'muted' }, allRecipes().length ? 'Aucune recette trouvée.' : 'Aucune recette dans votre carnet.'));
    };
    search.addEventListener('input', debounce(renderResults, 100));
    renderResults();

    const sheet = openSheet({
      title: dayLabel(dateFromIso(date)),
      content: h('div', {},
        h('div', { class: 'field' }, h('span', {}, 'Repas'), slots),
        h('div', { class: 'field' }, h('span', {}, 'Une recette du carnet'), search, results),
        h('form', {
          class: 'field',
          onsubmit: async (ev) => {
            ev.preventDefault();
            if (!free.value.trim()) return;
            await savePlanEntry({ date, slot, recipeId: null, text: free.value.trim(), servings: null });
            await sheet.close();
            render();
          },
        }, h('span', {}, 'Ou un repas libre'), h('div', { class: 'inline' }, free, h('button', { class: 'btn', type: 'submit' }, 'Ajouter')))),
    });
  }

  function weekToShopping() {
    const from = isoDate(weekStart);
    const to = isoDate(addDays(weekStart, 6));
    const groups = entries
      .filter((e) => e.date >= from && e.date <= to && e.recipeId && getRecipe(e.recipeId))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => {
        const r = getRecipe(e.recipeId);
        return { title: r.title, lines: scaledIngredients(r, e.servings) };
      });
    if (!groups.length) {
      toast('Aucune recette planifiée cette semaine.');
      return;
    }
    openAddToShoppingSheet(groups, { title: 'Courses de la semaine' });
  }

  await render();
  return { el };
}
