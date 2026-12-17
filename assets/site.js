(function () {
  // Menu mobile
  var bouton = document.querySelector('.menu-bouton');
  var nav = document.getElementById('nav');
  if (bouton && nav) {
    bouton.addEventListener('click', function () {
      var ouvert = nav.classList.toggle('ouvert');
      bouton.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
      bouton.textContent = ouvert ? 'Fermer' : 'Menu';
    });
  }

  var PAYS = {ESP:'Espagne',FRA:'France',DEU:'Allemagne',ITA:'Italie',PRT:'Portugal',BEL:'Belgique',NLD:'Pays-Bas',POL:'Pologne',AUT:'Autriche',SWE:'Suède',DNK:'Danemark',FIN:'Finlande',IRL:'Irlande',ROU:'Roumanie',CZE:'Tchéquie',GRC:'Grèce',HUN:'Hongrie',BGR:'Bulgarie',HRV:'Croatie',SVK:'Slovaquie',SVN:'Slovénie',LTU:'Lituanie',LVA:'Lettonie',EST:'Estonie',LUX:'Luxembourg',CYP:'Chypre',MLT:'Malte',NOR:'Norvège',CHE:'Suisse',ISL:'Islande',LIE:'Liechtenstein'};
  function pays(code) { return PAYS[code] || code || ''; }
  function date(iso) {
    if (!iso) return '';
    var d = new Date(iso.slice(0, 10) + 'T12:00:00');
    return isNaN(d) ? iso : d.toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric'});
  }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }
  function nombre(n) { return Number(n).toLocaleString('fr-FR'); }

  var flux = document.getElementById('radar-flux');
  var liste = document.getElementById('radar-liste');
  if (!flux && !liste) return;

  fetch('data/radar.json', {cache: 'no-store'}).then(function (r) {
    if (!r.ok) throw new Error('absent');
    return r.json();
  }).then(function (d) {
    var appels = d.appels || [];
    var maj = d.mis_a_jour ? new Date(d.mis_a_jour).toLocaleString('fr-FR', {dateStyle: 'long', timeStyle: 'short'}) : '';

    // Accueil : chiffre + 3 derniers appels
    if (flux) {
      var chiffre = document.getElementById('radar-chiffre');
      if (chiffre && d.total_trouve) chiffre.textContent = nombre(d.total_trouve);
      var majEl = document.getElementById('radar-maj');
      if (majEl && maj) majEl.textContent = 'Mis à jour le ' + maj + '.';
      appels.slice(0, 3).forEach(function (a) {
        var li = el('li');
        var lien = el('a', null, a.titre || ('Avis ' + a.numero));
        lien.href = a.lien; lien.target = '_blank'; lien.rel = 'noopener';
        li.appendChild(lien);
        li.appendChild(el('span', null, pays(a.pays) + (a.date_limite ? ', réponse avant le ' + date(a.date_limite) : '')));
        flux.appendChild(li);
      });
    }

    // Page Radar : liste filtrable
    if (liste) {
      var etat = document.getElementById('radar-etat');
      var choix = document.getElementById('filtre-pays');
      var recherche = document.getElementById('filtre-texte');
      var codes = {};
      appels.forEach(function (a) { if (a.pays) codes[a.pays] = true; });
      Object.keys(codes).sort(function (x, y) { return pays(x).localeCompare(pays(y), 'fr'); }).forEach(function (c) {
        var o = el('option', null, pays(c)); o.value = c; choix.appendChild(o);
      });
      function afficher() {
        var p = choix.value, t = recherche.value.trim().toLowerCase();
        liste.innerHTML = '';
        var vus = appels.filter(function (a) {
          return (!p || a.pays === p) && (!t || (a.titre + ' ' + a.acheteur).toLowerCase().indexOf(t) !== -1);
        });
        vus.forEach(function (a) {
          var li = el('li');
          var lien = el('a', null, a.titre || ('Avis ' + a.numero));
          lien.href = a.lien; lien.target = '_blank'; lien.rel = 'noopener';
          li.appendChild(lien);
          var delai = el('div', 'delai');
          if (a.date_limite) { delai.appendChild(el('strong', null, date(a.date_limite))); delai.appendChild(document.createTextNode('date limite de réponse')); }
          li.appendChild(delai);
          li.appendChild(el('p', 'acheteur', [a.acheteur, pays(a.pays), a.publie ? 'publié le ' + date(a.publie) : ''].filter(Boolean).join(', ')));
          liste.appendChild(li);
        });
        etat.textContent = (d.statut === 'ok' ? '' : 'La dernière mise à jour a échoué : résultats précédents affichés. ') +
          vus.length + ' appel' + (vus.length > 1 ? 's' : '') + ' affiché' + (vus.length > 1 ? 's' : '') +
          (d.total_trouve ? ', parmi les ' + nombre(d.total_trouve) + ' publiés cette semaine' : '') +
          (maj ? '. Mis à jour le ' + maj + '.' : '.');
        if (!vus.length) liste.appendChild(el('li', null, 'Aucun appel ne correspond. Changez de pays ou de mot-clé.'));
      }
      choix.addEventListener('change', afficher);
      recherche.addEventListener('input', afficher);
      afficher();
    }
  }).catch(function () {
    var msg = 'Le Radar n’a pas pu être chargé. Rechargez la page dans quelques minutes.';
    if (flux) flux.appendChild(el('li', null, msg));
    var etat = document.getElementById('radar-etat');
    if (etat) etat.textContent = msg;
  });
})();
