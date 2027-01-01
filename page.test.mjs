// Une page d'accueil (deux liens, sept pièces, un curseur, des vues au même cadrage) et une page introuvable.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { versionner } from './versionner.mjs';
import { melange } from './site/rendu.js';

const lire = (f) => readFileSync(new URL(`site/${f}`, import.meta.url));
const html = String(lire('index.html')), perdue = String(lire('404.html')), css = String(lire('style.css')), js = String(lire('heures.js')) + String(lire('rendu.js'));
const fichiers = readdirSync(new URL('site/', import.meta.url)).sort();

test('dix-sept fichiers, tous présents et utilisés', () => {
  assert.deepEqual(fichiers, ['404.html', 'apres-midi.webp', 'bleue.webp', 'couchant.webp', 'halo.webp', 'heures.js', 'icone.png', 'index.html', 'jour.webp',
    'lampes.webp', 'logo.svg', 'nuit.webp', 'partage.jpg', 'relief.webp', 'rendu.js', 'soir.webp', 'style.css']);
  const cites = [...html.matchAll(/(?:src|href)="((?!https:)[^"]+)"/g)].map((m) => m[1]);
  const partage = html.match(/property="og:image" content="https:\/\/mister-guiiug\.github\.io\/mister-house\/([^"]+)"/)[1];
  assert.deepEqual([...new Set([...cites, partage])].sort(), fichiers.filter((f) => !f.endsWith('.html')));
});

test('les vues ont la même taille et restent légères', () => {
  // taille lue dans l'en-tête WebP (VP8 : largeur et hauteur sur 14 bits, à partir de l'octet 26)
  const taille = (f) => { const v = lire(f); return [v.readUInt16LE(26) & 0x3fff, v.readUInt16LE(28) & 0x3fff]; };
  const poids = (noms) => noms.reduce((s, f) => s + lire(f).length, 0) / 1024;
  const vues = ['jour.webp', 'couchant.webp', 'bleue.webp', 'nuit.webp', 'lampes.webp'], tardives = ['apres-midi.webp', 'soir.webp'];
  for (const f of [...vues, ...tardives]) assert.deepEqual(taille(f), [1600, 1000], f);
  assert.deepEqual(taille('relief.webp'), [800, 2000]); // quatre étages de 800 × 500
  assert.ok(poids([...vues, 'halo.webp', 'relief.webp']) < 360, 'images utiles au curseur');
  assert.ok(poids(tardives) < 240, 'vues chargées après l’affichage');
  assert.ok(poids(['nuit.webp', 'lampes.webp', 'halo.webp']) < 80, 'premier affichage, la nuit');
});

test('le mélange des vues reste juste à toute heure', () => {
  const vues = [{ m: 780 }, { m: 1245 }, { m: 1320 }, { m: 1380 }];
  for (let m = 780; m <= 1380; m += 5) {
    const parts = [...melange(vues, m).values()];
    assert.ok(parts.length <= 2 && parts.every((k) => k >= 0), `${m}`);
    assert.ok(Math.abs(parts.reduce((a, b) => a + b) - 1) < 1e-9, `${m}`);
  }
  for (const v of vues) assert.deepEqual([...melange(vues, v.m)], [[v, 1]]);
});

test('deux liens ; un seul script, à nous ; rien en ligne', () => {
  const liens = [...html.matchAll(/<a class="bouton[^>]*>([^<]+)/g)].map((m) => m[1]);
  assert.deepEqual(liens, ['Voir la démo', 'Se connecter']);
  assert.deepEqual(html.match(/<script[^>]*>/g), ['<script src="heures.js" type="module">']);
  assert.match(html, /<link rel="modulepreload" href="rendu\.js">/); // heures.js y lit l'adresse de rendu.js, avec son empreinte
  assert.match(html, /<noscript><img src="jour\.webp"/);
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
