import { h, icon, toast, confirmDialog, openSheet, formatDate, refresh } from '../ui.js';
import {
  getSettings, saveSettings, exportData, importData, wipeAll, storageInfo, requestPersistence,
  allRecipes, DEFAULT_PROXIES, applyTheme, knownTags,
} from '../store.js';
import { checkForUpdate, getAppVersion } from '../sw-client.js';
import { DEFAULT_STAPLES } from '../pantry.js';

function bytes(n) {
  if (n == null) return '?';
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} Ko`;
  return `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`;
}

async function downloadBackup() {
  const data = await exportData();
  const name = `popote-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  // Sur téléphone, le menu de partage permet d'enregistrer dans Fichiers, Drive, etc.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Sauvegarde Popote' });
      return true;
    } catch (e) {
      if (e.name === 'AbortError') return false;
    }
  }
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 2000);
  return true;
}

/** Adresse d'accueil de l'appli, sans l'écran en cours (#/…) ni paramètres. */
const appUrl = () => new URL('./', location.href.split(/[?#]/)[0]).href;

async function copyAppLink() {
  try {
    await navigator.clipboard.writeText(appUrl());
    toast('Lien copié.');
  } catch {
    toast('Copie impossible : sélectionnez le lien affiché.');
  }
}

async function shareApp() {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Popote', text: 'Popote, un carnet de recettes à installer sur son téléphone :', url: appUrl() });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  await copyAppLink();
}

export async function settingsView() {
  const s = getSettings();
  const el = h('div', { class: 'settings' });
  el.append(h('header', { class: 'topbar' }, h('h1', {}, 'Réglages')));

  const group = (title, ...children) => h('section', { class: 'group' }, h('h2', {}, title), h('div', { class: 'card-box' }, children));

  // --- Apparence
  const theme = h('div', { class: 'segmented' });
  const renderTheme = () => theme.replaceChildren(...[['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']].map(([v, l]) => h('button', {
    type: 'button', class: getSettings().theme === v ? 'active' : '',
    onclick: async () => { await saveSettings({ theme: v }); applyTheme(v); renderTheme(); },
  }, l)));
  renderTheme();
  el.append(group('Apparence', theme));

  // --- Sauvegarde
  const lastBackup = h('p', { class: 'hint' }, s.lastBackup ? `Dernière sauvegarde : ${formatDate(s.lastBackup)}` : 'Aucune sauvegarde pour le moment.');
  const fileInput = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files?.[0];
    fileInput.value = '';
    if (!f) return;
    let data;
    try {
      data = JSON.parse(await f.text());
    } catch {
      toast('Fichier illisible (JSON attendu).');
      return;
    }
    const isBackup = data?.app === 'popote';
    let mode = 'merge';
    if (isBackup && allRecipes().length) {
      const replace = await confirmDialog(
        'Fusionner avec vos recettes actuelles, ou tout remplacer par le contenu de la sauvegarde ?',
        { ok: 'Tout remplacer', cancel: 'Fusionner', danger: true, title: 'Restaurer' },
      );
      mode = replace ? 'replace' : 'merge';
    }
    try {
      const res = await importData(data, mode);
      toast(`${res.recipes} recette${res.recipes > 1 ? 's' : ''} importée${res.recipes > 1 ? 's' : ''}.`);
      refresh();
    } catch (e) {
      toast(e.message);
    }
  });
  el.append(group('Sauvegarde',
    h('p', {}, `Vos ${allRecipes().length} recettes sont enregistrées uniquement sur cet appareil. Exportez régulièrement une sauvegarde (Drive, iCloud, e-mail…) : elle sert aussi à transférer vos recettes sur un autre téléphone.`),
    h('div', { class: 'btn-row' },
      h('button', {
        class: 'btn primary', type: 'button',
        onclick: async () => {
          if (await downloadBackup()) {
            await saveSettings({ lastBackup: Date.now() });
            lastBackup.textContent = `Dernière sauvegarde : ${formatDate(Date.now())}`;
          }
        },
      }, icon('download'), 'Exporter'),
      h('button', { class: 'btn', type: 'button', onclick: () => fileInput.click() }, icon('upload'), 'Restaurer / importer')),
    lastBackup, fileInput));

  // --- Courses : placard et magasins
  const extras = h('textarea', { class: 'input', rows: 2, placeholder: 'Ex. : sauce sriracha, pâte de curry' });
  extras.value = s.staples;
  extras.addEventListener('change', () => saveSettings({ staples: extras.value }));
  const storesInput = h('textarea', { class: 'input', rows: 4 });
  storesInput.value = (s.stores || []).join('\n');
  storesInput.addEventListener('change', async () => {
    const list = [...new Set(storesInput.value.split(/[\n,]/).map((l) => l.trim()).filter(Boolean))];
    await saveSettings({ stores: list });
    toast('Magasins enregistrés.');
  });
  el.append(group('Liste de courses',
    h('p', {}, `Quand vous ajoutez une recette aux courses, les produits qu’on a généralement chez soi sont décochés d’office (${DEFAULT_STAPLES.length} produits : sel, poivre, huiles, vinaigres, épices, farine, sucre…).`),
    h('details', { class: 'staples-list' }, h('summary', {}, 'Voir la liste'), h('p', { class: 'hint' }, DEFAULT_STAPLES.join(', '))),
    h('label', { class: 'field' }, h('span', {}, 'Ajouts perso (facultatif)'), extras,
      h('small', { class: 'hint' }, 'D’autres produits que vous avez toujours, séparés par des virgules.')),
    h('label', { class: 'field' }, h('span', {}, 'Mes magasins (un par ligne, dans l’ordre d’affichage)'), storesInput,
      h('small', { class: 'hint' }, 'Dans la liste de courses, choisissez le magasin d’un article avec le crayon : il sera retenu. Renommer un magasin remet ses articles dans « Sans magasin précis ».'))));

  // --- Mots-clés
  el.append(group('Mots-clés',
    h('a', { class: 'btn block', href: '#/tags' }, icon('edit'), `Gérer mes mots-clés (${knownTags().length})`),
    h('p', { class: 'hint' }, 'Créer, renommer, fusionner ou supprimer des mots-clés, pour toutes les recettes à la fois.')));

  // --- Import web
  const proxies = h('textarea', { class: 'input mono', rows: 6, wrap: 'off' });
  proxies.value = (s.proxies || []).join('\n');
  proxies.addEventListener('change', () => saveSettings({ proxies: proxies.value.split('\n').map((l) => l.trim()).filter(Boolean) }));
  el.append(group('Import depuis le web',
    h('p', {}, 'Pour lire une page d’un autre site, l’appli passe par un relais (« proxy CORS »). Les relais publics ci-dessous sont essayés dans l’ordre. Pour plus de fiabilité, vous pouvez déployer le vôtre (voir le README).'),
    h('label', { class: 'field' }, h('span', {}, 'Relais (un par ligne, {url} = adresse de la recette)'), proxies),
    h('button', {
      class: 'btn small ghost', type: 'button',
      onclick: async () => { proxies.value = DEFAULT_PROXIES.join('\n'); await saveSettings({ proxies: DEFAULT_PROXIES }); toast('Relais par défaut rétablis.'); },
    }, icon('refresh'), 'Rétablir les relais par défaut')));

  // --- Stockage
  const storage = h('p', {}, 'Calcul…');
  const persistBtn = h('button', {
    class: 'btn small', type: 'button', hidden: true,
    onclick: async () => {
      const ok = await requestPersistence();
      toast(ok ? 'Stockage protégé.' : 'Le navigateur a refusé (installez l’appli sur l’écran d’accueil et réessayez).');
      renderStorage();
    },
  }, 'Protéger mes données');
  const renderStorage = async () => {
    const info = await storageInfo();
    storage.textContent = `Espace utilisé : ${bytes(info.usage)}${info.persisted ? ' · Stockage protégé ✓' : ''}`;
    persistBtn.hidden = info.persisted !== false;
  };
  renderStorage();
  el.append(group('Stockage', storage, h('div', { class: 'btn-row' }, persistBtn,
    h('button', {
      class: 'btn small danger', type: 'button',
      onclick: async () => {
        if (!(await confirmDialog('Effacer toutes les recettes, la liste de courses et le planning de cet appareil ?', { ok: 'Continuer', danger: true }))) return;
        if (!(await confirmDialog('Dernière confirmation : cette action est irréversible. Avez-vous une sauvegarde ?', { ok: 'Tout effacer', danger: true }))) return;
        await wipeAll();
        toast('Données effacées.');
        location.hash = '#/';
      },
    }, icon('trash'), 'Tout effacer'))));

  // --- Partage de l'appli
  el.append(group('Partager l’appli',
    h('p', {}, 'Envoyez ce lien pour faire installer Popote à quelqu’un, ou ouvrez-le dans le navigateur d’un ordinateur :'),
    h('a', { class: 'app-link', href: appUrl(), target: '_blank', rel: 'noopener' }, appUrl()),
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn primary', type: 'button', onclick: shareApp }, icon('share'), 'Partager le lien'),
      h('button', { class: 'btn', type: 'button', onclick: copyAppLink }, icon('copy'), 'Copier')),
    h('p', { class: 'hint' }, 'Chaque appareil a son propre carnet : vos recettes ne sont pas envoyées avec le lien. Pour les transférer, utilisez Sauvegarde → Exporter, puis Restaurer sur l’autre appareil.')));

  // --- À propos
  const version = h('span', {}, '…');
  getAppVersion().then((v) => (version.textContent = v || 'non installée'));
  el.append(group('À propos',
    h('p', {}, 'Popote — carnet de recettes personnel. Version ', version, '.'),
    h('div', { class: 'btn-row' },
      h('button', {
        class: 'btn small', type: 'button',
        onclick: async () => {
          const r = await checkForUpdate();
          toast(r === 'update' ? 'Nouvelle version trouvée, elle va s’installer.' : r === 'none' ? 'Vous avez la dernière version.' : 'Vérification impossible (hors ligne ?).');
        },
      }, icon('refresh'), 'Rechercher une mise à jour'),
      h('button', { class: 'btn small ghost', type: 'button', onclick: showInstallHelp }, 'Installer sur le téléphone'))));

  return { el };
}

export function showInstallHelp() {
  openSheet({
    title: 'Installer Popote',
    content: h('div', { class: 'prose' },
      h('h3', {}, 'Android (Chrome)'),
      h('p', {}, 'Menu ⋮ → « Ajouter à l’écran d’accueil » ou « Installer l’application ».'),
      h('h3', {}, 'iPhone / iPad (Safari)'),
      h('p', {}, 'Bouton Partager → « Sur l’écran d’accueil ». Ouvrez ensuite Popote depuis son icône.'),
      h('p', { class: 'hint' }, 'Une fois installée, l’appli fonctionne hors connexion (sauf l’import depuis un site web).')),
  });
}
