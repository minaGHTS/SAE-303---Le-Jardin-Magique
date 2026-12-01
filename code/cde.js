const $ = s => document.querySelector(s);

const ic = {
  home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
  ar: '<path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3"/><circle cx="12" cy="12" r="3"/>',
  set: '<circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/>',
  go: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>'
};

const svg = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic[n]}</svg>`;

const P = [
  { id: 'ALO-02', n: 'Aloe Aristata', f: 'Xanthorrhoeaceae', h: 64, t: 32, u: 86, k: { c: '#4a8656', d: '#2f5f3b', nl: 14, w: 15, sp: 1 } },
  { id: 'CIS-05', n: 'Ciste de Crète', f: 'Cistaceae', h: 48, t: 55, u: 40, k: { c: '#86a382', d: '#5d7b5f', nl: 10, w: 16, fl: '#e49ac4' } },
  { id: 'ECH-02', n: 'Echeveria', f: 'Crassulaceae', h: 30, t: 42, u: 58, k: { c: '#92bdb5', d: '#648f8b', nl: 12, w: 22, tip: '#d98fa8' } },
  { id: 'ECH-03', n: 'Echeveria', f: 'Crassulaceae', h: 36, t: 46, u: 64, k: { c: '#a2c4a6', d: '#6d9a77', nl: 12, w: 22, tip: '#e0a98a' } },
  { id: 'JOU-02', n: 'Joubarbe', f: 'Crassulaceae', h: 44, t: 38, u: 52, k: { c: '#78a85e', d: '#4f7e3d', nl: 16, w: 12, tip: '#b5524a' } },
  { id: 'LOM-09', n: 'Scabieuse de Crète', f: 'Caprifoliaceae', h: 56, t: 60, u: 48, k: { c: '#7a9a74', d: '#52714f', nl: 9, w: 14, fl: '#9c8ccf' } }
];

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

let S = { dark: null, no3d: false, labels: true, arNo3d: false, arLabels: true };
try {
  Object.assign(S, JSON.parse(localStorage.getItem('jc') || '{}'));
} catch (e) {}

const save = () => {
  try {
    localStorage.setItem('jc', JSON.stringify(S));
  } catch (e) {}
};

function theme() {
  const d = S.dark === null ? matchMedia('(prefers-color-scheme: dark)').matches : S.dark;
  document.documentElement.dataset.theme = d ? 'dark' : 'light';
}

const slug = p => 'plante-' + p.id.toLowerCase();
const bar = (l, v) => `<div><span class="bl">${l}</span><div class="bar" role="img" aria-label="${l} : ${v} sur 100"><i style="width:${v}%"></i></div></div>`;
const tog = (k, l, c) => `<label class="row">${l}<input class="sw" type="checkbox" data-k="${k}" ${c ? 'checked' : ''}></label>`;

function view(r) {
  const v = $('#v'), nav = $('#nav');
  let title = 'Le Jardin Connecté', sub = 'Accueil', cur = 'accueil', html = '', cls = '';
  const p = P.find(x => slug(x) === r);

  if (r === 'parametres') {
    sub = 'Paramètres';
    cur = 'parametres';
    html = `<h2 class="pt">Paramètres</h2>
      <section class="sec"><h3>Général</h3>${tog('dark', 'Mode sombre', document.documentElement.dataset.theme === 'dark')}${tog('no3d', 'Désactiver la 3D', S.no3d)}${tog('labels', 'Afficher les étiquettes', S.labels)}</section>
      <section class="sec"><h3>AR : Réalité Augmentée</h3>${tog('arNo3d', 'Désactiver la 3D', S.arNo3d)}${tog('arLabels', 'Afficher les étiquettes', S.arLabels)}</section>`;
  } else if (r === 'ar') {
    title = 'Mode AR';
    sub = '';
    cur = 'ar';
    cls = 'ar-wrap';
    html = `<div class="ar ${S.no3d ? 'flat' : ''}"><a class="dash" href="#accueil">${svg('back')}Dashboard</a>
      <p class="zone">Zone Réalité<br>Augmentée</p>
      <p class="ar-status">3D ${S.arNo3d ? 'désactivée' : 'activée'} · Étiquettes ${S.arLabels ? 'affichées' : 'masquées'}</p>
      <div class="welcome" id="w"><h2>Bienvenue !</h2>
      <p>Sur <b><i>Le Jardin Magique</i></b> : découvrez les merveilleuses plantes présentes à l’IUT à travers une expérience de réalité virtuelle augmentée.</p>
      <p>Pour toutes autres informations sur ces dernières n’hésitez pas à cliquer sur la rubrique “Végédex”.</p>
      <button class="go" type="button">Commencer</button></div></div>`;
  } else if (p) {
    sub = 'Détails';
    html = `<a class="back" href="#accueil" aria-label="Retour à l’accueil">${svg('back')}</a>
      <div class="detail"><h2>${p.n}</h2><p class="fam">${p.f}</p>
      <div class="card"><div class="photo">${photo(p.k)}</div>
      <div class="bars">${bar('Humidité', p.h)}${bar('Température de la terre', p.t)}${bar('Nutriments', p.u)}</div></div></div>`;
  } else {
    let d = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    d = d[0].toUpperCase() + d.slice(1);
    html = `<p class="date">${d}</p><p class="meteo">Météo bientôt disponible</p>
      <section class="parcelle"><h2><span>Parcelle</span>T09 Nord Centre-Est</h2><ul class="plants">
      ${P.map(x => `<li><a href="#${slug(x)}">${S.labels ? `<span class="code">${x.id}</span>·` : ''}<span>${x.n}</span>${svg('go')}</a></li>`).join('')}
      </ul></section>`;
  }

  document.documentElement.dataset.view = r === 'ar' ? 'ar' : 'x';
  $('#t').textContent = title;
  $('#sub').textContent = sub;
  v.className = cls;
  v.innerHTML = html;
  v.scrollTop = 0;
  nav.hidden = r === 'ar';
  nav.innerHTML = [['accueil', 'home', 'Accueil'], ['ar', 'ar', 'Mode AR'], ['parametres', 'set', 'Paramètres']]
    .map(([h, i, l]) => `<a href="#${h}" aria-label="${l}" ${h === cur ? 'aria-current="page"' : ''}>${svg(i)}</a>`).join('');
  document.title = r === 'ar' ? 'Mode AR · Le Jardin Connecté' : 'Le Jardin Connecté';
}

$('#v').addEventListener('change', e => {
  const k = e.target.dataset.k;
  if (!k) return;
  if (k === 'dark') {
    S.dark = e.target.checked;
    theme();
  } else {
    S[k] = e.target.checked;
  }
  save();
});

$('#v').addEventListener('click', e => {
  if (e.target.closest('.go')) $('#w').hidden = true;
});

const route = () => view((location.hash || '#accueil').slice(1));
theme();
addEventListener('hashchange', route);
route();
```[cite: 1]