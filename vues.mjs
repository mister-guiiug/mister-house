// Fabrique les images de la page depuis la démonstration publique, toutes depuis la même caméra : six vues du 21 juin,
// la lumière des lampes à part (lampes.webp), son halo, et le relief (relief.webp). À relancer si la démonstration change.
//   cd _agent && npm i --no-save playwright-core && node ../vues.mjs [--demo <adresse>] [--brut <dossier>]
// Il faut Chrome et une carte graphique. Ne jamais viser la vraie maison : ce dépôt est public.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const option = (nom, defaut) => { const i = process.argv.indexOf(`--${nom}`); return i < 0 ? defaut : process.argv[i + 1]; };
const DEMO = option('demo', 'https://mister-guiiug.github.io/mister-house-demo/'), BRUT = option('brut');
const { chromium } = createRequire(path.join(process.cwd(), 'x.js'))('playwright-core');

const navigateur = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await navigateur.newPage({ viewport: { width: 1600, height: 1000 }, timezoneId: 'Europe/Paris', locale: 'fr-FR', serviceWorkers: 'block' });
page.on('pageerror', (e) => console.log('erreur :', e.message));
// l'interrupteur de chaque pièce n'est pas exposé par la démonstration : on le rend accessible à ce script
await page.route('**/js/features.js*', async (route) => {
  const r = await route.fetch(), corps = (await r.text()).replace('A.lightCtl = {', 'A.lightCtl = window.__lampes = {');
  await route.fulfill({ response: r, body: corps });
});
await page.clock.setFixedTime(new Date('2026-06-21T14:00:00+02:00')); // l'été : ni sapin de Noël ni guirlandes
await page.goto(`${DEMO}?qualite=haute#vue`);
await page.waitForFunction(() => window.__app && window.__features && window.__lampes, null, { timeout: 45000, polling: 250 });

