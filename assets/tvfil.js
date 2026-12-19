// MAXIS TV : le fil qui n'est jamais vide. Mélange les vidéos des vendeurs avec
// les actualités du Journaliste, les publicités (vendeurs + MAKCISS), les devises du jour.
// Utilisé par l'application (app.html#tv) et par la page publique (tv.html) : une seule MAXIS TV.
(function () {
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  // Images dessinées par l'IA MAKCISS (qualité publicitaire)
  var MOTEUR = 'https://makcisscapital-site.makancissoko999.workers.dev';
  var U = function (id) { return MOTEUR + '/img/ex/' + id + '.jpg'; };
  // Nos propres publicités : chaque mission annoncée, avec « comment on fait »
  var MAISON = [
    {titre: 'Vendez sans boutique : on vous trouve les acheteurs', texte: 'Publiez vos produits gratuitement. Vendeurs vérifiés, paiement direct au vendeur.', photo: U('ex-0018'), lien: 'app.html#inscription-vendeur', bouton: 'Devenir vendeur'},
    {titre: 'On recrute : livreurs MAKCISS', texte: 'À moto, à vélo ou en camion : livrez près de chez vous. Chaque livraison est confirmée par photo.', photo: U('ex-0015'), lien: 'livrer.html', bouton: 'Devenir livreur'},
    {titre: 'Fournisseurs : des administrations achètent vos produits', texte: 'Nos radars lisent chaque jour les journaux officiels. MAKCISS vous présente aux acheteurs et négocie pour vous.', photo: U('ex-0020'), lien: 'app.html#inscription-vendeur', bouton: 'Devenir fournisseur'},
    {titre: 'Comment acheter en 4 gestes', texte: '1. Cherchez (ou dites-le au micro). 2. Écrivez au vendeur. 3. Payez directement le vendeur. 4. Recevez, avec la photo du livreur.', photo: U('ex-0019'), lien: 'comment-faire.html', bouton: 'Voir comment faire'},
    {titre: 'Comment vendre en 3 gestes', texte: '1. Créez votre compte et faites vérifier votre identité. 2. Photographiez votre produit. 3. Les acheteurs vous écrivent.', photo: U('ex-0018'), lien: 'comment-faire.html', bouton: 'Voir comment faire'},
    {titre: 'Dites ce que vous cherchez, on le trouve pour vous', texte: 'Le Courtier MAKCISS prévient les vendeurs qui l’ont, partout dans le monde.', photo: U('ex-0019'), lien: 'app.html#inscription', bouton: 'Créer mon compte'},
    {titre: 'Votre publicité ici, sur MAXIS TV', texte: 'Vendeurs : faites voir vos produits à tout le marché. Publicité validée par MAKCISS, 30 jours.', photo: U('ex-0022'), lien: 'app.html#inscription-vendeur', bouton: 'Faire ma publicité'},
    {titre: 'Usines, plateformes, marques : collaborons', texte: 'Catalogue ouvert, vendeurs vérifiés, la porte est ouverte.', photo: U('ex-0016'), lien: 'partenaires.html', bouton: 'Proposer une collaboration'}
  ];

  var ETIQUETTE = {commerce: 'Commerce mondial', opportunites: 'Le marché cette semaine', produit: 'Nouveau produit', pub: 'Publicité', maison: 'MAKCISS CAPITAL', devises: 'Devises du jour', achat: 'Achat public du jour', mission: 'MAKCISS recrute', vitrine: 'Le marché mondial · EXEMPLE'};

  function carte(o, app) {
    var c = el('article', 'tv-carte tv-carte-image tv-' + o.genre);
    c.dataset.genre = o.genre;
    c.dataset.pays = o.pays_code || 'MONDE'; c.dataset.cle = o.cle || o.titre;
    c.dataset.lire = [o.titre, o.texte, o.lignes ? o.lignes.map(function (l) { return l.join(' '); }).join('. ') : ''].filter(Boolean).join('. ');
    var fond = el('div', 'tv-fond');
    if (o.photo) fond.style.backgroundImage = 'url("' + o.photo + '")'; else fond.appendChild(el('span', 'tv-embleme', o.embleme || '🌍'));
    c.appendChild(fond);
    var info = el('div', 'tv-infos');
    info.appendChild(el('span', 'tv-etiquette', ETIQUETTE[o.genre] || 'MAXIS TV'));
    info.appendChild(el('h3', null, o.titre));
    if (o.texte) info.appendChild(el('p', null, o.texte));
    if (o.lignes) { var t = el('div', 'tv-taux'); o.lignes.forEach(function (l) { var r = el('div'); r.appendChild(el('span', null, l[0])); r.appendChild(el('strong', null, l[1])); t.appendChild(r); }); info.appendChild(t); }
    if (o.source) info.appendChild(el('small', 'tv-source', o.source));
    if (o.lien) { var a = el('a', 'bouton bouton-plein', o.bouton || 'Voir'); a.href = o.lien; if (/^https?:/.test(o.lien)) { a.target = '_blank'; a.rel = 'noopener'; } info.appendChild(a); }
    c.appendChild(info);
    var act = el('div', 'tv-actions');
    var lienPartage = /^https?:/.test(o.lien || '') ? o.lien : location.origin + '/tv.html';
    var wa = el('a', 'tv-bouton', '↗'); wa.href = 'https://wa.me/?text=' + encodeURIComponent(o.titre + ' — MAXIS TV ' + lienPartage); wa.target = '_blank'; wa.rel = 'noopener'; wa.setAttribute('aria-label', 'Partager sur WhatsApp');
    act.appendChild(wa); c.appendChild(act);
    return c;
  }

  function devises() {
    return fetch('data/devises.json', {cache: 'no-store'}).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.taux) return null;
      var t = d.taux, L = ({fr: 'fr-FR', es: 'es-ES', en: 'en-GB'})[(window.MakLangue && window.MakLangue.langue) || 'fr'];
      var paires = [['EUR', 'XOF'], ['USD', 'XOF'], ['EUR', 'USD'], ['CNY', 'XOF'], ['EUR', 'GBP']].filter(function (p) { return t[p[0]] && t[p[1]]; });
      if (!paires.length) return null;
      return {genre: 'devises', titre: 'Les taux de change du jour', embleme: '💱', lignes: paires.map(function (p) {
        var v = t[p[1]] / t[p[0]]; return ['1 ' + p[0] + ' =', v.toLocaleString(L, {maximumFractionDigits: v < 10 ? 4 : 2}) + ' ' + p[1]]; }),
        source: 'Banque centrale européenne', lien: 'outils.html', bouton: 'Convertir un montant'};
    }).catch(function () { return null; });
  }

  // Renvoie les cartes (hors vidéos), déjà mélangées
  // Chaque source est indépendante : si l'une échoue, les autres s'affichent quand même.
  function sur(f) { try { return Promise.resolve(f()).catch(function () { return {data: []}; }); } catch (e) { return Promise.resolve({data: []}); } }
  function autres(sb, app) {
    var maintenant = new Date().toISOString();
    return Promise.all([
      sur(function () { return sb.from('tv_actus').select('*').order('cree_le', {ascending: false}).limit(30); }),
      sur(function () { return sb.from('annonces').select('id,titre,texte,image,produit_id,vendeur_affiche').eq('statut', 'publie').gt('fin_le', maintenant).order('cree_le', {ascending: false}).limit(15); }),
      devises(),
      fetch(MOTEUR + '/api/vitrine').then(function (x) { return x.ok ? x.json() : null; }).catch(function () { return null; })
    ]).then(function (r) {
      var actus = (r[0].data || []).map(function (a) {
        var photo = a.photo && a.photo.indexOf('produits:') === 0 ? sb.storage.from('produits').getPublicUrl(a.photo.slice(9)).data.publicUrl : a.photo;
        var lien = a.lien;
        if (a.type === 'produit' && app && lien) lien = '#produit/' + lien.split('id=')[1];
        if (a.type === 'opportunites' || a.type === 'achat') lien = app ? '#vendre' : 'app.html#inscription-vendeur';
        // Les actualités ont leurs propres images : jamais une photo de produit (sinon on croirait voir un produit en double)
        if (a.type === 'achat' || a.type === 'opportunites') photo = U('ex-0021');
        else if (a.type === 'commerce') photo = U('ex-0017');
        return {genre: a.type, titre: a.titre, texte: a.texte, photo: photo, lien: lien, source: a.source,
          bouton: a.type === 'commerce' ? 'Lire la source' : a.type === 'produit' ? 'Voir le produit' : a.type === 'achat' ? (app ? 'Je peux fournir' : 'Je peux fournir') : (app ? 'Voir les opportunités' : 'Devenir vendeur'), embleme: a.type === 'commerce' ? '🌍' : null};
      });
      var pubs = (r[1].data || []).map(function (p) {
        return {genre: 'pub', titre: p.titre, texte: p.texte, photo: sb.storage.from('publicites').getPublicUrl(p.image).data.publicUrl, source: p.vendeur_affiche,
          lien: p.produit_id ? (app ? '#produit/' + p.produit_id : 'produit.html?id=' + p.produit_id) : (app ? '#catalogue' : 'catalogue.html'), bouton: 'Voir le produit'};
      });
      // Exemples du marché mondial dessinés par l'IA (marqués EXEMPLE, jamais à vendre)
      var vit = r[3] ? (r[3].tv || r[3].nouveautes || []) : [];
      var produits = [];
      vit.forEach(function (x) {
        produits.push({genre: 'vitrine', titre: x.titre, photo: MOTEUR + x.image, pays_code: x.code, cle: x.id,
          texte: '📍 ' + x.ville + ', ' + x.pays + ' · ' + Number(x.prix).toLocaleString() + ' ' + x.devise + (x.prix_visiteur ? ' (≈ ' + Number(x.prix_visiteur).toLocaleString() + ' ' + x.devise_visiteur + ')' : '') + (x.livrable ? ' · 🚚 Livrable chez vous' : ''),
          lien: (app ? '/' : '') + 'catalogue.html?ex=' + x.id, bouton: 'Voir dans le catalogue'});
      });
      MAISON.forEach(function (m) { if (!(app && /inscription/.test(m.lien))) pubs.push({genre: 'maison', titre: m.titre, texte: m.texte, photo: m.photo, lien: m.lien, bouton: m.bouton}); });
      // Mélange façon chaîne d'info : actualité, produit du marché, publicité (les nôtres et celles des membres), produit…
      var fil = [], i = 0, j = 0, k = 0;
      while (i < actus.length || j < pubs.length || k < produits.length) {
        if (i < actus.length) fil.push(actus[i++]);
        if (k < produits.length) fil.push(produits[k++]);
        if (j < pubs.length) fil.push(pubs[j++]);
        if (k < produits.length) fil.push(produits[k++]);
      }
      if (r[2]) fil.splice(Math.min(2, fil.length), 0, r[2]);
      return fil.map(function (o) { return carte(o, app); });
    });
  }

  // Intercale les vidéos (prioritaires) entre les autres cartes
  function melanger(videos, cartes) {
    var fil = [], i = 0, j = 0;
    while (i < videos.length || j < cartes.length) {
      if (i < videos.length) fil.push(videos[i++]);
      if (j < cartes.length) fil.push(cartes[j++]);
      if (j < cartes.length && i >= videos.length) fil.push(cartes[j++]);
    }
    return fil;
  }


  // ---------- Le son de MAXIS TV : de vraies musiques d'artistes (licences libres, Wikimedia Commons) ----------
  // Chaque produit a son propre morceau, choisi selon son pays. Pas de voix de synthèse. Les actualités restent silencieuses.
  var MUSICALES = {vitrine: 1, produit: 1, pub: 1, maison: 1};
  var sonActif = false, lecteur = null, morceaux = {}, courante = null;
  try { sonActif = localStorage.getItem('mk-tv-son') === '1'; } catch (e) {}
  function hash(t) { var h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return Math.abs(h); }
  function listeMorceaux(code) {
    if (!morceaux[code]) morceaux[code] = fetch(MOTEUR + '/api/musique?pays=' + code).then(function (r) { return r.json(); }).then(function (d) { return d.morceaux || []; }).catch(function () { return []; });
    return morceaux[code];
  }
  function arreter() { if (lecteur) { lecteur.pause(); } }
  function jouerCarte(c) {
    if (!c || c === courante) return;
    courante = c;
    if (!sonActif || !MUSICALES[c.dataset.genre]) { arreter(); return; }
    var code = c.dataset.pays || 'MONDE';
    listeMorceaux(code).then(function (l) {
      if (!l.length && code !== 'MONDE') return listeMorceaux('MONDE');
      return l;
    }).then(function (l) {
      if (courante !== c || !l || !l.length) return;
      var m = l[hash(c.dataset.cle || c.dataset.lire || '') % l.length];
      if (!lecteur) { lecteur = new Audio(); lecteur.loop = true; lecteur.preload = 'auto'; }
      if (lecteur.src !== m.url) lecteur.src = m.url;
      lecteur.volume = 0.8; lecteur.play().catch(function () {});
      var credit = c.querySelector('.tv-credit');
      if (!credit) { credit = el('a', 'tv-credit'); credit.target = '_blank'; credit.rel = 'noopener'; (c.querySelector('.tv-infos') || c).appendChild(credit); }
      credit.textContent = '🎵 ' + m.titre + ' — ' + m.artiste + ' · écouter sur ' + m.licence; credit.href = m.page;
    });
  }
  function antenne(conteneur) {
    if (!conteneur || conteneur._antenne) return; conteneur._antenne = true;
    var bouton = el('button', 'tv-antenne' + (sonActif ? ' actif' : ''), sonActif ? '🎵 Musique activée' : '🔇 Activer la musique');
    bouton.type = 'button';
    var visible = null;
    bouton.addEventListener('click', function () {
      sonActif = !sonActif; try { localStorage.setItem('mk-tv-son', sonActif ? '1' : '0'); } catch (e) {}
      bouton.textContent = sonActif ? '🎵 Musique activée' : '🔇 Activer la musique'; bouton.classList.toggle('actif', sonActif);
      courante = null; if (sonActif) jouerCarte(visible); else arreter();
    });
    document.body.appendChild(bouton);
    var obs = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting && e.intersectionRatio > .6) { visible = e.target; jouerCarte(e.target); } });
    }, {threshold: [0, .6, 1]});
    function suivre() { conteneur.querySelectorAll('.tv-carte-image').forEach(function (c) { if (!c._suivie) { c._suivie = true; obs.observe(c); } }); }
    suivre(); new MutationObserver(suivre).observe(conteneur, {childList: true, subtree: true});
    var veille = setInterval(function () {
      var la = document.body.contains(conteneur) && conteneur.offsetParent !== null;
      bouton.hidden = !la;
      if (!la) { courante = null; arreter(); if (!document.body.contains(conteneur)) { clearInterval(veille); bouton.remove(); } }
    }, 800);
    document.addEventListener('visibilitychange', function () { if (document.hidden) { courante = null; arreter(); } });
  }
  window.MakTV = {autres: autres, melanger: melanger, antenne: antenne};
})();
