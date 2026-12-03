
const scene = document.querySelector('a-scene');
const statut = document.querySelector('#statut');
const panneau = document.querySelector('#panneau');

// Paramètres enregistrés sur le site
let reglages = {};
try {
  reglages = JSON.parse(localStorage.getItem('jc') || '{}');
} catch (e) {}

const sombre = typeof reglages.dark === 'boolean'
  ? reglages.dark
  : matchMedia('(prefers-color-scheme: dark)').matches;

document.documentElement.dataset.theme = sombre ? 'dark' : 'light';
document.documentElement.dataset.contraste = reglages.contraste ? 'oui' : 'non';

const avec3d = !reglages.no3d;
const etiquettes = reglages.labels !== false;

// Réglages des cartes et du jardin
const SOL_Y = -0.5;
const HAUTEUR_CARTES = 1.6;
const COLONNES = 2;
const ECHELLE_CARTE = 1.6;
const RAFRAICHIR_MS = 15000;

const COULEURS_SOL = {
  ok: '#2e9e5b',
  dry: '#d98a2b',
  wet: '#2f7fd1',
  unknown: '#777777'
};

let visible = null;
let minuteur = null;
let carteAgrandie = null;
let codeCarteAgrandie = null;

const ancres = new Map();

// Attend le chargement de la scène avant de lancer la caméra
const scenePrete = new Promise((ok) => {
  if (scene.hasLoaded) ok();
  else scene.addEventListener('loaded', ok, { once: true });
});

document.querySelector('.go').addEventListener('click', demarrerAR);

/* ---------- Démarrage de la réalité augmentée ---------- */

async function demarrerAR() {
  document.querySelector('#w').hidden = true;
  statut.textContent = 'Chargement…';
  statut.hidden = false;

  try {
    const pack = await lireApi('/ar/packs/' + PACK);
    await scenePrete;

    // Éclairage des éléments 3D
    el('a-light', { type: 'ambient', color: '#ffffff', intensity: 0.9 }, scene);
    el('a-light', { type: 'directional', color: '#fff3d6', intensity: 0.8, position: '1 3 2' }, scene);

    // Une ancre est créée pour chaque tracker du pack
    pack.targets.forEach((cible) => scene.append(creerAncre(cible)));

    const systeme = scene.systems['mindar-image-system'];
    systeme.imageTargetSrc = pack.mind.file_url;
    systeme.start();

    installerInteractionCartes();
    statut.textContent = 'Visez un tracker du jardin';
  } catch (e) {
    console.error(e);
    statut.textContent = 'Pack introuvable : vérifiez PACK dans commun.js';
  }
}

/* ---------- Fonctions utiles ---------- */

// Crée un élément A-Frame et l'ajoute à son parent
function el(balise, attributs, parent) {
  const element = document.createElement(balise);

  Object.entries(attributs).forEach(([cle, valeur]) => {
    element.setAttribute(cle, valeur);
  });

  if (parent) parent.append(element);
  return element;
}

// Générateur aléatoire pour garder les décorations identiques
function alea(graine) {
  let s = graine * 9301 + 49297;
  return () => (s = s * 16807 % 2147483647) / 2147483647;
}

// A-Frame affiche mieux les textes sans accents
function sansAccents(texte) {
  return String(texte)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[–—]/g, '-')
    .replace(/°/g, ' deg')
    .replace(/[·•]/g, '-')
    .replace(/[^\x20-\x7E]/g, '');
}

// Fait légèrement bouger les plantes décoratives
function balancer(element, amplitude, rnd) {
  element.setAttribute('animation',
    `property: rotation; from: ${-amplitude} 0 ${-amplitude}; to: ${amplitude} 0 ${amplitude}; dir: alternate; dur: ${Math.round(1800 + rnd() * 1800)}; easing: easeInOutSine; loop: true`
  );
}

/* ---------- Décor du jardin ---------- */

