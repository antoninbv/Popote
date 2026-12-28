// Produits courants : suggestions de saisie dans la liste de courses, et liste des produits
// qu'on a généralement chez soi (décochés d'office quand on ajoute une recette aux courses).
import { searchKey } from './text.js';
import { parseStaples, ingredientKey } from './ingredients.js';

/**
 * Produits de placard qu'on a presque toujours chez soi. Un mot couvre ses variantes :
 * « huile » couvre « huile d'olive », « sucre » couvre « sucre roux », etc.
 * Volontairement absents : le frais (beurre, œufs, lait, crème), les féculents et le chocolat,
 * qu'on utilise en grande quantité et qu'il vaut mieux vérifier.
 */
export const DEFAULT_STAPLES = [
  // Base
  'eau', 'glaçons', 'sel', 'gros sel', 'fleur de sel', 'poivre', 'ail', 'ail en poudre',
  // Huiles, vinaigres, condiments
  'huile', 'vinaigre', 'moutarde', 'ketchup', 'mayonnaise', 'sauce soja', 'sauce worcestershire', 'tabasco',
  'nuoc mam', 'nuoc-mâm', 'sauce piquante', 'concentré de tomate', 'cornichons', 'câpres',
  // Bouillons
  'bouillon', 'cube de bouillon', 'fond de veau', 'fond de volaille', 'fumet de poisson',
  // Épices et aromates secs
  'épices', 'cumin', 'curry', 'paprika', 'curcuma', 'cannelle', 'muscade', 'noix de muscade', 'gingembre moulu',
  'gingembre en poudre', "piment d'espelette", 'piment de cayenne', 'piment en poudre', 'ras el hanout',
  'quatre-épices', 'quatre épices', 'clou de girofle', 'clous de girofle', 'badiane', 'anis étoilé', 'cardamome',
  'coriandre moulue', 'graines de cumin', 'graines de coriandre', 'graines de fenouil', 'graines de sésame',
  'mélange 5 baies', 'baies roses', 'herbes de provence', 'thym', 'laurier', 'feuille de laurier', 'origan',
  'romarin', 'sarriette', 'bouquet garni', 'fines herbes séchées',
  // Pâtisserie
  'farine', 'maïzena', 'fécule de maïs', 'fécule de pomme de terre', 'sucre', 'cassonade', 'vergeoise',
  'levure', 'bicarbonate', 'extrait de vanille', 'arôme vanille', 'vanille liquide', 'cacao en poudre',
  'cacao non sucré', "eau de fleur d'oranger", "fleur d'oranger", 'gélatine', 'agar-agar', 'miel',
  "sirop d'érable", 'sirop d’agave', 'chapelure', 'amidon',
  // Divers
  'café', 'thé', 'papier cuisson', 'papier sulfurisé', 'film alimentaire', 'papier aluminium',
];

/** Liste complète des produits « toujours en stock » : la liste par défaut + les ajouts perso. */
export function stapleList(extraText = '') {
  return [...DEFAULT_STAPLES, ...parseStaples(extraText)];
}

