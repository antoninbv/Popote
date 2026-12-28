// Lancer : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseIngredient, scaleLine, formatQty, ingredientKey, mergeQuantities, aisleFor, isStaple, formatAmount,
  splitComment, isNote,
} from '../js/ingredients.js';
import {
  allProducts, stapleList, DEFAULT_STAPLES, searchProducts, findProduct, similarProduct,
} from '../js/pantry.js';
import {
  parseDuration, findTimers, findSchemaRecipe, recipeFromSchema, recipeFromText, extractUrl,
} from '../js/recipe-parse.js';
import { cleanText, formatMinutes, formatServings, normalizeServingsUnit } from '../js/text.js';

test('analyse des ingrédients', () => {
  const cases = [
    ['200 g de farine', 200, null, 'g', 'farine'],
    ['200g farine', 200, null, 'g', 'farine'],
    ["2 à 3 c. à soupe d'huile d'olive", 2, 3, 'cs', "huile d'olive"],
    ['1/2 citron', 0.5, null, null, 'citron'],
    ['½ citron', 0.5, null, null, 'citron'],
    ['1 ½ tasse de lait', 1.5, null, 'tasse', 'lait'],
    ['3 œufs', 3, null, null, 'œufs'],
    ["2 gousses d'ail", 2, null, 'gousse', 'ail'],
    ['une pincée de sel', 1, null, 'pincee', 'sel'],
    ['deux oignons', 2, null, null, 'oignons'],
    ['1,5 kg de pommes de terre', 1.5, null, 'kg', 'pommes de terre'],
    ['3 noix', 3, null, null, 'noix'],
    ['1 noix de beurre', 1, null, 'noix', 'beurre'],
    ['2 gros oignons', 2, null, null, 'gros oignons'],
    ['1 lime', 1, null, null, 'lime'],
    ['25 cl de crème liquide', 25, null, 'cl', 'crème liquide'],
    ['- 2 cs de sucre', 2, null, 'cs', 'sucre'],
  ];
  for (const [line, qty, qtyMax, unit, name] of cases) {
    const p = parseIngredient(line);
    assert.equal(p.qty, qty, line);
    assert.equal(p.qtyMax, qtyMax, line);
    assert.equal(p.unit, unit, line);
    assert.equal(p.name, name, line);
  }
  assert.equal(parseIngredient('un peu de sel').qty, null);
  assert.equal(parseIngredient('Sel, poivre').qty, null);
});

test('mise à l’échelle', () => {
  assert.equal(scaleLine('200 g de farine', 1.5), '300 g de farine');
  assert.equal(scaleLine('3 œufs', 2), '6 œufs');
  assert.equal(scaleLine('1 c. à soupe de sucre', 0.5), '½ c. à soupe de sucre');
  assert.equal(scaleLine("2 à 3 c. à soupe d'huile", 2), "4-6 c. à soupe d'huile");
  assert.equal(scaleLine('deux oignons', 2), '4 oignons');
  assert.equal(scaleLine('Sel', 3), 'Sel');
  assert.equal(scaleLine('# Pour la sauce', 2), '# Pour la sauce');
  assert.equal(formatQty(1 / 3), '⅓');
  assert.equal(formatQty(1.5), '1½');
  assert.equal(formatQty(41.666, 'g'), '42');
  assert.equal(formatQty(2.25, 'kg'), '2,3');
  assert.equal(formatQty(0.03), '0,03');
});

test('fusion et rayons pour la liste de courses', () => {
  assert.equal(ingredientKey('Pommes de terre (Charlotte)'), 'pomme de terre');
  assert.equal(ingredientKey('Œufs'), 'oeuf');
  assert.deepEqual(mergeQuantities({ qty: 500, unit: 'g' }, { qty: 0.75, unit: 'kg' }), { qty: 1.25, unit: 'kg' });
  assert.deepEqual(mergeQuantities({ qty: 1, unit: 'cs' }, { qty: 1, unit: 'cs' }), { qty: 2, unit: 'cs' });
  assert.deepEqual(mergeQuantities({ qty: 1, unit: 'cs' }, { qty: 1, unit: 'cc' }), { qty: 4, unit: 'cc' });
  assert.equal(mergeQuantities({ qty: 1, unit: 'g' }, { qty: 1, unit: 'ml' }), null);
  assert.equal(formatAmount(2, 'gousse'), '2 gousses');
  assert.equal(aisleFor('pommes de terre'), 'Fruits & légumes');
  assert.equal(aisleFor('lait de coco'), 'Épicerie salée');
  assert.equal(aisleFor('lait entier'), 'Crèmerie & œufs');
  assert.equal(aisleFor('champignons de Paris'), 'Fruits & légumes');
  assert.equal(aisleFor('poireaux'), 'Fruits & légumes');
  assert.equal(aisleFor('blancs de poulet'), 'Boucherie & poissonnerie');
  assert.equal(aisleFor('ailes de poulet'), 'Boucherie & poissonnerie');
  assert.equal(aisleFor('laitue'), 'Fruits & légumes');
  assert.equal(aisleFor('truc inconnu'), 'Autre');
  assert.ok(isStaple('Sel et poivre', ['sel', 'poivre', 'eau']));
  assert.ok(!isStaple('Selle d’agneau', ['sel']));
});