function creerEnvironnement(ancre, cible) {
  const rnd = alea(cible.target_index + 11);
  const env = el('a-entity', { class: 'environnement' }, ancre);

  // Sol vert sous le tracker
  el('a-circle', {
    radius: 2,
    'theta-start': 180,
    'theta-length': 180,
    segments: 48,
    rotation: '-90 0 0',
    position: `0 ${SOL_Y} 0`,
    material: 'color: #2c5e34; side: double'
  }, env);

  el('a-ring', {
    'radius-inner': 1.94,
    'radius-outer': 2,
    'theta-start': 180,
    'theta-length': 180,
    segments: 48,
    rotation: '-90 0 0',
    position: `0 ${SOL_Y + 0.003} 0`,
    material: 'shader: flat; color: #9be37a; side: double'
  }, env);

  // Choisit une position aléatoire sur le sol
  const pointSol = (min, max) => {
    const r = min + Math.sqrt(rnd()) * (max - min);
    const a = rnd() * Math.PI;
    return { x: r * Math.cos(a), z: Math.max(0.15, r * Math.sin(a)) };
  };

  const verts = ['#3f8f4a', '#58a85a', '#2f7a3e', '#6dbb62'];
  const petales = ['#e49ac4', '#9c8ccf', '#f4d35e', '#ff8a65', '#ffffff'];

  // Herbe
  for (let i = 0; i < 30; i++) {
    const p = pointSol(0.2, 1.85);
    const h = 0.12 + rnd() * 0.16;
    const tige = el('a-entity', { position: `${p.x} ${SOL_Y} ${p.z}` }, env);

    el('a-cone', {
      'radius-bottom': 0.035,
      'radius-top': 0,
      height: h,
      'segments-radial': 5,
      position: `0 ${h / 2} 0`,
      color: verts[i % verts.length]
    }, tige);

    balancer(tige, 6, rnd);
  }

  // Fleurs
  for (let i = 0; i < 9; i++) {
    const p = pointSol(0.5, 1.8);
    const h = 0.22 + rnd() * 0.15;
    const fleur = el('a-entity', { position: `${p.x} ${SOL_Y} ${p.z}` }, env);

    el('a-cylinder', {
      radius: 0.008, height: h,
      position: `0 ${h / 2} 0`, color: '#3f8f4a'
    }, fleur);

    el('a-sphere', {
      radius: 0.05, position: `0 ${h} 0`,
      color: petales[i % petales.length]
    }, fleur);

    el('a-sphere', {
      radius: 0.02, position: `0 ${h + 0.04} 0.03`,
      color: '#f4d35e'
    }, fleur);

    balancer(fleur, 5, rnd);
  }

  // Cadre lumineux autour du tracker
  const cadre = el('a-entity', {}, env);
  const F = 1.1;
  const E = 0.025;
  const materiau = 'shader: flat; color: #9be37a; opacity: 0.9; transparent: true';

  cadre.setAttribute('animation',
    'property: scale; from: 1 1 1; to: 1.03 1.03 1; dir: alternate; dur: 1600; easing: easeInOutSine; loop: true'
  );

  [
    { width: F, height: E, position: `0 ${F / 2} 0` },
    { width: F, height: E, position: `0 ${-F / 2} 0` },
    { width: E, height: F, position: `${-F / 2} 0 0` },
    { width: E, height: F, position: `${F / 2} 0 0` }
  ].forEach((bord) => {
    el('a-box', { ...bord, depth: E, material: materiau }, cadre);
  });
}

/* ---------- Création des cartes ---------- */

