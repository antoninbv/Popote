// Produits courants : suggestions de saisie dans la liste de courses, et liste des produits
// qu'on a généralement chez soi (décochés d'office quand on ajoute une recette aux courses).
import { searchKey } from './text.js';
import { parseStaples } from './ingredients.js';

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
    'Éponges', 'Tablettes lave-vaisselle', 'Sacs poubelle', 'Papier toilette',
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
