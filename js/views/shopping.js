import {
  h, icon, iconButton, openMenu, openSheet, confirmDialog, promptDialog, toast, haptic, plural,
} from '../ui.js';
import {
  listShopping, addToShopping, updateShoppingItem, deleteShoppingItems, rememberAisle, rememberStore, getSettings,
  guessStore, addStore, knownProducts, rememberProduct, forgetProduct,
} from '../store.js';
import { AISLES, formatAmount, parseIngredient, ingredientKey } from '../ingredients.js';
import { capitalize, searchKey } from '../text.js';
import { searchProducts, findProduct, similarProduct } from '../pantry.js';

const NO_STORE = '';
const NO_STORE_LABEL = 'Sans magasin précis';

// Filtre choisi (« tout » ou un magasin), conservé entre deux visites.
let filter = localStorage.getItem('popote-shop-filter') || 'all';

export async function shoppingView() {
  let items = await listShopping();
  const stores = () => getSettings().stores || [];
  const storeOf = (it) => (it.store && stores().includes(it.store) ? it.store : NO_STORE);
  if (filter !== 'all' && !stores().includes(filter)) filter = 'all';

  const el = h('div', { class: 'shopping' });
  const list = h('div');
  const countEl = h('p', { class: 'muted small-pad' });
  const filterBar = h('div', { class: 'chips' });

  el.append(h('header', { class: 'topbar' }, h('h1', {}, 'Courses'), iconButton('more', 'Options', menu)));

  // Saisie : pendant la frappe, produits connus et choix du magasin ; après l'ajout, magasin modifiable d'un appui.
  const input = h('input', {
    type: 'text', placeholder: 'Ajouter un article (ex. 6 œufs)', enterkeyhint: 'done',
    'aria-label': 'Nouvel article', autocomplete: 'off',
  });
  const form = h('form', { class: 'add-item' }, input,
    h('button', { class: 'icon-btn accent', type: 'submit', 'aria-label': 'Ajouter' }, icon('plus')));
  const panel = h('div', { class: 'add-panel', hidden: true });
  // Garde le clavier ouvert quand on touche une proposition ou un magasin.
  panel.addEventListener('mousedown', (e) => e.preventDefault());
  let chosen; // magasin choisi pour la saisie en cours (undefined : pas de choix explicite)
  let last = null; // dernier ajout : { items, learned }

  const linesOf = () => input.value.split(/[\n;]/).map((t) => t.trim()).filter(Boolean);
  const nameOf = (line) => {
    const p = parseIngredient(line);
    return (p.name || p.raw).trim();
  };
  const defaultStore = (name) => guessStore(name) || (filter !== 'all' ? filter : NO_STORE);

  input.addEventListener('input', () => {
    last = null;
    if (!input.value.trim()) chosen = undefined;
    renderPanel();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    add(linesOf());
  });
  el.append(form, panel, filterBar, countEl, list);

  async function add(lines) {
    if (!lines.length) return;
    const pick = chosen;
    chosen = undefined;
    input.value = '';
    const known = knownProducts();
    const { items: added } = await addToShopping(lines.map((text) => ({ text })));
    const learned = [];
    for (const it of added) {
      // « deodorant » → « Déodorant » : on reprend l'orthographe déjà enregistrée.
      const same = findProduct(it.name, known);
      if (same && searchKey(same) === searchKey(it.name)) it.name = same;
      const st = pick ?? (storeOf(it) || defaultStore(it.name));
      await assignStore(it, st);
      if (await rememberProduct(it.name)) learned.push(it.name);
    }
    last = added.length ? { items: added, learned } : null;
    await reload();
    renderPanel();
  }

  /** Range l'article dans un magasin et le retient pour la prochaine fois. */
  async function assignStore(it, st) {
    it.store = st || null;
    await updateShoppingItem(it);
    if ((guessStore(it.name) || NO_STORE) !== st) await rememberStore(it.name, st || null);
  }

  function storePicker(current, onPick) {
    return h('div', { class: 'chips wrap' },
      [...stores(), NO_STORE].map((st) => h('button', {
        type: 'button', class: `chip small${current === st ? ' active' : ''}`, 'aria-pressed': String(current === st), onclick: () => onPick(st),
      }, st || 'Aucun')),
      h('button', {
        type: 'button', class: 'chip small ghost-chip',
        onclick: async () => {
          const st = await addStore((await promptDialog('Nouveau magasin', { placeholder: 'Ex. : Pharmacie', ok: 'Ajouter' })) || '');
          if (st) await onPick(st);
          renderFilter();
        },
      }, '+ Magasin'));
  }

  function renderPanel() {
    const lines = linesOf();
    panel.hidden = !lines.length && !last;
    if (lines.length) renderTyping(lines);
    else if (last) renderAdded();
  }

  function renderTyping(lines) {
    const line = lines[lines.length - 1];
    const name = nameOf(line);
    const p = parseIngredient(line);
    const pickProduct = (product) => {
      const text = [formatAmount(p.qtyMax ?? p.qty, p.unit), product, p.comment ? `// ${p.comment}` : ''].filter(Boolean).join(' ');
      add([...lines.slice(0, -1), text]);
    };
    panel.replaceChildren(
      h('div', { class: 'suggestions' }, searchProducts(name, knownProducts()).map((product) => h('button', {
        type: 'button', class: 'suggestion', onclick: () => pickProduct(product),
      }, icon('plus', 'xs'), h('span', {}, product), guessStore(product) ? h('small', {}, guessStore(product)) : null))),
      h('div', { class: 'panel-label' }, 'Magasin'),
      storePicker(chosen ?? defaultStore(name), (st) => { chosen = st; renderPanel(); }),
    );
  }

  function renderAdded() {
    const { items: added, learned } = last;
    const one = added.length === 1 ? added[0] : null;
    const common = added.every((i) => storeOf(i) === storeOf(added[0])) ? storeOf(added[0]) : null;
    const similar = one && learned.length ? similarProduct(one.name, knownProducts().filter((p) => p !== one.name)) : null;
    panel.replaceChildren(
      h('div', { class: 'panel-head' },
        h('strong', {}, one ? `${one.name} : quel magasin ?` : `${added.length} articles ajoutés : quel magasin ?`),
        iconButton('x', 'Fermer', () => { last = null; renderPanel(); }, 'sm')),
      storePicker(common, async (st) => {
        for (const it of added) await assignStore(it, st);
        await reload();
        renderPanel();
      }),
      learned.length ? h('p', { class: 'hint' },
        learned.length === 1 ? `« ${learned[0]} » est enregistré dans vos produits. ` : `${learned.length} nouveaux produits enregistrés. `,
        h('button', {
          class: 'link-btn', type: 'button',
          onclick: async () => {
            for (const n of learned) await forgetProduct(n);
            last.learned = [];
            renderPanel();
          },
        }, 'Ne pas retenir')) : '',
      similar ? h('p', { class: 'hint' }, 'Vous vouliez dire ',
        h('button', { class: 'link-btn', type: 'button', onclick: () => replaceWith(one, similar) }, similar), ' ?') : '',
    );
  }

  /** Faute de frappe : remplace l'article par le produit déjà connu et oublie le mot mal orthographié. */
  async function replaceWith(it, product) {
    const st = storeOf(it);
    await forgetProduct(it.name);
    await deleteShoppingItems([it.id]);
    const text = [formatAmount(it.qty, it.unit), product, it.note ? `// ${it.note}` : ''].filter(Boolean).join(' ');
    chosen = guessStore(product) || st;
    await add([text]);
  }

  /** Produits ajoutés par l'utilisateur : magasin habituel et suppression. */
  function manageProducts() {
    const box = h('div', { class: 'product-list' });
    const draw = () => {
      const mine = [...(getSettings().products || [])].sort((x, y) => x.localeCompare(y, 'fr'));
      box.replaceChildren(...(mine.length ? mine.map((name) => h('div', { class: 'product-row' },
        h('span', {}, name),
        h('select', {
          class: 'input', 'aria-label': `Magasin de ${name}`,
          onchange: (e) => rememberStore(name, e.target.value || null),
        }, [NO_STORE, ...stores()].map((st) => h('option', { value: st, selected: st === (guessStore(name) || NO_STORE) }, st || 'Aucun magasin'))),
        iconButton('trash', `Oublier ${name}`, async () => { await forgetProduct(name); draw(); }, 'sm')))
        : [h('p', { class: 'muted' }, 'Aucun produit pour le moment. Ceux que vous tapez dans la liste de courses s’enregistrent ici.')]));
    };
    draw();
    openSheet({ title: 'Mes produits', content: box });
  }

  async function reload() {
    items = await listShopping();
    // Le panneau du dernier ajout travaille sur les mêmes objets que la liste affichée.
    if (last) last.items = last.items.map((i) => items.find((x) => x.id === i.id) || i);
    render();
  }

  function setFilter(f) {
    filter = f;
    localStorage.setItem('popote-shop-filter', f);
    render();
  }

  function renderFilter() {
    const s = stores();
    filterBar.hidden = !s.length;
    const todo = items.filter((i) => !i.checked);
    const count = (st) => todo.filter((i) => storeOf(i) === st).length;
    filterBar.replaceChildren(
      h('button', { type: 'button', class: `chip${filter === 'all' ? ' active' : ''}`, onclick: () => setFilter('all') }, 'Tout'),
      ...s.map((st) => h('button', { type: 'button', class: `chip${filter === st ? ' active' : ''}`, onclick: () => setFilter(st) },
        icon('store', 'xs'), st, count(st) ? h('span', { class: 'chip-count' }, count(st)) : '')),
    );
  }

  function itemRow(it) {
    const amount = formatAmount(it.qty, it.unit);
    const sub = [it.note, it.sources?.length ? it.sources.join(', ') : ''].filter(Boolean).join(' · ');
    const row = h('div', { class: `item${it.checked ? ' checked' : ''}` },
      h('span', { class: 'check' }, icon('check')),
      h('div', { class: 'txt' },
        h('div', {}, it.name, amount ? h('span', { class: 'q' }, ` · ${amount}`) : null),
        sub ? h('small', {}, sub) : null),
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

  /** Articles regroupés par rayon. */
  function byAisle(group) {
    return AISLES
      .map((a) => [a, group.filter((i) => (AISLES.includes(i.aisle) ? i.aisle : 'Autre') === a)])
      .filter(([, g]) => g.length)
      .map(([aisle, g]) => h('section', { class: 'aisle' }, h('h3', {}, aisle), h('div', { class: 'items' }, g.map(itemRow))));
  }

  function storeBlock(name, group, { showHeader = true } = {}) {
    if (!group.length) return '';
    return h('div', { class: 'store-block' },
      showHeader ? h('h2', { class: 'store-head' }, icon(name ? 'store' : 'cart'), name || NO_STORE_LABEL,
        h('span', { class: 'chip-count' }, group.length)) : null,
      byAisle(group));
  }

  function render() {
    renderFilter();
    const visible = filter === 'all' ? items : items.filter((i) => [filter, NO_STORE].includes(storeOf(i)));
    const todo = visible.filter((i) => !i.checked);
    const done = visible.filter((i) => i.checked).sort((a, b) => (b.checkedAt || 0) - (a.checkedAt || 0));
    countEl.textContent = items.length
      ? `${plural(todo.length, 'article', 'articles')} à acheter${filter !== 'all' ? ` (${filter} et sans magasin précis)` : ''}${done.length ? ` · ${done.length} dans le panier` : ''}`
      : '';
    if (!items.length) {
      list.replaceChildren(h('div', { class: 'empty' },
        h('div', { class: 'empty-icon' }, icon('cart')),
        h('h2', {}, 'Liste vide'),
        h('p', {}, 'Ajoutez des articles ci-dessus, ou depuis une recette avec le bouton « Courses ».')));
      return;
    }

    let blocks;
    if (filter === 'all') {
      const used = stores().filter((st) => todo.some((i) => storeOf(i) === st));
      if (!used.length) {
        // Aucun article rangé dans un magasin : simple découpage par rayon.
        blocks = byAisle(todo);
      } else {
        blocks = [
          ...used.map((st) => storeBlock(st, todo.filter((i) => storeOf(i) === st))),
          storeBlock(NO_STORE, todo.filter((i) => storeOf(i) === NO_STORE)),
        ];
      }
    } else {
      blocks = [
        storeBlock(filter, todo.filter((i) => storeOf(i) === filter), { showHeader: todo.some((i) => storeOf(i) === NO_STORE) }),
        storeBlock(NO_STORE, todo.filter((i) => storeOf(i) === NO_STORE)),
      ];
    }
    list.replaceChildren(
      ...blocks,
      done.length ? h('section', { class: 'aisle done' },
        h('h3', {}, 'Dans le panier', h('button', { class: 'link-btn', type: 'button', onclick: clearChecked }, 'Retirer')),
        h('div', { class: 'items' }, done.map(itemRow))) : '',
    );
  }

  function editItem(it) {
    const amount = formatAmount(it.qty, it.unit);
    const text = h('input', { class: 'input', type: 'text' });
    text.value = amount ? `${amount} ${it.name}` : it.name;
    const note = h('input', { class: 'input', type: 'text', placeholder: 'Ex. : bien mûres, environ 1,2 kg…' });
    note.value = it.note || '';
    const aisle = h('select', { class: 'input' }, AISLES.map((a) => h('option', { value: a, selected: a === it.aisle }, a)));
    let store = storeOf(it);
    const storeChips = h('div', { class: 'chips wrap' });
    const renderStores = () => storeChips.replaceChildren(
      ...[NO_STORE, ...stores()].map((st) => h('button', {
        type: 'button', class: `chip${store === st ? ' active' : ''}`, onclick: () => { store = st; renderStores(); },
      }, st || 'Aucun')),
    );
    renderStores();
    openSheet({
      title: 'Modifier l’article',
      content: h('div', {},
        h('label', { class: 'field' }, h('span', {}, 'Article et quantité'), text),
        h('label', { class: 'field' }, h('span', {}, 'Commentaire'), note),
        stores().length ? h('div', { class: 'field' }, h('span', {}, 'Magasin'), storeChips) : null,
        h('label', { class: 'field' }, h('span', {}, 'Rayon'), aisle),
        h('p', { class: 'hint' }, 'Le magasin et le rayon choisis seront retenus pour les prochaines fois.')),
      actions: [
        {
          label: 'Supprimer', icon: 'trash', danger: true,
          onClick: async (sh) => {
            await deleteShoppingItems([it.id]);
            last = null;
            renderPanel();
            await sh.close();
            await reload();
          },
        },
        {
          label: 'Enregistrer', primary: true,
          onClick: async (sh) => {
            const p = parseIngredient(text.value);
            const name = capitalize((p.name || p.raw).trim());
            if (name) Object.assign(it, { name, key: ingredientKey(name), qty: p.qtyMax ?? p.qty, unit: p.unit });
            it.note = note.value.trim();
            if (aisle.value !== it.aisle) {
              it.aisle = aisle.value;
              await rememberAisle(it.name, it.aisle);
            }
            if (store !== storeOf(it)) {
              it.store = store || null;
              await rememberStore(it.name, store || null);
            }
            if (store || !it.sources?.length) await rememberProduct(it.name);
            await updateShoppingItem(it);
            await sh.close();
            last = null;
            renderPanel();
            await reload();
          },
        },
      ],
    });
  }

  async function clearChecked() {
    const removed = items.filter((i) => i.checked);
    if (!removed.length) return;
    await deleteShoppingItems(removed.map((i) => i.id));
    last = null;
    renderPanel();
    await reload();
    toast(plural(removed.length, 'article retiré', 'articles retirés'), {
      action: 'Annuler',
      onAction: async () => {
        for (const it of removed) await updateShoppingItem(it);
        await reload();
      },
    });
  }

  /** Liste en texte pour le partage, par magasin puis par rayon. */
  function asText() {
    const todo = items.filter((i) => !i.checked && (filter === 'all' || [filter, NO_STORE].includes(storeOf(i))));
    const lines = [];
    const groups = [...stores(), NO_STORE].map((st) => [st, todo.filter((i) => storeOf(i) === st)]).filter(([, g]) => g.length);
    for (const [st, g] of groups) {
      if (groups.length > 1 || st) lines.push(`== ${st || NO_STORE_LABEL} ==`);
      for (const a of AISLES) {
        const ga = g.filter((i) => (AISLES.includes(i.aisle) ? i.aisle : 'Autre') === a);
        if (!ga.length) continue;
        lines.push(a.toUpperCase());
        for (const i of ga) {
          const amount = formatAmount(i.qty, i.unit);
          lines.push(`☐ ${i.name}${amount ? ` (${amount})` : ''}${i.note ? ` — ${i.note}` : ''}`);
        }
      }
      lines.push('');
    }
    return lines.join('\n').trim();
  }

  function menu() {
    openMenu('Liste de courses', [
      {
        icon: 'share', label: 'Partager la liste', hint: filter === 'all' ? 'Par SMS, e-mail, WhatsApp…' : `Uniquement : ${filter}`,
        onClick: async () => {
          const t = asText();
          if (!t) return toast('Rien à partager.');
          try {
            if (navigator.share) return await navigator.share({ title: 'Liste de courses', text: t });
          } catch (e) {
            if (e.name === 'AbortError') return undefined;
          }
          await navigator.clipboard?.writeText(t);
          return toast('Liste copiée dans le presse-papier.');
        },
      },
      { icon: 'check', label: 'Retirer les articles cochés', onClick: clearChecked },
      { icon: 'list', label: 'Mes produits', hint: 'Produits enregistrés et leur magasin', onClick: manageProducts },
      { icon: 'store', label: 'Gérer mes magasins', hint: 'Dans les Réglages', onClick: () => { location.hash = '#/settings'; } },
      {
        icon: 'trash', label: 'Vider la liste', danger: true,
        onClick: async () => {
          if (!items.length) return;
          if (!(await confirmDialog('Supprimer tous les articles de la liste ?', { ok: 'Vider', danger: true }))) return;
          await deleteShoppingItems(items.map((i) => i.id));
          last = null;
          renderPanel();
          await reload();
        },
      },
    ]);
  }

  render();
  return { el };
}