const images = await page.evaluate(async (brut) => {
  const A = window.__app, feux = window.__features.light, lampes = window.__lampes, R = A.renderer, scene = A.scene;
  const T = await import('three');
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  await Promise.all([A.surroundingsReady, A.cadastreReady, A.modelsReady, A.lumierePrete].map((p) => Promise.resolve(p).catch(() => {})));
  await attendre(5000); // dernière fusion des maillages

  // --- la scène : ni étiquettes, ni solives, ni personnages
  for (const id of ['tg-labels', 'tg-solivage']) { const c = document.getElementById(id); if (c?.checked) c.click(); }
  scene.updateMatrixWorld(true);
  const sprites = [], lieu = (o) => o.matrixWorld.elements;
  scene.traverse((o) => { if (o.isSprite) sprites.push(o); });
  scene.traverse((o) => {
    const perso = o.isMesh && /Cylinder|Capsule/.test(o.geometry?.type) && o.material.transparent
      && sprites.some((s) => Math.hypot(lieu(s)[12] - lieu(o)[12], lieu(s)[14] - lieu(o)[14]) < .05);
    if (o.isSprite || perso) o.layers.set(31); // hors de vue de la caméra, même si la maquette les réaffiche
  });
  A.orbit.enableDamping = false;
  A.orbit.target.set(2.6, .5, 7.2);
  A.camera.position.set(5.456, 13.83, 20.664);
  A.orbit.update();

  // --- images : tout se calcule en lumière linéaire
  const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
  const srgb = (x) => Math.round(255 * (x <= .0031308 ? x * 12.92 : 1.055 * Math.min(1, x) ** (1 / 2.4) - .055));
  const toile = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const reduire = (source, w, h) => { const c = toile(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(source, 0, 0, w, h); return c; };
  const points = (c) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
  const charger = async (url) => { const i = new Image(); i.src = url; await i.decode(); return i; };
  const sortie = {};
  const garder = async (nom, c, qualite) => {
    const lire = (type, q) => new Promise((ok) => c.toBlob((b) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.readAsDataURL(b); }, type, q));
    sortie[`${nom}.webp`] = await lire('image/webp', qualite);
    if (brut) sortie[`${nom}.png`] = await lire('image/png');
  };
  // le rendu est fait deux fois plus grand puis réduit : arêtes nettes et sans escalier
  const photo = async (w = 1600, h = 1000, pause = 1200) => { await attendre(pause); return reduire(await charger(A.snapshot(w * 2, h * 2, 'image/png')), w, h); };
  const a = (heure) => { const [h, m] = heure.split(':'); feux.applySun(new Date(2026, 5, 21, +h, +m)); };

  document.getElementById('btn-sun').click(); // le panneau ouvert, la maquette garde la couleur du soleil demandé
  await attendre(600);
  for (const [nom, heure, q] of [['jour', '13:00', .62], ['apres-midi', '17:00', .58], ['soir', '19:30', .58], ['couchant', '20:45', .6]]) {
    a(heure);
    await garder(nom, await photo(), q);
  }

  // --- la nuit : lampes éteintes, puis allumées ; la différence est la lumière des lampes
  a('23:00');
  await attendre(1500);
  const PIECES = ['cuisine', 'sejour', 'entree', 'couloir', 'sdb', 'ch2', 'ch1', 'ch3', 'wc', 'bureau', 'buanderie', 'garage'];
  const vitres = [], lumineux = [];
  let porte = null, ciel = null;
  scene.traverse((o) => {
    if (o.isPointLight && Math.hypot(o.position.x - 11.62, o.position.z - 8.8) < .1) porte = o; // applique de la porte
    if (o.isHemisphereLight) ciel = o;
    for (const m of [o.material].flat()) {
      if (m?.transparent && /^(a9cbe0|cfe0ee|eef1f2)$/.test(m.color?.getHexString()) && !vitres.includes(o)) vitres.push(o); // verre clair, double vitrage, dépoli
      if (m?.emissiveIntensity === 1.6 || (m?.name === 'glass' && m.emissive)) { if (!lumineux.includes(m)) lumineux.push(m); }
    }
  });
  const allumer = (pieces) => {
    for (const p of PIECES) if (lampes.isOn(p) !== pieces.includes(p)) lampes.toggle(p);
    const tout = pieces.length === PIECES.length;
    porte.intensity = tout || pieces.includes('entree') ? 14 : 0;
    for (const m of lumineux) m.emissiveIntensity = tout ? (m.name === 'glass' ? .2 : 1.6) : 0;
  };
  allumer(PIECES);
  const pleine = points(await photo());
  allumer([]);
  const eteinte = await photo();
  await garder('nuit', eteinte, .72);
  const W = 1600, H = 1000, w = 800, h = 500, nuit = points(eteinte);
  const ecart = (x, y, i) => Math.max(0, LIN[x.data[i]] - LIN[y.data[i]]);
  const seule = toile(W, H), gs = seule.getContext('2d'), ps = gs.createImageData(W, H);
  for (let i = 0; i < ps.data.length; i += 4) { for (let k = 0; k < 3; k++) ps.data[i + k] = srgb(ecart(pleine, nuit, i + k)); ps.data[i + 3] = 255; }
  gs.putImageData(ps, 0, 0);
  await garder('lampes', seule, .74);
  // halo : la même lumière, très étalée
  const flou = toile(400, 250), gf = flou.getContext('2d');
  gf.fillStyle = '#000'; gf.fillRect(0, 0, 400, 250);
  for (const [rayon, part] of [[5, .5], [14, .32], [34, .3]]) { gf.filter = `blur(${rayon}px)`; gf.globalAlpha = part; gf.globalCompositeOperation = 'lighter'; gf.drawImage(seule, 0, 0, 400, 250); }
  await garder('halo', flou, .8);

  // --- ordre d'allumage : chaque point suit les pièces qui l'éclairent
  const petite = points(reduire(eteinte, w, h)), somme = new Float32Array(w * h), rang = new Float32Array(w * h);
  for (const [n, p] of PIECES.entries()) {
    allumer([p]);
    const x = points(await photo(w, h, 250));
    for (let i = 0; i < somme.length; i++) { const e = ecart(x, petite, i * 4) + 2e-4; somme[i] += e; rang[i] += e * n / (PIECES.length - 1); }
  }
  // --- lueur du téléviseur du séjour
  allumer([]);
  const ecran = new T.Mesh(new T.PlaneGeometry(1.68, .94), new T.MeshBasicMaterial({ color: 0xffffff }));
  ecran.position.set(15.0, 1.0, 1.8); ecran.rotation.y = -Math.PI / 2;
  const lueur = new T.PointLight(0xffffff, 9, 5.5, 2);
  lueur.position.set(14.3, 1.05, 1.8);
  scene.add(ecran, lueur);
  const tele = points(await photo(w, h, 2500));
  scene.remove(ecran, lueur);

  // --- heure bleue (22 h) : tout est éteint, le ciel éclaire encore
  allumer([]);
  ciel.intensity = .95; ciel.color.set(0x7f9fe0); ciel.groundColor?.set(0x4a4f63);
  const soleil = []; scene.traverse((o) => { if (o.isDirectionalLight) soleil.push(o); });
  for (const s of soleil) { s.intensity = .22; s.color.set(0xa9b8ee); }
  await garder('bleue', await photo(), .66);

  // --- profondeur (1/z) et vitres, dessinées sans lumière
  R.setAnimationLoop(null);
  const fond = scene.background; scene.background = null;
  const brume = scene.fog; scene.fog = null;
  const matiere = (fragment) => new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: `#include <common>
    #include <batching_pars_vertex>
    #include <skinning_pars_vertex>
    varying float vZ; void main() {
    #include <batching_vertex>
    #include <skinbase_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    #include <project_vertex>
    vZ = -mvPosition.z; }`, fragmentShader: `varying float vZ; void main() { ${fragment} }` });
  const transparents = [];
  scene.traverse((o) => { const m = [o.material].flat()[0]; if (o.isMesh && m?.transparent && m.opacity < .7) transparents.push(o); });
  const masquer = (v) => transparents.forEach((o) => o.layers.set(v ? 31 : 0));
  const dessin = () => reduire(R.domElement, R.domElement.width, R.domElement.height);
  R.setRenderTarget(null); R.setClearColor(0x000000, 1);
  masquer(true);
  scene.overrideMaterial = matiere('float q = clamp(8. / vZ, 0., 1.) * 255.; gl_FragColor = vec4(floor(q) / 255., fract(q), 0., 1.);');
  R.render(scene, A.camera);
  const prof = points(dessin()), L = prof.width, haut = prof.height;
  scene.overrideMaterial = matiere('gl_FragColor = vec4(0., 0., 0., 1.);');
  R.render(scene, A.camera);
  masquer(false);
  scene.traverse((o) => { if (o.isMesh) o.layers.set(vitres.includes(o) ? 0 : 31); });
  scene.overrideMaterial = matiere('gl_FragColor = vec4(1.);');
  R.autoClear = false; R.render(scene, A.camera); R.autoClear = true;
  const verre = points(reduire(dessin(), w, h));
  scene.background = fond; scene.fog = brume;

  const d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = 4 * (Math.floor((y + .5) * haut / h) * L + Math.floor((x + .5) * L / w)); d[y * w + x] = (prof.data[i] + prof.data[i + 1] / 255) / 255; }
  let bas = 1, max = 0; for (const v of d) { bas = Math.min(bas, v); max = Math.max(max, v); }
  // le premier plan déborde de trois points, puis un flou léger : au bord d'un mur, c'est le fond qui s'étire, pas le mur
  const passe = (src, r, f) => { const t = new Float32Array(src.length), u = new Float32Array(src.length);
    for (const [de, vers, dx, dy] of [[src, t, 1, 0], [t, u, 0, 1]]) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let v = f === 'max' ? 0 : 0, n = 0;
      for (let k = -r; k <= r; k++) { const q = de[Math.min(h - 1, Math.max(0, y + k * dy)) * w + Math.min(w - 1, Math.max(0, x + k * dx))]; if (f === 'max') v = Math.max(v, q); else { v += q; n++; } }
      vers[y * w + x] = f === 'max' ? v : v / n;
    } return u; };
  const relief = passe(passe(d, 2, 'max'), 2, 'moyenne'), ordre = passe(rang.map((v, i) => v / somme[i]), 4, 'moyenne');
  // une seule image grise, quatre étages : relief, ordre d'allumage, vitres, téléviseur
  const pile = toile(w, h * 4), gp = pile.getContext('2d'), pp = gp.createImageData(w, h * 4);
  const etage = (n, f) => { for (let i = 0; i < w * h; i++) { const k = 4 * (n * w * h + i), v = f(i); pp.data[k] = pp.data[k + 1] = pp.data[k + 2] = v; pp.data[k + 3] = 255; } };
  etage(0, (i) => 255 * (relief[i] - bas) / (max - bas));
  etage(1, (i) => 255 * ordre[i]);
  etage(2, (i) => verre.data[i * 4]);
  etage(3, (i) => srgb((ecart(tele, petite, i * 4) + ecart(tele, petite, i * 4 + 1) + ecart(tele, petite, i * 4 + 2)) / 3));
  gp.putImageData(pp, 0, 0);
  await garder('relief', pile, .82);
  return { sortie, profondeur: [8 / max, 8 / bas], vitres: vitres.length, porte: Boolean(porte), lumineux: lumineux.length };
}, Boolean(BRUT));