test('durées et minuteurs', () => {
  assert.equal(parseDuration('PT1H30M'), 90);
  assert.equal(parseDuration('P0DT0H20M'), 20);
  assert.equal(parseDuration('1 h 30'), 90);
  assert.equal(parseDuration('1h30min'), 90);
  assert.equal(parseDuration('45 min'), 45);
  assert.equal(parseDuration(''), null);
  assert.equal(formatMinutes(90), '1 h 30');
  assert.equal(formatMinutes(45), '45 min');
  assert.equal(formatMinutes(720), '12 h');
  assert.equal(formatMinutes(1440), '1 j');
  assert.equal(formatMinutes(2160), '1 j 12 h');
  const t = findTimers('Cuire 20 à 25 minutes puis laisser reposer 1 h 30. Enfourner 10 min.');
  assert.deepEqual(t.map((x) => x.seconds), [1200, 5400, 600]);
  assert.equal(findTimers('Préchauffer le four à 180 °C').length, 0);
});

test('import schema.org', () => {
  const page = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', name: 'x' },
      {
        '@type': ['Recipe'],
        name: 'Tarte aux pommes &amp; cannelle',
        image: [{ '@type': 'ImageObject', url: 'https://exemple.test/tarte.jpg' }],
        recipeYield: ['6', '6 parts'],
        prepTime: 'PT20M',
        cookTime: 'PT35M',
        totalTime: 'PT55M',
        recipeIngredient: ['1 pâte brisée', '4 pommes', '2 c. à soupe de sucre'],
        recipeInstructions: [
          { '@type': 'HowToSection', name: 'La pâte', itemListElement: [{ '@type': 'HowToStep', text: 'Étaler la pâte.' }] },
          { '@type': 'HowToStep', text: 'Disposer les pommes.<br>Enfourner 35 min.' },
        ],
        recipeCategory: 'Dessert',
        keywords: 'tarte, pommes, dessert',
      },
    ],
  };
  const r = recipeFromSchema(findSchemaRecipe(page), 'https://exemple.test/tarte');
  assert.equal(r.title, 'Tarte aux pommes & cannelle');
  assert.equal(r.imageUrl, 'https://exemple.test/tarte.jpg');
  assert.equal(r.servings, 6);
  assert.equal(r.prepTime, 20);
  assert.equal(r.cookTime, 35);
  assert.equal(r.totalTime, null);
  assert.deepEqual(r.steps, ['# La pâte', 'Étaler la pâte.', 'Disposer les pommes.', 'Enfourner 35 min.']);
  assert.deepEqual(r.tags, ['Dessert', 'Tarte', 'Pommes']);
  assert.equal(cleanText('<p>a&nbsp;b</p>'), 'a b');
});

test('import depuis un texte collé', () => {
  const r = recipeFromText(`Gâteau au yaourt
Un classique facile.
Pour 6 personnes
Préparation : 10 min
Cuisson : 35 min

Ingrédients :
- 1 pot de yaourt
- 3 pots de farine
- 3 œufs

Préparation
1. Mélanger le yaourt et les œufs.
2. Ajouter la farine.
3. Cuire 35 minutes à 180 °C.`);
  assert.equal(r.title, 'Gâteau au yaourt');
  assert.equal(r.description, 'Un classique facile.');
  assert.equal(r.servings, 6);
  assert.equal(r.prepTime, 10);
  assert.equal(r.cookTime, 35);
  assert.deepEqual(r.ingredients, ['1 pot de yaourt', '3 pots de farine', '3 œufs']);
  assert.equal(r.steps.length, 3);
  assert.equal(r.steps[0], 'Mélanger le yaourt et les œufs.');

  const loose = recipeFromText(`Pâtes au pesto
200 g de pâtes
2 c. à soupe de pesto
Cuire les pâtes dans l'eau bouillante salée, égoutter puis mélanger avec le pesto.`);
  assert.deepEqual(loose.ingredients, ['200 g de pâtes', '2 c. à soupe de pesto']);
  assert.equal(loose.steps.length, 1);
  assert.equal(extractUrl('Regarde ça https://exemple.test/recette?id=3.'), 'https://exemple.test/recette?id=3');
});

