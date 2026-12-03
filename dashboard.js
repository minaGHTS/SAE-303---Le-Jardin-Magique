// Page principale : accueil, détail d'une plante, paramètres.
// Les données viennent de l'API (lireApi et lirePlants sont dans commun.js).

/* ---------- Outils ---------- */

const $ = s => document.querySelector(s);

// Réglages gardés dans le navigateur
let S = { dark: null, date: 'long', texte: 'normal', contraste: false, calme: false, no3d: false, labels: true };
try {
  Object.assign(S, JSON.parse(localStorage.getItem('jc') || '{}'));
} catch (e) {}

function sauver() {
  try {
    localStorage.setItem('jc', JSON.stringify(S));
  } catch (e) {}
}

// Applique les réglages : mode sombre (sinon celui du téléphone), taille du texte,
// contraste et animations. Le CSS lit ces attributs sur <html>.
function theme() {
  const d = S.dark === null ? matchMedia('(prefers-color-scheme: dark)').matches : S.dark;
  const h = document.documentElement.dataset;
  h.theme = d ? 'dark' : 'light';
  h.texte = S.texte;
  h.contraste = S.contraste ? 'oui' : 'non';
  h.calme = S.calme ? 'oui' : 'non';
}

// Protège le HTML des textes venant de l'API
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// "2 déc. 2026, 14:05"
const quand = t => t ? new Date(t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—';

// Les trois formats de date proposés dans les paramètres
const formatsDate = {
  long: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  court: { day: '2-digit', month: '2-digit', year: 'numeric' },
  abrege: { weekday: 'short', day: 'numeric', month: 'short' }
};

// Cherche une mesure d'un plant (ex : 'soil_moisture')
function mesure(plant, capteur) {
  return plant.latest.find(m => m.sensor === capteur);
}

// Texte d'une mesure : "15,4 %", ou un tiret si la sonde n'a rien envoyé
function texte(m) {
  if (!m || m.v === null) return '—';
  return String(m.v).replace('.', ',') + (m.unit ? ' ' + m.unit : '');
}

// État du sol : ok, dry, wet ou unknown
function etatSol(plant) {
  return plant.soil_status ? plant.soil_status.state : 'unknown';
}

/* ---------- Icônes et dessins ---------- */
const ic = {
  home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
  ar: '<path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3"/><circle cx="12" cy="12" r="3"/>',
  set: '<circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/>',
  go: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>'
};

const svg = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic[n]}</svg>`;

// Le dessin de chaque espèce (on n'a pas de vraie photo). La clé est le nom commun de l'API.
const dessins = {
  'Aloès aristata': { c: '#4a8656', d: '#2f5f3b', nl: 14, w: 15, sp: 1 },
  'Ciste de Crète': { c: '#86a382', d: '#5d7b5f', nl: 10, w: 16, fl: '#e49ac4' },
  'Echeveria': { c: '#92bdb5', d: '#648f8b', nl: 12, w: 22, tip: '#d98fa8' },
  'Joubarbe': { c: '#78a85e', d: '#4f7e3d', nl: 16, w: 12, tip: '#b5524a' },
  'Scabieuse de Crète': { c: '#7a9a74', d: '#52714f', nl: 9, w: 14, fl: '#9c8ccf' }
};
const dessinParDefaut = { c: '#7a9a74', d: '#52714f', nl: 10, w: 14 };

function photo(k) {
  let s = '<svg viewBox="0 0 200 200" role="img" aria-label="Illustration de la plante"><rect width="200" height="200" fill="#a99f94"/>';
  for (let i = 0; i < 70; i++) {
    s += `<circle cx="${(i * 57) % 200}" cy="${(i * 91) % 200}" r="${2 + i % 4}" fill="${i % 3 ? '#8f867c' : '#c4bbb0'}"/>`;
  }
  const ring = (len, w, col, off, n) => {
    for (let i = 0; i < n; i++) {
      let g = `<path d="M0 0C${-w} ${-len * .35} ${-w * .6} ${-len * .8} 0 ${-len}C${w * .6} ${-len * .8} ${w} ${-len * .35} 0 0Z" fill="${col}" stroke="${k.d}" stroke-width="1"/>`;
      if (k.sp) {
        for (let j = 1; j < 4; j++) {
          g += `<circle cx="${j % 2 ? -3 : 3}" cy="${-len * j / 4.2}" r="1.5" fill="#f3f1e6"/>`;
        }
      }
      if (k.tip) {
        g += `<circle cx="0" cy="${-len + 4}" r="3.6" fill="${k.tip}"/>`;
      }
      s += `<g transform="translate(100 108) rotate(${i * 360 / n + off})">${g}</g>`;
    }
  };
  ring(82, k.w, k.d, 0, k.nl);
  ring(62, k.w * .9, k.c, 180 / k.nl, k.nl);
  ring(38, k.w * .6, k.d, 90 / k.nl, Math.max(6, k.nl - 4));
  if (k.fl) {
    for (let i = 0; i < 7; i++) {
      const a = i * Math.PI * 2 / 7;
      s += `<circle cx="${100 + 14 * Math.sin(a)}" cy="${108 - 14 * Math.cos(a)}" r="11" fill="${k.fl}"/>`;
    }
    s += '<circle cx="100" cy="108" r="7" fill="#f4d35e"/>';
  }
  return s + '</svg>';
}

// "plante-alo-02" <-> "ALO-02"
const slug = p => 'plante-' + p.code.toLowerCase();

// Valeur de la barre pleine pour chaque mesure du sol
const maxBarre = { soil_moisture: 100, soil_temperature: 50, epsilon: 80 };

// Une barre : nom + valeur. zone = plage idéale du sol (en vert sur la barre)
function bar(nom, m, max, zone) {
  const v = m && m.v !== null ? m.v : 0;
  const pct = Math.min(100, Math.round(v / max * 100));
  const ideal = zone ? `<span class="ideal" style="left:${zone.min / max * 100}%;width:${(zone.max - zone.min) / max * 100}%"></span>` : '';
  return `<div><span class="bl"><span>${nom}</span><b>${texte(m)}</b></span>
    <div class="bar" role="img" aria-label="${nom} : ${texte(m)}">${ideal}<i style="width:${pct}%"></i></div></div>`;
}

const tog = (k, l, c) => `<label class="row">${l}<input class="sw" type="checkbox" data-k="${k}" ${c ? 'checked' : ''}></label>`;
const sel = (k, l, choix) => `<label class="row">${l}<select data-k="${k}">${choix.map(([v, t]) => `<option value="${v}" ${S[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;

// Une ligne "titre / texte" de la fiche
const fiche = (titre, valeur) => `<div class="fiche"><dt>${titre}</dt><dd>${esc(valeur)}</dd></div>`;

// Les champs de l'espèce renvoyés par l'API (on affiche tout ce qui est du texte ou un nombre)
const nomsChamps = { scientific_name: 'Nom scientifique', occitan_name: 'Nom occitan', description: 'Description', care: 'Entretien' };
const ignorer = ['id', 'slug', 'common_name', 'created_at', 'updated_at'];

function ficheEspece(e) {
  let html = '';
  for (const [k, v] of Object.entries(e)) {
    if (ignorer.includes(k) || v === null || v === '' || /_url$|^media/.test(k)) continue;
    const titre = nomsChamps[k] || k.replace(/_/g, ' ');
    if (Array.isArray(v)) {
      if (v.every(x => typeof x !== 'object')) html += fiche(titre, v.join(', '));
    } else if (typeof v === 'object') { // un objet : une ligne par champ
      for (const [k2, v2] of Object.entries(v)) {
        if (v2 !== null && typeof v2 !== 'object') html += fiche(titre + ' · ' + k2.replace(/_/g, ' '), v2);
      }
    } else {
      html += fiche(titre, v);
    }
  }
  return html;
}

// La station météo : le premier appareil qui n'est pas une sonde de sol
async function lireMeteo() {
  const reponse = await lireApi('/devices');
  const appareils = Array.isArray(reponse) ? reponse : reponse.devices || [];
  const station = appareils.find(d => !d.device_id.startsWith('capteur-jardin-sol'));
  if (!station) return { id: null, latest: [] };
  const detail = await lireApi('/devices/' + station.device_id);
  return { id: station.device_id, latest: detail.latest || [] };
}

// Cherche une mesure par son nom (clé ou libellé). "sauf" écarte les faux résultats.
function cherche(mesures, motif, sauf) {
  return mesures.find(m => {
    const nom = m.sensor + ' ' + m.label;
    return motif.test(nom) && !(sauf && sauf.test(nom));
  });
}

// L'historique d'une mesure : une valeur par jour -> [{ t, v }, ...]
async function historique(appareil, capteur, agregat, jours) {
  const chemin = `/devices/${appareil}/measurements?metric=${capteur}&from=-${jours}d&interval=1d&agg=${agregat}`;
  const donnees = await lireApi(chemin);
  return donnees.points.filter(p => p.v !== null);
}

// "2026-12-03T10:00:00Z" -> "il y a 5 min"
function ilYa(t) {
  if (!t) return 'inconnue';
  const min = Math.round((Date.now() - new Date(t)) / 60000);
  if (min < 1) return 'à l’instant';
  if (min < 60) return 'il y a ' + min + ' min';
  if (min < 1440) return 'il y a ' + Math.round(min / 60) + ' h';
  return 'il y a ' + Math.round(min / 1440) + ' j';
}

/* ---------- Les trois pages ---------- */

// Le tracker ne change pas : on le lit une seule fois
let tracker = null;
async function chargerTracker() {
  if (!tracker) tracker = await lireApi('/ar/trackers/' + MON_TRACKER);
  return tracker;
}

async function pageAccueil() {
  const t = await chargerTracker();
  // Si la météo ne répond pas, on affiche quand même le reste
  const [plants, meteo] = await Promise.all([lirePlants(t.plants), lireMeteo().catch(() => ({ id: null, latest: [] }))]);

  // La sonde du tracker mesure le sol de toutes ses plantes : on lit la première
  const sol = plants.length ? plants[0].latest : [];
  const humidite = mesure({ latest: sol }, 'soil_moisture');
  const tempSol = mesure({ latest: sol }, 'soil_temperature');

  // Les mesures de la station météo
  const m = meteo.latest;
  const vent = cherche(m, /vitesse|wind.?speed/i, /rafale|gust/i);
  const rafale = cherche(m, /rafale|gust/i) || vent;
  const direction = cherche(m, /direction|wind.?dir/i);
  const pluie = cherche(m, /pluie|rain/i);
  const tempAir = cherche(m, /temp/i, /sol|soil/i);

  // L'historique de chaque graphique (liste vide si la mesure n'existe pas)
  const lire = (mes, agregat, jours) =>
    mes && meteo.id ? historique(meteo.id, mes.sensor, agregat, jours).catch(() => []) : [];
  const [histVent, histRafale, histPluie] = await Promise.all([
    lire(vent, 'mean', 5), lire(rafale, 'max', 6), lire(pluie, 'max', 6)
  ]);

  // Les autres mesures du sol (conductivité, permittivité...) : la liste s'adapte à l'API
  const infos = sol.filter(x => x.sensor !== 'soil_moisture')
    .map(x => `<p>${esc(x.label)} : <b>${texte(x)}</b></p>`).join('');

  const derniere = [...sol, ...m].map(x => x.t).filter(Boolean).sort().pop();
  const date = new Date().toLocaleDateString('fr-FR', formatsDate[S.date] || formatsDate.long);

  return `<h2 class="tdb-titre">Tableau de bord</h2>
    <p class="date">${date[0].toUpperCase() + date.slice(1)}</p>
    <p class="maj"><u>Dernière actualisation des données :</u><br>${ilYa(derniere)}</p>

    <div class="tdb">
      <div class="col">
        <section class="bloc b-sol">${anneau(humidite)}
          <div class="tubes">${thermometre('Sol', tempSol, 'sol')}${thermometre('Air', tempAir, 'air')}</div>
          <h3>Température</h3></section>
      </div>
      <div class="col">
        <section class="bloc"><h3>Vitesse du vent</h3><small>En ${vent && vent.unit ? vent.unit : 'km/h'}</small>${courbe(histVent, ROSE)}</section>
        <section class="bloc b-pluie"><h3>Cumul de pluie</h3>${barres(histPluie)}</section>
      </div>
      <div class="col">
        <section class="bloc"><h3>Informations importantes</h3>${infos || '<p class="info">Aucune donnée.</p>'}</section>
        <section class="bloc"><h3>Direction du vent</h3>${boussole(direction)}</section>
        <section class="bloc b-int"><h3>Intensité du vent</h3>${courbe(histRafale, VIOLET)}</section>
      </div>
    </div>

    <section class="parcelle"><h2><span>Parcelle</span>${t.name}</h2><ul class="plants">
    ${plants.map(p => `<li><a href="#${slug(p)}">
      <i class="dot" data-sol="${etatSol(p)}"></i>
      ${S.labels ? `<span class="code">${p.code}</span>·` : ''}<span>${p.species.common_name}</span>
      <span class="hum">${texte(mesure(p, 'soil_moisture'))}</span>${svg('go')}</a></li>`).join('')}
    </ul></section>`;
}

async function pageDetail(code) {
  const p = await lireApi('/plants/' + code);
  let espece = {};
  try { espece = await lireApi('/species/' + p.species.slug); } catch (e) {} // la fiche espèce est un bonus

  const dessin = dessins[p.species.common_name] || dessinParDefaut;
  const sol = p.soil_status ? p.soil_status.label : 'inconnu';
  const s = p.soil_status;
  const zone = s && typeof s.min === 'number' && typeof s.max === 'number' ? s : null;
  const derniere = p.latest.map(m => m.t).filter(Boolean).sort().pop();

  // Toutes les mesures de l'API : une barre si on connaît son maximum, sinon une simple ligne
  const mesures = p.latest.map(m => maxBarre[m.sensor]
    ? bar(m.label, m, maxBarre[m.sensor], m.sensor === 'soil_moisture' ? zone : null)
    : `<p class="ligne"><span>${esc(m.label)}</span><b>${texte(m)}</b></p>`).join('');

  return `<a class="back" href="#accueil" aria-label="Retour à l’accueil">${svg('back')}</a>
    <div class="detail"><h2>${p.species.common_name}</h2><p class="fam">${p.name} · ${p.code}</p>
    <div class="card"><div class="photo">${photo(dessin)}</div>
    <div class="bars">
      <p class="etat"><i class="dot" data-sol="${etatSol(p)}"></i>Sol : ${sol}${zone ? ` (idéal : ${zone.min} – ${zone.max} %)` : ''}</p>
      ${mesures}
    </div></div>
    <section class="apropos"><h3>Fiche</h3><dl>
      ${fiche('Code', p.code)}${fiche('Nom', p.name)}
      ${p.device ? fiche('Sonde', p.device.name) : ''}${fiche('Dernière mesure', quand(derniere))}
      ${ficheEspece(espece)}
    </dl></section></div>`;
}

function pageParametres() {
  return `<a class="back back-param" href="#accueil" aria-label="Retour à l’accueil">${svg('back')}</a>
    <h2 class="pt">Paramètres</h2>
    <section class="sec"><h3>Affichage</h3>
      ${tog('dark', 'Mode sombre', document.documentElement.dataset.theme === 'dark')}
      ${sel('date', 'Format de la date', [['long', 'Complet'], ['court', '02/12/2026'], ['abrege', 'mer. 2 déc.']])}
      ${tog('labels', 'Afficher les étiquettes', S.labels)}</section>
    <section class="sec"><h3>Accessibilité</h3>
      ${sel('texte', 'Taille du texte', [['normal', 'Normal'], ['grand', 'Grand'], ['tres-grand', 'Très grand']])}
      ${tog('contraste', 'Contraste renforcé', S.contraste)}
      ${tog('calme', 'Réduire les animations', S.calme)}</section>
    <section class="sec"><h3>Réalité augmentée</h3>${tog('no3d', 'Désactiver la 3D', S.no3d)}</section>`;
}

/* ---------- Affichage et navigation ---------- */

let courant = ''; // la page demandée en dernier

function afficher(sous, cur, html) {
  const v = $('#v');
  $('#sub').textContent = sous;
  v.innerHTML = html;
  v.scrollTop = 0;
  // On ne touche qu'à la page active : la barre du menu glisse grâce au CSS
  const i = ['accueil', 'ar', 'parametres'].indexOf(cur);
  $('#nav').style.setProperty('--i', i);
  document.querySelectorAll('#nav a').forEach((a, n) => {
    if (n === i) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

async function view(r) {
  courant = r;

  if (r === 'parametres') {
    afficher('Paramètres', 'parametres', pageParametres());
    return;
  }

  const detail = r.startsWith('plante-');
  const sous = detail ? 'Détails' : 'Accueil';
  afficher(sous, 'accueil', '<p class="info">Chargement…</p>');

  try {
    const html = detail ? await pageDetail(r.slice(7).toUpperCase()) : await pageAccueil();
    if (r === courant) afficher(sous, 'accueil', html); // on a changé de page entre-temps ?
  } catch (e) {
    if (r === courant) afficher(sous, 'accueil', '<p class="info">Les données du jardin sont inaccessibles. Vérifiez la connexion puis rechargez la page.</p>');
  }
}

// Un interrupteur des paramètres a changé
$('#v').addEventListener('change', e => {
  const k = e.target.dataset.k;
  if (!k) return;
  S[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  theme(); // applique tout de suite (sombre, texte, contraste…)
  sauver();
});

// Le bouton "Mode AR" ouvre la page ar.html, les autres changent le #
$('#nav').innerHTML = [['#accueil', 'home', 'Accueil'], ['ar.html', 'ar', 'Mode AR'], ['#parametres', 'set', 'Paramètres']]
  .map(([h, i, l]) => `<a href="${h}" aria-label="${l}">${svg(i)}<span>${l}</span></a>`).join('');

const route = () => view((location.hash || '#accueil').slice(1));
theme();
addEventListener('hashchange', route);
route();

// Toutes les minutes, on met à jour le tableau de bord sans afficher "Chargement…"
setInterval(async () => {
  if (courant !== 'accueil' && courant !== '') return;
  try {
    const html = await pageAccueil();
    if (courant === 'accueil' || courant === '') $('#v').innerHTML = html;
  } catch (e) {}
}, 60 * 1000);
