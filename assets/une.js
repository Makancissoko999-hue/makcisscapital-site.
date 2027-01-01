// « À la une » : les publicités du moment, en haut du catalogue, de l'accueil et du marché de l'application.
// Un panneau : une affiche à la fois, qui se remplace toute seule. Ni compteur ni boutons ; le doigt ou la souris dessus l'arrête.
// Le visiteur voit seulement nos services, et toucher une affiche ouvre la création du compte. Les textes viennent de data/a-la-une.json, que l'Agent À la une complète
// chaque jour ; les produits et les prix viennent du catalogue. La sélection change toutes les quatre heures.
(function () {
  var DUREE = 7000, L, n, G, T = function (a) { return a[n]; };
  // La langue est lue au moment d’afficher : dans l’application, ce fichier se charge avant langues.js
  function langue() { L = (window.MakLangue && window.MakLangue.langue) || document.documentElement.lang || 'fr'; n = L === 'es' ? 1 : L === 'en' ? 2 : 0; G = ['fr', 'es', 'en'][n]; }
  var SERVICES = [
    {cle: 'video', gros: ['Votre commerce, en vidéo.', 'Tu negocio, en vídeo.', 'Your business, on video.'], nom: ['Vous envoyez vos photos, l’atelier crée la publicité.', 'Envías tus fotos y el taller crea el anuncio.', 'You send your photos, the studio makes the ad.'], prix: 14, bouton: ['Commander ma vidéo', 'Pedir mi vídeo', 'Order my video'], href: 'video-pro.html?offre=une#express'},
    {cle: 'site', gros: ['Un site qui donne envie de venir.', 'Una web que da ganas de venir.', 'A website that makes people visit.'], nom: ['Vos services, vos prix et vos horaires, sur téléphone et ordinateur.', 'Tus servicios, precios y horarios, en móvil y ordenador.', 'Your services, prices and hours, on phone and computer.'], bouton: ['Demander un devis', 'Pedir presupuesto', 'Ask for a quote'], href: 'services.html#projet'},
    {cle: 'affiche', gros: ['Votre affiche, prête à imprimer.', 'Tu cartel, listo para imprimir.', 'Your poster, ready to print.'], nom: ['Votre photo, votre prix et votre adresse, faciles à lire.', 'Tu foto, tu precio y tu dirección, fáciles de leer.', 'Your photo, price and address, easy to read.'], prix: 14, bouton: ['Commander mon affiche', 'Pedir mi cartel', 'Order my poster'], href: 'video-pro.html?offre=affiche#express'}];
  function el(b, c, t) { var e = document.createElement(b); if (c) e.className = c; if (t != null) e.textContent = t; return e; }
  function euros(v, d) { return Number(v).toLocaleString(['fr-FR', 'es-ES', 'en-GB'][n], {style: 'currency', currency: d || 'EUR', minimumFractionDigits: v % 1 ? 2 : 0}); }
  function nomDe(x) { return x['titre_' + G] || x.titre; }
  function image(x, rate) { var c = window.MAK_RAYONS && window.MAK_RAYONS.esim(nomDe(x), x.image) || window.MAK_RAYONS && window.MAK_RAYONS.esim(x.titre, x.image); if (c) return c; var i = el('img'); i.src = x.image; i.alt = ''; i.referrerPolicy = 'no-referrer'; i.decoding = 'async'; i.onerror = rate; return i; }
  function vue(d, k) {
    var s = el('div', 'alaune-vue ' + (k % 2 ? 'alaune-clair' : 'alaune-nuit')), t = el('div', 'alaune-texte'), v = el('div', 'alaune-objet' + (d.genre ? ' alaune-' + d.genre : '')), a = el('a', 'alaune-bouton', d.bouton), p = el('p', 'alaune-nom', d.nom);
    t.appendChild(el('h2', 'alaune-gros', d.gros)); t.appendChild(p); var l = el('div', 'alaune-achat'); if (d.prix != null) l.appendChild(el('strong', null, euros(d.prix, d.devise))); a.href = d.href; if (d.clic) a.addEventListener('click', d.clic); l.appendChild(a); t.appendChild(l); if (d.pub) t.appendChild(el('small', null, d.pub));
    v.appendChild(d.objet); s.appendChild(v); s.appendChild(t); return s;
  }
  function service(x) {
    var o; if (x.cle === 'video') { o = el('video'); o.muted = true; o.loop = true; o.playsInline = true; o.setAttribute('muted', ''); o.setAttribute('playsinline', ''); o.preload = 'none'; o.poster = '/assets/une/video-' + G + '.jpg'; o.src = '/assets/une/video-' + G + '.mp4'; } else { o = el('img'); o.src = '/assets/services/' + x.cle + '.jpg'; o.alt = ''; o.decoding = 'async'; }
    return {gros: T(x.gros), nom: T(x.nom), prix: x.prix, bouton: T(x.bouton), href: x.href, objet: o, genre: x.cle, pub: T(['Exemple', 'Ejemplo', 'Example'])};
  }
  // o : {textes, produits, lien(x), clic(x)} pour un membre ; {visiteur: true, retenir(adresse)} sinon
  function poser(zone, o) { langue();
    var tour = Math.floor(Date.now() / 144e5), bons = (o.produits || []).filter(function (x) { return /^https:\/\//.test(x.image || '') && x.prix != null; }), textes = o.textes || {}, avec = bons.filter(function (x) { return textes[x.id] && textes[x.id][n]; });
    // Un mélange stable pendant quatre heures, puis un autre : le même pour tous les visiteurs
    var rang = function (x) { var h = 2166136261 ^ tour; for (var i = 0; i < x.id.length; i++) h = Math.imul(h ^ x.id.charCodeAt(i), 16777619); return h >>> 0; }, trier = function (l) { return l.slice().sort(function (a, b) { return rang(a) - rang(b); }); };
    var esim = 0, choisis = trier(avec).filter(function (x) { return !/^eSIM/.test(x.titre) || ++esim <= 2; }).slice(0, 9), annonces = [], k, S = SERVICES.map(function (_, i) { return SERVICES[(i + tour) % 3]; });
    var pub = function (x) { return {gros: textes[x.id][n], nom: nomDe(x), prix: x.prix, devise: x.devise, bouton: T(['Voir le produit', 'Ver el producto', 'See the product']), href: o.lien(x), clic: o.clic && function () { o.clic(x); }, objet: image(x), pub: T(['Publicité · ', 'Publicidad · ', 'Ad · ']) + (x.partenaire_nom || '')}; };
    for (k = 0; k < Math.max(3, Math.ceil(choisis.length / 3)); k++) { choisis.slice(k * 3, k * 3 + 3).forEach(function (x) { annonces.push(pub(x)); }); if (S[k]) annonces.push(service(S[k])); }
    if (o.visiteur) annonces.forEach(function (d) { var ou = '/' + d.href; d.href = '/app.html#inscription'; d.clic = function () { o.retenir(ou); }; });
    if (zone._fin) zone._fin(); zone.textContent = ''; zone.classList.add('alaune'); zone.setAttribute('role', 'region'); zone.setAttribute('aria-label', T(['À la une', 'Destacados', 'Featured'])); zone.setAttribute('data-langue-fixe', '');
    var cadre = el('div', 'alaune-cadre'), scene = el('div', 'alaune-scene'), vues = annonces.map(vue), ici = 0, minute, tenu = false, fixe = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    vues.forEach(function (v) { scene.appendChild(v); });
    function aller(i) { ici = (i + vues.length) % vues.length; vues.forEach(function (v, j) { v.classList.toggle('ici', j === ici); v.inert = j !== ici; var f = v.querySelector('video'); if (f) { if (j === ici && !fixe) f.play().catch(function () {}); else f.pause(); } }); relancer(); }
    function relancer() { clearTimeout(minute); if (!fixe && !tenu) minute = setTimeout(function () { if (!zone.isConnected) return; if (document.hidden) return relancer(); aller(ici + 1); }, DUREE); }
    function tenir(v) { return function () { tenu = v; if (v) clearTimeout(minute); else relancer(); }; }
    scene.addEventListener('mouseenter', tenir(true)); scene.addEventListener('mouseleave', tenir(false)); scene.addEventListener('focusin', tenir(true)); scene.addEventListener('focusout', tenir(false));
    var x0 = null; scene.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; tenir(true)(); }, {passive: true}); scene.addEventListener('touchend', function (e) { var d = x0 == null ? 0 : e.changedTouches[0].clientX - x0; x0 = null; tenir(false)(); if (Math.abs(d) > 45) aller(ici + (d < 0 ? 1 : -1)); });
    cadre.appendChild(scene); zone.appendChild(cadre); zone._fin = function () { clearTimeout(minute); }; aller(0);
  }
  var lus; function textes() { langue(); return lus || (lus = fetch('/data/a-la-une.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })); }
  window.MakAlaUne = {poser: poser, textes: textes};
})();