function creerCarte3D(plant, x, y, hauteur) {
  const largeur = 0.9;
  const code = String(plant.code || plant.name);

  // La carte ne bouge plus : sa position reste fixe par rapport au tracker
  const carte = el('a-entity', {
    class: 'carte3d-groupe',
    position: `${x} ${y} 0.05`,
    scale: '1 1 1'
  });

  carte.dataset.code = code;

  const etat = plant.soil_status?.state || 'unknown';

  // Fond cliquable
  el('a-plane', {
    class: 'carte3d-cible',
    width: largeur,
    height: hauteur,
    color: '#0e1512',
    opacity: 0.88,
    material: 'side: double'
  }, carte);

  // Bande de couleur selon l'état du sol
  el('a-plane', {
    width: largeur,
    height: 0.05,
    position: `0 ${hauteur / 2 - 0.025} 0.005`,
    material: `shader: flat; color: ${COULEURS_SOL[etat] || COULEURS_SOL.unknown}`
  }, carte);

  // Ajoute une ligne de texte à la carte
  const texte = (contenu, ligne, taille, couleur = '#ffffff') => {
    el('a-text', {
      value: sansAccents(contenu),
      align: 'left',
      anchor: 'left',
      baseline: 'center',
      width: largeur - 0.1,
      'wrap-count': taille,
      color: couleur,
      position: `${-largeur / 2 + 0.05} ${hauteur / 2 - ligne} 0.01`
    }, carte);
  };

  texte(plant.species.common_name, 0.12, 20, '#9be37a');
  texte(`${plant.name} - ${plant.code}`, 0.22, 34, '#b8c4bd');

  let ligne = 0.34;

  // Valeurs des capteurs
  for (const mesure of plant.latest) {
    const valeur = mesure.v === null
      ? '-'
      : String(mesure.v).replace('.', ',') + (mesure.unit ? ' ' + mesure.unit : '');

    texte(`${mesure.label} : ${valeur}`, ligne, 30);
    ligne += 0.1;
  }

  // État du sol
  if (plant.soil_status) {
    texte(`Sol : ${plant.soil_status.label}`, ligne, 30, COULEURS_SOL[etat]);
    ligne += 0.11;
  }

  // Barre qui représente l'humidité du sol
  const humidite = plant.latest.find((m) => m.sensor === 'soil_moisture');

  if (humidite && humidite.v !== null) {
    const largeurBarre = largeur - 0.1;
    const y = hauteur / 2 - ligne;
    const debut = -largeurBarre / 2;

    el('a-plane', {
      width: largeurBarre,
      height: 0.035,
      position: `0 ${y} 0.012`,
      material: 'shader: flat; color: #33423a'
    }, carte);

    const sol = plant.soil_status;

    // Zone d'humidité idéale
    if (sol && typeof sol.min === 'number' && typeof sol.max === 'number') {
      const zone = (sol.max - sol.min) / 100 * largeurBarre;

      el('a-plane', {
        width: zone,
        height: 0.035,
        position: `${debut + sol.min / 100 * largeurBarre + zone / 2} ${y} 0.014`,
        material: 'shader: flat; color: #2e9e5b; opacity: 0.6; transparent: true'
      }, carte);
    }

    const valeur = Math.max(0.005, Math.min(100, humidite.v) / 100 * largeurBarre);

    el('a-plane', {
      width: valeur,
      height: 0.018,
      position: `${debut + valeur / 2} ${y} 0.02`,
      material: 'shader: flat; color: #ffffff'
    }, carte);
  }

  // Garde la carte agrandie après la mise à jour des données
  if (codeCarteAgrandie === code) {
    carte.setAttribute('scale', `${ECHELLE_CARTE} ${ECHELLE_CARTE} ${ECHELLE_CARTE}`);
    carteAgrandie = carte;
  }

  return carte;
}

// Place les cartes toujours aux mêmes coordonnées au-dessus du tracker
function remplirCartes3D(conteneur, plants) {
  const nbMesures = Math.max(0, ...plants.map((p) => p.latest.length));
  const hauteur = 0.3 + 0.1 * (nbMesures + 1) + 0.17;

  const cartes = plants.map((plant, i) => {
    const rangee = Math.floor(i / COLONNES);
    const nbColonnes = Math.min(COLONNES, plants.length - rangee * COLONNES);
    const colonne = i % COLONNES;

    const x = (colonne - (nbColonnes - 1) / 2) * 0.98;
    const y = HAUTEUR_CARTES + hauteur / 2 + rangee * (hauteur + 0.06);

    return creerCarte3D(plant, x, y, hauteur);
  });

  conteneur.replaceChildren(...cartes);
}

/* ---------- Clic et agrandissement ---------- */

// Détecte les clics de souris et les touchers sur les cartes
function installerInteractionCartes() {
  const canvas = scene.canvas;
  if (!canvas || canvas.dataset.cartesActives) return;

  canvas.dataset.cartesActives = 'oui';

  const raycaster = new THREE.Raycaster();
  const souris = new THREE.Vector2();

  canvas.addEventListener('pointerdown', (event) => {
    if (!scene.camera) return;

    const rect = canvas.getBoundingClientRect();

    souris.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    souris.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(souris, scene.camera);

    const fonds = [...scene.querySelectorAll('.carte3d-cible')]
      .map((fond) => fond.getObject3D('mesh'))
      .filter(Boolean);

    const touche = raycaster.intersectObjects(fonds, false)[0];
    if (!touche) return;

    const carte = touche.object.el.parentElement;
    if (carte?.classList.contains('carte3d-groupe')) agrandirCarte(carte);
  });
}

