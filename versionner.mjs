// Prépare la publication : copie site/ dans _site/ et ajoute aux fichiers cités par les pages l'empreinte de leur contenu
// (style.css?v=1a2b3c4d5e). GitHub Pages garde chaque fichier 10 minutes dans le navigateur : sans cela, une page neuve
// peut s'afficher avec l'ancienne feuille de style.
import { createHash } from 'node:crypto';
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function versionner(html, fichiers) {
  for (const [nom, contenu] of fichiers) {
    const empreinte = createHash('sha256').update(contenu).digest('hex').slice(0, 10);
    html = html.replaceAll(new RegExp(`(?<=["/])${nom.replaceAll('.', '\\.')}(?=")`, 'g'), `${nom}?v=${empreinte}`);
  }
  return html;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const source = new URL('site/', import.meta.url), sortie = new URL('_site/', import.meta.url);
  rmSync(sortie, { recursive: true, force: true });
  cpSync(fileURLToPath(source), fileURLToPath(sortie), { recursive: true });
  const noms = readdirSync(source);
  const fichiers = noms.filter((n) => !n.endsWith('.html')).map((n) => [n, readFileSync(new URL(n, source))]);
  for (const page of noms.filter((n) => n.endsWith('.html'))) {
    writeFileSync(new URL(page, sortie), versionner(readFileSync(new URL(page, source), 'utf8'), fichiers));
  }
}
