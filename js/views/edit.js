import { h, icon, iconButton, navigate, goBack, confirmDialog, toast, uid } from '../ui.js';
import {
  getRecipe, saveRecipe, takeDraft, setImage, knownTags, getImage, requestPersistence,
} from '../store.js';
import { makeImageSet } from '../importer.js';
import { capitalize, searchKey, SERVING_UNITS, normalizeServingsUnit } from '../text.js';
import { notFound } from './recipe.js';

function linesOf(text) {
  return text.split('\n').map((l) => l.trim()).filter(Boolean);
}

function numberOrNull(v) {
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

// Durée : un nombre + une unité (min, h, jours), pour ne pas convertir « une nuit » en minutes de tête.
const DURATION_UNITS = [['min', 1], ['h', 60], ['j', 1440]];

function durationField(minutes) {
  let unit = 'min';
  if (minutes && minutes % 1440 === 0) unit = 'j';
  else if (minutes && minutes % 60 === 0) unit = 'h';
  const factor = (u) => DURATION_UNITS.find(([k]) => k === u)[1];
  const num = h('input', { class: 'input', type: 'text', inputmode: 'decimal', placeholder: '–', 'aria-label': 'Durée' });
  num.value = minutes ? String(minutes / factor(unit)).replace('.', ',') : '';
  const sel = h('select', { class: 'input', 'aria-label': 'Unité de durée' },
    ...DURATION_UNITS.map(([u]) => h('option', { value: u }, u)));
  sel.value = unit;
  return {
    el: h('div', { class: 'duration' }, num, sel),
    minutes: () => {
      const n = numberOrNull(num.value);
      return n ? Math.round(n * factor(sel.value)) : null;
    },
  };
}

export async function editView({ params: [id], query }) {
  const isNew = !id;
  let r;
  let draftNotice = null;
  if (id) {
    const existing = getRecipe(id);
    if (!existing) return notFound();
    r = structuredClone(existing);
  } else {
    const d = query.get('draft') ? takeDraft() : null;
    r = { id: uid(), ingredients: [], steps: [], tags: [], ...(d || {}) };
    if (d?.partial) draftNotice = 'La page ne contient pas de recette structurée : seuls le titre et la photo ont été récupérés. Complétez le reste à la main.';
    else if (d) draftNotice = 'Recette importée : vérifiez-la, puis enregistrez.';
  }

  // Photo : { full, thumb } à enregistrer, 'remove' pour supprimer, null = inchangée.
  let imageChange = r.imageData || null;
  delete r.imageData;
  let preview = imageChange?.thumb || r.thumb || r.imageUrl || null;
  if (!isNew && !preview) preview = await getImage(r.id);
  let dirty = !!imageChange || !!draftNotice;

  const el = h('form', { class: 'edit', novalidate: true });
  el.addEventListener('input', () => (dirty = true));
  el.addEventListener('submit', (e) => {
    e.preventDefault();
    save();
  });

  const cancel = async () => {
    if (dirty && !(await confirmDialog('Abandonner les modifications ?', { ok: 'Abandonner', danger: true }))) return;
    dirty = false;
    goBack(isNew ? '#/' : `#/recipe/${r.id}`);
  };

  el.append(h('header', { class: 'topbar' },
    iconButton('x', 'Annuler', cancel),
    h('h1', { class: 'small' }, isNew ? 'Nouvelle recette' : 'Modifier'),
    h('button', { class: 'btn primary small', type: 'submit' }, 'Enregistrer')));

  const body = h('div', { class: 'form-body' });
  el.append(body);
  if (draftNotice) body.append(h('p', { class: 'notice' }, draftNotice));

  // --- Photo
  const photo = h('div', { class: 'photo-field' });
  const fileInput = h('input', { type: 'file', accept: 'image/*', hidden: true });
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files?.[0];
    if (!f) return;
    try {
      imageChange = await makeImageSet(f);
      preview = imageChange.thumb;
      dirty = true;
      renderPhoto();
    } catch {
      toast('Impossible de lire cette image.');
    }
    fileInput.value = '';
  });
  const renderPhoto = () => {
    photo.replaceChildren(
      h('div', { class: `photo-preview${preview ? '' : ' empty'}`, style: preview ? { backgroundImage: `url("${preview}")` } : null, onclick: () => fileInput.click() },
        preview ? null : h('span', {}, icon('camera'), 'Ajouter une photo')),
      preview ? h('div', { class: 'photo-actions' },
        h('button', { class: 'btn small', type: 'button', onclick: () => fileInput.click() }, icon('camera'), 'Changer'),
        h('button', { class: 'btn small ghost', type: 'button', onclick: () => { imageChange = 'remove'; preview = null; dirty = true; renderPhoto(); } }, icon('trash'), 'Retirer')) : '',
      fileInput);
  };
  renderPhoto();
  body.append(photo);

  // --- Champs
  const field = (label, input, hint) => h('label', { class: 'field' }, h('span', {}, label), input, hint ? h('small', { class: 'hint' }, hint) : null);
  const input = (value, attrs = {}) => {
    const i = h('input', { class: 'input', type: 'text', ...attrs });
    i.value = value ?? '';
    return i;
  };
  const area = (value, attrs = {}) => {
    const t = h('textarea', { class: 'input', ...attrs });
    t.value = value ?? '';
    // Le champ grandit avec son contenu, sans plafond : un champ qui défile à l'intérieur de la page
    // fait perdre de vue la ligne en cours de saisie.
    const rows = attrs.rows || 2;
    t.style.minHeight = `calc(${rows} * 1.55em + 26px)`;
    // En écrivant à la fin du texte, garder un peu de marge sous la ligne en cours (au-dessus du clavier),
    // au lieu de la laisser collée au bord de l'écran.
    t.addEventListener('input', () => requestAnimationFrame(() => {
      if (document.activeElement !== t || t.selectionEnd < t.value.length) return;
      const vv = window.visualViewport;
      const visibleBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
      const overflow = t.getBoundingClientRect().bottom - visibleBottom + 24;
      if (overflow > 0) window.scrollBy(0, overflow);
    }));
    if (CSS.supports?.('field-sizing', 'content')) {
      // Navigateurs récents (Chrome Android 123+) : le navigateur s'en charge, aucun saut d'écran.
      t.style.fieldSizing = 'content';
      return t;
    }
    const grow = () => {
      // Réduire le champ pour le mesurer raccourcit la page un instant : le navigateur remonterait
      // alors l'écran. On mémorise la position de défilement et on la remet aussitôt.
      const y = window.scrollY;
      t.style.height = 'auto';
      t.style.height = `${t.scrollHeight + 2}px`;
      if (window.scrollY !== y) window.scrollTo(0, y);
    };
    t.addEventListener('input', grow);
    requestAnimationFrame(grow);
    return t;
  };

  const title = input(r.title, { placeholder: 'Ex. : Lasagnes de mamie', required: true, enterkeyhint: 'next' });
  const description = area(r.description, { rows: 2, placeholder: 'Une phrase pour la décrire (facultatif)' });
  const servings = input(r.servings, { inputmode: 'numeric', placeholder: '4' });
  // Unité des portions : liste déroulante (personnes par défaut), « Autre… » pour une unité libre (crêpes, cookies…).
  const OTHER = '__autre';
  const currentUnit = normalizeServingsUnit(r.servingsUnit) || 'personnes';
  const isOther = !SERVING_UNITS.includes(currentUnit);
  const unitSelect = h('select', { class: 'input' },
    ...SERVING_UNITS.map((u) => h('option', { value: u }, capitalize(u))),
    h('option', { value: OTHER }, 'Autre…'));
  unitSelect.value = isOther ? OTHER : currentUnit;
  const unitOther = input(isOther ? currentUnit : '', { placeholder: 'Ex. : crêpes, cookies, bocaux…', autocapitalize: 'none' });
  const unitOtherField = field('Autre unité', unitOther);
  unitOtherField.hidden = !isOther;
  unitSelect.addEventListener('change', () => {
    unitOtherField.hidden = unitSelect.value !== OTHER;
    if (!unitOtherField.hidden) unitOther.focus();
  });
  const prep = durationField(r.prepTime);
  const cook = durationField(r.cookTime);
  const rest = durationField(r.restTime);
  const ingredients = area(r.ingredients.join('\n'), { rows: 8, placeholder: '200 g de farine\n3 œufs\n1 rôti de porc // environ 1,2 kg\n# Pour la sauce\n20 cl de crème' });
  const steps = area(r.steps.join('\n'), { rows: 8, placeholder: 'Préchauffer le four à 180 °C.\nMélanger la farine et les œufs.\nCuire 25 min.' });
  const notes = area(r.notes, { rows: 3, placeholder: 'Astuces, variantes, avec quoi la servir…' });
  const source = input(r.source, { type: 'url', inputmode: 'url', placeholder: 'https://…' });

  // Mots-clés : puces + suggestions
  let tags = [...(r.tags || [])];
  // Le champ de saisie n'est jamais déplacé ni recréé : sur mobile, ça fermerait le clavier
  // et ferait perdre la saisie en cours. Seules les puces et les suggestions sont redessinées.
  const tagInput = input('', { placeholder: 'Nouveau mot-clé…', enterkeyhint: 'done', autocapitalize: 'sentences' });
  const tagChips = h('div', { class: 'tag-chips' });
  const suggestions = h('div', { class: 'chips wrap' });
  const addBtn = h('button', { class: 'btn small', type: 'button', onclick: () => { addTag(tagInput.value); tagInput.focus(); } }, icon('plus'), 'Ajouter');
  const tagBox = h('div', { class: 'tag-editor' }, tagChips, h('div', { class: 'tag-input-row' }, tagInput, addBtn));
  const addTag = (t) => {
    const v = capitalize(String(t).trim().replace(/[,;]+$/, ''));
    if (!v) return;
    if (!tags.some((x) => searchKey(x) === searchKey(v))) tags.push(v);
    tagInput.value = '';
    dirty = true;
    renderTagChips();
    renderSuggestions();
  };
  const renderTagChips = () => {
    tagChips.replaceChildren(...tags.map((t) => h('span', { class: 'tag removable' }, t,
      h('button', {
        type: 'button', 'aria-label': `Retirer ${t}`,
        onclick: () => { tags = tags.filter((x) => x !== t); dirty = true; renderTagChips(); renderSuggestions(); },
      }, icon('x', 'xs')))));
    tagChips.hidden = !tags.length;
  };
  const renderSuggestions = () => {
    const q = searchKey(tagInput.value);
    const pool = knownTags().sort((a, b) => b.count - a.count).map((t) => t.name);
    suggestions.replaceChildren(...pool
      .filter((t) => !tags.some((x) => searchKey(x) === searchKey(t)) && (!q || searchKey(t).includes(q)))
      .slice(0, 12)
      .map((t) => h('button', { type: 'button', class: 'chip small', onclick: () => addTag(t) }, `+ ${t}`)));
  };
  tagInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault(); // sinon « Entrée » enverrait le formulaire
      addTag(tagInput.value);
    }
  });
  tagInput.addEventListener('input', () => {
    // Une virgule tapée valide le mot-clé (pratique au clavier) ; le reste du temps on filtre les suggestions.
    if (/[,;]/.test(tagInput.value)) {
      const parts = tagInput.value.split(/[,;]/);
      const last = parts.pop();
      parts.forEach(addTag);
      tagInput.value = last;
    }
    renderSuggestions();
  });
  renderTagChips();
  renderSuggestions();

  // Note
  let rating = r.rating || 0;
  const stars = h('div', { class: 'stars' });
  const renderStars = () => stars.replaceChildren(...[1, 2, 3, 4, 5].map((n) => h('button', {
    type: 'button', class: n <= rating ? 'on' : '', 'aria-label': `${n} étoiles`,
    onclick: () => { rating = rating === n ? 0 : n; dirty = true; renderStars(); },
  }, icon('star'))));
  renderStars();

  body.append(
    field('Titre', title),
    field('Description', description),
    h('div', { class: 'row' }, field('Portions', servings), field('Unité', unitSelect)),
    unitOtherField,
    h('div', { class: 'row three' }, field('Préparation', prep.el), field('Cuisson', cook.el), field('Repos', rest.el)),
    field('Ingrédients', ingredients, 'Un ingrédient par ligne. « # Pour la pâte » crée un sous-titre. « // » ajoute un commentaire : « 1 rôti de porc // environ 1,2 kg ». Une ligne qui commence par « // » est une remarque.'),
    field('Étapes', steps, 'Une étape par ligne. Les durées (« 10 min ») deviendront des minuteurs. « # » crée un sous-titre, « // » ajoute un commentaire : « Cuire 25 min // jusqu’à ce que ce soit doré ». Une ligne qui commence par « // » est une remarque.'),
    h('div', { class: 'field' }, h('span', {}, 'Mots-clés'), tagBox, suggestions),
    h('div', { class: 'field' }, h('span', {}, 'Ma note'), stars),
    field('Notes personnelles', notes),
    field('Source', source),
    h('button', { class: 'btn primary block', type: 'submit' }, icon('check'), 'Enregistrer la recette'),
  );

  async function save() {
    const t = title.value.trim();
    if (!t) {
      title.focus();
      toast('Donnez un titre à la recette.');
      return;
    }
    if (tagInput.value.trim()) addTag(tagInput.value);
    const rec = {
      ...r,
      title: t,
      description: description.value.trim(),
      servings: numberOrNull(servings.value) ? Math.round(numberOrNull(servings.value)) : null,
      servingsUnit: unitSelect.value === OTHER ? normalizeServingsUnit(unitOther.value) : unitSelect.value,
      prepTime: prep.minutes(),
      cookTime: cook.minutes(),
      restTime: rest.minutes(),
      ingredients: linesOf(ingredients.value),
      steps: linesOf(steps.value),
      tags,
      notes: notes.value.trim(),
      source: source.value.trim(),
      rating,
    };
    // Le temps total importé n'a plus de sens si on renseigne le détail.
    if (rec.prepTime || rec.cookTime || rec.restTime) rec.totalTime = null;
    if (imageChange === 'remove') {
      rec.thumb = null;
      rec.imageUrl = null;
      await setImage(rec.id, null);
    } else if (imageChange) {
      rec.thumb = imageChange.thumb;
      rec.imageUrl = null;
      await setImage(rec.id, imageChange.full);
    }
    delete rec.partial;
    await saveRecipe(rec);
    dirty = false;
    if (isNew) requestPersistence();
    toast(isNew ? 'Recette ajoutée !' : 'Modifications enregistrées.');
    // Modification : on revient à la fiche (déjà dans l'historique). Création : on remplace le formulaire par la fiche.
    if (isNew) navigate(`#/recipe/${rec.id}`, { replace: true });
    else goBack(`#/recipe/${rec.id}`);
  }

  // Protection contre la perte de saisie (fermeture de l'onglet).
  const beforeUnload = (e) => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  };
  window.addEventListener('beforeunload', beforeUnload);

  return { el, cleanup: () => window.removeEventListener('beforeunload', beforeUnload) };
}