// Agrandit une carte et réduit l'ancienne si nécessaire
function agrandirCarte(carte) {
  const code = carte.dataset.code;

  if (carteAgrandie === carte) {
    carte.setAttribute('scale', '1 1 1');
    carteAgrandie = null;
    codeCarteAgrandie = null;
    return;
  }

  if (carteAgrandie) carteAgrandie.setAttribute('scale', '1 1 1');

  carte.setAttribute('scale', `${ECHELLE_CARTE} ${ECHELLE_CARTE} ${ECHELLE_CARTE}`);
  carteAgrandie = carte;
  codeCarteAgrandie = code;
}

function reinitialiserCarteAgrandie() {
  if (carteAgrandie) carteAgrandie.setAttribute('scale', '1 1 1');

  carteAgrandie = null;
  codeCarteAgrandie = null;
}

/* ---------- Gestion des trackers ---------- */

function creerAncre(cible) {
  const notre = cible.tracker.slug === MON_TRACKER;
  const ancre = document.createElement('a-entity');

  ancre.setAttribute('mindar-image-target', `targetIndex: ${cible.target_index}`);

  // Petit bandeau au-dessus du tracker
  if (avec3d) {
    el('a-plane', {
      width: 1,
      height: 0.25,
      position: '0 0.65 0',
      color: notre ? '#1f7a4d' : '#0e1512',
      opacity: 0.85
    }, ancre);

    if (etiquettes) {
      el('a-text', {
        value: sansAccents(notre ? cible.tracker.name : cible.tracker.group),
        align: 'center',
        width: 0.95,
        'wrap-count': 30,
        position: '0 0.65 0.01'
      }, ancre);
    }
  }

  ancres.set(cible.target_index, { ancre, donnees: null, env: false });

  ancre.addEventListener('targetFound', () => trackerTrouve(cible));
  ancre.addEventListener('targetLost', () => trackerPerdu(cible));

  return ancre;
}

// Récupère les données des plantes et actualise leur affichage
async function afficherPlants(cible) {
  const plants = await lirePlants(cible.plants);
  if (visible !== cible) return;

  if (avec3d) {
    const a = ancres.get(cible.target_index);

    if (!a.donnees) {
      a.donnees = el('a-entity', { class: 'donnees' }, a.ancre);
    }

    remplirCartes3D(a.donnees, plants);
  } else {
    const titre = document.createElement('h2');

    titre.textContent = cible.tracker.slug === MON_TRACKER
      ? 'Notre tracker'
      : `${cible.tracker.name} (${cible.tracker.group})`;

    panneau.replaceChildren(titre, ...plants.map(creerCarte));
    panneau.hidden = false;
  }
}

// Quand un tracker est reconnu
async function trackerTrouve(cible) {
  visible = cible;
  statut.hidden = true;

  const a = ancres.get(cible.target_index);

  // Le décor n'est créé qu'une seule fois
  if (avec3d && !a.env) {
    creerEnvironnement(a.ancre, cible);
    a.env = true;
  }

  try {
    await afficherPlants(cible);
  } catch (e) {
    console.error(e);
    statut.textContent = 'Données du jardin inaccessibles';
    statut.hidden = false;
  }

  clearInterval(minuteur);

  // Actualise les mesures toutes les 15 secondes
  minuteur = setInterval(() => {
    if (visible === cible) afficherPlants(cible).catch(console.error);
  }, RAFRAICHIR_MS);

  if (avec3d) {
    statut.textContent = 'Cliquez ou touchez une carte pour l’agrandir';
    statut.hidden = false;
  }
}

// Quand le tracker n'est plus visible
function trackerPerdu(cible) {
  if (visible !== cible) return;

  visible = null;
  clearInterval(minuteur);
  reinitialiserCarteAgrandie();

  panneau.hidden = true;
  statut.textContent = 'Visez un tracker du jardin';
  statut.hidden = false;
}

// Message si la caméra ne fonctionne pas
scene.addEventListener('arError', () => {
  statut.textContent = 'Caméra inaccessible : autorisez-la et vérifiez que la page est en HTTPS.';
  statut.hidden = false;
});
