// Enregistrement du service worker (fonctionnement hors ligne) et mises à jour.
import { h } from './ui.js';

let registration = null;
let reloading = false;

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    registration = await navigator.serviceWorker.register('sw.js');
  } catch (e) {
    console.warn('Service worker non enregistré', e);
    return;
  }
  // Une nouvelle version a été téléchargée pendant que l'appli était ouverte.
  if (registration.waiting && navigator.serviceWorker.controller) showUpdateBanner(registration.waiting);
  registration.addEventListener('updatefound', () => {
    const sw = registration.installing;
    sw?.addEventListener('statechange', () => {
      if (sw.state === 'installed' && navigator.serviceWorker.controller) showUpdateBanner(sw);
    });
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) location.reload();
  });
  // Vérifie les mises à jour quand on revient sur l'appli.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registration?.update().catch(() => {});
  });
}

function showUpdateBanner(worker) {
  if (document.querySelector('.update-banner')) return;
  const banner = h('div', { class: 'update-banner' },
    h('span', {}, 'Une nouvelle version de Popote est disponible.'),
    h('button', {
      class: 'btn small primary', type: 'button',
      onclick: () => {
        reloading = true;
        worker.postMessage('skipWaiting');
      },
    }, 'Mettre à jour'));
  document.body.append(banner);
}

/** 'update' | 'none' | 'error' */
export async function checkForUpdate() {
  if (!registration) return 'error';
  try {
    await registration.update();
    return registration.installing || registration.waiting ? 'update' : 'none';
  } catch {
    return 'error';
  }
}

export function getAppVersion() {
  return new Promise((resolve) => {
    const ctrl = navigator.serviceWorker?.controller;
    if (!ctrl) {
      resolve(null);
      return;
    }
    const channel = new MessageChannel();
    channel.port1.onmessage = (e) => resolve(e.data?.version || null);
    ctrl.postMessage({ type: 'version' }, [channel.port2]);
    setTimeout(() => resolve(null), 1500);
  });
}

