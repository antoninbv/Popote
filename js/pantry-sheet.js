// « Mon placard » : on coche ce qu'on a toujours en stock. Ces produits sont décochés d'office
// quand on ajoute une recette aux courses. Un appui sur le chariot ajoute le produit à la liste.
import { h, icon, openSheet, toast, debounce } from './ui.js';
import { getSettings, saveSettings, addToShopping } from './store.js';
import { PANTRY_CATALOG, allProducts } from './pantry.js';
import { parseStaples } from './ingredients.js';
import { searchKey, capitalize } from './text.js';

export function pantryCount() {
  return parseStaples(getSettings().staples).length;
}

export function openPantrySheet({ onChange } = {}) {
  const inStock = new Map(parseStaples(getSettings().staples).map((s) => [searchKey(s), s]));
  const catalogKeys = new Set(PANTRY_CATALOG.flatMap(([, items]) => items).map(searchKey));
  const custom = () => {
    // Produits perso = ceux ajoutés à la main + anciens « toujours en stock » absents du catalogue.
    const seen = new Set();
    return [...(getSettings().customProducts || []), ...inStock.values()].filter((p) => {
      const k = searchKey(p);
      if (catalogKeys.has(k) || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };

  const save = debounce(async () => {
    await saveSettings({ staples: [...inStock.values()].join(', ') });
    onChange?.();
  }, 250);

  const counter = h('p', { class: 'hint' });
  const updateCounter = () => {
    counter.textContent = `${inStock.size} produit${inStock.size > 1 ? 's' : ''} toujours en stock.`;
  };

  const row = (name, { removable = false } = {}) => {
    const k = searchKey(name);
    const cb = h('input', { type: 'checkbox', checked: inStock.has(k) });
    cb.addEventListener('change', () => {
      if (cb.checked) inStock.set(k, name);
      else inStock.delete(k);
      updateCounter();
      save();
    });
    const el = h('div', { class: 'pantry-row', 'data-key': k },
      h('label', {}, cb, h('span', {}, name)),
      h('button', {
        type: 'button', class: 'icon-btn sm', 'aria-label': `Ajouter ${name} aux courses`, title: 'Ajouter aux courses',
        onclick: async () => {
          await addToShopping([{ text: name }]);
          toast(`${name} ajouté aux courses.`);
        },
      }, icon('cart')),
      removable ? h('button', {
        type: 'button', class: 'icon-btn sm', 'aria-label': `Retirer ${name} de mes produits`,
        onclick: async () => {
          inStock.delete(k);
          const rest = (getSettings().customProducts || []).filter((p) => searchKey(p) !== k);
          await saveSettings({ customProducts: rest, staples: [...inStock.values()].join(', ') });
          el.remove();
          updateCounter();
          onChange?.();
        },
      }, icon('x')) : null);
    return el;
  };

  const customGroup = h('div');
  const renderCustom = () => {
    const list = custom();
    customGroup.replaceChildren(...(list.length
      ? [h('h3', { class: 'pick-group' }, 'Mes produits'), ...list.map((p) => row(p, { removable: true }))]
      : []));
  };
  renderCustom();

  const groups = PANTRY_CATALOG.map(([title, items]) => h('div', { class: 'pantry-group' },
    h('h3', { class: 'pick-group' }, title), items.map((p) => row(p))));

  // Recherche : on masque les lignes au lieu de redessiner (le clavier reste ouvert).
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Chercher un produit…', autocomplete: 'off' });
  search.addEventListener('input', () => {
    const q = searchKey(search.value);
    for (const r of sheet.body.querySelectorAll('.pantry-row')) r.hidden = !!q && !r.dataset.key.includes(q);
    for (const g of sheet.body.querySelectorAll('.pantry-group')) {
      g.hidden = ![...g.querySelectorAll('.pantry-row')].some((r) => !r.hidden);
    }
  });

  const addInput = h('input', { class: 'input', type: 'text', placeholder: 'Ex. : sauce piquante maison', enterkeyhint: 'done' });
  const addForm = h('form', { class: 'inline' }, addInput, h('button', { class: 'btn', type: 'submit' }, icon('plus'), 'Ajouter'));
  addForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = capitalize(addInput.value.trim());
    if (!name) return;
    const k = searchKey(name);
    const existing = allProducts(getSettings().customProducts || []).find((p) => searchKey(p) === k);
    if (!existing) await saveSettings({ customProducts: [...(getSettings().customProducts || []), name] });
    inStock.set(k, existing || name);
    await saveSettings({ staples: [...inStock.values()].join(', ') });
    addInput.value = '';
    renderCustom();
    const cb = sheet.body.querySelector(`.pantry-row[data-key="${CSS.escape(k)}"] input`);
    if (cb) cb.checked = true;
    updateCounter();
    onChange?.();
    toast(`${existing || name} : coché en stock.`);
  });

  updateCounter();
  const sheet = openSheet({
    title: 'Mon placard',
    content: h('div', { class: 'pantry' },
      h('p', { class: 'hint' }, 'Cochez ce que vous avez toujours chez vous : ces produits seront décochés d’office quand vous ajoutez une recette aux courses. Le chariot ajoute un produit à la liste.'),
      counter,
      h('div', { class: 'sticky-search' }, search),
      h('div', { class: 'field' }, h('span', {}, 'Ajouter un produit à mon placard'), addForm),
      customGroup,
      groups),
  });
  return sheet;
}
