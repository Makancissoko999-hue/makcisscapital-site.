// Les couleurs, les coins et le message du site, choisis par le fondateur dans son espace privé (« Couleurs et message »).
// La dernière version connue s'applique tout de suite ; la vraie est relue en silence.
(function () {
  var URL_LIRE = 'https://enwpmycfpbuavyvihiov.supabase.co/rest/v1/rpc/apparence_lire', CLE = 'sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei', R = document.documentElement;
  function rvb(c) { return [1, 3, 5].map(function (i) { return parseInt(c.slice(i, i + 2), 16); }); }
  function meler(c, autre, part) { var a = rvb(c), b = rvb(autre); return '#' + a.map(function (v, i) { return ('0' + Math.round(v * (1 - part) + b[i] * part).toString(16)).slice(-2); }).join('').toUpperCase(); }
  // Contraste avec le blanc : 4,5 au moins pour rester lisible
  function contraste(c) { var l = rvb(c).map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return 1.05 / (.2126 * l[0] + .7152 * l[1] + .0722 * l[2] + .05); }
  // Les textes et les photos changés à la main. On retrouve chaque texte par ses mots d'origine : la page elle-même ne change jamais, tout peut revenir en arrière.
  var PAGE = (location.pathname.split('/').pop() || 'index.html'), TEXTES = null, IMAGES = []; if (PAGE.indexOf('.') < 0) PAGE += '.html';
  // Les pages espagnoles et anglaises suivent les changements faits sur la page française
  var LG = R.getAttribute('data-langue'), SUITE = /^(es|en)$/.test(LG || '') && PAGE.match(/^(?:(es|en)|([a-z-]+)-(es|en))\.html$/); if (SUITE) PAGE = (SUITE[2] || 'index') + '.html';
  var PHOTO = /^https:\/\/enwpmycfpbuavyvihiov\.supabase\.co\/storage\/v1\/object\/public\/produits\/[\w\/.-]+$/;
  function net(t) { return t.replace(/\s+/g, ' ').trim(); }
  function relever() {
    if (TEXTES || PAGE === 'app.html' || !document.body) return TEXTES || []; TEXTES = [];
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n; while ((n = w.nextNode())) { var p = n.parentElement; if (net(n.nodeValue).length > 1 && p && !/^(SCRIPT|STYLE|NOSCRIPT|OPTION|TEXTAREA)$/.test(p.tagName)) TEXTES.push({n: n, t: net(n.nodeValue), brut: n.nodeValue}); }
    IMAGES = [].slice.call(document.querySelectorAll('img[src]:not([id])')).map(function (i) { return {e: i, src: i.getAttribute('src'), srcset: i.getAttribute('srcset')}; }); return TEXTES;
  }
  function poserPage(p) {
    var T = (p && p.textes) || {}, I = (p && p.images) || {};
    if (SUITE && window.MakLangue) { var V = {}; Object.keys(T).forEach(function (k) { V[net(window.MakLangue.t(k) || k)] = typeof T[k] === 'string' ? window.MakLangue.t(T[k]) || T[k] : T[k]; }); T = V; }
    relever().forEach(function (x) { var neuf = Object.prototype.hasOwnProperty.call(T, x.t) && typeof T[x.t] === 'string' ? T[x.t] : null;
      if (neuf) { if (x.mis !== neuf) { x.mis = neuf; x.n.nodeValue = x.brut.replace(/^(\s*)[\s\S]*?(\s*)$/, function (m, d, f) { return d + neuf + f; }); } } else if (x.mis) { x.mis = null; x.n.nodeValue = x.brut; } });
    IMAGES.forEach(function (x) { var neuf = Object.prototype.hasOwnProperty.call(I, x.src) && PHOTO.test(I[x.src]) ? I[x.src] : null;
      if (neuf) { if (x.mis !== neuf) { x.mis = neuf; x.e.removeAttribute('srcset'); x.e.src = neuf; x.e.style.objectFit = 'cover'; } } else if (x.mis) { x.mis = null; if (x.srcset) x.e.setAttribute('srcset', x.srcset); x.e.setAttribute('src', x.src); x.e.style.objectFit = ''; } });
  }
  function appliquer(v) {
    v = v || {}; var ok = /^#[0-9A-F]{6}$/i.test(v.couleur || '') && contraste(v.couleur) >= 4.5;
    if (ok) { R.style.setProperty('--marque', v.couleur); R.style.setProperty('--marque-nuit', meler(v.couleur, '#000000', .35)); R.style.setProperty('--marque-vive', meler(v.couleur, '#FFFFFF', .12)); R.style.setProperty('--marque-pale', meler(v.couleur, '#FFFFFF', .92)); }
    else ['--marque', '--marque-nuit', '--marque-vive', '--marque-pale'].forEach(function (n) { R.style.removeProperty(n); });
    if (v.coins === 'droits' || v.coins === 'ronds') R.setAttribute('data-coins', v.coins); else R.removeAttribute('data-coins');
    var a = v.annonce, poser = function () {
      poserPage(v.pages && v.pages[PAGE]);
      var vieux = document.querySelector('.mk-annonce'); if (vieux) vieux.remove(); if (!a || !a.marche || !a.texte) return;
      var lien = typeof a.lien === 'string' && /^(https:\/\/(www\.)?makcisscapital\.com(\/|$)|[a-z0-9-]+\.html([?#].*)?$)/.test(a.lien) ? a.lien : null, e = document.createElement(lien ? 'a' : 'p');
      if (lien) e.href = lien; e.className = 'mk-annonce'; e.textContent = a.texte; document.body.insertBefore(e, document.body.firstChild); };
    if (document.body) poser(); else document.addEventListener('DOMContentLoaded', poser);
  }
  function lire() { try { return JSON.parse(localStorage.getItem('mk-apparence') || '{}'); } catch (e) { return {}; } }
  function garder(v) { try { localStorage.setItem('mk-apparence', JSON.stringify(v || {})); } catch (e) { /* mémoire fermée */ } }
  window.MakApparence = {appliquer: appliquer, contraste: contraste, lire: lire, garder: garder, page: PAGE, textes: relever, images: function () { relever(); return IMAGES; }};
  // Dans l'aperçu de l'éditeur, c'est l'éditeur qui décide de ce qui est montré
  var essai = window.parent !== window && /[?&]essai=1/.test(location.search), vu = lire(); appliquer(vu); if (essai) return;
  fetch(URL_LIRE, {method: 'POST', headers: {apikey: CLE, 'Content-Type': 'application/json'}, body: '{}'}).then(function (r) { return r.ok ? r.json() : null; }).then(function (v) {
    if (v && typeof v === 'object' && !Array.isArray(v) && JSON.stringify(v) !== JSON.stringify(vu)) { garder(v); appliquer(v); } }).catch(function () { /* hors ligne : on garde la dernière version connue */ });
})();
