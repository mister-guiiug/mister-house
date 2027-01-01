// Rendu WebGL de la vue, sans bibliothèque : fond les heures en lumière linéaire, allume les pièces une à une, et donne
// du relief à l'image avec sa carte de profondeur. Sans WebGL 2, la page garde ses images superposées (style.css).
// relief.webp empile quatre images grises : relief, ordre d'allumage, vitres, lueur du téléviseur (voir vues.mjs).

const PIVOT = .42, AMPLITUDE = .02; // plan immobile (la maison), déplacement en part de la largeur

const SOMMETS = `#version 300 es
out vec2 uv;
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; uv = vec2(p.x, 1. - p.y); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const COULEURS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 sortie;
uniform sampler2D vueA, vueB, vueC, lampes, halo, relief;
uniform vec3 poids;       // part de chaque vue
uniform vec2 decalage;    // déplacement de la caméra
uniform float temps, nuages, dore, nuit, allumage, souffle, tele, eclat, balayage;

float etage(float n, vec2 p) { return textureLod(relief, vec2(p.x, (clamp(p.y, .002, .998) + n) * .25), 0.).r; }
float hasard(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float bruit(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hasard(i), hasard(i + vec2(1, 0)), f.x), mix(hasard(i + vec2(0, 1)), hasard(i + 1.), f.x), f.y);
}

void main() {
  // relief : le proche et le lointain glissent en sens contraire autour de la maison
  vec2 p = uv;
  if (decalage != vec2(0)) for (int i = 0; i < 5; i++) p = uv + decalage * (etage(0., p) - ${PIVOT});
  float proche = etage(0., p), loin = 1. - proche;

  vec3 c = texture(vueA, p).rgb * poids.x + texture(vueB, p).rgb * poids.y + texture(vueC, p).rgb * poids.z;

  // ombres de nuages, posées sur le sol : plus petites au loin
  if (nuages > 0.) {
    float z = 1. / mix(.0233, .0831, proche);
    vec2 s = vec2((p.x - .5) * 1.5 * z, z) * .085 + vec2(3.4, 1.2) + temps * vec2(.021, .008);
    float n = bruit(s) * .55 + bruit(s * 2.1 + 7.) * .3 + bruit(s * 4.3 + 3.) * .15;
    c *= 1. - nuages * smoothstep(.44, .7, n);
  }

  // étalonnage : le couchant dore ce qu'il éclaire et laisse les ombres froides, l'air se voile au loin
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(c, c * mix(vec3(.94, .98, 1.05), vec3(1.2, .98, .72), smoothstep(.04, .5, l)), dore);
  c = mix(c, vec3(1., .6, .3) * .5, dore * .16 * loin * loin);
  c = mix(c, vec3(.62, .74, .9), (1. - dore) * (1. - nuit) * .05 * loin);
  c *= 1. + nuit * .9 + (1. - nuit) * (.15 + .05 * dore);

  // lampes : chaque pièce a son tour
  float rang = etage(1., p), allume = smoothstep(rang * .72, rang * .72 + .28, allumage);
  c += texture(lampes, p).rgb * allume;
  c += texture(halo, p).rgb * vec3(1.05, .92, .74) * allume * souffle;
  float ecran = etage(3., p);
  c += ecran * ecran * vec3(.3, .52, 1.) * tele;

  // le soleil bas passe d'une vitre à l'autre
  if (eclat > 0.) {
    float d = (p.x + .35 * p.y - balayage) / .055, g = exp(-d * d);
    float v = etage(2., p), lueur = textureLod(relief, vec2(p.x, (p.y + 2.) * .25), 4.5).r;
    c += vec3(1., .66, .3) * eclat * (v * (.06 + 1.1 * g) * (.55 + .9 * bruit(p * vec2(90., 60.))) + lueur * g * .45);
  }

  vec2 b = (uv - vec2(.6, .48)) * vec2(1., .8);
  c *= 1. - mix(.2, .5, nuit) * smoothstep(.12, .62, dot(b, b) * 1.6);
  c = mix(c, .85 + .15 * (1. - exp((.85 - c) / .15)), step(.85, c)); // les blancs s'arrondissent au lieu de saturer
  c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c));
  sortie = vec4(c + (hasard(gl_FragCoord.xy) - .5) * .022, 1.); // grain fixe
}`;

const borne = (x) => Math.min(1, Math.max(0, x));
const rampe = (x, a, b) => { const k = borne((x - a) / (b - a)); return k * k * (3 - 2 * k); };

