// Une page d'accueil (deux liens, sept pièces, un script, trois vues au même cadrage) et une page introuvable.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { versionner } from './versionner.mjs';

const lire = (f) => readFileSync(new URL(`site/${f}`, import.meta.url));
const html = String(lire('index.html')), perdue = String(lire('404.html')), css = String(lire('style.css')), js = String(lire('heures.js'));
const fichiers = readdirSync(new URL('site/', import.meta.url)).sort();

test('dix fichiers, tous présents et utilisés', () => {
  assert.deepEqual(fichiers, ['404.html', 'couchant.webp', 'heures.js', 'icone.png', 'index.html', 'jour.webp', 'logo.svg', 'nuit.webp', 'partage.jpg', 'style.css']);
  const cites = [...html.matchAll(/(?:src|href)="((?!https:)[^"]+)"/g)].map((m) => m[1]);
  const partage = html.match(/property="og:image" content="https:\/\/mister-guiiug\.github\.io\/mister-house\/([^"]+)"/)[1];
  assert.deepEqual([...new Set([...cites, partage])].sort(), fichiers.filter((f) => !f.endsWith('.html')));
});

test('les trois vues ont la même taille et restent légères', () => {
  // taille lue dans l'en-tête WebP (VP8 : largeur et hauteur sur 14 bits, à partir de l'octet 26)
  const vues = ['jour.webp', 'couchant.webp', 'nuit.webp'].map(lire);
  for (const v of vues) assert.deepEqual([v.readUInt16LE(26) & 0x3fff, v.readUInt16LE(28) & 0x3fff], [1600, 1000]);
  assert.ok(vues.reduce((s, v) => s + v.length, 0) < 320 * 1024);
});

test('deux liens ; un seul script, à nous ; rien en ligne', () => {
  const liens = [...html.matchAll(/<a class="bouton[^>]*>([^<]+)/g)].map((m) => m[1]);
  assert.deepEqual(liens, ['Voir la démo', 'Se connecter']);
  assert.deepEqual(html.match(/<script[^>]*>/g), ['<script src="heures.js" type="module">']);
  assert.ok(!/style="|\son\w+="/i.test(html));
  assert.match(html, /default-src 'none'; img-src 'self'; style-src 'self'; script-src 'self';/);
  assert.ok(!/https?:|innerHTML|fetch\(/.test(js + css), 'aucun appel vers un autre site');
});

test('le curseur est nommé, et les mouvements réduits sont respectés', () => {
  assert.match(html, /<input id="heure" type="range"[^>]*aria-label="[^"]+"[^>]*aria-valuetext="[^"]+"/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(js, /prefers-reduced-motion: reduce/);
});

test('rien ne se déplace au passage de la souris', () => {
  assert.ok(!/pointermove|mousemove/.test(js));
  for (const [, regle] of css.matchAll(/:(?:hover|active)\s*\{([^}]*)\}/g)) assert.ok(!/translate|transform|scale/.test(regle), regle);
});

test('sept pièces, chacune ouvre la démo et a sa place sur l’image', () => {
  const pieces = [...html.matchAll(/<li><a href="https:\/\/mister-guiiug\.github\.io\/mister-house-demo\/#piece=(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(pieces, ['bureau', 'ch1', 'ch2', 'ch3', 'sdb', 'sejour', 'cuisine']);
  for (const p of pieces) assert.match(css, new RegExp(`\\[href\\$="=${p}"\\] \\{ left: [\\d.]+%; top: [\\d.]+%; \\}`));
  assert.ok(html.indexOf('class="pieces"') > html.indexOf('Se connecter'), 'le clavier passe d’abord par les deux boutons');
});

test('la page introuvable est autonome et ramène à l’accueil', () => {
  assert.match(perdue, /<a [^>]*href="\/mister-house\/"/);
  assert.ok(!/<script|style="/.test(perdue));
  for (const [, f] of perdue.matchAll(/(?:src|href)="\/mister-house\/([^"]+)"/g)) assert.ok(fichiers.includes(f), f);
});

test('à la publication, chaque fichier cité porte l’empreinte de son contenu', () => {
  const noms = fichiers.filter((f) => !f.endsWith('.html'));
  for (const page of [html, perdue]) {
    const sortie = versionner(page, noms.map((n) => [n, lire(n)]));
    for (const n of noms) {
      assert.ok(!sortie.includes(`${n}"`), n);
      if (page.includes(n)) assert.match(sortie, new RegExp(`${n}\\?v=[0-9a-f]{10}"`));
    }
  }
  const un = versionner('<link href="a.css">', [['a.css', 'x']]), deux = versionner('<link href="a.css">', [['a.css', 'y']]);
  assert.notEqual(un, deux);
});
