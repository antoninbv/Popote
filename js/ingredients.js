// Analyse des lignes d'ingrédients : quantité, unité, nom.
// Sert à ajuster les portions, fusionner la liste de courses et ranger par rayon.
import { fold, searchKey } from './text.js';

const FRACTIONS = { '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅕': 1 / 5, '⅙': 1 / 6, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 };
const FR = Object.keys(FRACTIONS).join('');
const NUM_RE = new RegExp(
  `^(?:(\\d+)\\s+(\\d+)\\s*/\\s*(\\d+)|(\\d+)\\s*([${FR}])|(\\d+)\\s*/\\s*(\\d+)|(\\d+(?:[.,]\\d+)?)|([${FR}]))`
);
const WORD_NUMS = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12 };
const WORD_RE = new RegExp(`^(${Object.keys(WORD_NUMS).join('|')})(?![\\p{L}])`, 'iu');

// group : unités convertibles entre elles. word : unité « en toutes lettres » qui exige « de » derrière.
export const UNITS = {
  mg: { label: 'mg', group: 'mass', f: 0.001, aliases: ['mg', 'milligramme', 'milligrammes'] },
  g: { label: 'g', group: 'mass', f: 1, aliases: ['g', 'gr', 'grs', 'gramme', 'grammes', 'gram', 'grams'] },
  kg: { label: 'kg', group: 'mass', f: 1000, aliases: ['kg', 'kgs', 'kilo', 'kilos', 'kilogramme', 'kilogrammes'] },
  lb: { label: 'lb', group: 'mass', f: 453.6, aliases: ['lb', 'lbs', 'pound', 'pounds'] },
  oz: { label: 'oz', group: 'mass', f: 28.35, aliases: ['oz', 'ounce', 'ounces'] },
  ml: { label: 'ml', group: 'vol', f: 1, aliases: ['ml', 'millilitre', 'millilitres'] },
  cl: { label: 'cl', group: 'vol', f: 10, aliases: ['cl', 'centilitre', 'centilitres'] },
  dl: { label: 'dl', group: 'vol', f: 100, aliases: ['dl', 'decilitre', 'decilitres'] },
  l: { label: 'l', group: 'vol', f: 1000, aliases: ['l', 'lt', 'litre', 'litres', 'liter', 'liters'] },
  cs: {
    label: 'c. à s.', group: 'spoon', f: 3,
    aliases: ['c. a soupe', 'c.a soupe', 'c a soupe', 'c. a. soupe', 'cuil. a soupe', 'cuil a soupe', 'cuillere a soupe',
      'cuilleres a soupe', 'cuilleree a soupe', 'cuillerees a soupe', 'c. a s.', 'c. a s', 'c.a.s.', 'c.a.s', 'cas', 'cs',
      'c.s.', 'c.s', 'tbsp', 'tbs', 'tablespoon', 'tablespoons'],
  },
  cc: {
    label: 'c. à c.', group: 'spoon', f: 1,
    aliases: ['c. a cafe', 'c.a cafe', 'c a cafe', 'c. a. cafe', 'cuil. a cafe', 'cuil a cafe', 'cuillere a cafe',
      'cuilleres a cafe', 'cuilleree a cafe', 'cuillerees a cafe', 'c. a c.', 'c. a c', 'c.a.c.', 'c.a.c', 'cac', 'cc',
      'c.c.', 'c.c', 'tsp', 'teaspoon', 'teaspoons'],
  },
  tasse: { label: 'tasse', plural: 'tasses', word: true, aliases: ['tasse', 'tasses', 'cup', 'cups'] },
  verre: { label: 'verre', plural: 'verres', word: true, aliases: ['verre', 'verres'] },
  pincee: { label: 'pincée', plural: 'pincées', word: true, aliases: ['pincee', 'pincees'] },
  gousse: { label: 'gousse', plural: 'gousses', word: true, aliases: ['gousse', 'gousses'] },
  tranche: { label: 'tranche', plural: 'tranches', word: true, aliases: ['tranche', 'tranches'] },
  boite: { label: 'boîte', plural: 'boîtes', word: true, aliases: ['boite', 'boites'] },
  sachet: { label: 'sachet', plural: 'sachets', word: true, aliases: ['sachet', 'sachets'] },
  botte: { label: 'botte', plural: 'bottes', word: true, aliases: ['botte', 'bottes'] },
  bouquet: { label: 'bouquet', plural: 'bouquets', word: true, aliases: ['bouquet', 'bouquets'] },
  brin: { label: 'brin', plural: 'brins', word: true, aliases: ['brin', 'brins'] },
  branche: { label: 'branche', plural: 'branches', word: true, aliases: ['branche', 'branches'] },
  feuille: { label: 'feuille', plural: 'feuilles', word: true, aliases: ['feuille', 'feuilles'] },
  pot: { label: 'pot', plural: 'pots', word: true, aliases: ['pot', 'pots'] },
  noix: { label: 'noix', plural: 'noix', word: true, aliases: ['noix'] },
  poignee: { label: 'poignée', plural: 'poignées', word: true, aliases: ['poignee', 'poignees'] },
  morceau: { label: 'morceau', plural: 'morceaux', word: true, aliases: ['morceau', 'morceaux'] },
  filet: { label: 'filet', plural: 'filets', word: true, aliases: ['filet', 'filets'] },
  paquet: { label: 'paquet', plural: 'paquets', word: true, aliases: ['paquet', 'paquets'] },
  barquette: { label: 'barquette', plural: 'barquettes', word: true, aliases: ['barquette', 'barquettes'] },
  bocal: { label: 'bocal', plural: 'bocaux', word: true, aliases: ['bocal', 'bocaux'] },
  carre: { label: 'carré', plural: 'carrés', word: true, aliases: ['carre', 'carres'] },
  cube: { label: 'cube', plural: 'cubes', word: true, aliases: ['cube', 'cubes'] },
  rouleau: { label: 'rouleau', plural: 'rouleaux', word: true, aliases: ['rouleau', 'rouleaux'] },
};