// Part de chaque vue à une heure donnée. La lumière tombe vite puis lentement : d'où la courbe après le coucher.
export function melange(vues, m) {
  const i = vues.findIndex((v) => v.m >= m);
  if (i < 0) return new Map([[vues.at(-1), 1]]);
  if (!i || vues[i].m === m) return new Map([[vues[i], 1]]);
  const a = vues[i - 1], b = vues[i], k = (m - a.m) / (b.m - a.m), part = b.m > 1245 ? 1 - (1 - k) ** 1.8 : k;
  return new Map([[a, 1 - part], [b, part]]);
}

/** Lance le rendu dans la toile ; renvoie null si l'appareil ne sait pas faire. `perdu` est appelé si la carte lâche. */
export function creer(toile, { vues, lampes, halo, relief, reperes, calme, perdu }) {
  const g = toile.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!g) return null;
  const prog = g.createProgram();
  for (const [type, texte] of [[g.VERTEX_SHADER, SOMMETS], [g.FRAGMENT_SHADER, COULEURS]]) {
    const s = g.createShader(type); g.shaderSource(s, texte); g.compileShader(s); g.attachShader(prog, s);
  }
  g.linkProgram(prog);
  if (!g.getProgramParameter(prog, g.LINK_STATUS)) { console.warn(g.getProgramInfoLog(prog)); return null; }
  g.useProgram(prog);
  const place = Object.fromEntries(['vueA', 'vueB', 'vueC', 'lampes', 'halo', 'relief', 'poids', 'decalage', 'temps', 'nuages', 'dore', 'nuit', 'allumage', 'souffle', 'tele', 'eclat', 'balayage']
    .map((n) => [n, g.getUniformLocation(prog, n)]));
  ['vueA', 'vueB', 'vueC', 'lampes', 'halo', 'relief'].forEach((n, i) => g.uniform1i(place[n], i));
  g.bindVertexArray(g.createVertexArray());

  const texture = (image, grise) => {
    const t = g.createTexture();
    g.activeTexture(g.TEXTURE7); g.bindTexture(g.TEXTURE_2D, t);
    if (grise) { g.texImage2D(g.TEXTURE_2D, 0, g.R8, g.RED, g.UNSIGNED_BYTE, image); g.generateMipmap(g.TEXTURE_2D); }
    else g.texImage2D(g.TEXTURE_2D, 0, g.SRGB8_ALPHA8, g.RGBA, g.UNSIGNED_BYTE, image); // la carte rend la lumière linéaire
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, grise ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.MIRRORED_REPEAT); // au bord, le relief montre un reflet plutôt qu'une traînée
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.MIRRORED_REPEAT);
    return t;
  };
  const poser = (unite, t) => { g.activeTexture(g.TEXTURE0 + unite); g.bindTexture(g.TEXTURE_2D, t); };
  const liste = vues.map(({ m, image }) => ({ m, t: texture(image) }));
  [texture(lampes), texture(halo), texture(relief, true)].forEach((t, i) => poser(3 + i, t));

  // profondeur sous chaque repère, pour qu'il suive sa pièce
  const lecture = Object.assign(document.createElement('canvas'), { width: 200, height: 500 }).getContext('2d', { willReadFrequently: true });
  lecture.drawImage(relief, 0, 0, 200, 500);
  const suivis = reperes.map((el) => {
    const s = getComputedStyle(el), cadre = el.offsetParent, x = parseFloat(s.left) / (cadre?.clientWidth || 1), y = parseFloat(s.top) / (cadre?.clientHeight || 1);
    return cadre ? { el, d: lecture.getImageData(borne(x) * 199, borne(y) * 124, 1, 1).data[0] / 255 - PIVOT } : null;
  }).filter(Boolean);
  const menu = reperes[0]?.closest('nav');

  let m = 780, course = 0, echelle = 1, visible = true, fige = calme, demande = 0, dernier = 0, temps = 0, vif = 0, arrivee = null;
  let durees = [], avant = 0, largeur = 0;
  const mesurer = () => {
    largeur = toile.clientWidth;
    const w = Math.round(Math.min(1600, largeur * Math.min(2, devicePixelRatio)) * echelle);
    if (w && w !== toile.width) { toile.width = w; toile.height = Math.round(w / 1.6); g.viewport(0, 0, w, toile.height); }
  };

  function dessiner() {
    const parts = melange(liste, m);
    if (arrivee) { // une vue arrivée en retard se fond dans les autres
      const neuve = melange([...liste, arrivee].sort((a, b) => a.m - b.m), m), k = arrivee.k;
      for (const v of new Set([...parts.keys(), ...neuve.keys()])) parts.set(v, (parts.get(v) ?? 0) * (1 - k) + (neuve.get(v) ?? 0) * k);
    }
    const trois = [...parts].filter(([, k]) => k > 0).slice(0, 3);
    for (let i = 0; i < 3; i++) poser(i, (trois[i] ?? trois[0])[0].t);
    const f = (n, v) => g.uniform1f(place[n], v);
    g.uniform3f(place.poids, trois[0][1], trois[1]?.[1] ?? 0, trois[2]?.[1] ?? 0);
    const soir = rampe(m, 1275, 1380), s = calme ? 0 : temps;
    f('temps', s);
    f('nuages', .28 * (1 - rampe(m, 1080, 1230)));
    f('dore', rampe(m, 1080, 1235) * (1 - rampe(m, 1255, 1305)));
    f('nuit', soir);
    f('allumage', borne((m - 1262) / 66));
    f('souffle', .4 * (1 + .09 * Math.sin(s * 1.1) * Math.sin(s * .43 + 1)));
    f('tele', .55 * rampe(m, 1300, 1330) * (.78 + .22 * Math.sin(s * 2.3) * Math.sin(s * 1.37 + 2) + .1 * Math.sin(s * 5.1)));
    f('eclat', rampe(m, 1150, 1215) * (1 - rampe(m, 1260, 1290)));
    f('balayage', .5 + .7 * (m - 1170) / 105);
    const dx = calme ? 0 : AMPLITUDE * (.62 * Math.sin(s * .24) + .8 * (course - .5)), dy = calme ? 0 : AMPLITUDE * .3 * Math.sin(s * .17);
    g.uniform2f(place.decalage, dx, dy * 1.6);
    g.drawArrays(g.TRIANGLES, 0, 3);
    if (!calme) for (const s of suivis) { // un repère n'est touché que s'il a bougé d'un quart de point
      const x = Math.round(dx * s.d * largeur * 4) / 4, y = Math.round(dy * s.d * largeur * 4) / 4;
      if (x !== s.x || y !== s.y) s.el.style.translate = `calc(-50% - ${s.x = x}px) calc(-50% - ${s.y = y}px)`;
    }
  }

  // Au repos, 30 images par seconde suffisent à la dérive ; le curseur, lui, suit l'écran. Un appareil qui peine dessine
  // plus petit, puis ne dessine plus qu'aux gestes.
  function pas(instant) {
    demande = 0;
    if (!visible || document.hidden) { dernier = 0; return; }
    const ecart = dernier ? instant - dernier : 16;
    if (!vif && !arrivee && ecart < 30) { demande = requestAnimationFrame(pas); return; }
    dernier = instant;
    if (vif) { vif--; if (!fige) durees.push(ecart); }
    if (durees.length === 40 && !fige) {
      durees.sort((a, b) => a - b);
      if (durees[20] > 21) {
        // dessiner plus petit n'aide que si c'est la carte graphique qui peine
        if (echelle === 1) { avant = durees[20]; echelle = .7; } else { fige = true; if (durees[20] > avant * .9) echelle = 1; }
        mesurer();
      }
      durees = [];
    }
    if (!menu?.matches(':hover, :focus-within')) temps += Math.min(ecart, 100) / 1000; // un repère visé ne bouge plus
    if (arrivee && (arrivee.k = calme ? 1 : Math.min(1, arrivee.k + ecart / 900)) === 1) {
      const { ensuite, ...v } = arrivee;
      liste.push(v); liste.sort((a, b) => a.m - b.m); arrivee = null; ensuite();
    }
    dessiner();
    if (!fige || vif || arrivee) demande = requestAnimationFrame(pas);
  }
  const reveiller = () => { demande ||= requestAnimationFrame(pas); };

  const taille = new ResizeObserver(() => { mesurer(); reveiller(); }), vu = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) reveiller(); });
  taille.observe(toile); vu.observe(toile);
  document.addEventListener('visibilitychange', reveiller);
  toile.addEventListener('webglcontextlost', () => {
    visible = false; taille.disconnect(); vu.disconnect(); document.removeEventListener('visibilitychange', reveiller);
    for (const { el } of suivis) el.style.translate = '';
    perdu();
  });
  mesurer();
  return {
    regler(minutes, t) { m = minutes; course = t; vif = 45; reveiller(); },
    ajouter: (minutes, image) => new Promise((ensuite) => { arrivee = { m: minutes, t: texture(image), k: 0, ensuite }; reveiller(); }),
  };
}
