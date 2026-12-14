// Gestion des mots-clés en dehors d'une recette : créer, renommer (ou fusionner), supprimer.
import {
  h, icon, iconButton, goBack, toast, confirmDialog, promptDialog, plural,
} from '../ui.js';
import { knownTags, addTagToList, renameTag, deleteTag } from '../store.js';
import { searchKey } from '../text.js';

export async function tagsView() {
  const el = h('div', { class: 'tags-view' });
  const list = h('div', { class: 'items' });
  const countEl = h('p', { class: 'muted small-pad' });

  el.append(h('header', { class: 'topbar' },
    iconButton('back', 'Retour', () => goBack('#/settings')),
    h('h1', {}, 'Mots-clés')));

  const input = h('input', { type: 'text', placeholder: 'Nouveau mot-clé (ex. Hiver)', enterkeyhint: 'done', autocapitalize: 'sentences', 'aria-label': 'Nouveau mot-clé' });
  const form = h('form', { class: 'add-item' }, input,
    h('button', { class: 'icon-btn accent', type: 'submit', 'aria-label': 'Ajouter' }, icon('plus')));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    if (knownTags().some((t) => searchKey(t.name) === searchKey(name))) {
      toast('Ce mot-clé existe déjà.');
      return;
    }
    const t = await addTagToList(name);
    input.value = '';
    render();
    toast(`« ${t} » ajouté. Il sera proposé dans vos recettes.`);
  });

  el.append(form,
    h('p', { class: 'hint small-pad' }, 'Les mots-clés servent à filtrer vos recettes sur l’accueil. Renommer ou supprimer un mot-clé modifie toutes les recettes qui l’utilisent.'),
    countEl, list);

  function render() {
    const tags = knownTags();
    countEl.textContent = plural(tags.length, 'mot-clé', 'mots-clés');
    list.replaceChildren(...tags.map((t) => h('div', { class: 'item tag-row' },
      h('div', { class: 'txt' },
        h('div', {}, t.name),
        h('small', {}, t.count ? plural(t.count, 'recette', 'recettes') : 'Aucune recette pour le moment')),
      t.count ? h('a', { class: 'icon-btn sm', href: `#/?tag=${encodeURIComponent(t.name)}`, 'aria-label': `Voir les recettes « ${t.name} »`, title: 'Voir les recettes' }, icon('book')) : null,
      iconButton('edit', `Renommer ${t.name}`, () => rename(t), 'sm'),
      iconButton('trash', `Supprimer ${t.name}`, () => remove(t), 'sm'))));
    if (!tags.length) list.replaceChildren(h('p', { class: 'muted center' }, 'Aucun mot-clé.'));
  }

  async function rename(t) {
    const name = await promptDialog(`Renommer « ${t.name} »`, { value: t.name, ok: 'Renommer' });
    if (name == null || !name.trim() || name.trim() === t.name) return;
    const target = knownTags().find((x) => searchKey(x.name) === searchKey(name) && searchKey(x.name) !== searchKey(t.name));
    if (target && !(await confirmDialog(`« ${target.name} » existe déjà. Fusionner « ${t.name} » avec « ${target.name} » ?`, { ok: 'Fusionner' }))) return;
    const n = await renameTag(t.name, name);
    render();
    toast(n ? `Mot-clé mis à jour dans ${plural(n, 'recette', 'recettes')}.` : 'Mot-clé renommé.');
  }

  async function remove(t) {
    const msg = t.count
      ? `Supprimer « ${t.name} » ? Il sera retiré de ${plural(t.count, 'recette', 'recettes')} (les recettes ne sont pas supprimées).`
      : `Supprimer « ${t.name} » ?`;
    if (!(await confirmDialog(msg, { ok: 'Supprimer', danger: true }))) return;
    await deleteTag(t.name);
    render();
    toast('Mot-clé supprimé.');
  }

  render();
  return { el };
}
