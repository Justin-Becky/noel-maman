const page = document.documentElement;
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (s) => document.querySelector(s);
const lettre = $('#lettre');
const ouvrir = $('#ouvrir');
const refermer = $('#refermer');
const envRabat = $('.env-rabat');

let occupe = false;

// Joue une animation et attend sa fin
const joue = (el, images, duree, easing = 'ease-in-out') =>
  el.animate(images, { duration: duree, easing, fill: 'forwards' }).finished;

function nettoie() {
  document.querySelectorAll('.scene, .scene *').forEach((el) =>
    el.getAnimations().forEach((a) => a.cancel()));
  envRabat.style.zIndex = '';
  lettre.style.zIndex = '';
}

function fini() {
  page.classList.remove('ferme', 'bouge');
  page.classList.add('lue');
  nettoie();
  ouvrir.disabled = true;
  occupe = false;
  lettre.focus({ preventScroll: true });
}

async function ouvre() {
  if (occupe) return;
  occupe = true;
  scrollTo(0, 0);
  if (calme.matches) return fini();
  page.classList.add('bouge');

  // Position de la lettre rangée dans l'enveloppe
  const env = $('.env-dos').getBoundingClientRect();
  const feuille = lettre.getBoundingClientRect();
  const taille = (env.width * 0.9) / feuille.width;
  const x = env.left + env.width * 0.05 - feuille.left;
  const y = env.top + env.height * 0.07 - feuille.top;
  const visible = Math.min(feuille.height, (env.height * 0.88) / taille);
  const coupe = `inset(0 0 ${feuille.height - visible}px 0)`;
  const pose = (dy) => `translate(${x}px, ${y + dy}px) scale(${taille})`;

  // 1. L'appareil prend la photo : un seul flash, puis il tombe
  const appareil = $('.appareil');
  await joue(appareil, [{ transform: 'none' }, { transform: 'scale(.93)' }, { transform: 'none' }], 240);
  $('.flash').animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.12 }, { opacity: 0 }], { duration: 800, easing: 'ease-out' });
  await new Promise((r) => setTimeout(r, 380));
  await joue(appareil, [
    { transform: 'none' },
    { transform: 'translate(6%, -14%) rotate(6deg)', offset: 0.3, easing: 'ease-in' },
    { transform: `translate(45%, ${innerHeight * 0.8}px) rotate(70deg)` },
  ], 750, 'ease-out');

  // 2. Le rabat s'ouvre et passe derrière la lettre à mi-chemin
  lettre.animate([{ transform: pose(0), clipPath: coupe }], { duration: 1, fill: 'forwards' });
  page.classList.remove('ferme');
  await joue($('.rabat'), [{ transform: 'rotateX(0)' }, { transform: 'rotateX(90deg)' }], 260, 'ease-in');
  envRabat.style.zIndex = 1;
  await joue($('.rabat'), [{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(180deg)' }], 320, 'ease-out');

  // 3. La lettre monte
  // Le bas de la feuille reste caché dans l'enveloppe
  const sortie = -env.height * 0.72;
  const sorti = Math.min(feuille.height, visible - sortie / taille);
  const coupe2 = `inset(0 0 ${feuille.height - sorti}px 0)`;
  await joue(lettre, [
    { transform: pose(0), clipPath: coupe },
    { transform: pose(sortie), clipPath: coupe2 },
  ], 750, 'cubic-bezier(.3,.1,.2,1)');

  // 4. L'enveloppe tombe dans la neige pendant que la lettre se déplie
  const chute = [{ transform: 'none' }, { transform: `translateY(${innerHeight}px) rotate(5deg)` }];
  document.querySelectorAll('.env').forEach((el) => joue(el, chute, 800, 'cubic-bezier(.5,0,.9,.6)'));
  await new Promise((r) => setTimeout(r, 260));
  lettre.style.zIndex = 7;
  await joue(lettre, [
    { transform: pose(sortie), clipPath: coupe2 },
    { transform: 'none', clipPath: 'inset(0 0 0 0)' },
  ], 850, 'cubic-bezier(.3,0,.1,1)');
  fini();
}

async function referme() {
  if (occupe) return;
  occupe = true;
  if (!calme.matches) await joue(lettre, [{ opacity: 1 }, { opacity: 0 }], 250);
  scrollTo(0, 0);
  page.classList.remove('lue');
  page.classList.add('ferme');
  nettoie();
  ouvrir.disabled = false;
  occupe = false;
  ouvrir.focus({ preventScroll: true });
}

ouvrir.addEventListener('click', ouvre);
refermer.addEventListener('click', referme);

// La pile de photos : chaque photo garde son angle, la première est sur le dessus
const pile = $('#pile');
const angles = [-4, 7, -9, 4, -6, 10, -2, 6, -7];
const decalages = [[0, 0], [2, -1], [-2, 1], [1, 2], [-1, -2], [2, 1], [-2, -1], [1, 0], [-1, 1]];
let photos = [...pile.querySelectorAll('img')];
let photoBouge = false;

const range = () => photos.forEach((p, i) => { p.style.zIndex = photos.length - i; });

photos.forEach((p, i) => {
  // Les angles recommencent au début s'il y a plus de photos que d'angles
  const [dx, dy] = decalages[i % decalages.length];
  p.style.setProperty('--angle', `${angles[i % angles.length]}deg`);
  p.style.setProperty('--dx', `${dx}cqw`);
  p.style.setProperty('--dy', `${dy}cqw`);
});
range();

pile.addEventListener('click', async () => {
  if (photoBouge || occupe) return;
  photoBouge = true;
  const dessus = photos[0];
  photos = [...photos.slice(1), dessus];
  if (calme.matches) {
    range();
  } else {
    // La photo du dessus glisse de côté, puis revient sous la pile
    const cote = { transform: 'translateX(72%) rotate(9deg)' };
    await joue(dessus, [{ transform: 'none' }, cote], 280, 'ease-out');
    range();
    await joue(dessus, [cote, { transform: 'none' }], 320, 'ease-in-out');
    dessus.getAnimations().forEach((a) => a.cancel());
  }
  photoBouge = false;
});

// La neige qui tombe
const toile = $('#neige');
const ctx = toile.getContext('2d');
let flocons = [];

function mesure() {
  const d = Math.min(devicePixelRatio || 1, 2);
  toile.width = innerWidth * d;
  toile.height = innerHeight * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  const n = Math.min(110, Math.round((innerWidth * innerHeight) / 6500));
  flocons = Array.from({ length: n }, () => ({
    x: Math.random() * innerWidth,
    y: Math.random() * innerHeight,
    r: 1 + Math.random() * 2.6,
    p: Math.random() * 6.3,
  }));
}

let avant = 0;
function neige(t) {
  const dt = Math.min(50, t - avant) / 1000;
  avant = t;
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  ctx.fillStyle = '#ffffffd9';
  ctx.beginPath();
  for (const f of flocons) {
    f.y += (14 + f.r * 13) * dt;
    f.x += Math.sin(t / 1400 + f.p) * 9 * dt;
    if (f.y > innerHeight + 5) { f.y = -5; f.x = Math.random() * innerWidth; }
    ctx.moveTo(f.x + f.r, f.y);
    ctx.arc(f.x, f.y, f.r, 0, 6.3);
  }
  ctx.fill();
  requestAnimationFrame(neige);
}

if (!calme.matches) {
  let largeur = innerWidth;
  mesure();
  // Sur téléphone, la barre d'adresse change la hauteur : on ignore ce cas
  addEventListener('resize', () => {
    if (innerWidth !== largeur) { largeur = innerWidth; mesure(); }
  });
  requestAnimationFrame(neige);
}
