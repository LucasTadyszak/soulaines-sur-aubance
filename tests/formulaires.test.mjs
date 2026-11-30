/* Les formulaires ne s'imbriquent pas : un <form> dans un <form> coupe le vrai formulaire (le bouton « Enregistrer » sort du formulaire). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const lire = f => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('l’éditeur de description ne contient aucun <form> imbriqué', () => {
  const src = lire('saisies.js');
  const debut = src.indexOf('function champDescription');
  const fin = src.indexOf('\n}\n', debut);
  assert.ok(debut >= 0 && fin > debut);
  assert.doesNotMatch(src.slice(debut, fin), /<form[\s>]/);
});

test('aucun gabarit ne place un <form> dans un autre <form>', () => {
  for (const f of ['pages.js', 'assistant.js', 'espace.js', 'saisies.js']) {
    const src = lire(f);
    // Une description, un champ ou un composant appelé depuis un formulaire ne doit pas ouvrir son propre <form>
    const composants = src.match(/function (champ\w*|champDescription)\b[\s\S]*?\n}\n/g) || [];
    for (const c of composants) assert.doesNotMatch(c, /<form[\s>]/, `${f} : un champ contient un <form>`);
  }
});
