// Briques d'interface : création d'éléments, icônes, toasts, feuilles (bottom sheets), dialogues.

const ICONS = {
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  next: '<path d="m9 18 6-6-6-6"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  star: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
  play: '<path d="m6 3 14 9-14 9V3z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  shuffle: '<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/>',
  more: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  timer: '<path d="M10 2h4M12 14l3-3"/><circle cx="12" cy="14" r="8"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  printer: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  text: '<path d="M17 6.1H3M21 12.1H3M15.1 18H3"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>',
  chef: '<path d="M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z"/><path d="M6 17h12"/>',
  store: '<path d="M3 9l1.5-5h15L21 9"/><path d="M3 9h18v1a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M5 12.5V20h14v-7.5"/><path d="M10 20v-5h4v5"/>',
  jar: '<path d="M8 2h8v3H8z"/><path d="M7 5h10a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M5 11h14"/>',
  sparkles: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/>',
};

export function icon(name, cls = '') {
  const s = document.createElement('span');
  s.className = `icon ${cls}`.trim();
  s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  return s;
}

/** h('button', { class: 'btn', onclick }, 'Texte', icon('plus')) */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value' || k === 'checked' || k === 'selected' || k === 'disabled') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function iconButton(name, label, onclick, cls = '') {
  return h('button', { class: `icon-btn ${cls}`.trim(), type: 'button', 'aria-label': label, title: label, onclick }, icon(name));
}

export function uid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export function debounce(fn, ms) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

export function haptic(ms = 10) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* ignoré */
  }
}

// ---------------------------------------------------------------------------
// Toasts

export function toast(message, { action, onAction, duration = 2800 } = {}) {
  const host = document.getElementById('toasts');
  const el = h('div', { class: 'toast', role: 'status' }, h('span', {}, message));
  if (action) {
    el.append(h('button', {
      class: 'toast-action',
      type: 'button',
      onclick: () => {
        onAction?.();
        remove();
      },
    }, action));
  }
  host.append(el);
  const timer = setTimeout(remove, duration);
  function remove() {
    clearTimeout(timer);
    el.classList.add('out');
    setTimeout(() => el.remove(), 200);
  }
}

// ---------------------------------------------------------------------------
// Feuilles modales. Le bouton « retour » d'Android ferme la feuille au lieu de quitter l'écran.

const openSheets = [];
let pendingBacks = 0;
window.addEventListener('popstate', () => {
  if (pendingBacks > 0) {
    pendingBacks -= 1;
    return;
  }
  const top = openSheets[openSheets.length - 1];
  if (top && !top.closing) top.dismiss(true);
});

/**
 * openSheet({ title, content, actions }) → { el, close(): Promise }
 * content : élément ou fonction (sheet) => élément
 */
export function openSheet({ title, content, actions = [], className = '', center = false, onClose } = {}) {
  const body = h('div', { class: 'sheet-body' });
  const sheet = h('div', { class: `sheet ${className}`.trim(), role: 'dialog', 'aria-modal': 'true' },
    center ? null : h('div', { class: 'grab' }),
    title ? h('div', { class: 'sheet-head' }, h('h2', {}, title), iconButton('x', 'Fermer', () => api.close())) : null,
    body);
  const overlay = h('div', { class: `overlay${center ? ' center' : ''}` }, sheet);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) api.close();
  });

  let resolveClosed;
  const closed = new Promise((r) => (resolveClosed = r));
  const api = {
    el: sheet,
    body,
    closing: false,
    closed,
    dismiss(fromPop) {
      if (api.closing) return closed;
      api.closing = true;
      const i = openSheets.indexOf(api);
      if (i >= 0) openSheets.splice(i, 1);
      overlay.classList.add('out');
      setTimeout(() => overlay.remove(), 180);
      document.body.classList.toggle('sheet-open', openSheets.length > 0);
      onClose?.();
      if (fromPop) resolveClosed();
      else {
        // On retire l'entrée d'historique ajoutée à l'ouverture.
        const done = () => {
          window.removeEventListener('popstate', done);
          resolveClosed();
        };
        window.addEventListener('popstate', done);
        pendingBacks += 1;
        history.back();
      }
      return closed;
    },
    close() {
      return api.dismiss(false);
    },
  };

  const c = typeof content === 'function' ? content(api) : content;
  if (c) body.append(c);
  if (actions.length) {
    body.append(h('div', { class: 'sheet-actions' }, actions.map((a) => a instanceof Node ? a : h('button', {
      class: `btn ${a.primary ? 'primary' : ''} ${a.danger ? 'danger' : ''}`,
      type: 'button',
      onclick: () => a.onClick?.(api),
    }, a.icon ? icon(a.icon) : null, a.label))));
  }

  document.body.append(overlay);
  document.body.classList.add('sheet-open');
  openSheets.push(api);
  history.pushState({ sheet: true }, '');
  return api;
}

/** Liste d'actions (menu) dans une feuille. */
export function openMenu(title, items) {
  return openSheet({
    title,
    content: (sheet) => h('div', { class: 'menu' }, items.filter(Boolean).map((it) => h('button', {
      class: `menu-item ${it.danger ? 'danger' : ''}`,
      type: 'button',
      onclick: async () => {
        await sheet.close();
        it.onClick();
      },
    }, icon(it.icon), h('span', {}, it.label), it.hint ? h('small', {}, it.hint) : null))),
  });
}

export function confirmDialog(message, { ok = 'Confirmer', cancel = 'Annuler', danger = false, title = '' } = {}) {
  return new Promise((resolve) => {
    let result = false;
    const s = openSheet({
      title,
      center: true,
      className: 'dialog',
      content: h('p', { class: 'dialog-text' }, message),
      actions: [
        { label: cancel, onClick: (sh) => sh.close() },
        { label: ok, primary: !danger, danger, onClick: (sh) => { result = true; sh.close(); } },
      ],
    });
    s.closed.then(() => resolve(result));
  });
}

export function promptDialog(title, { value = '', placeholder = '', ok = 'Valider', multiline = false } = {}) {
  return new Promise((resolve) => {
    let result = null;
    const input = multiline
      ? h('textarea', { class: 'input', placeholder, rows: 4 })
      : h('input', { class: 'input', placeholder, type: 'text' });
    input.value = value;
    const s = openSheet({
      title,
      center: true,
      className: 'dialog',
      content: input,
      actions: [
        { label: 'Annuler', onClick: (sh) => sh.close() },
        { label: ok, primary: true, onClick: (sh) => { result = input.value; sh.close(); } },
      ],
    });
    s.closed.then(() => resolve(result));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !multiline) {
        result = input.value;
        s.close();
      }
    });
    setTimeout(() => input.focus(), 250);
  });
}

// ---------------------------------------------------------------------------
// Navigation

/** Redessine l'écran courant (après une modification des données). */
export function refresh() {
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

export function navigate(hash, { replace = false } = {}) {
  if (replace) location.replace(hash);
  else location.hash = hash;
}

let navCount = 0;
export function countNavigation() {
  navCount += 1;
}
/** Retour à l'écran précédent, ou à l'accueil si l'appli a été ouverte directement ici. */
export function goBack(fallback = '#/') {
  if (navCount > 1) history.back();
  else location.replace(fallback);
}

export function formatDate(ts, opts = { day: 'numeric', month: 'long', year: 'numeric' }) {
  if (!ts) return '';
  return new Date(ts).toLocaleDateString('fr-FR', opts);
}

export function plural(n, one, many) {
  return `${n} ${n > 1 ? many : one}`;
}
