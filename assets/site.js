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

/* ---------- Radar Monde, Actualités, Devises, Système ---------- */
(function () {
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function charger(nom) { return fetch('data/' + nom + '.json', {cache: 'no-store'}).then(function (r) { if (!r.ok) throw new Error(nom); return r.json(); }); }
  function quand(iso, court) {
    if (!iso) return 'jamais';
    var d = new Date(iso);
    if (isNaN(d)) return iso;
    var min = Math.round((Date.now() - d) / 60000);
    if (court && min < 60) return 'il y a ' + Math.max(min, 1) + ' min';
    if (court && min < 1440) return 'il y a ' + Math.round(min / 60) + ' h';
    return d.toLocaleString('fr-FR', {dateStyle: 'medium', timeStyle: 'short'});
  }
  function jour(iso) {
    if (!iso) return '';
    var d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
    return isNaN(d) ? iso : d.toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric'});
  }

  // Onglets du Radar
  var onglets = document.querySelectorAll('[data-onglet]');
  onglets.forEach(function (b) {
    b.addEventListener('click', function () {
      onglets.forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
      document.querySelectorAll('[data-panneau]').forEach(function (p) { p.hidden = p.getAttribute('data-panneau') !== b.getAttribute('data-onglet'); });
    });
  });

  // Radar Monde
  var monde = document.getElementById('monde-liste');
  if (monde) {
    charger('radar_monde').then(function (d) {
      var avis = d.avis || [], cat = document.getElementById('monde-cat'), etat = document.getElementById('monde-etat');
      function afficher() {
        monde.innerHTML = '';
        var vus = avis.filter(function (a) { return !cat.value || a.categorie === cat.value; });
        vus.forEach(function (a) {
          var li = el('li');
          var l = el('a', null, a.titre); l.href = a.lien; l.target = '_blank'; l.rel = 'noopener'; li.appendChild(l);
          var delai = el('div', 'delai');
          if (a.date_limite) { delai.appendChild(el('strong', null, jour(a.date_limite))); delai.appendChild(document.createTextNode('date limite')); }
          li.appendChild(delai);
          li.appendChild(el('p', 'acheteur', [a.pays, a.categorie, a.type === 'Invitation for Bids' ? 'appel d’offres' : a.type === 'Request for Expression of Interest' ? 'appel à manifestation d’intérêt' : a.type, a.publie ? 'publié le ' + jour(a.publie) : ''].filter(Boolean).join(', ')));
          if (a.projet) li.appendChild(el('p', 'acheteur', 'Projet : ' + a.projet));
          monde.appendChild(li);
        });
        etat.textContent = vus.length + ' avis ouverts affichés. Mis à jour ' + quand(d.mis_a_jour, true) + '.' + (d.statut === 'ok' ? '' : ' La dernière mise à jour a échoué : résultats précédents affichés.');
        if (!vus.length) monde.appendChild(el('li', null, 'Aucun avis dans cette catégorie pour le moment.'));
      }
      cat.addEventListener('change', afficher); afficher();
    }).catch(function () { document.getElementById('monde-etat').textContent = 'Le Radar Monde n’a pas pu être chargé. Rechargez la page dans quelques minutes.'; });
  }

  // Actualités
  var actu = document.getElementById('actu-liste');
  if (actu) {
    var max = parseInt(actu.getAttribute('data-max') || '60', 10);
    charger('actualites').then(function (d) {
      (d.articles || []).slice(0, max).forEach(function (a) {
        var li = el('li', 'article');
        li.appendChild(el('p', 'article-source', a.source + (a.date ? ', ' + jour(a.date) : '')));
        var l = el('a', null, a.titre); l.href = a.lien; l.target = '_blank'; l.rel = 'noopener'; li.appendChild(l);
        actu.appendChild(li);
      });
      var e = document.getElementById('actu-etat');
      if (e) e.textContent = 'Mis à jour ' + quand(d.mis_a_jour, true) + '. Chaque titre renvoie à l’article d’origine.';
    }).catch(function () { var e = document.getElementById('actu-etat'); if (e) e.textContent = 'Les actualités n’ont pas pu être chargées.'; });
  }

  // Convertisseur
  var conv = document.getElementById('convertisseur');
  if (conv) {
    charger('devises').then(function (d) {
      var t = d.taux || {}, de = document.getElementById('conv-de'), vers = document.getElementById('conv-vers'), montant = document.getElementById('conv-montant'), sortie = document.getElementById('conv-resultat');
      var noms = {EUR: 'Euro', USD: 'Dollar américain', XOF: 'Franc CFA (UEMOA)', XAF: 'Franc CFA (CEMAC)', GBP: 'Livre sterling', CNY: 'Yuan chinois', JPY: 'Yen', CHF: 'Franc suisse', CAD: 'Dollar canadien', ZAR: 'Rand sud-africain', TRY: 'Livre turque', INR: 'Roupie indienne', BRL: 'Réal brésilien', AUD: 'Dollar australien', SEK: 'Couronne suédoise', NOK: 'Couronne norvégienne', PLN: 'Zloty', MXN: 'Peso mexicain', KRW: 'Won'};
      Object.keys(t).sort(function (a, b) { return (noms[a] ? 0 : 1) - (noms[b] ? 0 : 1) || a.localeCompare(b); }).forEach(function (c) {
        [de, vers].forEach(function (s) { var o = el('option', null, c + (noms[c] ? ' · ' + noms[c] : '')); o.value = c; s.appendChild(o); });
      });
      de.value = 'EUR'; vers.value = 'XOF';
      function calc() {
        var m = parseFloat(String(montant.value).replace(',', '.'));
        if (isNaN(m)) { sortie.textContent = 'Saisissez un montant.'; return; }
        var r = m / t[de.value] * t[vers.value];
        sortie.textContent = m.toLocaleString('fr-FR') + ' ' + de.value + ' = ' + r.toLocaleString('fr-FR', {maximumFractionDigits: r < 10 ? 4 : 2}) + ' ' + vers.value;
      }
      [de, vers, montant].forEach(function (x) { x.addEventListener('input', calc); x.addEventListener('change', calc); });
      document.getElementById('conv-inverser').addEventListener('click', function () { var v = de.value; de.value = vers.value; vers.value = v; calc(); });
      document.getElementById('conv-source').textContent = 'Taux de référence de la Banque centrale européenne du ' + jour(d.date_bce) + '. Franc CFA : parité fixe de 655,957 XOF pour 1 euro. Indicatif, hors frais bancaires.';
      calc();
    }).catch(function () { document.getElementById('conv-resultat').textContent = 'Les taux n’ont pas pu être chargés.'; });
  }

  // Système en direct (pied de page + page Système)
  var agents = [
    {nom: 'Radar Europe', fichier: 'radar', mission: 'Relève les appels d’offres de fournitures publiés au Journal officiel de l’UE.', rythme: 'Chaque jour', compte: function (d) { return (d.appels || []).length + ' appels'; }},
    {nom: 'Radar Monde', fichier: 'radar_monde', mission: 'Relève les avis d’achat ouverts des projets financés par la Banque mondiale.', rythme: 'Toutes les 3 heures', compte: function (d) { return (d.avis || []).length + ' avis'; }},
    {nom: 'Actualités', fichier: 'actualites', mission: 'Relève les derniers titres de sources officielles, avec leur lien d’origine.', rythme: 'Toutes les 3 heures', compte: function (d) { return (d.articles || []).length + ' titres'; }},
    {nom: 'Devises', fichier: 'devises', mission: 'Relève les taux de référence de la Banque centrale européenne.', rythme: 'Toutes les 3 heures', compte: function (d) { return Object.keys(d.taux || {}).length + ' devises'; }}
  ];
  var pouls = document.getElementById('pouls');
  var tableau = document.getElementById('systeme-liste');
  if (pouls || tableau) {
    Promise.all(agents.map(function (a) { return charger(a.fichier).then(function (d) { return {a: a, d: d}; }, function () { return {a: a, d: null}; }); })).then(function (res) {
      var ok = res.filter(function (r) { return r.d && r.d.statut === 'ok'; }).length;
      if (pouls) pouls.textContent = ok + ' agents sur ' + res.length + ' en service';
      if (tableau) res.forEach(function (r) {
        var li = el('li', 'agent');
        var etat = r.d ? r.d.statut === 'ok' : false;
        var tete = el('div', 'agent-tete');
        tete.appendChild(el('h3', null, r.a.nom));
        tete.appendChild(el('span', 'etat ' + (etat ? 'etat-service' : 'etat-reserve'), etat ? 'En service' : 'Incident'));
        li.appendChild(tete);
        li.appendChild(el('p', null, r.a.mission));
        var dl = el('dl');
        [['Rythme', r.a.rythme], ['Dernier travail réussi', r.d ? quand(r.d.mis_a_jour) : 'inconnu'], ['Dernier passage', r.d ? quand(r.d.essai || r.d.mis_a_jour) : 'inconnu'], ['Résultat', r.d ? r.a.compte(r.d) : '']].forEach(function (x) {
          dl.appendChild(el('dt', null, x[0])); dl.appendChild(el('dd', null, x[1]));
        });
        li.appendChild(dl);
        tableau.appendChild(li);
      });
    });
  }
})();
