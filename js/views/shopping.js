import {
  h, icon, iconButton, openMenu, openSheet, confirmDialog, toast, haptic, plural,
} from '../ui.js';
import {
  listShopping, addToShopping, updateShoppingItem, deleteShoppingItems, rememberAisle,
} from '../store.js';
import { AISLES, formatAmount, parseIngredient, ingredientKey } from '../ingredients.js';
import { capitalize } from '../text.js';

export async function shoppingView() {
  let items = await listShopping();
  const el = h('div', { class: 'shopping' });
  const list = h('div');
  const countEl = h('p', { class: 'muted small-pad' });

  el.append(h('header', { class: 'topbar' }, h('h1', {}, 'Courses'), iconButton('more', 'Options', menu)));

  const input = h('input', { type: 'text', placeholder: 'Ajouter un article (ex. 6 œufs)', enterkeyhint: 'done', 'aria-label': 'Nouvel article' });
  const form = h('form', { class: 'add-item' }, input, h('button', { class: 'icon-btn accent', type: 'submit', 'aria-label': 'Ajouter' }, icon('plus')));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const lines = input.value.split(/[\n;]/).map((t) => t.trim()).filter(Boolean);
    if (!lines.length) return;
    await addToShopping(lines.map((text) => ({ text })));
    input.value = '';
    await reload();
  });
  el.append(form, countEl, list);

  async function reload() {
    items = await listShopping();
    render();
  }

  function itemRow(it) {
    const amount = formatAmount(it.qty, it.unit);
    const row = h('div', { class: `item${it.checked ? ' checked' : ''}` },
      h('span', { class: 'check' }, icon('check')),
      h('div', { class: 'txt' },
        h('div', {}, it.name, amount ? h('span', { class: 'q' }, ` · ${amount}`) : null),
        it.sources?.length ? h('small', {}, it.sources.join(', ')) : null),
      iconButton('edit', 'Modifier', (e) => {
        e.stopPropagation();
        editItem(it);
      }, 'sm'));
    row.addEventListener('click', async () => {
      it.checked = !it.checked;
      it.checkedAt = it.checked ? Date.now() : null;
      haptic(8);
      await updateShoppingItem(it);
      render();
    });
    return row;
  }

  function render() {
    const todo = items.filter((i) => !i.checked);
    const done = items.filter((i) => i.checked).sort((a, b) => (b.checkedAt || 0) - (a.checkedAt || 0));
    countEl.textContent = items.length
      ? `${plural(todo.length, 'article', 'articles')} à acheter${done.length ? ` · ${done.length} dans le panier` : ''}`
      : '';
    if (!items.length) {
      list.replaceChildren(h('div', { class: 'empty' },
        h('div', { class: 'empty-icon' }, icon('cart')),
        h('h2', {}, 'Liste vide'),
        h('p', {}, 'Ajoutez des articles ci-dessus, ou depuis une recette avec le bouton « Courses ».')));
      return;
    }
    const groups = AISLES.map((a) => [a, todo.filter((i) => (AISLES.includes(i.aisle) ? i.aisle : 'Autre') === a)])
      .filter(([, g]) => g.length);
    list.replaceChildren(
      ...groups.map(([aisle, g]) => h('section', { class: 'aisle' }, h('h3', {}, aisle), h('div', { class: 'items' }, g.map(itemRow)))),
      done.length ? h('section', { class: 'aisle done' },
        h('h3', {}, 'Dans le panier', h('button', { class: 'link-btn', type: 'button', onclick: clearChecked }, 'Retirer')),
        h('div', { class: 'items' }, done.map(itemRow))) : '',
    );
  }

  function editItem(it) {
    const amount = formatAmount(it.qty, it.unit);
    const text = h('input', { class: 'input', type: 'text' });
    text.value = amount ? `${amount} ${it.name}` : it.name;
    const aisle = h('select', { class: 'input' }, AISLES.map((a) => h('option', { value: a, selected: a === it.aisle }, a)));
    openSheet({
      title: 'Modifier l’article',
      content: h('div', {},
        h('label', { class: 'field' }, h('span', {}, 'Article et quantité'), text),
        h('label', { class: 'field' }, h('span', {}, 'Rayon'), aisle),
        h('p', { class: 'hint' }, 'Le rayon choisi sera retenu pour les prochaines fois.')),
      actions: [
        {
          label: 'Supprimer', icon: 'trash', danger: true,
          onClick: async (sh) => {
            await deleteShoppingItems([it.id]);
            await sh.close();
            await reload();
          },
        },
        {
          label: 'Enregistrer', primary: true,
          onClick: async (sh) => {
            const p = parseIngredient(text.value);
            const name = capitalize((p.name || p.raw).trim());
            if (name) {
              Object.assign(it, { name, key: ingredientKey(name), qty: p.qtyMax ?? p.qty, unit: p.unit });
            }
            if (aisle.value !== it.aisle) {
              it.aisle = aisle.value;
              await rememberAisle(it.name, it.aisle);
            }
            await updateShoppingItem(it);
            await sh.close();
            await reload();
          },
        },
      ],
    });
  }

  async function clearChecked() {
    const ids = items.filter((i) => i.checked).map((i) => i.id);
    if (!ids.length) return;
    const removed = items.filter((i) => i.checked);
    await deleteShoppingItems(ids);
    await reload();
    toast(plural(ids.length, 'article retiré', 'articles retirés'), {
      action: 'Annuler',
      onAction: async () => {
        for (const it of removed) await updateShoppingItem(it);
        await reload();
      },
    });
  }

  function asText() {
    const todo = items.filter((i) => !i.checked);
    const lines = [];
    for (const a of AISLES) {
      const g = todo.filter((i) => i.aisle === a || (a === 'Autre' && !AISLES.includes(i.aisle)));
      if (!g.length) continue;
      lines.push(`${a.toUpperCase()}`);
      for (const i of g) {
        const amount = formatAmount(i.qty, i.unit);
        lines.push(`☐ ${i.name}${amount ? ` (${amount})` : ''}`);
      }
      lines.push('');
    }
    return lines.join('\n').trim();
  }

  function menu() {
    openMenu('Liste de courses', [
      {
        icon: 'share', label: 'Partager la liste', hint: 'Par SMS, e-mail, WhatsApp…',
        onClick: async () => {
          const text = asText();
          if (!text) return toast('Rien à partager.');
          try {
            if (navigator.share) return await navigator.share({ title: 'Liste de courses', text });
          } catch (e) {
            if (e.name === 'AbortError') return undefined;
          }
          await navigator.clipboard?.writeText(text);
          return toast('Liste copiée dans le presse-papier.');
        },
      },
      { icon: 'check', label: 'Retirer les articles cochés', onClick: clearChecked },
      {
        icon: 'trash', label: 'Vider la liste', danger: true,
        onClick: async () => {
          if (!items.length) return;
          if (!(await confirmDialog('Supprimer tous les articles de la liste ?', { ok: 'Vider', danger: true }))) return;
          await deleteShoppingItems(items.map((i) => i.id));
          await reload();
        },
      },
    ]);
  }

  render();
  return { el };
}
