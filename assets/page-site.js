/* Le texte d'un site de client, écrit d'avance : Google, WhatsApp et les réseaux le lisent tout de suite, sans attendre le dessin.
   Un seul programme pour deux endroits : le serveur (api/site.js) et le dossier que le client télécharge (mon-site.js). */
(function (racine, fab) { if (typeof module === 'object' && module.exports) module.exports = fab(); else racine.MakPage = fab(); })(typeof self === 'undefined' ? this : self, function () {
  'use strict';
  var JOURS = {fr: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'], es: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'], en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']};
  var MOTS = {fr: ['Services et prix', 'Horaires', 'Où nous trouver', 'Fermé', 'Appeler'], es: ['Servicios y precios', 'Horario', 'Dónde estamos', 'Cerrado', 'Llamar'], en: ['Services and prices', 'Opening hours', 'Where to find us', 'Closed', 'Call']}, LOC = {fr: 'fr_FR', es: 'es_ES', en: 'en_GB'};
  function sur(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (q) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[q]; }); }
  // K : le site (slug, niveau, langue, essai, donnees) ; noms : le métier en trois langues ; o.g : langue voulue ; o.url : adresse publique, vide si inconnue ; o.photo : adresse complète de l'image à partager
  return function (K, noms, o) {
    var V = K.donnees, g = K.niveau !== 'simple' && LOC[o.g] ? o.g : K.langue, m = MOTS[g], dit = function (x) { return (x && (x[g] || x[K.langue] || x.fr || x.es || x.en)) || ''; }, S = V.services || [], metier = dit(noms), H = V.horaires || [];
    // « Calle Larga 3, 11403 Jerez » : le lieu est le dernier morceau, sans le code postal
    var lieu = V.adresse && V.adresse.indexOf(',') > 0 ? V.adresse.split(',').pop().replace(/\d{4,6}/g, '').trim() : '', titre = [V.nom, metier + (lieu ? ' · ' + lieu : '')].filter(Boolean).join(' · ');
    var texte = [metier + (V.adresse ? ', ' + V.adresse : ''), S.slice(0, 4).map(function (s) { return dit(s.n) + (s.p ? ' ' + s.p : ''); }).join(', '), V.tel].filter(Boolean).join('. ').slice(0, 158);
    var ld = {'@context': 'https://schema.org', '@type': 'LocalBusiness', name: V.nom, description: texte, url: o.url || undefined, telephone: V.tel || undefined, address: V.adresse || undefined, image: o.photo || undefined,
      openingHoursSpecification: JOURS.en.reduce(function (a, d, i) { return a.concat((H[i] || []).map(function (h) { return {'@type': 'OpeningHoursSpecification', dayOfWeek: d, opens: h[0], closes: h[1]}; })); }, []),
      hasOfferCatalog: {'@type': 'OfferCatalog', name: m[0], itemListElement: S.map(function (s) { var p = /^\s*(\d+(?:[.,]\d{1,2})?)\s*€\s*$/.exec(s.p || ''); return {'@type': 'Offer', itemOffered: {'@type': 'Service', name: dit(s.n)}, price: p ? p[1].replace(',', '.') : undefined, priceCurrency: p ? 'EUR' : undefined}; })}};
    var tete = '<title>' + sur(titre) + '</title><meta name="description" content="' + sur(texte) + '"><meta property="og:type" content="website"><meta property="og:title" content="' + sur(V.nom) + '"><meta property="og:description" content="' + sur(texte) + '"><meta property="og:site_name" content="' + sur(V.nom) + '"><meta property="og:locale" content="' + LOC[g] + '">'
      + (o.photo ? '<meta property="og:image" content="' + sur(o.photo) + '"><meta name="twitter:card" content="summary_large_image">' : '') + (K.essai ? '<meta name="robots" content="noindex">' : '');
    if (o.url) { var ad = function (l) { return o.url + (l === K.langue ? '' : '?l=' + l); }; tete += '<meta property="og:url" content="' + sur(ad(g)) + '"><link rel="canonical" href="' + sur(ad(g)) + '">'; if (K.niveau !== 'simple') tete += ['fr', 'es', 'en'].map(function (l) { return '<link rel="alternate" hreflang="' + l + '" href="' + sur(ad(l)) + '">'; }).join('') + '<link rel="alternate" hreflang="x-default" href="' + sur(o.url) + '">'; }
    tete += '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</scr' + 'ipt><style>.pg{max-width:46rem;margin:0 auto;padding:2.5rem 1.25rem;font:500 1.125rem/1.55 system-ui,sans-serif}.pg h1{font-size:2.4rem;line-height:1.1}.pg li,.pg dl div{display:flex;justify-content:space-between;gap:1rem;padding:.6rem 0}.pg ul,.pg dl,.pg dd{margin:0;padding:0}</style>';
    var corps = '<div class="pg"><h1>' + sur(V.nom) + '</h1><p>' + sur(metier + (V.adresse ? ' · ' + V.adresse : '')) + '</p>' + (dit(V.propos) ? '<p>' + sur(dit(V.propos)) + '</p>' : '')
      + '<h2>' + m[0] + '</h2><ul>' + S.map(function (s) { return '<li><span>' + sur(dit(s.n)) + (dit(s.d) ? (g === 'fr' ? ' : ' : ': ') + sur(dit(s.d)) : '') + '</span><strong>' + sur(s.p) + '</strong></li>'; }).join('') + '</ul>'
      + '<h2>' + m[1] + '</h2><dl>' + JOURS[g].map(function (j, i) { return '<div><dt>' + j + '</dt><dd>' + sur((H[i] || []).map(function (h) { return h[0] + ' – ' + h[1]; }).join(', ') || m[3]) + '</dd></div>'; }).join('') + '</dl>'
      + (V.adresse || V.tel ? '<h2>' + m[2] + '</h2>' : '') + (V.adresse ? '<p>' + sur(V.adresse) + '</p>' : '') + (V.tel ? '<p><a href="tel:' + sur(V.tel.replace(/[^\d+]/g, '')) + '">' + m[4] + ' · ' + sur(V.tel) + '</a></p>' : '') + '</div>';
    return {langue: g, tete: tete, corps: corps};
  };
});