test('commentaires d’ingrédients', () => {
  const p = parseIngredient('1 rôti de porc // environ 1,2 kg');
  assert.equal(p.qty, 1);
  assert.equal(p.name, 'rôti de porc');
  assert.equal(p.comment, 'environ 1,2 kg');
  assert.equal(scaleLine('1 rôti de porc // environ 1,2 kg', 2), '2 rôti de porc // environ 1,2 kg');
  assert.equal(scaleLine('200 g de farine // T55', 1), '200 g de farine // T55');
  assert.deepEqual(splitComment('Voir https://exemple.test/a'), { text: 'Voir https://exemple.test/a', comment: '' });
  assert.ok(isNote('// à acheter la veille'));
  assert.equal(scaleLine('// à acheter la veille', 3), '// à acheter la veille');
  assert.equal(parseIngredient('Sel // fin').name, 'Sel');
});

test('produits toujours en stock', () => {
  const st = stapleList('sauce sriracha');
  // Même appel que l'appli : on teste le nom extrait de la ligne d'ingrédient.
  const staple = (line) => isStaple(parseIngredient(line).name || line, st);
  for (const line of ["2 c. à soupe d'huile d'olive", 'Sel et poivre', '50 g de sucre roux', '1 sachet de levure chimique',
    '2 gousses d’ail', 'Thym frais', '250 g de farine T55', 'Herbes de Provence', '1 cube de bouillon de volaille',
    'Noix de muscade', 'Sauce sriracha', '10 cl d’eau tiède', '1 pincée de sel']) {
    assert.ok(staple(line), line);
  }
  for (const line of ['20 g de beurre', '3 œufs', '20 cl de crème liquide', '1 pâte brisée', '100 g de chocolat noir',
    '1 kg de pommes de terre', '1 oignon', '50 cl de lait']) {
    assert.ok(!staple(line), line);
  }
  assert.ok(!isStaple('pâte brisée', ['Pâtes']));
  assert.ok(DEFAULT_STAPLES.length >= 80);
  assert.ok(allProducts().length >= 180);
});

test('unités de portions', () => {
  assert.equal(normalizeServingsUnit('Servings'), 'personnes');
  assert.equal(normalizeServingsUnit('pers.'), 'personnes');
  assert.equal(normalizeServingsUnit('Part'), 'parts');
  assert.equal(normalizeServingsUnit('crêpes'), 'crêpes');
  assert.equal(normalizeServingsUnit(''), '');
  assert.equal(formatServings(4, ''), '4 personnes');
  assert.equal(formatServings(1, 'parts'), '1 part');
  assert.equal(formatServings(12, 'crêpes'), '12 crêpes');
});

test('recherche de produits connus', () => {
  const list = ['Déodorant', 'Gel douche', 'Pommes', 'Pommes de terre', 'Lait', 'Lait de coco', 'Œufs', 'Poivre'];
  assert.equal(searchProducts('deo', list)[0], 'Déodorant');
  assert.equal(searchProducts('deoderant', list)[0], 'Déodorant');
  assert.equal(searchProducts('dédorant', list)[0], 'Déodorant');
  assert.equal(searchProducts('douche', list)[0], 'Gel douche');
  assert.equal(searchProducts('oeuf', list)[0], 'Œufs');
  assert.deepEqual(searchProducts('pomme', list), ['Pommes', 'Pommes de terre']);
  assert.deepEqual(searchProducts('lait', list), ['Lait', 'Lait de coco']);
  assert.deepEqual(searchProducts('xyz', list), []);
  assert.deepEqual(searchProducts('', list), []);
  assert.equal(findProduct('deodorants', list), 'Déodorant');
  assert.equal(findProduct('deoderant', list), null);
  assert.equal(similarProduct('deoderant', list), 'Déodorant');
  assert.equal(similarProduct('déodorant', list), null);
  assert.equal(similarProduct('shampoing', list), null);
  assert.equal(aisleFor('Déodorant'), 'Maison & hygiène');
});
