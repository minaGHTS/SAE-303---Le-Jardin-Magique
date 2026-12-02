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


// Repère d'une ancre : origine au centre du tracker, largeur du tracker = 1, +Z sort du bois
function creerAncre(cible) {
  const notre = cible.tracker.slug === MON_TRACKER;

  const ancre = document.createElement('a-entity');
  ancre.setAttribute('mindar-image-target', 'targetIndex: ' + cible.target_index);

  const plante = document.createElement('a-entity');
  plante.setAttribute('plante-3d', '');
  ancre.append(plante);

  // Le bandeau 3D
  if (avec3d) {
    const bandeau = document.createElement('a-plane');
    bandeau.setAttribute('width', 1);
    bandeau.setAttribute('height', 0.25);
    bandeau.setAttribute('position', '0 0.65 0');
    bandeau.setAttribute('color', notre ? '#1f7a4d' : '#0e1512');
    bandeau.setAttribute('opacity', 0.85);
    ancre.append(bandeau);

    if (etiquettes) {
      const texte = document.createElement('a-text');
      texte.setAttribute('value', sansAccents(notre ? cible.tracker.name : cible.tracker.group));
      texte.setAttribute('align', 'center');
      texte.setAttribute('width', 0.95);
      texte.setAttribute('wrap-count', 30);
      texte.setAttribute('position', '0 0.65 0.01');
      ancre.append(texte);
    }
  }

  ancre.addEventListener('targetFound', () => {
    trackerTrouve(cible);
    plante.components['plante-3d'].pousser();
  });

  ancre.addEventListener('targetLost', () => trackerPerdu(cible));

  return ancre;
}

// La police 3D d'A-Frame ne connaît que l'ASCII : « Crète » s'afficherait « Crte »
function sansAccents(texte) {
  return texte.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[–—]/g, '-');
}



let visible = null; // le tracker affiché en ce moment

async function trackerTrouve(cible) {
  visible = cible;
  statut.hidden = true;
  const notre = cible.tracker.slug === MON_TRACKER;

  const titre = document.createElement('h2');
  titre.textContent = notre ? 'Notre tracker' : cible.tracker.name + ' (' + cible.tracker.group + ')';
  panneau.replaceChildren(titre);
  panneau.hidden = false;

  const plants = await lirePlants(cible.plants);
  if (visible === cible) panneau.append(...plants.map(creerCarte)); // toujours visé ?
}

function trackerPerdu(cible) {
  if (visible !== cible) return;
  visible = null;
  panneau.hidden = true;
  statut.hidden = false;
}

scene.addEventListener('arError', () => {
  statut.textContent = 'Caméra inaccessible : autorisez-la et vérifiez que la page est en HTTPS.';
  statut.hidden = false;
});
