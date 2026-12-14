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
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
}
