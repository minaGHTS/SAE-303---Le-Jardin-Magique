const scene = document.querySelector('a-scene');
const statut = document.querySelector('#statut');
const panneau = document.querySelector('#panneau');

// Réglages choisis dans les paramètres de index.html (mode sombre, 3D, étiquettes)
let reglages = {};
try {
  reglages = JSON.parse(localStorage.getItem('jc') || '{}');
} catch (e) {}
const sombre = typeof reglages.dark === 'boolean' ? reglages.dark : matchMedia('(prefers-color-scheme: dark)').matches;
document.documentElement.dataset.theme = sombre ? 'dark' : 'light';
document.documentElement.dataset.contraste = reglages.contraste ? 'oui' : 'non';
const avec3d = !reglages.no3d;
const etiquettes = reglages.labels !== false;

// Réglages de la scène 3D (à ajuster si besoin)
const SOL_Y = -0.5;          // hauteur du sol : bas du tracker (tracker supposé carré, largeur = 1)
const COLONNES = 2;          // nombre de cartes par rangée
const RAFRAICHIR_MS = 15000; // actualisation des mesures tant que le tracker est visé
const COULEURS_SOL = { ok: '#2e9e5b', dry: '#d98a2b', wet: '#2f7fd1', unknown: '#777777' };

const scenePrete = new Promise((ok) => {
  if (scene.hasLoaded) ok();
  else scene.addEventListener('loaded', ok, { once: true });
});

// La caméra démarre quand on clique sur "Commencer"
document.querySelector('.go').addEventListener('click', demarrerAR);

async function demarrerAR() {
  document.querySelector('#w').hidden = true;
  statut.textContent = 'Chargement…';
  statut.hidden = false;
  try {
    // Le pack : un seul .mind qui contient tous les trackers, et la liste des trackers
    // dans le même ordre (target_index 0, 1, 2…)
    const pack = await lireApi('/ar/packs/' + PACK);
    await scenePrete;

    // Lumières pour que les objets 3D soient éclairés
    el('a-light', { type: 'ambient', color: '#ffffff', intensity: 0.9 }, scene);
    el('a-light', { type: 'directional', color: '#fff3d6', intensity: 0.8, position: '1 3 2' }, scene);

    for (const cible of pack.targets) {
      scene.append(creerAncre(cible));
    }

    const systeme = scene.systems['mindar-image-system'];
    systeme.imageTargetSrc = pack.mind.file_url;
    systeme.start();
    statut.textContent = 'Visez un tracker du jardin';
  } catch (e) {
    statut.textContent = 'Pack introuvable : vérifiez PACK dans commun.js';
  }
}

/* ---------- Petits outils 3D ---------- */

// Crée une entité A-Frame avec ses attributs et l'ajoute à son parent
function el(balise, attributs, parent) {
  const e = document.createElement(balise);
  for (const k in attributs) e.setAttribute(k, attributs[k]);
  if (parent) parent.append(e);
  return e;
}

// Générateur pseudo-aléatoire : le jardin est identique à chaque détection
function alea(graine) {
  let s = graine * 9301 + 49297;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// La police 3D d'A-Frame ne connaît que l'ASCII : « Crète » s'afficherait « Crte »
function sansAccents(texte) {
  return String(texte)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[–—]/g, '-')
    .replace(/°/g, ' deg')
    .replace(/[·•]/g, '-')
    .replace(/[^\x20-\x7E]/g, '');
}

// Balancement doux autour de la base d'une tige
function balancer(pivot, amplitude, rnd) {
  pivot.setAttribute('animation',
    `property: rotation; from: ${-amplitude} 0 ${-amplitude}; to: ${amplitude} 0 ${amplitude}; ` +
    `dir: alternate; dur: ${Math.round(1800 + rnd() * 1800)}; easing: easeInOutSine; loop: true`);
}

/* ---------- Environnement autour de la plaque ---------- */

