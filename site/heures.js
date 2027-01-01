// Curseur des heures : trois vues au même cadrage (13 h, 20 h 45, 23 h) fondues l'une dans l'autre. La page s'ouvre à
// l'heure qu'il est ; à la première visite, la journée défile avant. Le moindre geste sur le curseur rend la main.
// Sans script, la page reste en plein jour.
const $ = (s) => document.querySelector(s);
const racine = document.documentElement, vue = $('.vue'), boite = $('.heures'), curseur = $('#heure'), lu = $('output');
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const DEBUT = 1100, DUREE = 4200, PAUSE = 700, RETOUR = 1800; // ms
const VUE = 'mister-house:journee-vue'; // seule chose gardée dans le navigateur : la journée a déjà défilé
const REPERES = [[0, 13 * 60], [0.5, 20 * 60 + 45], [1, 23 * 60]]; // position du curseur, minutes

const borne = (x) => Math.min(1, Math.max(0, x));
const doux = (x) => x * x * (3 - 2 * x);

function minutes(t) {
  const [a, b] = t <= 0.5 ? [REPERES[0], REPERES[1]] : [REPERES[1], REPERES[2]];
  return Math.round((a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0])) / 5) * 5;
}

// l'heure qu'il est, sur le curseur : plein jour le matin, nuit de 23 h à 6 h
function position(d = new Date()) {
  const m = d.getHours() * 60 + d.getMinutes();
  if (m < 6 * 60 || m >= REPERES[2][1]) return 1;
  if (m <= REPERES[0][1]) return 0;
  const [a, b] = m <= REPERES[1][1] ? [REPERES[0], REPERES[1]] : [REPERES[1], REPERES[2]];
  return a[0] + (b[0] - a[0]) * (m - a[1]) / (b[1] - a[1]);
}

function afficher(t) {
  const m = minutes(t), heure = `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
  const moment = t < 0.3 ? 'plein jour' : t < 0.7 ? 'coucher du soleil' : 'nuit, lumières allumées';
  for (const el of [vue, boite]) {
    el.style.setProperty('--t', t.toFixed(3));
    el.style.setProperty('--couchant', doux(borne(t / 0.5)).toFixed(3));
    el.style.setProperty('--nuit', doux(borne((t - 0.5) / 0.5)).toFixed(3));
  }
  lu.textContent = heure;
  curseur.setAttribute('aria-valuetext', `${heure}, ${moment}`);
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

curseur.addEventListener('input', () => { arreter(); afficher(+curseur.value); });
for (const geste of ['pointerdown', 'keydown']) boite.addEventListener(geste, arreter);

function premiereVisite() {
  try {
    if (localStorage.getItem(VUE)) return false;
    localStorage.setItem(VUE, '1');
    return true;
  } catch { return false; } // stockage refusé : pas de défilé à chaque visite
}

// le curseur n'apparaît qu'avec ses trois images : s'il en manque une, la page reste en plein jour
const ici = position(), defile = !calme.matches && premiereVisite();
if (!defile) aller(ici);
Promise.all([...vue.querySelectorAll('img')].map((i) => i.decode())).then(() => {
  boite.hidden = false;
  if (defile) glisser(0, 1, DEBUT, DUREE, ici < 1 && (() => glisser(1, ici, PAUSE, RETOUR)));
}).catch(() => aller(0));
