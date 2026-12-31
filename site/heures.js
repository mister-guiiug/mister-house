// Curseur des heures : trois vues au même cadrage (13 h, 20 h 45, 23 h) fondues l'une dans l'autre. À l'ouverture, la
// journée passe toute seule jusqu'à la nuit ; le moindre geste rend la main. Sans script, la page reste en plein jour.
const $ = (s) => document.querySelector(s);
const racine = document.documentElement, vue = $('.vue'), boite = $('.heures'), curseur = $('#heure'), lu = $('output');
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const DEBUT = 1100, DUREE = 4200; // ms
const REPERES = [[0, 13 * 60], [0.5, 20 * 60 + 45], [1, 23 * 60]]; // position du curseur, minutes

const borne = (x) => Math.min(1, Math.max(0, x));
const doux = (x) => x * x * (3 - 2 * x);

function minutes(t) {
  const [a, b] = t <= 0.5 ? [REPERES[0], REPERES[1]] : [REPERES[1], REPERES[2]];
  return Math.round((a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0])) / 5) * 5;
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
function passerLaJournee() {
  let depart = null;
  const pas = (maintenant) => {
    depart ??= maintenant + DEBUT;
    const t = doux(borne((maintenant - depart) / DUREE));
    curseur.value = t;
    afficher(t);
    image = t < 1 ? requestAnimationFrame(pas) : 0;
  };
  image = requestAnimationFrame(pas);
}

curseur.addEventListener('input', () => { arreter(); afficher(+curseur.value); });
for (const geste of ['pointerdown', 'keydown']) boite.addEventListener(geste, arreter);

// le regard suit un peu la souris ; rien sur un écran tactile
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  addEventListener('pointermove', (e) => {
    if (calme.matches) return;
    vue.style.setProperty('--px', (0.5 - e.clientX / innerWidth).toFixed(3));
    vue.style.setProperty('--py', (0.5 - e.clientY / innerHeight).toFixed(3));
  }, { passive: true });
}

// le curseur n'apparaît qu'avec ses trois images : s'il en manque une, la page reste en plein jour
Promise.all([...vue.querySelectorAll('img')].map((i) => i.decode())).then(() => {
  boite.hidden = false;
  afficher(+curseur.value);
  if (!calme.matches && +curseur.value === 0) passerLaJournee();
}).catch(() => {});
