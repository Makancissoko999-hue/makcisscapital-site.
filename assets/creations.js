// Le marché des créations : vidéos, sites et affiches que MAKCISS fabrique pour les commerces.
// Il est à part du marché des produits : on regarde un exemple, on l'essaie, puis on commande le sien.
(function () {
  'use strict';
  var L = function () { var l = (document.documentElement.lang || 'fr').slice(0, 2); return ['fr', 'es', 'en'].indexOf(l) < 0 ? 'fr' : l; };
  var T = {
    fr: {tout: 'Tout', video: 'Vidéos', site: 'Sites', affiche: 'Affiches', d_video: 'Vidéo publicitaire', d_site: 'Site complet', d_affiche: 'Affiche A4', c_video: 'Commander ma vidéo', c_site: 'Demander mon site', c_affiche: 'Commander mon affiche', essayer: 'Essayer ce site', devis: 'Sur devis', exemple: 'Exemple : le commerce est imaginaire.', fermer: 'Fermer', voir: 'Voir', vide: 'Pas encore de création ici.', ligne: 'Choisissez un exemple. Nous créons le vôtre avec vos photos.',
      p_video: ['Verticale, 15 à 20 secondes, avec voix et musique', 'Pour TikTok, Instagram et Facebook', '3 à 6 photos suffisent', 'Une correction comprise'], p_affiche: ['Prête à imprimer et à publier', 'Votre prix et votre adresse bien lisibles', 'Une seule photo suffit', 'Une correction comprise'], p_site: ['Vos services, vos prix, vos horaires', 'Sur téléphone et sur ordinateur', 'En une ou plusieurs langues', 'Le prix est clair avant de commencer']},
    es: {tout: 'Todo', video: 'Vídeos', site: 'Webs', affiche: 'Carteles', d_video: 'Vídeo publicitario', d_site: 'Web completa', d_affiche: 'Cartel A4', c_video: 'Pedir mi vídeo', c_site: 'Pedir mi web', c_affiche: 'Pedir mi cartel', essayer: 'Probar esta web', devis: 'Con presupuesto', exemple: 'Ejemplo: el negocio es imaginario.', fermer: 'Cerrar', voir: 'Ver', vide: 'Todavía no hay creaciones aquí.', ligne: 'Elige un ejemplo. Creamos el tuyo con tus fotos.',
      p_video: ['Vertical, de 15 a 20 segundos, con voz y música', 'Para TikTok, Instagram y Facebook', 'Bastan de 3 a 6 fotos', 'Una corrección incluida'], p_affiche: ['Listo para imprimir y publicar', 'Tu precio y tu dirección bien visibles', 'Basta una foto', 'Una corrección incluida'], p_site: ['Tus servicios, precios y horarios', 'En el móvil y en el ordenador', 'En uno o varios idiomas', 'El precio es claro antes de empezar']},
    en: {tout: 'All', video: 'Videos', site: 'Websites', affiche: 'Posters', d_video: 'Promo video', d_site: 'Full website', d_affiche: 'A4 poster', c_video: 'Order my video', c_site: 'Ask for my website', c_affiche: 'Order my poster', essayer: 'Try this website', devis: 'On quote', exemple: 'Sample: the business is imaginary.', fermer: 'Close', voir: 'View', vide: 'No creation here yet.', ligne: 'Pick a sample. We make yours with your photos.',
      p_video: ['Vertical, 15 to 20 seconds, with voice and music', 'For TikTok, Instagram and Facebook', '3 to 6 photos are enough', 'One correction included'], p_affiche: ['Ready to print and to post', 'Your price and address easy to read', 'One photo is enough', 'One correction included'], p_site: ['Your services, prices and hours', 'On phones and computers', 'In one or more languages', 'The price is clear before we start']}};
  var LIEN = {video: 'video-pro.html?offre=une#express', affiche: 'video-pro.html?offre=affiche#express', site: 'services.html#projet'};
  var el = function (n, c, t) { var e = document.createElement(n); if (c) e.className = c; if (t != null) e.textContent = t; return e; };
  var lire = function (u) { return fetch(u).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }); };
  // Les exemples du site, les sites créés par les agents, puis les créations que le fondateur a publiées
  function liste(sb) {
    var publiees = sb ? Promise.resolve(sb.rpc('creations_publiques')).then(function (r) { return (r && r.data) || []; }, function () { return []; }) : Promise.resolve([]);
    return Promise.all([lire('data/creations.json'), lire('data/sites.json'), publiees]).then(function (R) {
      var l = L(), sites = R[1].filter(function (x) { return /^[\d-]+$/.test(x.cle); }).map(function (x) { return {genre: 'site', titre: (window.MakLangue && window.MakLangue.t(x.nom)) || x.nom, image: 'sites/' + x.cle + '/vue.jpg', essai: 'sites/' + x.cle + '/' + (l === 'es' ? 'index' : l) + '.html'}; });
      var dire = function (x) { return (window.MakLangue && window.MakLangue.t(x)) || x; };
      var pub = R[2].filter(function (x) { return x.genre === 'video' || x.genre === 'affiche'; }).map(function (x) { return {genre: x.genre, titre: dire(x.titre), image: x.apercu, video: x.genre === 'video' ? x.fichier : null, grand: x.fichier, prix: x.genre === 'video' ? 29 : 15}; });
      var fixes = R[0].map(function (x) { return Object.assign({}, x, {titre: dire(x.titre), video: x.video && x.video.replace('{l}', l), image: x.image.replace('{l}', l)}); });
      // On mélange les genres : une vidéo, un site, une affiche…
      var tas = {}, tout = pub.concat(fixes, sites), file = []; tout.forEach(function (x) { (tas[x.genre] = tas[x.genre] || []).push(x); });
      while (file.length < tout.length) ['video', 'site', 'affiche'].forEach(function (g) { if (tas[g] && tas[g].length) file.push(tas[g].shift()); });
      return file; });
  }
  function ouvrir(x) {
    var t = T[L()], d = el('dialog', 'cr-fiche'), haut = el('div', 'cr-media cr-' + x.genre), bas = el('div', 'cr-texte'), m;
    if (x.video) { m = el('video'); m.src = x.video; m.poster = x.image; m.controls = true; m.playsInline = true; m.loop = true; m.autoplay = true; } else { m = el('img'); m.src = x.grand || x.image; m.alt = x.titre; }
    haut.appendChild(m); var f = el('button', 'cr-fermer', '✕'); f.type = 'button'; f.setAttribute('aria-label', t.fermer); f.onclick = function () { d.close(); }; haut.appendChild(f);
    bas.appendChild(el('h2', '', x.titre)); bas.appendChild(el('p', 'cr-prix', t['d_' + x.genre] + ' · ' + (x.prix ? x.prix + ' €' : t.devis)));
    var ul = el('ul'); t['p_' + x.genre].forEach(function (p) { ul.appendChild(el('li', '', p)); }); bas.appendChild(ul);
    var a = el('a', 'bouton bouton-plein', t['c_' + x.genre]); a.href = LIEN[x.genre]; a.onclick = function () { d.close(); }; bas.appendChild(a);
    if (x.essai) { var e = el('a', 'bouton bouton-ligne', t.essayer); e.href = x.essai; e.target = '_blank'; e.rel = 'noopener'; bas.appendChild(e); }
    bas.appendChild(el('p', 'cr-note', t.exemple)); d.appendChild(haut); d.appendChild(bas); d.addEventListener('close', function () { if (m.pause) m.pause(); d.remove(); }); d.addEventListener('click', function (ev) { if (ev.target === d) d.close(); });
    document.body.appendChild(d); d.showModal();
  }
  function poser(zone, sb) {
    var t = T[L()], choix = 'tout'; zone.classList.add('cr'); zone.replaceChildren(el('p', 'cr-ligne', t.ligne));
    return liste(sb).then(function (l) {
      var barre = el('div', 'cr-filtres'), grille = el('div', 'cr-grille');
      var voir = 'IntersectionObserver' in window ? new IntersectionObserver(function (E) { E.forEach(function (e) { if (e.isIntersecting) { var p = e.target.play(); if (p) p.catch(function () {}); } else e.target.pause(); }); }, {threshold: .6}) : null;
      var dessiner = function () {
        barre.replaceChildren.apply(barre, ['tout', 'video', 'site', 'affiche'].filter(function (g) { return g === 'tout' || l.some(function (x) { return x.genre === g; }); }).map(function (g) { var b = el('button', '', t[g]); b.type = 'button'; b.setAttribute('aria-pressed', String(g === choix)); b.onclick = function () { choix = g; dessiner(); }; return b; }));
        var vus = l.filter(function (x) { return choix === 'tout' || x.genre === choix; });
        grille.replaceChildren.apply(grille, vus.length ? vus.map(function (x) {
          var c = el('button', 'cr-carte cr-' + x.genre), cadre = el('span', 'cr-cadre'), i; c.type = 'button'; c.setAttribute('aria-label', t.voir + ' : ' + x.titre); c.onclick = function () { ouvrir(x); };
          if (x.video) { i = el('video'); i.src = x.video; i.poster = x.image; i.muted = true; i.loop = true; i.playsInline = true; i.preload = 'none'; if (voir) voir.observe(i); } else { i = el('img'); i.src = x.image; i.alt = ''; i.loading = 'lazy'; }
          cadre.appendChild(i); cadre.appendChild(el('span', 'cr-genre', t['d_' + x.genre])); c.appendChild(cadre); c.appendChild(el('strong', '', x.titre)); c.appendChild(el('span', 'cr-prix', x.prix ? x.prix + ' €' : t.devis)); return c; }) : [el('p', 'meta', t.vide)]);
      };
      dessiner(); zone.append(barre, grille); return l; });
  }
  window.MakCreations = {poser: poser, liste: liste};
})();
