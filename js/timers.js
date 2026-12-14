// Minuteurs de cuisine. Ils restent affichés sur tous les écrans et survivent à un rechargement
// (l'heure de fin est enregistrée). Quand le temps est écoulé : sonnerie, vibration, notification.
import { h, icon, toast } from './ui.js';
import { formatClock } from './recipe-parse.js';

const KEY = 'popote-timers';
let timers = load();
let interval = null;
let audio = null;

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(timers));
  } catch {
    /* ignoré */
  }
}

export function initTimers() {
  render();
  if (timers.length) ensureTick();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tick();
  });
}

export function startTimer(label, seconds) {
  unlockAudio();
  askNotificationPermission();
  timers.push({ id: Date.now().toString(36), label, end: Date.now() + seconds * 1000, total: seconds, done: false });
  persist();
  render();
  ensureTick();
  toast(`Minuteur lancé : ${formatClock(seconds)}`);
}

function stopTimer(id) {
  timers = timers.filter((t) => t.id !== id);
  persist();
  render();
  if (!timers.some((t) => t.done)) stopRinging();
}

function addTime(id, seconds) {
  const t = timers.find((x) => x.id === id);
  if (!t) return;
  t.end = Math.max(Date.now(), t.end) + seconds * 1000;
  t.done = false;
  persist();
  render();
  stopRinging();
}

function ensureTick() {
  if (!interval) interval = setInterval(tick, 500);
}

function tick() {
  const now = Date.now();
  let fired = false;
  for (const t of timers) {
    if (!t.done && now >= t.end) {
      t.done = true;
      fired = true;
      notify(t);
    }
  }
  if (fired) {
    persist();
    ring();
  }
  if (!timers.length) {
    clearInterval(interval);
    interval = null;
  }
  if (fired) render();
  else updateClocks();
}

function updateClocks() {
  for (const t of timers) {
    const el = document.querySelector(`[data-timer="${t.id}"] b`);
    if (el && !t.done) el.textContent = formatClock(Math.max(0, (t.end - Date.now()) / 1000));
  }
}

function render() {
  const host = document.getElementById('timers');
  if (!host) return;
  host.replaceChildren(...timers.map((t) => {
    const left = Math.max(0, (t.end - Date.now()) / 1000);
    return h('div', { class: `timer-pill${t.done ? ' done' : ''}`, 'data-timer': t.id },
      icon('timer'),
      h('span', { class: 'timer-label' }, t.label),
      h('b', {}, t.done ? 'Terminé !' : formatClock(left)),
      t.done ? null : h('button', { type: 'button', class: 'timer-btn', 'aria-label': 'Ajouter une minute', onclick: () => addTime(t.id, 60) }, '+1'),
      h('button', { type: 'button', class: 'timer-btn', 'aria-label': 'Arrêter', onclick: () => stopTimer(t.id) }, icon('x')));
  }));
}

// ---------------------------------------------------------------------------
// Alarme

function unlockAudio() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch {
    audio = null;
  }
}

let ringTimer = null;
function ring() {
  stopRinging();
  let count = 0;
  const once = () => {
    beep();
    try {
      navigator.vibrate?.([300, 120, 300, 120, 600]);
    } catch {
      /* ignoré */
    }
    count += 1;
    if (count >= 6 || !timers.some((t) => t.done)) stopRinging();
  };
  once();
  ringTimer = setInterval(once, 2200);
}

function stopRinging() {
  clearInterval(ringTimer);
  ringTimer = null;
}

function beep() {
  if (!audio) return;
  const t0 = audio.currentTime;
  for (let i = 0; i < 3; i += 1) {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'sine';
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, t0 + i * 0.35);
    g.gain.exponentialRampToValueAtTime(0.4, t0 + i * 0.35 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.35 + 0.25);
    o.connect(g).connect(audio.destination);
    o.start(t0 + i * 0.35);
    o.stop(t0 + i * 0.35 + 0.3);
  }
}

function askNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {});
  }
}

async function notify(t) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const options = { body: `${t.label} — c'est prêt !`, tag: `timer-${t.id}`, renotify: true, vibrate: [300, 120, 300] };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification('Minuteur terminé', options);
    else new Notification('Minuteur terminé', options);
  } catch {
    /* ignoré */
  }
}
