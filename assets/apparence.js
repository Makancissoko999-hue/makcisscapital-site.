// Les couleurs, les coins et le message du site, choisis par le fondateur dans son espace privé (« Couleurs et message »).
// La dernière version connue s'applique tout de suite ; la vraie est relue en silence.
(function () {
  var URL_LIRE = 'https://enwpmycfpbuavyvihiov.supabase.co/rest/v1/rpc/apparence_lire', CLE = 'sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei', R = document.documentElement;
  function rvb(c) { return [1, 3, 5].map(function (i) { return parseInt(c.slice(i, i + 2), 16); }); }
  function meler(c, autre, part) { var a = rvb(c), b = rvb(autre); return '#' + a.map(function (v, i) { return ('0' + Math.round(v * (1 - part) + b[i] * part).toString(16)).slice(-2); }).join('').toUpperCase(); }
  // Contraste avec le blanc : 4,5 au moins pour rester lisible
  function contraste(c) { var l = rvb(c).map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return 1.05 / (.2126 * l[0] + .7152 * l[1] + .0722 * l[2] + .05); }
  function appliquer(v) {
    v = v || {}; var ok = /^#[0-9A-F]{6}$/i.test(v.couleur || '') && contraste(v.couleur) >= 4.5;
    if (ok) { R.style.setProperty('--marque', v.couleur); R.style.setProperty('--marque-nuit', meler(v.couleur, '#000000', .35)); R.style.setProperty('--marque-vive', meler(v.couleur, '#FFFFFF', .12)); R.style.setProperty('--marque-pale', meler(v.couleur, '#FFFFFF', .92)); }
    else ['--marque', '--marque-nuit', '--marque-vive', '--marque-pale'].forEach(function (n) { R.style.removeProperty(n); });
    if (v.coins === 'droits' || v.coins === 'ronds') R.setAttribute('data-coins', v.coins); else R.removeAttribute('data-coins');
    var a = v.annonce, poser = function () {
      var vieux = document.querySelector('.mk-annonce'); if (vieux) vieux.remove(); if (!a || !a.marche || !a.texte) return;
      var lien = typeof a.lien === 'string' && /^(https:\/\/(www\.)?makcisscapital\.com(\/|$)|[a-z0-9-]+\.html([?#].*)?$)/.test(a.lien) ? a.lien : null, e = document.createElement(lien ? 'a' : 'p');
      if (lien) e.href = lien; e.className = 'mk-annonce'; e.textContent = a.texte; document.body.insertBefore(e, document.body.firstChild); };
    if (document.body) poser(); else document.addEventListener('DOMContentLoaded', poser);
  }
  function lire() { try { return JSON.parse(localStorage.getItem('mk-apparence') || '{}'); } catch (e) { return {}; } }
  function garder(v) { try { localStorage.setItem('mk-apparence', JSON.stringify(v || {})); } catch (e) { /* mémoire fermée */ } }
  window.MakApparence = {appliquer: appliquer, contraste: contraste, lire: lire, garder: garder};
  var vu = lire(); appliquer(vu);
  fetch(URL_LIRE, {method: 'POST', headers: {apikey: CLE, 'Content-Type': 'application/json'}, body: '{}'}).then(function (r) { return r.ok ? r.json() : null; }).then(function (v) {
    if (v && typeof v === 'object' && !Array.isArray(v) && JSON.stringify(v) !== JSON.stringify(vu)) { garder(v); appliquer(v); } }).catch(function () { /* hors ligne : on garde la dernière version connue */ });
})();
