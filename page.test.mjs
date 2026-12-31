// Une page, un script et trois vues au même cadrage, avec ses deux liens.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const lire = (f) => readFileSync(new URL(`site/${f}`, import.meta.url));
const html = String(lire('index.html')), css = String(lire('style.css')), js = String(lire('heures.js'));
const fichiers = readdirSync(new URL('site/', import.meta.url)).sort();

test('sept fichiers, tous présents et utilisés', () => {
  assert.deepEqual(fichiers, ['couchant.webp', 'heures.js', 'index.html', 'jour.webp', 'logo.svg', 'nuit.webp', 'style.css']);
  const cites = [...html.matchAll(/(?:src|href)="((?!https:)[^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(cites)].sort(), fichiers.filter((f) => f !== 'index.html'));
});

test('les trois vues ont la même taille et restent légères', () => {
  // taille lue dans l'en-tête WebP (VP8 : largeur et hauteur sur 14 bits, à partir de l'octet 26)
  const vues = ['jour.webp', 'couchant.webp', 'nuit.webp'].map(lire);
  for (const v of vues) assert.deepEqual([v.readUInt16LE(26) & 0x3fff, v.readUInt16LE(28) & 0x3fff], [1600, 1000]);
  assert.ok(vues.reduce((s, v) => s + v.length, 0) < 320 * 1024);
});

test('deux liens ; un seul script, à nous ; rien en ligne', () => {
  const liens = [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([^<]+)/g)].map((m) => m[2]);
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
