// Les graphiques du tableau de bord, dessinés en SVG.
// Chaque fonction reçoit des données de l'API et renvoie du HTML.
// Si les données changent, le dessin change : rien n'est écrit en dur.

const ROSE = '#e8a0a8';
const VIOLET = '#5b4a7a';

// Taille du dessin et marges autour de la zone du graphique
const W = 300, H = 150, GAUCHE = 30, DROITE = 14, HAUT = 16, BAS = 22;

// 12,34 -> "12,3"
const nb = v => String(Math.round(v * 10) / 10).replace('.', ',');

// "2026-12-01T14:00:00Z" -> "Mardi"
function jour(t) {
  const j = new Date(t).toLocaleDateString('fr-FR', { weekday: 'long' });
  return j[0].toUpperCase() + j.slice(1);
}

// Valeur en haut de l'axe : un nombre rond au-dessus du maximum (ex : 77 -> 100)
function maxAxe(max) {
  const brut = (max || 1) / 4;
  const dizaine = Math.pow(10, Math.floor(Math.log10(brut)));
  const pas = [1, 2, 2.5, 5, 10].map(k => k * dizaine).find(k => k >= brut);
  return pas * 4;
}

// Hauteur (y) d'une valeur dans le dessin
const hauteur = (v, max) => H - BAS - v / max * (H - BAS - HAUT);

// Les 5 lignes horizontales avec leurs chiffres
function grille(max) {
  let s = '';
  for (let i = 0; i <= 4; i++) {
    const y = hauteur(max * i / 4, max);
    s += `<line class="gr" x1="${GAUCHE}" x2="${W - DROITE}" y1="${y}" y2="${y}"/>
      <text class="ax" x="${GAUCHE - 5}" y="${y + 3}" text-anchor="end">${nb(max * i / 4)}</text>`;
  }
  return s;
}

// Trace une courbe douce qui passe par tous les points
function lisse(pts) {
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i - 1] || pts[i], b = pts[i], c = pts[i + 1], e = pts[i + 2] || c;
    d += ` C${b.x + (c.x - a.x) / 6} ${b.y + (c.y - a.y) / 6}, ${c.x - (e.x - b.x) / 6} ${c.y - (e.y - b.y) / 6}, ${c.x} ${c.y}`;
  }
  return d;
}

const vide = () => '<p class="info">Pas de données pour cette période.</p>';

// Courbe. points = [{ t: date, v: valeur }, ...]
function courbe(points, couleur) {
  if (!points.length) return vide();
  const max = maxAxe(Math.max(...points.map(p => p.v)));
  const n = points.length;
  const pts = points.map((p, i) => ({
    x: n === 1 ? (GAUCHE + W - DROITE) / 2 : GAUCHE + i * (W - GAUCHE - DROITE) / (n - 1),
    y: hauteur(p.v, max),
    p
  }));

  let s = grille(max);
  s += `<path d="${lisse(pts)}" fill="none" stroke="${couleur}" stroke-width="2"/>`;
  for (const q of pts) {
    s += `<circle cx="${q.x}" cy="${q.y}" r="3" fill="${couleur}"/>
      <text class="val" x="${q.x}" y="${q.y - 7}" text-anchor="middle" fill="${couleur}">${nb(q.p.v)}</text>
      <text class="ax" x="${q.x}" y="${H - 6}" text-anchor="middle">${jour(q.p.t)}</text>`;
  }
  return `<svg class="graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe">${s}</svg>`;
}

// Barres. Même données que la courbe.
function barres(points) {
  if (!points.length) return vide();
  const max = maxAxe(Math.max(...points.map(p => p.v)));
  const case_ = (W - GAUCHE - DROITE) / points.length; // largeur réservée à une barre

  let s = `<defs><linearGradient id="vert" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#6fd6a2"/><stop offset="1" stop-color="#2fae7a"/></linearGradient></defs>` + grille(max);
  points.forEach((p, i) => {
    const x = GAUCHE + case_ * (i + 0.5);
    const y = hauteur(p.v, max);
    s += `<rect x="${x - case_ * 0.2}" y="${y}" width="${case_ * 0.4}" height="${H - BAS - y}" rx="2" fill="url(#vert)"/>
      <text class="val" x="${x}" y="${y - 4}" text-anchor="middle" fill="#2fae7a">${nb(p.v)}</text>
      <text class="ax" x="${x}" y="${H - 6}" text-anchor="middle">${jour(p.t)}</text>`;
  });
  return `<svg class="graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="Barres">${s}</svg>`;
}

// Cercle d'humidité : m est une mesure de l'API ({ v, unit, ... })
function anneau(m) {
  const pct = m && m.v !== null ? Math.max(0, Math.min(100, m.v)) : 0;
  return `<svg class="anneau" viewBox="0 0 120 120" role="img" aria-label="Humidité du sol : ${texte(m)}">
    <circle class="fond" cx="60" cy="60" r="52"/>
    <circle class="plein" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="${pct} 100" transform="rotate(-90 60 60)"/>
    <text class="grand" x="60" y="62" text-anchor="middle">${texte(m)}</text>
    <text class="petit" x="60" y="76" text-anchor="middle">TAUX D'HUMIDITÉ</text>
    <text class="petit" x="60" y="85" text-anchor="middle">DU SOL</text></svg>`;
}

// Thermomètre : le niveau monte avec la température (0 à 50 °C)
function thermometre(nom, m, classe) {
  const pct = m && m.v !== null ? Math.max(0, Math.min(100, m.v / 50 * 100)) : 0;
  return `<div class="thermo ${classe}"><b class="nom">${nom}</b>
    <div class="tube"><div class="niveau" style="height:${pct}%"><span>${texte(m)}</span></div></div></div>`;
}

// Boussole : la flèche tourne selon l'angle du vent (0° = nord)
function boussole(m) {
  const fleche = m && m.v !== null
    ? `<g transform="rotate(${m.v})"><line x1="0" y1="0" x2="0" y2="-36" stroke="${VIOLET}" stroke-width="3"/>
       <polygon points="0,-46 -6,-34 6,-34" fill="${VIOLET}"/></g>` : '';
  return `<svg class="boussole" viewBox="-60 -60 120 120" role="img" aria-label="Direction du vent : ${texte(m)}">
    <circle class="cadran" r="56"/>
    <text x="0" y="-44" text-anchor="middle">N</text><text x="0" y="50" text-anchor="middle">S</text>
    <text x="46" y="4" text-anchor="middle">E</text><text x="-46" y="4" text-anchor="middle">O</text>
    ${fleche}<circle r="4" fill="${VIOLET}"/></svg>`;
}
