import {
  h, icon, iconButton, navigate, goBack, openMenu, confirmDialog, toast, formatDate, haptic, refresh,
} from '../ui.js';
import {
  getRecipe, getImage, saveRecipe, deleteRecipe, markCooked, totalTime, setDraft,
} from '../store.js';
import { formatMinutes, formatServings } from '../text.js';
import {
  parseIngredient, scaledParts, isSection, sectionTitle, isNote, noteText, splitComment,
} from '../ingredients.js';
import { findTimers } from '../recipe-parse.js';
import { startTimer } from '../timers.js';
import { openAddToShoppingSheet, openPlanSheet, scaledIngredients } from '../sheets.js';

// Portions choisies et ingrédients cochés, mémorisés pendant la session (utile en cuisinant).
const sessionServings = new Map();
const sessionChecked = new Map();

export function notFound() {
  return {
    el: h('div', { class: 'empty' }, h('h2', {}, 'Recette introuvable'),
      h('a', { class: 'btn', href: '#/' }, 'Retour aux recettes')),
  };
}

/** Texte d'une étape où les durées deviennent des boutons « minuteur ». */
export function stepWithTimers(text, label) {
  const frag = document.createDocumentFragment();
  let pos = 0;
  for (const t of findTimers(text)) {
    frag.append(text.slice(pos, t.index));
    frag.append(h('button', {
      type: 'button',
      class: 'timer-link',
      title: 'Lancer un minuteur',
      onclick: (e) => {
        e.stopPropagation();
        startTimer(label, t.seconds);
      },
    }, icon('timer', 'xs'), t.label));
    pos = t.index + t.length;
  }
  frag.append(text.slice(pos));
  return frag;
}

/** Contenu d'une étape : texte (durées → minuteurs) et commentaire « // » en petit dessous. */
export function stepContent(line, label) {
  const { text, comment } = splitComment(line);
  const frag = document.createDocumentFragment();
  frag.append(stepWithTimers(text, label));
  if (comment) frag.append(h('small', { class: 'step-comment' }, stepWithTimers(comment, label)));
  return frag;
}

/** Étape en texte simple (partage, copie) : commentaire entre parenthèses, remarque à part. */
function stepAsText(line, n) {
  if (isNote(line)) return `   (${noteText(line)})`;
  const { text, comment } = splitComment(line);
  return `${n}. ${text}${comment ? ` (${comment})` : ''}`;
}

/** Contenu d'une ligne d'ingrédient : quantité en gras, texte, commentaire en petit dessous. */
export function ingredientContent(line, factor = 1) {
  const p = parseIngredient(line);
  const [q, rest] = scaledParts(p, factor);
  return h('span', { class: 'ing-text' },
    q ? h('b', {}, q) : null,
    q ? rest : p.raw.replace(/^[-–•*·]\s*/, ''),
    p.comment ? h('small', { class: 'ing-comment' }, p.comment) : null);
}

/** <li> d'une liste d'ingrédients : sous-titre (#), remarque (//) ou ingrédient. */
export function ingredientItem(line, factor = 1) {
  if (isSection(line)) return h('li', { class: 'sec' }, sectionTitle(line));
  if (isNote(line)) return h('li', { class: 'note' }, noteText(line));
  return h('li', {}, ingredientContent(line, factor));
}

/** Ligne d'ingrédient en texte simple (partage) : le commentaire passe entre parenthèses. */
function ingredientAsText(line) {
  if (isSection(line)) return `\n${sectionTitle(line)}`;
  if (isNote(line)) return `  (${noteText(line)})`;
  const { raw, comment } = parseIngredient(line);
  return `- ${raw}${comment ? ` (${comment})` : ''}`;
}

export function recipeAsText(r, servings) {
  const lines = [r.title, ''];
  if (r.servings) lines.push(`Pour ${formatServings(servings || r.servings, r.servingsUnit)}`);
  const t = totalTime(r);
  if (t) lines.push(`Temps total : ${formatMinutes(t)}`);
  lines.push('', 'INGRÉDIENTS');
  for (const l of scaledIngredients(r, servings)) lines.push(ingredientAsText(l));
  lines.push('', 'PRÉPARATION');
  let n = 0;
  for (const s of r.steps) {
    if (isSection(s)) lines.push(`\n${sectionTitle(s)}`);
    else lines.push(stepAsText(s, isNote(s) ? n : (n += 1)));
  }
  if (r.notes) lines.push('', 'NOTES', r.notes);
  if (r.source) lines.push('', r.source);
  return lines.join('\n');
}

