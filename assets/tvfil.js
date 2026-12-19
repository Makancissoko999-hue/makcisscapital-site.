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
        produits.push({genre: 'vitrine', titre: x.titre, photo: MOTEUR + x.image,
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


  // ---------- L'antenne de MAXIS TV : les actualités sont lues à voix haute, les produits passent en musique ----------
  // Voix : celle du téléphone (gratuite). Musique : composée en direct par l'application (aucun service payant, aucun droit d'auteur).
  var LUES = {commerce: 1, achat: 1, opportunites: 1, devises: 1};
  var ctx = null, musique = null, sonActif = false;
  try { sonActif = localStorage.getItem('mk-tv-son') === '1'; } catch (e) {}
  function hash(t) { var h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return Math.abs(h); }
  // 5 ambiances instrumentales (accords en Hz : basse + 3 notes)
  var AMBIANCES = [
    [[130.8, 261.6, 329.6, 392.0], [110.0, 220.0, 261.6, 329.6], [87.3, 174.6, 220.0, 261.6], [98.0, 196.0, 246.9, 293.7]],
    [[146.8, 293.7, 349.2, 440.0], [116.5, 233.1, 293.7, 349.2], [98.0, 196.0, 233.1, 293.7], [110.0, 220.0, 277.2, 329.6]],
    [[110.0, 220.0, 261.6, 329.6], [87.3, 174.6, 220.0, 261.6], [130.8, 261.6, 329.6, 392.0], [98.0, 196.0, 246.9, 293.7]],
    [[123.5, 246.9, 311.1, 370.0], [103.8, 207.7, 246.9, 311.1], [82.4, 164.8, 207.7, 246.9], [92.5, 185.0, 233.1, 277.2]],
    [[98.0, 196.0, 246.9, 293.7], [130.8, 261.6, 329.6, 392.0], [110.0, 220.0, 261.6, 329.6], [87.3, 174.6, 220.0, 261.6]]
  ];
  function arreterMusique() {
    if (!musique) return;
    var m = musique; musique = null; clearInterval(m.minuterie);
    try { m.gain.gain.cancelScheduledValues(ctx.currentTime); m.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.3); } catch (e) {}
    setTimeout(function () { try { m.gain.disconnect(); } catch (e) {} }, 1500);
  }
  function note(dest, f, debut, duree, type, vol) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f; o.connect(g); g.connect(dest);
    g.gain.setValueAtTime(0, debut); g.gain.linearRampToValueAtTime(vol, debut + Math.min(0.4, duree / 3)); g.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
    o.start(debut); o.stop(debut + duree + 0.05);
  }
  function jouerMusique(graine) {
    arreterMusique();
    if (!ctx) { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); }
    if (ctx.state === 'suspended') ctx.resume();
    var amb = AMBIANCES[graine % AMBIANCES.length], tempo = 80 + (graine % 5) * 6, temps = 60 / tempo;
    var gain = ctx.createGain(), filtre = ctx.createBiquadFilter();
    filtre.type = 'lowpass'; filtre.frequency.value = 2200; gain.connect(ctx.destination); filtre.connect(gain);
    gain.gain.setValueAtTime(0, ctx.currentTime); gain.gain.linearRampToValueAtTime(0.32, ctx.currentTime + 1.2);
    var mesure = 0, prochain = ctx.currentTime + 0.1;
    function planifier() {
      while (prochain < ctx.currentTime + 1.2) {
        var a = amb[mesure % amb.length], d = temps * 4;
        note(filtre, a[0], prochain, d, 'sine', 0.22);                          // basse
        for (var i = 1; i < 4; i++) note(filtre, a[i], prochain, d, 'triangle', 0.05); // nappe
        for (var k = 0; k < 8; k++) note(filtre, a[1 + (k % 3)] * 2, prochain + k * temps / 2, temps * 0.9, 'triangle', 0.035); // arpège
        prochain += d; mesure++;
      }
    }
    planifier();
    musique = {gain: gain, minuterie: setInterval(planifier, 400)};
  }
  function lire(texte) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    var l = (document.documentElement.lang || 'fr').slice(0, 2), u = new SpeechSynthesisUtterance(texte);
    u.lang = l === 'es' ? 'es-ES' : l === 'en' ? 'en-GB' : 'fr-FR'; u.rate = 1; u.pitch = 1;
    var v = window.speechSynthesis.getVoices().filter(function (x) { return x.lang && x.lang.slice(0, 2) === l; });
    if (v.length) u.voice = v[0];
    window.speechSynthesis.speak(u);
  }
  function tout_arreter() { arreterMusique(); if (window.speechSynthesis) window.speechSynthesis.cancel(); }
  var courante = null;
  function jouerCarte(c) {
    if (!sonActif || !c || c === courante) return;
    courante = c; tout_arreter();
    if (LUES[c.dataset.genre]) lire(c.dataset.lire || '');
    else jouerMusique(hash(c.dataset.lire || 'MAKCISS'));
  }
  function antenne(conteneur) {
    if (!conteneur || conteneur._antenne) return; conteneur._antenne = true;
    var bouton = el('button', 'tv-antenne' + (sonActif ? ' actif' : ''), sonActif ? '🔊 Son de la chaîne' : '🔇 Activer le son');
    bouton.type = 'button';
    bouton.addEventListener('click', function () {
      sonActif = !sonActif; try { localStorage.setItem('mk-tv-son', sonActif ? '1' : '0'); } catch (e) {}
      bouton.textContent = sonActif ? '🔊 Son de la chaîne' : '🔇 Activer le son'; bouton.classList.toggle('actif', sonActif);
      if (sonActif) { courante = null; jouerCarte(visible); } else { courante = null; tout_arreter(); }
    });
    document.body.appendChild(bouton);
    var visible = null;
    var obs = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting && e.intersectionRatio > .6) { visible = e.target; jouerCarte(e.target); } });
    }, {threshold: [0, .6, 1]});
    function suivre() { conteneur.querySelectorAll('.tv-carte-image').forEach(function (c) { if (!c._suivie) { c._suivie = true; obs.observe(c); } }); }
    suivre(); new MutationObserver(suivre).observe(conteneur, {childList: true, subtree: true});
    // Le bouton n'existe que tant que la chaîne est à l'écran (dans l'application, on change d'onglet)
    var veille = setInterval(function () {
      var la = document.body.contains(conteneur) && conteneur.offsetParent !== null;
      bouton.hidden = !la;
      if (!la) { if (courante) { courante = null; tout_arreter(); } if (!document.body.contains(conteneur)) { clearInterval(veille); bouton.remove(); } }
    }, 800);
    document.addEventListener('visibilitychange', function () { if (document.hidden) { courante = null; tout_arreter(); } });
    window.addEventListener('pagehide', tout_arreter);
  }

  window.MakTV = {autres: autres, melanger: melanger, antenne: antenne};
})();
