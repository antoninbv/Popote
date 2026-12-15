// Mode cuisine : une étape à la fois, en grand, écran maintenu allumé.
import { h, icon, iconButton, goBack, openSheet, toast, haptic } from '../ui.js';
import { getRecipe, markCooked } from '../store.js';
import { isSection, sectionTitle, isNote, noteText } from '../ingredients.js';
import { scaledIngredients } from '../sheets.js';
import { formatServings } from '../text.js';
import { notFound, stepWithTimers, stepContent, ingredientItem } from './recipe.js';

export async function cookView({ params: [id], query }) {
  const r = getRecipe(id);
  if (!r) return notFound();
  const servings = Number(query.get('s')) || r.servings;

  // Les sous-titres (« # La pâte ») sont rattachés aux étapes qui suivent.
  // Les remarques (« // … ») s'affichent sous l'étape précédente (ou la première, si elles sont en tête).
  const steps = [];
  let section = '';
  let pendingNotes = [];
  for (const s of r.steps) {
    if (isSection(s)) section = sectionTitle(s);
    else if (isNote(s)) {
      if (steps.length) steps[steps.length - 1].notes.push(noteText(s));
      else pendingNotes.push(noteText(s));
    } else {
      steps.push({ text: s, section, notes: pendingNotes });
      pendingNotes = [];
    }
  }
  let index = 0;
  const finished = () => index >= steps.length;

  const el = h('div', { class: 'cook' });
  const progress = h('div');
  const stage = h('div', { class: 'stage' });
  const prev = h('button', { class: 'btn', type: 'button', onclick: () => go(-1) }, icon('back'), 'Précédent');
  const next = h('button', { class: 'btn primary', type: 'button', onclick: () => go(1) });

  el.append(
    h('div', { class: 'cook-top' },
      iconButton('x', 'Quitter le mode cuisine', () => goBack(`#/recipe/${id}`)),
      h('div', { class: 'cook-title' }, r.title),
      h('button', { class: 'btn small', type: 'button', onclick: showIngredients }, icon('list'), 'Ingrédients')),
    h('div', { class: 'progress' }, progress),
    stage,
    h('div', { class: 'nav' }, prev, next),
  );

  function render() {
    progress.style.width = `${steps.length ? (Math.min(index, steps.length) / steps.length) * 100 : 100}%`;
    prev.disabled = index === 0;
    if (!steps.length) {
      stage.replaceChildren(h('p', { class: 'step-text' }, 'Cette recette n’a pas encore d’étapes.'));
      next.replaceChildren('Terminer');
      return;
    }
    if (finished()) {
      stage.replaceChildren(h('div', { class: 'done-screen' },
        h('div', { class: 'empty-icon' }, icon('chef')),
        h('h2', {}, 'Bon appétit !'),
        h('p', {}, 'Notez que vous avez cuisiné cette recette pour retrouver vos classiques.'),
        h('button', {
          class: 'btn primary', type: 'button',
          onclick: async () => {
            await markCooked(id);
            toast('Bien noté !');
            goBack(`#/recipe/${id}`);
          },
        }, icon('check'), 'J’ai cuisiné cette recette')));
      next.replaceChildren('Fermer');
      return;
    }
    const s = steps[index];
    stage.replaceChildren(
      h('div', { class: 'step-num' }, `Étape ${index + 1} sur ${steps.length}${s.section ? ` · ${s.section}` : ''}`),
      h('p', { class: 'step-text' }, stepContent(s.text, `Étape ${index + 1}`)),
      ...s.notes.map((note) => h('p', { class: 'step-note' }, stepWithTimers(note, `Étape ${index + 1}`))),
    );
    stage.scrollTop = 0;
    next.replaceChildren(index === steps.length - 1 ? 'Terminé' : 'Suivant', icon('next'));
  }

  function go(delta) {
    if (delta > 0 && (finished() || !steps.length)) {
      goBack(`#/recipe/${id}`);
      return;
    }
    index = Math.max(0, Math.min(steps.length, index + delta));
    haptic(8);
    render();
  }

  function showIngredients() {
    const lines = scaledIngredients(r, servings);
    openSheet({
      title: `Ingrédients${servings ? ` · ${formatServings(servings, r.servingsUnit)}` : ''}`,
      content: h('ul', { class: 'ing-list compact' }, lines.map((l) => ingredientItem(l))),
    });
  }

  // Balayage gauche/droite et flèches du clavier.
  let x0 = null;
  let y0 = null;
  el.addEventListener('touchstart', (e) => {
    x0 = e.touches[0].clientX;
    y0 = e.touches[0].clientY;
  }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0;
    const dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  });
  const onKey = (e) => {
    if (document.body.classList.contains('sheet-open')) return;
    if (e.key === 'ArrowRight' || e.key === ' ') go(1);
    if (e.key === 'ArrowLeft') go(-1);
  };
  document.addEventListener('keydown', onKey);

  // Écran toujours allumé pendant qu'on cuisine.
  let lock = null;
  const acquire = async () => {
    try {
      if ('wakeLock' in navigator && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen');
    } catch {
      lock = null;
    }
  };
  const onVisible = () => document.visibilityState === 'visible' && acquire();
  document.addEventListener('visibilitychange', onVisible);
  acquire();
  document.body.classList.add('cooking');

  render();
  return {
    el,
    cleanup() {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisible);
      document.body.classList.remove('cooking');
      lock?.release?.().catch(() => {});
    },
  };
}