export async function recipeView({ params: [id] }) {
  const r = getRecipe(id);
  if (!r) return notFound();
  const image = (await getImage(id)) || r.thumb || r.imageUrl;
  let servings = sessionServings.get(id) || r.servings || null;
  const checked = sessionChecked.get(id) || new Set();
  sessionChecked.set(id, checked);

  const el = h('article', { class: 'recipe' });

  // --- En-tête
  const favBtn = iconButton('heart', 'Favori', async () => {
    r.favorite = !r.favorite;
    favBtn.classList.toggle('on', r.favorite);
    haptic();
    await saveRecipe(r);
  }, r.favorite ? 'on fav' : 'fav');
  const bar = [
    iconButton('back', 'Retour', () => goBack()),
    h('div', { class: 'bar-right' }, favBtn, iconButton('more', 'Plus d’actions', () => moreMenu())),
  ];
  if (image) {
    el.append(h('div', { class: 'hero', style: { backgroundImage: `url("${image}")` } }, h('div', { class: 'hero-bar' }, bar)));
  } else {
    el.append(h('header', { class: 'topbar plain' }, bar));
  }

  const body = h('div', { class: 'detail' });
  el.append(body);
  body.append(h('h1', {}, r.title));
  if (r.description) body.append(h('p', { class: 'lead' }, r.description));

  // --- Note (étoiles)
  const stars = h('div', { class: 'stars', role: 'radiogroup', 'aria-label': 'Note' });
  const renderStars = () => stars.replaceChildren(...[1, 2, 3, 4, 5].map((n) => h('button', {
    type: 'button',
    class: n <= r.rating ? 'on' : '',
    'aria-label': `${n} étoile${n > 1 ? 's' : ''}`,
    onclick: async () => {
      r.rating = r.rating === n ? 0 : n;
      renderStars();
      haptic();
      await saveRecipe(r);
    },
  }, icon('star'))));
  renderStars();

  // --- Infos rapides
  const facts = h('div', { class: 'facts' });
  const addFact = (label, value) => value && facts.append(h('div', { class: 'fact' }, h('small', {}, label), h('b', {}, value)));
  addFact('Préparation', formatMinutes(r.prepTime));
  addFact('Cuisson', formatMinutes(r.cookTime));
  addFact('Repos', formatMinutes(r.restTime));
  const t = totalTime(r);
  const parts = [r.prepTime, r.cookTime, r.restTime].filter(Boolean).length;
  if (t && (parts !== 1 || r.totalTime)) addFact('Total', formatMinutes(t));
  body.append(h('div', { class: 'facts-row' }, facts, stars));

  if (r.tags.length) {
    body.append(h('div', { class: 'tags' }, r.tags.map((tag) => h('span', { class: 'tag' }, tag))));
  }

  // --- Actions principales
  body.append(h('div', { class: 'actions' },
    h('button', { class: 'btn primary', type: 'button', onclick: () => navigate(`#/cook/${id}${servings ? `?s=${servings}` : ''}`) }, icon('play'), 'Cuisiner'),
    h('button', {
      class: 'btn', type: 'button',
      onclick: () => openAddToShoppingSheet([{ title: r.title, lines: scaledIngredients(r, servings) }]),
    }, icon('cart'), 'Courses'),
    h('button', { class: 'btn', type: 'button', onclick: () => openPlanSheet(r, { servings }) }, icon('calendar'), 'Planifier')));

  // --- Ingrédients
  const ingList = h('ul', { class: 'ing-list' });
  const servingsLabel = h('b');
  const factor = () => (r.servings && servings ? servings / r.servings : 1);
  const renderIngredients = () => {
    servingsLabel.textContent = servings ? formatServings(servings, r.servingsUnit) : '';
    ingList.replaceChildren(...r.ingredients.map((line, i) => {
      if (isSection(line) || isNote(line)) return ingredientItem(line);
      const li = h('li', { class: checked.has(i) ? 'done' : '' },
        h('span', { class: 'tick' }, icon('check')),
        ingredientContent(line, factor()));
      li.addEventListener('click', () => {
        if (checked.has(i)) checked.delete(i);
        else checked.add(i);
        li.classList.toggle('done');
      });
      return li;
    }));
  };
  const setServings = (n) => {
    servings = Math.max(1, n);
    sessionServings.set(id, servings);
    renderIngredients();
  };
  const stepper = r.servings
    ? h('div', { class: 'stepper' },
      iconButton('minus', 'Moins de portions', () => setServings(servings - 1)),
      servingsLabel,
      iconButton('plus', 'Plus de portions', () => setServings(servings + 1)))
    : null;
  renderIngredients();
  body.append(h('section', { class: 'section' }, h('div', { class: 'section-head' }, h('h2', {}, 'Ingrédients'), stepper), ingList));

  // --- Étapes
  if (r.steps.length) {
    let n = 0;
    const ol = h('ol', { class: 'steps' }, r.steps.map((s) => {
      if (isSection(s)) return h('li', { class: 'sec' }, sectionTitle(s));
      // « // … » en début de ligne : remarque sans numéro, rattachée à l'étape précédente.
      if (isNote(s)) return h('li', { class: 'note' }, stepWithTimers(noteText(s), `${r.title} · étape ${n || 1}`));
      n += 1;
      return h('li', {}, stepContent(s, `${r.title} · étape ${n}`));
    }));
    body.append(h('section', { class: 'section' }, h('h2', {}, 'Préparation'), ol));
  }

  if (r.notes) body.append(h('section', { class: 'section' }, h('h2', {}, 'Notes'), h('p', { class: 'notes' }, r.notes)));

  // --- Pied : source et historique
  const foot = h('div', { class: 'foot' });
  if (r.source) {
    let host = r.source;
    try {
      host = new URL(r.source).hostname.replace(/^www\./, '');
    } catch {
      /* texte libre */
    }
    foot.append(h('a', { href: r.source, target: '_blank', rel: 'noopener' }, icon('link', 'xs'), `Source : ${host}`));
  }
  foot.append(h('p', {}, r.cookedCount
    ? `Cuisinée ${r.cookedCount} fois · dernière fois le ${formatDate(r.lastCooked)}`
    : 'Pas encore cuisinée'));
  foot.append(h('p', {}, `Ajoutée le ${formatDate(r.createdAt)}`));
  body.append(foot);

  // --- Menu « … »
  function moreMenu() {
    openMenu(r.title, [
      { icon: 'edit', label: 'Modifier', onClick: () => navigate(`#/edit/${id}`) },
      { icon: 'check', label: 'J’ai cuisiné cette recette', hint: r.cookedCount ? `Déjà ${r.cookedCount} fois` : null, onClick: async () => { await markCooked(id); toast('Bien noté, bon appétit !'); refresh(); } },
      { icon: 'share', label: 'Partager', onClick: () => share() },
      { icon: 'copy', label: 'Dupliquer', hint: 'Pour créer une variante', onClick: () => duplicate() },
      { icon: 'printer', label: 'Imprimer', onClick: () => setTimeout(() => window.print(), 300) },
      { icon: 'trash', label: 'Supprimer', danger: true, onClick: () => remove() },
    ]);
  }

  async function share() {
    const text = recipeAsText(r, servings);
    try {
      if (navigator.share) {
        await navigator.share({ title: r.title, text });
        return;
      }
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast('Recette copiée dans le presse-papier.');
    } catch {
      toast('Partage impossible sur cet appareil.');
    }
  }

  async function duplicate() {
    const full = await getImage(id);
    const { id: _old, createdAt, updatedAt, cookedCount, lastCooked, ...rest } = r;
    setDraft({ ...rest, title: `${r.title} (variante)`, imageData: full ? { full, thumb: r.thumb } : null, favorite: false });
    navigate('#/new?draft=1');
  }

  async function remove() {
    const ok = await confirmDialog(`Supprimer « ${r.title} » ? Cette action est définitive.`, { ok: 'Supprimer', danger: true });
    if (!ok) return;
    await deleteRecipe(id);
    toast('Recette supprimée.');
    navigate('#/', { replace: true });
  }

  return { el };
}