function creerEnvironnement(ancre, cible) {
  const rnd = alea(cible.target_index + 11);
  const env = el('a-entity', { class: 'environnement' }, ancre);

  // Sol : demi-disque qui sort de la plaque vers l'utilisateur
  el('a-circle', {
    radius: 2, 'theta-start': 180, 'theta-length': 180, segments: 48,
    rotation: '-90 0 0', position: `0 ${SOL_Y} 0`, material: 'color: #2c5e34; side: double'
  }, env);
  el('a-ring', {
    'radius-inner': 1.94, 'radius-outer': 2, 'theta-start': 180, 'theta-length': 180, segments: 48,
    rotation: '-90 0 0', position: `0 ${SOL_Y + 0.003} 0`, material: 'shader: flat; color: #9be37a; side: double'
  }, env);

  // Point au hasard sur la partie avant du sol
  const pointSol = (rMin, rMax) => {
    const r = rMin + Math.sqrt(rnd()) * (rMax - rMin);
    const a = rnd() * Math.PI;
    return { x: r * Math.cos(a), z: Math.max(0.15, r * Math.sin(a)) };
  };

  // Herbe
  const verts = ['#3f8f4a', '#58a85a', '#2f7a3e', '#6dbb62'];
  for (let i = 0; i < 30; i++) {
    const p = pointSol(0.2, 1.85);
    const h = 0.12 + rnd() * 0.16;
    const pivot = el('a-entity', { position: `${p.x} ${SOL_Y} ${p.z}` }, env);
    el('a-cone', {
      'radius-bottom': 0.035, 'radius-top': 0, height: h, 'segments-radial': 5,
      position: `0 ${h / 2} 0`, color: verts[i % verts.length]
    }, pivot);
    balancer(pivot, 6, rnd);
  }

  // Fleurs
  const petales = ['#e49ac4', '#9c8ccf', '#f4d35e', '#ff8a65', '#ffffff'];
  for (let i = 0; i < 9; i++) {
    const p = pointSol(0.5, 1.8);
    const h = 0.22 + rnd() * 0.15;
    const pivot = el('a-entity', { position: `${p.x} ${SOL_Y} ${p.z}` }, env);
    el('a-cylinder', { radius: 0.008, height: h, position: `0 ${h / 2} 0`, color: '#3f8f4a' }, pivot);
    el('a-sphere', { radius: 0.05, position: `0 ${h} 0`, color: petales[i % petales.length] }, pivot);
    el('a-sphere', { radius: 0.02, position: `0 ${h + 0.04} 0.03`, color: '#f4d35e' }, pivot);
    balancer(pivot, 5, rnd);
  }

  // Buissons sur les côtés (pour ne pas cacher la plaque)
  for (let i = 0; i < 5; i++) {
    const cote = i % 2 ? 1 : -1;
    const x = cote * (0.9 + rnd() * 0.8);
    const z = 0.2 + rnd() * 1.0;
    const r = 0.14 + rnd() * 0.1;
    el('a-icosahedron', {
      radius: r, detail: 1, position: `${x} ${SOL_Y + r * 0.8} ${z}`,
      material: 'flat-shading: true; color: ' + verts[i % verts.length]
    }, env);
  }

  // Lucioles
  for (let i = 0; i < 12; i++) {
    const p = pointSol(0.3, 1.8);
    const y = SOL_Y + 0.2 + rnd() * 0.8;
    const f = el('a-sphere', {
      radius: 0.014, position: `${p.x} ${y} ${p.z}`, material: 'shader: flat; color: #fff6a8'
    }, env);
    f.setAttribute('animation',
      `property: position; to: ${p.x + (rnd() - 0.5) * 0.4} ${y + 0.15} ${p.z + (rnd() - 0.5) * 0.4}; ` +
      `dir: alternate; dur: ${Math.round(2500 + rnd() * 2500)}; easing: easeInOutSine; loop: true`);
  }

  // Feuilles qui tournent autour de la plaque
  const orbite = el('a-entity', { position: `0 0.15 0.9` }, env);
  orbite.setAttribute('animation', 'property: rotation; to: 0 360 0; dur: 22000; easing: linear; loop: true');
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI * 2 / 6;
    el('a-octahedron', {
      radius: 0.05, position: `${0.75 * Math.cos(a)} ${(i % 3) * 0.25 - 0.1} ${0.75 * Math.sin(a)}`,
      material: 'flat-shading: true; color: ' + (i % 2 ? '#9be37a' : '#6dbb62')
    }, orbite);
  }

  // Cadre lumineux autour de l'image (l'image du tracker est supposée carrée)
  const F = 1.1, E = 0.025;
  const cadre = el('a-entity', {}, env);
  cadre.setAttribute('animation', 'property: scale; from: 1 1 1; to: 1.03 1.03 1; dir: alternate; dur: 1600; easing: easeInOutSine; loop: true');
  const matCadre = 'shader: flat; color: #9be37a; opacity: 0.9; transparent: true';
  el('a-box', { width: F, height: E, depth: E, position: `0 ${F / 2} 0`, material: matCadre }, cadre);
  el('a-box', { width: F, height: E, depth: E, position: `0 ${-F / 2} 0`, material: matCadre }, cadre);
  el('a-box', { width: E, height: F, depth: E, position: `${-F / 2} 0 0`, material: matCadre }, cadre);
  el('a-box', { width: E, height: F, depth: E, position: `${F / 2} 0 0`, material: matCadre }, cadre);
}