export const PANTRY_CATALOG = [
  ['Huiles, vinaigres & condiments', [
    'Huile d’olive', 'Huile de tournesol', 'Huile de colza', 'Huile de sésame', 'Vinaigre de vin', 'Vinaigre balsamique',
    'Vinaigre de cidre', 'Vinaigre de Xérès', 'Moutarde', 'Moutarde à l’ancienne', 'Ketchup', 'Mayonnaise', 'Sauce soja',
    'Sauce Worcestershire', 'Tabasco', 'Nuoc-mâm', 'Sauce sriracha', 'Pesto', 'Concentré de tomate', 'Coulis de tomate',
    'Tomates concassées', 'Cornichons', 'Câpres', 'Olives', 'Tahini', 'Miso',
  ]],
  ['Sel, épices & aromates secs', [
    'Sel', 'Gros sel', 'Fleur de sel', 'Poivre', 'Poivre en grains', 'Mélange 5 baies', 'Cumin', 'Curry', 'Paprika',
    'Paprika fumé', 'Curcuma', 'Cannelle', 'Noix de muscade', 'Gingembre moulu', 'Piment d’Espelette', 'Piment de Cayenne',
    'Ras el hanout', 'Quatre-épices', 'Clous de girofle', 'Badiane', 'Cardamome', 'Coriandre moulue', 'Herbes de Provence',
    'Thym séché', 'Origan', 'Laurier', 'Romarin séché', 'Ail en poudre', 'Graines de sésame', 'Graines de fenouil',
    'Bouillon de légumes', 'Bouillon de volaille', 'Fond de veau',
  ]],
  ['Féculents & légumineuses', [
    'Pâtes', 'Spaghetti', 'Coquillettes', 'Penne', 'Tagliatelles', 'Feuilles de lasagne', 'Nouilles chinoises', 'Riz',
    'Riz basmati', 'Riz rond (risotto)', 'Semoule', 'Quinoa', 'Boulgour', 'Polenta', 'Lentilles vertes', 'Lentilles corail',
    'Pois chiches', 'Haricots rouges', 'Haricots blancs', 'Flocons de pomme de terre', 'Chapelure', 'Pain de mie',
  ]],
  ['Conserves', [
    'Thon en boîte', 'Sardines en boîte', 'Maquereaux en boîte', 'Maïs en boîte', 'Petits pois en boîte',
    'Lait de coco', 'Crème de coco', 'Compote',
  ]],
  ['Pâtisserie & petit-déjeuner', [
    'Farine', 'Farine de blé T55', 'Maïzena', 'Sucre en poudre', 'Sucre roux', 'Sucre glace', 'Cassonade', 'Sucre vanillé',
    'Extrait de vanille', 'Gousses de vanille', 'Levure chimique', 'Levure boulangère', 'Bicarbonate', 'Chocolat noir',
    'Chocolat au lait', 'Pépites de chocolat', 'Cacao en poudre', 'Poudre d’amande', 'Amandes', 'Noisettes', 'Noix',
    'Noix de cajou', 'Pistaches', 'Noix de coco râpée', 'Raisins secs', 'Abricots secs', 'Miel', 'Sirop d’érable',
    'Confiture', 'Pâte à tartiner', 'Flocons d’avoine', 'Céréales', 'Biscuits', 'Gélatine', 'Agar-agar', 'Fleur d’oranger',
    'Café', 'Thé', 'Tisane', 'Chocolat en poudre',
  ]],
  ['Frais', [
    'Beurre doux', 'Beurre demi-sel', 'Œufs', 'Lait', 'Crème fraîche', 'Crème liquide', 'Yaourts nature', 'Fromage blanc',
    'Parmesan', 'Gruyère râpé', 'Emmental', 'Mozzarella', 'Feta', 'Fromage de chèvre', 'Lardons', 'Jambon',
    'Pâte feuilletée', 'Pâte brisée', 'Pâte à pizza',
  ]],
  ['Fruits, légumes & herbes de base', [
    'Ail', 'Oignons', 'Oignons rouges', 'Échalotes', 'Pommes de terre', 'Carottes', 'Citrons', 'Citrons verts', 'Tomates',
    'Persil', 'Ciboulette', 'Coriandre', 'Basilic', 'Menthe', 'Gingembre frais', 'Pommes', 'Bananes',
  ]],
  ['Surgelés', [
    'Petits pois surgelés', 'Haricots verts surgelés', 'Épinards surgelés', 'Poêlée de légumes', 'Herbes surgelées',
    'Frites', 'Pâte à tarte surgelée', 'Glace vanille', 'Fruits rouges surgelés',
  ]],
  ['Boissons', [
    'Eau', 'Eau gazeuse', 'Jus d’orange', 'Lait végétal', 'Vin blanc', 'Vin rouge', 'Bière', 'Porto', 'Rhum',
  ]],
  ['Maison', [
    'Papier cuisson', 'Papier aluminium', 'Film alimentaire', 'Sacs congélation', 'Essuie-tout', 'Liquide vaisselle',
    'Éponges', 'Tablettes lave-vaisselle', 'Sacs poubelle', 'Papier toilette', 'Lessive',
  ]],
  ['Hygiène', [
    'Déodorant', 'Gel douche', 'Shampoing', 'Savon', 'Dentifrice', 'Brosse à dents', 'Mouchoirs', 'Coton',
  ]],
];

/** Tous les produits connus : catalogue + produits ajoutés par l'utilisateur, sans doublons. */
export function allProducts(custom = []) {
  const seen = new Set();
  const out = [];
  for (const p of [...PANTRY_CATALOG.flatMap(([, items]) => items), ...custom]) {
    const k = searchKey(p);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(p);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Recherche d'un produit déjà connu, tolérante aux accents, aux pluriels et aux fautes de frappe

const words = (s) => searchKey(s).replace(/[^a-z0-9]+/g, ' ').trim();

/** Nombre de fautes acceptées selon la longueur du mot. */
const tolerance = (n) => (n >= 8 ? 2 : n >= 5 ? 1 : 0);

/** Nombre de lettres à ajouter, retirer, remplacer ou intervertir pour passer de a à b. */
export function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j += 1) d[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** Plus le score est petit, plus le produit correspond. null : aucun rapport. */
function matchScore(q, product) {
  const p = words(product);
  if (p === q) return 0;
  if (ingredientKey(product) === ingredientKey(q)) return 1;
  if (p.startsWith(q)) return 2;
  const pw = p.split(' ');
  const qw = q.split(' ');
  if (qw.every((w) => pw.some((x) => x.startsWith(w)))) return 3;
  if (q.length >= 3 && p.includes(q)) return 4;
  // Fautes de frappe : chaque mot tapé doit ressembler à un mot du produit, ou à son début (saisie en cours).
  let faults = 0;
  for (const w of qw) {
    const max = tolerance(w.length);
    const best = Math.min(...pw.map((x) => {
      if (x.startsWith(w)) return 0;
      if (!max) return Infinity;
      return Math.min(editDistance(w, x), editDistance(w, x.slice(0, w.length)));
    }));
    if (best > max) return null;
    faults += best;
  }
  return 5 + faults;
}

/** Produits connus correspondant au texte tapé, du plus proche au plus lointain. À égalité, l'ordre reçu est gardé. */
export function searchProducts(query, products, limit = 6) {
  const q = words(query);
  if (!q) return [];
  return products
    .map((name) => ({ name, score: matchScore(q, name) }))
    .filter((m) => m.score != null)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((m) => m.name);
}

/** Même produit déjà connu (aux accents et au pluriel près), sinon null. */
export function findProduct(name, products) {
  const w = words(name);
  const k = ingredientKey(name);
  return products.find((p) => words(p) === w) || products.find((p) => ingredientKey(p) === k) || null;
}

/** Produit connu dont le nom entier ne diffère que d'une faute de frappe (« deoderant » → « Déodorant »), sinon null. */
export function similarProduct(name, products) {
  const w = words(name);
  if (!w || findProduct(name, products)) return null;
  let best = null;
  let min = tolerance(w.length) + 1;
  for (const p of products) {
    const d = editDistance(w, words(p));
    if (d < min) [best, min] = [p, d];
  }
  return best;
}
