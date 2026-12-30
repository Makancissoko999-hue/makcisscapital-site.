/* Le haut de l'accueil : le commerçant choisit son métier et voit un vrai exemple de site, dans sa langue */
(function () {
  'use strict';
  var photo = document.getElementById('ac-photo'), P = document.querySelectorAll('.ac-puces button'), G = (window.MakLangue && window.MakLangue.langue) || document.documentElement.lang || 'fr'; if (!photo) return; if (!/^(fr|es|en)$/.test(G)) G = 'fr';
  function choisir(m) {
    [].forEach.call(P, function (b) { b.setAttribute('aria-pressed', String(b.dataset.m === m)); });
    var u = 'assets/accueil/' + m + '-' + G + '.webp', i = new Image(); i.onload = function () { photo.src = u; }; i.src = u;
    document.getElementById('ac-voir').href = document.getElementById('ac-ouvrir').href = 'modele-site.html?i=' + m + '-01&n=pro&l=' + G; document.getElementById('ac-essai').href = 'mon-site.html?idee=' + m + '-01&n=pro&l=' + G;
  }
  [].forEach.call(P, function (b) { b.addEventListener('click', function () { choisir(b.dataset.m); }); }); choisir(P[0].dataset.m);
  // Le prix vient de la base : s'il change dans l'application, il change ici
  var C = window.MAKCISS_CONFIG; if (!C || !window.fetch) return;
  fetch(C.supabaseUrl + '/rest/v1/rpc/idees_lecons', {method: 'POST', headers: {'Content-Type': 'application/json', apikey: C.supabaseAnonKey}, body: '{}'}).then(function (r) { return r.ok ? r.json() : null; }).then(function (x) { var n = x && x.prix && x.prix.site && Number(x.prix.site.simple), z = document.getElementById('ac-prix'); if (!n) return; z.querySelector('strong').textContent = n + '\u00a0€'; z.hidden = false; }).catch(function () {});
})();