/* ---------- Cartes de données en 3D ---------- */

// Une carte flottante pour un plant (même contenu que la carte HTML)
function creerCarte3D(plant, x, y, H) {
  const L = 0.9; // largeur de la carte
  const g = el('a-entity', { position: `${x} ${y} 0.05` });
  g.setAttribute('animation',
    `property: position; from: ${x} ${y} 0.05; to: ${x} ${y + 0.03} 0.05; dir: alternate; dur: 2600; easing: easeInOutSine; loop: true`);

  const etat = plant.soil_status ? plant.soil_status.state : 'unknown';
  el('a-plane', { width: L, height: H, color: '#0e1512', opacity: 0.88, material: 'side: double' }, g);
  el('a-plane', { width: L, height: 0.05, position: `0 ${H / 2 - 0.025} 0.005`, material: `shader: flat; color: ${COULEURS_SOL[etat] || COULEURS_SOL.unknown}` }, g);

  const texte = (valeur, ligne, taille, couleur) => el('a-text', {
    value: sansAccents(valeur), align: 'left', anchor: 'left', baseline: 'center',
    width: L - 0.1, 'wrap-count': taille, color: couleur || '#ffffff',
    position: `${-L / 2 + 0.05} ${H / 2 - ligne} 0.01`
  }, g);

  texte(plant.species.common_name, 0.12, 20, '#9be37a');
  texte(plant.name + ' - ' + plant.code, 0.22, 34, '#b8c4bd');

  let ligne = 0.34;
  for (const m of plant.latest) {
    const valeur = m.v === null ? '-' : String(m.v).replace('.', ',') + (m.unit ? ' ' + m.unit : '');
    texte(m.label + ' : ' + valeur, ligne, 30);
    ligne += 0.1;
  }

  if (plant.soil_status) {
    texte('Sol : ' + plant.soil_status.label, ligne, 30, COULEURS_SOL[etat]);
    ligne += 0.11;
  }

  // Barre d'humidité avec la zone idéale
  const hum = plant.latest.find((m) => m.sensor === 'soil_moisture');
  if (hum && hum.v !== null) {
    const W = L - 0.1, yb = H / 2 - ligne, x0 = -W / 2;
    el('a-plane', { width: W, height: 0.035, position: `0 ${yb} 0.012`, material: 'shader: flat; color: #33423a' }, g);
    const s = plant.soil_status;
    if (s && typeof s.min === 'number' && typeof s.max === 'number') {
      const wz = (s.max - s.min) / 100 * W;
      el('a-plane', { width: wz, height: 0.035, position: `${x0 + s.min / 100 * W + wz / 2} ${yb} 0.014`, material: 'shader: flat; color: #2e9e5b; opacity: 0.6; transparent: true' }, g);
    }
    const wv = Math.max(0.005, Math.min(100, hum.v) / 100 * W);
    el('a-plane', { width: wv, height: 0.018, position: `${x0 + wv / 2} ${yb} 0.02`, material: 'shader: flat; color: #ffffff' }, g);
  }
  return g;
}

