// La page tient en quatre fichiers, sans script, avec ses deux liens.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const html = readFileSync(new URL('site/index.html', import.meta.url), 'utf8');
const fichiers = readdirSync(new URL('site/', import.meta.url)).sort();

test('quatre fichiers, tous présents', () => {
  assert.deepEqual(fichiers, ['index.html', 'logo.svg', 'maison.webp', 'style.css']);
  for (const [, f] of html.matchAll(/(?:src|href)="((?!https:)[^"]+)"/g)) assert.ok(fichiers.includes(f), f);
});

test('deux liens, aucun script', () => {
  const liens = [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([^<]+)/g)].map((m) => m[2]);
  assert.deepEqual(liens, ['Voir la démo', 'Se connecter']);
  assert.ok(!/<script|style="/i.test(html));
});
