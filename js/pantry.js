// Catalogue de produits courants du placard / frigo.
// Sert à cocher ce qu'on a « toujours en stock » (décoché d'office quand on ajoute une recette aux courses)
// et à proposer des suggestions quand on tape un article dans la liste de courses.
import { searchKey } from './text.js';
import { parseStaples } from './ingredients.js';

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

/** Ensemble (clés de recherche) des produits cochés « toujours en stock ». */
export function stockSet(staplesText) {
  return new Set(parseStaples(staplesText).map(searchKey));
}