// Place toutes les cartes en grille au-dessus du tracker
function remplirCartes3D(conteneur, plants) {
  const nLignes = Math.max(...plants.map((p) => p.latest.length), 0);
  const H = 0.3 + 0.1 * (nLignes + 1) + 0.17;
  const cartes = plants.map((plant, i) => {
    const rangee = Math.floor(i / COLONNES);
    const dansRangee = Math.min(COLONNES, plants.length - rangee * COLONNES);
    const col = i % COLONNES;
    const x = (col - (dansRangee - 1) / 2) * (0.9 + 0.08);
    const y = 0.9 + H / 2 + rangee * (H + 0.06); // au-dessus du bandeau
    return creerCarte3D(plant, x, y, H);
  });
  conteneur.replaceChildren(...cartes);
}

/* ---------- Ancres ---------- */

const ancres = new Map(); // target_index -> { ancre, donnees }

// Repère d'une ancre : origine au centre du tracker, largeur du tracker = 1, +Z sort du bois
function creerAncre(cible) {
  const notre = cible.tracker.slug === MON_TRACKER;

  const ancre = document.createElement('a-entity');
  ancre.setAttribute('mindar-image-target', 'targetIndex: ' + cible.target_index);

  // Le bandeau 3D (désactivable dans les paramètres)
  if (avec3d) {
    const bandeau = document.createElement('a-plane');
    bandeau.setAttribute('width', 1);
    bandeau.setAttribute('height', 0.25);
    bandeau.setAttribute('position', '0 0.65 0');
    bandeau.setAttribute('color', notre ? '#1f7a4d' : '#0e1512');
    bandeau.setAttribute('opacity', 0.85);
    ancre.append(bandeau);

    // Le texte du bandeau (étiquette)
    if (etiquettes) {
      const texte = document.createElement('a-text');
      texte.setAttribute('value', sansAccents(notre ? cible.tracker.name : cible.tracker.group));
      texte.setAttribute('align', 'center');
      texte.setAttribute('width', 0.95); // la largeur du bandeau
      texte.setAttribute('wrap-count', 30); // taille du texte : 30 caractères par ligne
      texte.setAttribute('position', '0 0.65 0.01');
      ancre.append(texte);
    }
  }

  ancres.set(cible.target_index, { ancre, donnees: null, env: false });
  ancre.addEventListener('targetFound', () => trackerTrouve(cible));
  ancre.addEventListener('targetLost', () => trackerPerdu(cible));
  return ancre;
}

let visible = null; // le tracker affiché en ce moment
let minuteur = null; // rafraîchissement périodique

// Lit les plants et met à jour l'affichage (cartes 3D, ou panneau HTML si la 3D est désactivée)
async function afficherPlants(cible) {
  const plants = await lirePlants(cible.plants);
  if (visible !== cible) return; // toujours visé ?

  if (avec3d) {
    const a = ancres.get(cible.target_index);
    if (!a.donnees) a.donnees = el('a-entity', { class: 'donnees' }, a.ancre);
    remplirCartes3D(a.donnees, plants);
  } else {
    const notre = cible.tracker.slug === MON_TRACKER;
    const titre = document.createElement('h2');
    titre.textContent = notre ? 'Notre tracker' : cible.tracker.name + ' (' + cible.tracker.group + ')';
    panneau.replaceChildren(titre, ...plants.map(creerCarte));
    panneau.hidden = false;
  }
}

async function trackerTrouve(cible) {
  visible = cible;
  statut.hidden = true;

  // L'environnement est construit une seule fois, à la première détection
  const a = ancres.get(cible.target_index);
  if (avec3d && !a.env) {
    creerEnvironnement(a.ancre, cible);
    a.env = true;
  }

  try {
    await afficherPlants(cible);
  } catch (e) {
    statut.textContent = 'Données du jardin inaccessibles';
    statut.hidden = false;
  }

  // Mesures "en temps réel" : on actualise tant que le tracker est visé
  clearInterval(minuteur);
  minuteur = setInterval(() => {
    if (visible === cible) afficherPlants(cible).catch(() => {});
  }, RAFRAICHIR_MS);
}

function trackerPerdu(cible) {
  if (visible !== cible) return;
  visible = null;
  clearInterval(minuteur);
  panneau.hidden = true;
  statut.hidden = false;
}

scene.addEventListener('arError', () => {
  statut.textContent = 'Caméra inaccessible : autorisez-la et vérifiez que la page est en HTTPS.';
  statut.hidden = false;
});