// ne garde que l'image : Chrome l'emballe avec un profil de couleur et parfois une transparence vide
const alleger = (webp) => {
  for (let i = 12; i < webp.length; i += 8 + webp.readUInt32LE(i + 4) + (webp.readUInt32LE(i + 4) & 1)) {
    if (webp.toString('latin1', i, i + 4) !== 'VP8 ') continue;
    const image = webp.subarray(i, i + 8 + webp.readUInt32LE(i + 4) + (webp.readUInt32LE(i + 4) & 1)), entete = Buffer.from('RIFF....WEBP', 'latin1');
    entete.writeUInt32LE(4 + image.length, 4);
    return Buffer.concat([entete, image]);
  }
  return webp;
};

const site = new URL('site/', import.meta.url);
if (BRUT) mkdirSync(BRUT, { recursive: true });
for (const [nom, base] of Object.entries(images.sortie)) {
  const brut = Buffer.from(base, 'base64'), octets = nom.endsWith('.webp') ? alleger(brut) : brut;
  writeFileSync(nom.endsWith('.png') ? path.join(BRUT, nom) : new URL(nom, site), octets);
  if (nom.endsWith('.webp')) console.log(nom.padEnd(18), `${(octets.length / 1024).toFixed(0)} Kio`);
}
console.log({ ...images, sortie: undefined });
await navigateur.close();
