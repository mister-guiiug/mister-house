// Curseur des heures, de 13 h à 23 h. La page s'ouvre à l'heure qu'il est ; à la première visite, la journée défile avant.
// Le moindre geste sur le curseur rend la main. Sans script, la page reste en plein jour.
// Les images se chargent dans l'ordre utile à l'heure qu'il est, puis rendu.js prend le relais quand l'appareil le permet.
const $ = (s) => document.querySelector(s);
const racine = document.documentElement, vue = $('.vue'), boite = $('.heures'), curseur = $('#heure'), lu = $('output');
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const DEBUT = 1100, DUREE = 5200, PAUSE = 700, RETOUR = 1800; // ms
const VUE = 'mister-house:journee-vue'; // seule chose gardée dans le navigateur : la journée a déjà défilé
const REPERES = [[0, 13 * 60], [0.5, 20 * 60 + 45], [1, 23 * 60]]; // position du curseur, minutes
const BLEUE = 22 * 60, TARDIVES = [['apres-midi', 17 * 60], ['soir', 19 * 60 + 30]]; // vues chargées après l'affichage

const borne = (x) => Math.min(1, Math.max(0, x));
const doux = (x) => x * x * (3 - 2 * x);

function minutes(t) {
  const [a, b] = t <= 0.5 ? [REPERES[0], REPERES[1]] : [REPERES[1], REPERES[2]];
  return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
}

// l'heure qu'il est, sur le curseur : plein jour le matin, nuit de 23 h à 6 h
function position(d = new Date()) {
  const m = d.getHours() * 60 + d.getMinutes();
  if (m < 6 * 60 || m >= REPERES[2][1]) return 1;
  if (m <= REPERES[0][1]) return 0;
  const [a, b] = m <= REPERES[1][1] ? [REPERES[0], REPERES[1]] : [REPERES[1], REPERES[2]];
  return a[0] + (b[0] - a[0]) * (m - a[1]) / (b[1] - a[1]);
}

// opacité des images superposées, de la première à la dernière
const couches = (m) => ({
  jour: 1,
  couchant: borne((m - REPERES[0][1]) / (REPERES[1][1] - REPERES[0][1])),
  bleue: doux(borne((m - REPERES[1][1]) / (BLEUE - REPERES[1][1]))),
  nuit: doux(borne((m - BLEUE) / (REPERES[2][1] - BLEUE))),
  lampes: doux(borne((m - 1262) / 66)), // de 21 h 02 à 22 h 08 : avant la nuit
});

let rendu = null;
function afficher(t) {
  const exact = minutes(t), m = Math.round(exact / 5) * 5, heure = `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
  const moment = t < 0.3 ? 'plein jour' : t < 0.58 ? 'coucher du soleil' : t < 0.85 ? 'heure bleue, les lumières s’allument' : 'nuit, lumières allumées';
  if (!rendu) for (const [nom, part] of Object.entries(couches(exact))) vue.style.setProperty(`--${nom}`, part.toFixed(3));
  boite.style.setProperty('--nuit', doux(borne((t - 0.5) / 0.5)).toFixed(3));
  rendu?.regler(exact, t);
  if (lu.textContent !== heure) {
    lu.textContent = heure;
    curseur.setAttribute('aria-valuetext', `${heure}, ${moment}`);
  }
  const sombre = t > 0.6;
  if (racine.classList.toggle('sombre', sombre) !== afficher.sombre) {
    afficher.sombre = sombre;
    $('meta[name="theme-color"]').content = sombre ? '#0b0c0c' : '#efe8da';
  }
}

let image = 0;
const arreter = () => { cancelAnimationFrame(image); image = 0; };
const aller = (t) => { curseur.value = t; afficher(t); };
function glisser(de, a, attente, duree, ensuite) {
  let depart = null;
  const pas = (maintenant) => {
    depart ??= maintenant + attente;
    const x = borne((maintenant - depart) / duree);
    aller(de + (a - de) * doux(x));
    if (x < 1) image = requestAnimationFrame(pas);
    else { image = 0; if (ensuite) ensuite(); }
  };
  image = requestAnimationFrame(pas);
}

let touche = false;
curseur.addEventListener('input', () => { touche = true; arreter(); afficher(+curseur.value); });
for (const geste of ['pointerdown', 'keydown']) boite.addEventListener(geste, () => { touche = true; arreter(); });

function premiereVisite() {
  try {
    if (localStorage.getItem(VUE)) return false;
    localStorage.setItem(VUE, '1');
    return true;
  } catch { return false; } // stockage refusé : pas de défilé à chaque visite
}

const trouver = (nom) => vue.querySelector(`.${nom}`);
function charger(nom, priorite = 'low') {
  const el = trouver(nom);
  if (!el.src) { el.fetchPriority = priorite; el.src = el.dataset.src; }
  return el.decode().then(() => el);
}

// les images visibles à cette heure : on part de la dernière qui couvre toutes les autres
function utiles(t) {
  const { lampes, ...vues } = couches(minutes(t)), noms = Object.keys(vues).filter((n) => vues[n] > 0);
  return [...noms.slice(Math.max(0, noms.map((n) => vues[n]).lastIndexOf(1))), ...(lampes > 0 ? ['lampes', 'halo'] : [])];
}

async function relief() {
  const [{ creer }, ...images] = await Promise.all([import($('link[rel="modulepreload"]').href), ...['jour', 'couchant', 'bleue', 'nuit', 'lampes', 'halo', 'relief'].map((n) => charger(n))]);
  const [jour, couchant, bleue, nuit, lampes, halo, carte] = images;
  rendu = creer(vue.querySelector('canvas'), {
    vues: [[REPERES[0][1], jour], [REPERES[1][1], couchant], [BLEUE, bleue], [REPERES[2][1], nuit]].map(([m, i]) => ({ m, image: i })),
    lampes, halo, relief: carte, reperes: [...document.querySelectorAll('.pieces a')], calme: calme.matches,
    perdu: () => { rendu = null; vue.classList.remove('rendue'); afficher(+curseur.value); },
  });
  if (!rendu) return;
  afficher(+curseur.value);
  requestAnimationFrame(() => requestAnimationFrame(() => vue.classList.toggle('rendue', Boolean(rendu))));
  if (navigator.connection?.saveData) return;
  const ici = minutes(position()); // la plus proche de l'heure qu'il est d'abord
  for (const [nom, m] of TARDIVES.sort((a, b) => Math.abs(a[1] - ici) - Math.abs(b[1] - ici))) await rendu?.ajouter(m, await charger(nom));
}

const ici = position(), defile = !calme.matches && premiereVisite();
aller(defile ? 0 : ici);
vue.classList.add('attend');
Promise.all(utiles(+curseur.value).map((n) => charger(n, 'high')))
  .then(() => {
    vue.classList.remove('attend');
    return Promise.all(['jour', 'couchant', 'bleue', 'nuit', 'lampes'].map((n) => charger(n)));
  })
  .then(async () => {
    boite.hidden = false; // le curseur n'apparaît qu'avec ses images : s'il en manque une, la page reste en plein jour
    const pret = relief().catch((e) => console.warn(e));
    if (!defile) return;
    await Promise.race([pret, new Promise((r) => setTimeout(r, 1500))]); // la journée défile mieux avec toutes ses vues
    if (!touche) glisser(0, 1, DEBUT, DUREE, ici < 1 && (() => glisser(1, ici, PAUSE, RETOUR)));
  })
  .catch(() => { aller(0); charger('jour').catch(() => {}); vue.classList.remove('attend'); });