const ALIASES = Object.entries(UNITS)
  .flatMap(([key, u]) => u.aliases.map((a) => [a, key]))
  .sort((a, b) => b[0].length - a[0].length);

const METRIC = new Set(['mg', 'g', 'kg', 'lb', 'oz', 'ml', 'cl', 'dl', 'l']);

function readNumber(s) {
  const m = s.match(NUM_RE);
  if (!m) return null;
  let v;
  if (m[1]) v = +m[1] + +m[2] / +m[3];
  else if (m[4]) v = +m[4] + FRACTIONS[m[5]];
  else if (m[6]) v = +m[6] / +m[7];
  else if (m[8]) v = parseFloat(m[8].replace(',', '.'));
  else v = FRACTIONS[m[9]];
  if (!Number.isFinite(v)) return null;
  return { value: v, len: m[0].length };
}

/** Une ligne d'ingrédient commençant par « # » est un sous-titre (ex. « # Pour la sauce »). */
export function isSection(line) {
  return /^\s*#/.test(line);
}
export function sectionTitle(line) {
  return String(line).replace(/^\s*#+\s*/, '').trim();
}

// Commentaires : « 1 rôti de porc // environ 1,2 kg ». Le « // » d'une adresse (https://) n'est pas concerné.
const COMMENT_RE = /\s*(?<!:)\/\/\s*(.*)$/;

/** Une ligne qui commence par « // » est une remarque, pas un ingrédient. */
export function isNote(line) {
  return /^\s*\/\//.test(line);
}
export function noteText(line) {
  return String(line).replace(/^\s*\/\/\s*/, '').trim();
}

/** « 1 rôti // environ 1,2 kg » → { text: '1 rôti', comment: 'environ 1,2 kg' } */
export function splitComment(line) {
  const s = String(line ?? '');
  const m = s.match(COMMENT_RE);
  if (!m || m.index === 0) return { text: s.trim(), comment: '' };
  return { text: s.slice(0, m.index).trim(), comment: m[1].trim() };
}

/**
 * Analyse « 2 à 3 c. à soupe d'huile d'olive ».
 * Retourne { raw, qty, qtyMax, unit, name, rest } ; rest = texte après le(s) nombre(s),
 * pour réécrire la ligne en ne changeant que la quantité.
 */
export function parseIngredient(raw) {
  const { text, comment } = splitComment(String(raw ?? '').normalize('NFC').replace(/\s+/g, ' '));
  const line = text;
  const s = line.replace(/^[-–•*·▢□☐▪◦]\s*/, '');
  const out = { raw: line, qty: null, qtyMax: null, unit: null, name: s, rest: s, comment };
  if (!s) return out;

  let qty = null;
  let len = 0;
  let wordNum = false;
  const n = readNumber(s);
  if (n) {
    qty = n.value;
    len = n.len;
  } else {
    const w = s.match(WORD_RE);
    if (w) {
      qty = WORD_NUMS[w[1].toLowerCase()];
      len = w[0].length;
      wordNum = true;
    }
  }
  if (qty == null) return out;

  let after = s.slice(len);
  let qtyMax = null;
  const sep = after.match(/^\s*(?:-|–|—|à|ou)\s*/);
  if (sep) {
    const n2 = readNumber(after.slice(sep[0].length));
    if (n2 && n2.value > qty) {
      qtyMax = n2.value;
      after = after.slice(sep[0].length + n2.len);
    }
  }

  const lead = after.match(/^\s*/)[0].length;
  const body = after.slice(lead);
  const folded = fold(body);
  let unit = null;
  let tail = body;
  for (const [alias, key] of ALIASES) {
    if (!folded.startsWith(alias)) continue;
    const next = folded.charAt(alias.length);
    if (next && /[\p{L}\p{N}]/u.test(next)) continue;
    const t = body.slice(alias.length);
    const de = t.match(/^\.?\s*(?:de\s+|d['’]\s*)/i);
    if (UNITS[key].word && !de) continue;
    unit = key;
    tail = de ? t.slice(de[0].length) : t.replace(/^\.?\s*/, '');
    break;
  }

  // « un peu de sel », « une belle tomate » : on ne garde « un/une » que suivi d'une unité.
  if (wordNum && qty === 1 && !unit) return out;

  out.qty = qty;
  out.qtyMax = qtyMax;
  out.unit = unit;
  out.name = tail.trim();
  out.rest = after;
  return out;
}

/** Formate une quantité : fractions pour les cuillères/pièces, décimales pour le métrique. */
export function formatQty(v, unit = null) {
  if (v == null || !Number.isFinite(v)) return '';
  const metric = unit && METRIC.has(unit);
  if (!metric && v < 20) {
    const whole = Math.floor(v + 1e-9);
    const frac = v - whole;
    const marks = [[0, ''], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾'], [1, '']];
    for (const [f, sym] of marks) {
      if (Math.abs(frac - f) < 0.04) {
        const w = f === 1 ? whole + 1 : whole;
        if (!sym) return w ? String(w) : decimal(Math.round(v * 100) / 100);
        return w ? `${w}${sym}` : sym;
      }
    }
    return decimal(Math.round(v * 10) / 10);
  }
  if (v < 10) return decimal(Math.round(v * 10) / 10);
  if (v < 1000) return String(Math.round(v));
  return String(Math.round(v / 10) * 10);
}

function decimal(n) {
  return String(n).replace('.', ',');
}

/** Réécrit une ligne d'ingrédient en multipliant sa quantité par `factor`. */
export function scaleLine(line, factor) {
  if (isSection(line) || isNote(line)) return line;
  const p = parseIngredient(line);
  const main = p.qty == null || factor === 1 ? p.raw.replace(/^[-–•*·▢□☐▪◦]\s*/, '') : scaledParts(p, factor).join('');
  return p.comment ? `${main} // ${p.comment}` : main;
}

/** [quantité formatée, reste de la ligne] — utile pour mettre la quantité en gras. */
export function scaledParts(p, factor) {
  if (p.qty == null) return ['', p.name];
  let q = formatQty(p.qty * factor, p.unit);
  if (p.qtyMax != null) q += `-${formatQty(p.qtyMax * factor, p.unit)}`;
  return [q, p.rest];
}

export function unitLabel(unit, qty) {
  const u = UNITS[unit];
  if (!u) return '';
  return qty != null && qty > 1 && u.plural ? u.plural : u.label;
}

/** Clé de comparaison d'un ingrédient : « Pommes de terre (Charlotte) » → « pomme de terre ». */
export function ingredientKey(name) {
  return searchKey(name)
    .replace(/\(.*?\)/g, ' ')
    .replace(/[,;].*$/, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => (w.length > 3 ? w.replace(/(s|x)$/, '') : w))
    .join(' ');
}

/** Additionne deux quantités si leurs unités sont compatibles, sinon null. */
export function mergeQuantities(a, b) {
  if (a.qty == null && b.qty == null) return { qty: null, unit: null };
  if (a.qty == null || b.qty == null) return null;
  if (a.unit === b.unit) return { qty: a.qty + b.qty, unit: a.unit };
  const ua = UNITS[a.unit];
  const ub = UNITS[b.unit];
  if (!ua || !ub || !ua.group || ua.group !== ub.group) return null;
  const base = a.qty * ua.f + b.qty * ub.f;
  if (ua.group === 'mass') return base >= 1000 ? { qty: base / 1000, unit: 'kg' } : { qty: base, unit: 'g' };
  if (ua.group === 'vol') return base >= 1000 ? { qty: base / 1000, unit: 'l' } : { qty: base, unit: 'ml' };
  return base % 3 === 0 ? { qty: base / 3, unit: 'cs' } : { qty: base, unit: 'cc' };
}

export function formatAmount(qty, unit) {
  if (qty == null) return '';
  const u = unitLabel(unit, qty);
  return u ? `${formatQty(qty, unit)} ${u}` : formatQty(qty, unit);
}

// ---------------------------------------------------------------------------
// Rayons du supermarché

export const AISLES = [
  'Fruits & légumes',
  'Boucherie & poissonnerie',
  'Crèmerie & œufs',
  'Boulangerie',
  'Épicerie salée',
  'Épicerie sucrée',
  'Surgelés',
  'Boissons',
  'Maison & hygiène',
  'Autre',
];

// Mots-clés par rayon, séparés par des virgules. Les plus longs sont testés en premier,
// donc « lait de coco » (épicerie) l'emporte sur « lait » (crèmerie).
const AISLE_WORDS = {
  'Fruits & légumes': `tomate, tomate cerise, oignon, ail, echalote, carotte, pomme de terre, patate, patate douce,
    courgette, aubergine, poivron, salade, laitue, roquette, mache, epinard, chou, chou-fleur, brocoli, champignon,
    citron, citron vert, orange, pamplemousse, pomme, poire, banane, fraise, framboise, myrtille, mure, avocat, concombre,
    radis, poireau, celeri, fenouil, persil, basilic, coriandre, ciboulette, menthe, thym, romarin, laurier, sauge, aneth,
    estragon, gingembre, piment, haricot vert, petit pois, potiron, potimarron, courge, butternut, mangue, ananas, kiwi,
    raisin, cerise, peche, nectarine, abricot, prune, melon, pasteque, betterave, navet, panais, artichaut, asperge,
    endive, cresson, blette, citronnelle, grenade, figue, clementine, mandarine, rhubarbe, herbes fraiches`,
  'Boucherie & poissonnerie': `poulet, boeuf, porc, veau, agneau, canard, dinde, jambon, lardon, bacon, saucisse,
    saucisson, chorizo, steak, viande, escalope, saumon, cabillaud, crevette, moule, poisson, merlu, colin, lieu, sardine,
    truite, crabe, calamar, gambas, magret, roti, cuisse, aiguillette, blanc de poulet, filet mignon, cote de porc, gigot,
    paleron, merguez, chipolata, saint-jacques, dorade, bar, lotte, maquereau, thon frais`,
  'Crèmerie & œufs': `lait, beurre, creme, creme fraiche, creme liquide, oeuf, jaune d'oeuf, blanc d'oeuf, yaourt,
    fromage, parmesan, mozzarella, gruyere, emmental, comte, feta, ricotta, mascarpone, chevre, roquefort, camembert,
    cheddar, fromage blanc, petit suisse, reblochon, raclette, beaufort, pecorino, burrata, skyr, faisselle,
    pate feuilletee, pate brisee, pate sablee, pate a pizza`,
  Boulangerie: `pain, baguette, brioche, pain de mie, tortilla, wrap, pita, pain burger, biscotte`,
  'Épicerie salée': `sel, poivre, huile, huile d'olive, vinaigre, riz, pates, spaghetti, tagliatelle, penne, fusilli,
    macaroni, lasagne, semoule, quinoa, boulgour, lentille, pois chiche, haricot rouge, haricot blanc, tomate concassee,
    coulis de tomate, concentre de tomate, passata, lait de coco, bouillon, cube de bouillon, fond de veau, cumin, curry,
    paprika, curcuma, muscade, piment d'espelette, herbes de provence, moutarde, ketchup, mayonnaise, sauce soja,
    nuoc mam, tahini, olive, capre, cornichon, chapelure, thon en boite, mais, farine, maizena, fecule`,
  'Épicerie sucrée': `sucre, sucre roux, sucre glace, cassonade, vergeoise, sucre vanille, vanille, levure,
    levure chimique, levure boulangere, bicarbonate, chocolat, chocolat noir, cacao, miel, confiture, sirop d'erable,
    amande, poudre d'amande, noisette, noix, noix de coco, pistache, raisin sec, cereale, flocon d'avoine, biscuit,
    gelatine, agar-agar, pate a tartiner, beurre de cacahuete, cafe, the, caramel, praline, cannelle`,
  Surgelés: `surgele, surgelee, glace, sorbet`,
  Boissons: `vin, vin blanc, vin rouge, biere, jus, jus de citron, jus d'orange, cidre, rhum, cognac, porto, champagne,
    eau gazeuse, limonade, calvados, kirsch, whisky`,
  'Maison & hygiène': `papier aluminium, papier cuisson, film alimentaire, sac congelation, eponge, liquide vaisselle,
    essuie-tout, papier toilette, sac poubelle, tablette lave-vaisselle, lessive, adoucissant, javel, deodorant,
    gel douche, shampoing, shampooing, savon, dentifrice, brosse a dents, mouchoir, coton, coton-tige, rasoir,
    mousse a raser, creme hydratante, creme solaire, serviette hygienique, tampon, couche, pansement, pile, ampoule`,
};

const KEYWORDS = Object.entries(AISLE_WORDS)
  .flatMap(([aisle, words]) => words.split(',').map((w) => [ingredientKey(w), aisle]))
  .filter(([k]) => k)
  .sort((a, b) => b[0].length - a[0].length);

/** Devine le rayon d'un ingrédient à partir de son nom. */
export function aisleFor(name) {
  const key = ` ${ingredientKey(name)} `;
  for (const [kw, aisle] of KEYWORDS) {
    // Mot entier, ou début de mot pour les mots-clés assez longs (« champignon » → « champignons de Paris »).
    if (key.includes(` ${kw} `) || (kw.length >= 5 && key.includes(` ${kw}`))) return aisle;
  }
  return 'Autre';
}

/** Vrai si l'ingrédient fait partie des basiques « toujours en stock » (sel, poivre, eau…). */
export function isStaple(name, staples) {
  const key = ingredientKey(name);
  // Le début de nom se compare sans retirer les pluriels : « Pâtes » ne doit pas couvrir « pâte brisée ».
  const plain = searchKey(name).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  return staples.some((s) => {
    const k = ingredientKey(s);
    const p = searchKey(s).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    return k && (key === k || plain.startsWith(`${p} `));
  });
}

export function parseStaples(text) {
  return String(text ?? '')
    .split(/[,\n;]/)
    .map((s) => s.trim())
    .filter(Boolean);
}
