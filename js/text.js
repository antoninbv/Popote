// Petites fonctions texte, sans dépendance au navigateur (testables avec Node).

/** Minuscules + suppression des accents. Conserve la longueur d'une chaîne NFC. */
export function fold(s) {
  return String(s ?? '')
    .normalize('NFC')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/** Clé de recherche : sans accents, ligatures dépliées, espaces normalisés. */
export function searchKey(s) {
  return fold(s).replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/\s+/g, ' ').trim();
}

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', deg: '°',
  eacute: 'é', egrave: 'è', ecirc: 'ê', euml: 'ë', agrave: 'à', acirc: 'â', auml: 'ä',
  ccedil: 'ç', ocirc: 'ô', ouml: 'ö', ucirc: 'û', ugrave: 'ù', uuml: 'ü', icirc: 'î', iuml: 'ï',
  Eacute: 'É', Egrave: 'È', Agrave: 'À', Ccedil: 'Ç', oelig: 'œ', OElig: 'Œ',
  rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»',
  hellip: '…', ndash: '–', mdash: '—', frac12: '½', frac14: '¼', frac34: '¾', times: '×', middot: '·',
};

export function decodeEntities(s) {
  return String(s ?? '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e] ?? ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Nettoie un texte venant d'une page web (balises, entités, espaces). */
export function cleanText(s, keepNewlines = false) {
  let t = String(s ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|div|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  t = decodeEntities(decodeEntities(t)).replace(/ /g, ' ');
  if (keepNewlines) {
    return t.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('\n');
  }
  return t.replace(/\s+/g, ' ').trim();
}

export function capitalize(s) {
  const t = String(s ?? '').trim();
  return t ? t[0].toLocaleUpperCase('fr-FR') + t.slice(1) : t;
}

/** "1 h 30", "45 min" */
export function formatMinutes(min) {
  if (min == null || !Number.isFinite(+min) || +min <= 0) return '';
  const m = Math.round(+min);
  if (m < 60) return `${m} min`;
  if (m >= 1440) {
    // Au-delà d'un jour, les minutes n'ont plus d'intérêt : « 1 j 12 h ».
    const d = Math.floor(m / 1440);
    const hr = Math.round((m % 1440) / 60);
    return hr ? `${d} j ${hr} h` : `${d} j`;
  }
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
}

// ---------------------------------------------------------------------------
// Unité des portions (« 4 personnes », « 6 parts », « 12 pièces »…)

export const SERVING_UNITS = ['personnes', 'parts', 'pièces', 'pots', 'verres'];
const UNIT_ALIASES = {
  personnes: ['personnes', 'personne', 'pers', 'pers.', 'people', 'persons', 'servings', 'serving', 'serves', 'portions', 'portion', 'couverts', 'convives'],
  parts: ['parts', 'part', 'slices', 'slice', 'tranches'],
  pièces: ['pieces', 'piece', 'pcs', 'pc', 'unites', 'unite', 'units', 'pieces environ'],
  pots: ['pots', 'pot', 'bocaux', 'bocal', 'jars', 'jar'],
  verres: ['verres', 'verre', 'glasses', 'glass', 'cocktails'],
};
const SINGULAR = { personnes: 'personne', parts: 'part', pièces: 'pièce', pots: 'pot', verres: 'verre' };

/** Ramène « Servings », « pers. », « part »… à une unité de la liste ; sinon garde le texte tel quel. */
export function normalizeServingsUnit(unit) {
  const f = fold(unit).trim();
  if (!f) return '';
  for (const [u, aliases] of Object.entries(UNIT_ALIASES)) if (aliases.includes(f)) return u;
  return String(unit).trim();
}

/** « 4 personnes », « 1 part », « 12 crêpes ». Sans unité : personnes. */
export function formatServings(n, unit) {
  const u = normalizeServingsUnit(unit) || 'personnes';
  if (n == null) return u;
  if (n <= 1) return `${n} ${SINGULAR[u] || (u.length > 3 ? u.replace(/s$/, '') : u)}`;
  return `${n} ${u}`;
}
