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
    {titre: 'MAXIS TV : le marché du monde en vidéo', texte: 'Des produits du monde entier, sur votre téléphone, avec la musique. Regardez, riez, achetez.', photo: U('ex-0023'), lien: 'tv.html', bouton: 'Regarder MAXIS TV'},
    {titre: 'Acheter en 1 minute', texte: 'Cherchez, touchez « Commander », c’est fait. Le vendeur répond tout de suite.', photo: U('ex-0025'), lien: 'catalogue.html', bouton: 'Voir le catalogue'},
    {titre: 'Votre boutique dans votre téléphone', texte: 'Une photo, un prix, c’est en ligne. Les acheteurs du monde entier vous écrivent.', photo: U('ex-0026'), lien: 'app.html#inscription-vendeur', bouton: 'Vendre maintenant'},
    {titre: 'Payé, confirmé, tranquille', texte: 'Chaque paiement est confirmé et inscrit pour toujours. Personne ne peut l’effacer.', photo: U('ex-0027'), lien: 'app.html#portefeuille', bouton: 'Mon portefeuille'},
    {titre: 'Entrepreneurs, le monde vous attend', texte: 'Acheteurs, vendeurs, livreurs, fournisseurs : tout le marché au même endroit.', photo: U('ex-0028'), lien: 'app.html#inscription', bouton: 'Rejoindre MAKCISS'},
    {titre: 'Livré avec le sourire', texte: 'Chaque livraison est confirmée par une photo. Vous suivez tout en direct.', photo: U('ex-0029'), lien: 'livrer.html', bouton: 'Devenir livreur'},
    {titre: 'MAXIS TV, ça se regarde en famille', texte: 'Le marché, les nouveautés et les bonnes affaires, pour tout le monde.', photo: U('ex-0030'), lien: 'tv.html', bouton: 'Regarder'},
    {titre: 'Usines, plateformes, marques : collaborons', texte: 'Catalogue ouvert, vendeurs vérifiés, la porte est ouverte.', photo: U('ex-0016'), lien: 'partenaires.html', bouton: 'Proposer une collaboration'}
  ];

  var ETIQUETTE = {commerce: 'Commerce mondial', opportunites: 'Le marché cette semaine', produit: 'Nouveau produit', pub: 'Publicité', maison: 'MAKCISS CAPITAL', devises: 'Devises du jour', achat: 'Achat public du jour', mission: 'MAKCISS recrute', vitrine: 'Le marché mondial · EXEMPLE'};

  // Icônes au trait, sobres (même famille que l'application)
  var SVG = {
    partager: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 3v12"/><path d="M7.5 7.5 12 3l4.5 4.5"/>',
    inscrire: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-3.9 3.1-7 7-7s7 3.1 7 7"/><path d="M19 8v6M16 11h6"/>',
    son: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    muet: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/>'
  };
  function ico(nom) { return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SVG[nom] + '</svg>'; }
  function boutonAction(nom, libelle) { var b = el('button', 'tv-bouton tv-bouton-ico'); b.type = 'button'; b.innerHTML = ico(nom) + '<span class="tv-libelle"></span>'; b.lastChild.textContent = libelle; b.setAttribute('aria-label', libelle); return b; }
  var cartesMusique = [];
  // Texte et hashtags cachés : le titre et la vidéo d'abord, « Plus » montre le reste
  function ajouterDetail(info, texteBrut, source) {
    var texte = String(texteBrut || '').replace(/(^|\s)#[\p{L}\p{N}_]+/gu, '').replace(/\s{2,}/g, ' ').trim();
    if (!texte && !source) return;
    var detail = el('div', 'tv-detail'); detail.hidden = true;
    if (texte) detail.appendChild(el('p', null, texte));
    if (source) detail.appendChild(el('small', 'tv-source', source));
    var plus = el('button', 'tv-plus', 'Plus'); plus.type = 'button'; plus.setAttribute('aria-expanded', 'false');
    plus.addEventListener('click', function (e) { e.stopPropagation(); detail.hidden = !detail.hidden; plus.textContent = detail.hidden ? 'Plus' : 'Moins'; plus.setAttribute('aria-expanded', String(!detail.hidden)); });
    info.appendChild(plus); info.appendChild(detail);
  }
  function partager(titre, url) {
    if (navigator.share) navigator.share({title: titre, text: titre + ' — MAXIS TV', url: url}).catch(function () {});
    else window.open('https://wa.me/?text=' + encodeURIComponent(titre + ' — MAXIS TV ' + url), '_blank', 'noopener');
  }

  function carte(o, app) {
    var c = el('article', 'tv-carte tv-carte-image tv-' + o.genre);
    c.dataset.genre = o.genre;
    c.dataset.pays = o.pays_code || 'MONDE'; c.dataset.cle = o.cle || o.titre;
    c.dataset.lire = [o.titre, o.texte, o.lignes ? o.lignes.map(function (l) { return l.join(' '); }).join('. ') : ''].filter(Boolean).join('. ');
    var fond = el('div', 'tv-fond');
    if (o.video) {
      // Vidéo de l'IA (sans son dans le fichier) : la musique de MAXIS TV l'accompagne.
      var v = document.createElement('video');
      v.src = o.video; v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'none';
      if (o.photo) v.poster = o.photo;
      v.className = 'tv-fond-video';
      c.classList.add('tv-carte-video-ia');
      fond.appendChild(v);
      if (window.IntersectionObserver) new IntersectionObserver(function (e) { e.forEach(function (x) { if (x.isIntersecting) v.play().catch(function () {}); else v.pause(); }); }, {threshold: 0.6}).observe(c);
    } else if (o.change) { c.classList.add('tv-carte-change'); fond.appendChild(sceneChange(o.change)); }
    else if (o.photo) fond.style.backgroundImage = 'url("' + o.photo + '")'; else fond.appendChild(el('span', 'tv-embleme', o.embleme || '🌍'));
    c.appendChild(fond);
    var info = el('div', 'tv-infos');
    info.appendChild(el('span', 'tv-etiquette', ETIQUETTE[o.genre] || 'MAXIS TV'));
    info.appendChild(el('h3', null, o.titre));
    if (o.lignes) { var t = el('div', 'tv-taux'); o.lignes.forEach(function (l) { var r = el('div'); r.appendChild(el('span', null, l[0])); r.appendChild(el('strong', null, l[1])); t.appendChild(r); }); info.appendChild(t); }
    // Le texte reste caché : seulement le titre et la vidéo. « Plus » affiche le reste.
    ajouterDetail(info, o.texte, o.source);
    if (o.lien) { var a = el('a', 'bouton bouton-plein', o.bouton || 'Voir'); a.href = o.lien; if (/^https?:/.test(o.lien)) { a.target = '_blank'; a.rel = 'noopener'; } info.appendChild(a); }
    c.appendChild(info);
    var act = el('div', 'tv-actions');
    var lienPartage = /^https?:/.test(o.lien || '') ? o.lien : location.origin + '/tv.html';
    // Musique : une icône par carte (toucher pour couper ou remettre)
    var mus = boutonAction(voulu ? 'son' : 'muet', 'Musique'); mus.classList.add('tv-musique'); cartesMusique.push(mus);
    mus.addEventListener('click', function (e) { e.stopPropagation(); basculerMusique(); });
    act.appendChild(mus);
    var part = boutonAction('partager', 'Partager');
    part.addEventListener('click', function (e) {
      e.stopPropagation();
      partager(o.titre, lienPartage);
    });
    act.appendChild(part);
    if (!app) { var ins = el('a', 'tv-bouton tv-bouton-ico tv-inscrire'); ins.href = 'app.html#inscription'; ins.innerHTML = ico('inscrire') + '<span class="tv-libelle">S’inscrire</span>'; ins.setAttribute('aria-label', 'Inscription gratuite'); act.appendChild(ins); }
    c.appendChild(act);
    return c;
  }

  // Scène animée : un billet de 100 traverse et devient une autre monnaie. On comprend sans lire.
  function sceneChange(t) {
    var L = ({fr: 'fr-FR', es: 'es-ES', en: 'en-GB'})[(window.MakLangue && window.MakLangue.langue) || 'fr'], S = {EUR: '€', XOF: 'F CFA', USD: '$', GBP: '£', CNY: '¥'};
    var P = [['EUR', 'XOF', 100], ['XOF', 'EUR', 10000], ['USD', 'XOF', 100], ['EUR', 'USD', 100], ['CNY', 'XOF', 100]].filter(function (p) { return t[p[0]] && t[p[1]]; }), i = -1;
    var s = el('div', 'tv-change'), a = el('div', 'tv-billet'), f = el('div', 'tv-change-fleche'), b = el('div', 'tv-billet tv-billet-b'); s.setAttribute('aria-hidden', 'true');
    f.innerHTML = '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v16M6 14l6 6 6-6"/></svg>';
    [a, b].forEach(function (x) { x.appendChild(el('i')); x.appendChild(el('strong')); x.appendChild(el('span')); x.appendChild(el('i')); }); s.appendChild(a); s.appendChild(f); s.appendChild(b);
    function ecrire(x, n, d) { x.children[1].textContent = Math.round(n).toLocaleString(L); x.children[2].textContent = S[d] || d; }
    function suivant() {
      i = (i + 1) % P.length; var p = P[i], fin = p[2] / t[p[0]] * t[p[1]], deb = null; ecrire(a, p[2], p[0]); ecrire(b, 0, p[1]);
      s.classList.remove('va'); void s.offsetWidth; s.classList.add('va');
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return ecrire(b, fin, p[1]);
      requestAnimationFrame(function pas(q) { if (deb === null) deb = q; var k = Math.min(Math.max((q - deb - 500) / 1300, 0), 1); ecrire(b, fin * (1 - Math.pow(1 - k, 3)), p[1]); if (k < 1 && s.isConnected) requestAnimationFrame(pas); else ecrire(b, fin, p[1]); });
    }
    suivant(); var h = setInterval(function () { if (s._vu && !s.isConnected) return clearInterval(h); s._vu = s._vu || s.isConnected; if (!document.hidden) suivant(); }, 4200);
    return s;
  }
  function devises(app) {
    return fetch('data/devises.json', {cache: 'no-store'}).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.taux) return null;
      var t = d.taux, L = ({fr: 'fr-FR', es: 'es-ES', en: 'en-GB'})[(window.MakLangue && window.MakLangue.langue) || 'fr'];
      var paires = [['EUR', 'XOF'], ['USD', 'XOF'], ['EUR', 'USD'], ['CNY', 'XOF'], ['EUR', 'GBP']].filter(function (p) { return t[p[0]] && t[p[1]]; });
      if (!paires.length) return null;
      return {genre: 'devises', titre: 'Les taux de change du jour', embleme: '💱', lignes: paires.map(function (p) {
        var v = t[p[1]] / t[p[0]]; return ['1 ' + p[0] + ' =', v.toLocaleString(L, {maximumFractionDigits: v < 10 ? 4 : 2}) + ' ' + p[1]]; }),
        source: 'Banque centrale européenne', lien: app ? '#outils/convertir' : 'outils.html#convertir', bouton: 'Convertir un montant', change: t};
    }).catch(function () { return null; });
  }

  // Renvoie les cartes (hors vidéos), déjà mélangées
  // Chaque source est indépendante : si l'une échoue, les autres s'affichent quand même.
  function sur(f) { try { return Promise.resolve(f()).catch(function () { return {data: []}; }); } catch (e) { return Promise.resolve({data: []}); } }
  function autres(sb, app) {
    var maintenant = new Date().toISOString();
    return Promise.all([
      // Les actualités passent par le moteur : chacune arrive avec SON image et son titre en français.
      fetch(MOTEUR + '/api/actus').then(function (x) { if (!x.ok) throw 0; return x.json(); }).then(function (d) { return {data: d.actus || []}; })
        .catch(function () { return sur(function () { return sb.from('tv_actus').select('*').order('cree_le', {ascending: false}).limit(30); }); }),
      sur(function () { return sb.from('annonces').select('id,titre,texte,image,produit_id,vendeur_affiche').eq('statut', 'publie').gt('fin_le', maintenant).order('cree_le', {ascending: false}).limit(15); }),
      devises(app),
      fetch(MOTEUR + '/api/vitrine').then(function (x) { return x.ok ? x.json() : null; }).catch(function () { return null; }),
      sur(function () { return sb.from('videos').select('id,titre,legende,chemin').eq('statut', 'publie').like('chemin', '%/ia-%').order('cree_le', {ascending: false}).limit(20); })
    ]).then(function (r) {
      var actus = (r[0].data || []).map(function (a) {
        var photo = a.photo && a.photo.indexOf('produits:') === 0 ? sb.storage.from('produits').getPublicUrl(a.photo.slice(9)).data.publicUrl : a.photo;
        var lien = a.lien;
        if (a.type === 'produit' && app && lien) lien = '#produit/' + lien.split('id=')[1];
        if (a.type === 'opportunites') lien = app ? '#vendre' : 'app.html#inscription-vendeur';
        // Les actualités ont leurs propres images : jamais une photo de produit (sinon on croirait voir un produit en double)
        if (a.image) photo = MOTEUR + a.image;
        else if (a.type === 'achat' || a.type === 'opportunites') photo = U('ex-0021');
        else if (a.type === 'commerce') photo = U('ex-0017');
        return {genre: a.type, titre: a.titre, texte: a.texte, photo: photo, lien: lien, source: a.source,
          bouton: a.type === 'commerce' ? '📰 Lire la source' : a.type === 'produit' ? 'Voir le produit' : a.type === 'achat' ? '📄 Voir l’avis officiel' : (app ? 'Voir les opportunités' : 'Devenir vendeur'), embleme: a.type === 'commerce' ? '🌍' : null};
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
      var videosIA = (r[4].data || []).map(function (v) {
        return {genre: 'maison', cle: v.id, titre: v.titre, texte: (v.legende || '').split('#')[0].trim().slice(0, 160),
          video: sb.storage.from('videos').getPublicUrl(v.chemin).data.publicUrl,
          lien: app ? '#catalogue' : 'app.html#inscription', bouton: app ? 'Voir le marché' : 'Inscription gratuite'};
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
      // Les vidéos de l'IA, une toutes les 3 cartes
      videosIA.forEach(function (v, n) { fil.splice(Math.min(1 + n * 3, fil.length), 0, v); });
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


  // ---------- Le son de MAXIS TV : rap, drill, amapiano, afro, chansons d'amour d'artistes d'aujourd'hui ----------
  // Chaque carte a son propre titre. Comme sur TikTok web, le navigateur exige UN premier toucher de l'écran :
  // dès ce premier toucher (n'importe où), la musique démarre puis change toute seule à chaque carte.
  var MUSICALES = {vitrine: 1, produit: 1, pub: 1, maison: 1, commerce: 1, opportunites: 1, achat: 1, devises: 1};
  var SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
  var casses = {}, essais = 0, dernier = null, voulu = true, debloque = false, lecteur = null, morceaux = {}, prets = {}, courante = null, visible = null, majBouton = function () {}, basculerMusique = function () {};
  try { voulu = localStorage.getItem('mk-tv-son') !== '0'; } catch (e) {}
  function hash(t) { var h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return Math.abs(h); }
  function listeMorceaux(code) {
    if (!morceaux[code]) morceaux[code] = fetch(MOTEUR + '/api/musique?pays=' + code).then(function (r) { return r.json(); })
      .then(function (d) { prets[code] = d.morceaux || []; return prets[code]; }).catch(function () { return []; });
    return morceaux[code];
  }
  function lecteurPret() {
    if (!lecteur) {
      lecteur = new Audio(); lecteur.loop = true; lecteur.preload = 'auto'; lecteur.setAttribute('playsinline', '');
      lecteur.addEventListener('error', function () {
        if (lecteur.src.indexOf('data:') === 0) return;
        casses[lecteur.src] = 1; signaler('fichier', lecteur.error ? {name: 'MediaError', message: String(lecteur.error.code)} : null, lecteur.src);
        // Ce morceau ne se lit pas sur ce téléphone : on passe tout de suite à un autre.
        var c = courante; courante = null; if (c && essais++ < 6) jouerCarte(c);
      });
      lecteur.addEventListener('playing', function () { essais = 0; });
    }
    return lecteur;
  }
  // Appelé DANS le geste de l'utilisateur : le navigateur autorise alors le son pour tout le reste de la visite.
  function debloquer() {
    if (debloque) return;
    var a = lecteurPret();
    var m = choisir(visible);
    a.src = m ? m.url : SILENCE;
    var p = a.play();
    debloque = true;
    if (p && p.catch) p.catch(function (er) { if (er && er.name === 'AbortError') return; debloque = false; signaler('deblocage', er, a.src); majBouton(); });
    courante = null;
    if (m) { courante = visible; crediter(visible, m); } else jouerCarte(visible);
    majBouton();
  }
  function choisir(c) {
    if (!c || !MUSICALES[c.dataset.genre]) return null;
    var l = prets[c.dataset.pays || 'MONDE']; if (!l || !l.length) l = prets.MONDE;
    if (!l || !l.length) return null;
    var bons = l.filter(function (m) { return !casses[m.url]; }); if (!bons.length) return null;
    // Morceau propre à la carte, mais jamais le même que la carte précédente.
    var i = hash(c.dataset.cle || c.dataset.lire || '') % bons.length;
    if (dernier && bons.length > 1 && bons[i].url === dernier) i = (i + 1) % bons.length;
    return bons[i];
  }
  function crediter(c, m) {
    var credit = c.querySelector('.tv-credit');
    if (!credit) { credit = el('a', 'tv-credit'); credit.target = '_blank'; credit.rel = 'noopener'; (c.querySelector('.tv-infos') || c).appendChild(credit); }
    credit.textContent = '🎵 ' + m.titre + ' — ' + m.artiste; credit.href = m.page;
  }
  // Ce qui empêche le son sur un téléphone est envoyé au moteur MAKCISS : on voit la vraie cause, on la corrige.
  var signales = 0;
  function signaler(etape, er, src) {
    if (signales++ > 4) return;
    try { fetch(MOTEUR + '/api/diag-son', {method: 'POST', headers: {'Content-Type': 'text/plain'}, body: JSON.stringify({etape: etape, erreur: er ? (er.name + ': ' + er.message) : '', src: String(src || '').slice(0, 120), ua: navigator.userAgent, page: location.pathname})}); } catch (e) {}
  }
  function arreter() { if (lecteur) lecteur.pause(); }
  function jouerCarte(c) {
    if (!c || c === courante) return;
    courante = c;
    if (!voulu || !debloque || !MUSICALES[c.dataset.genre]) { arreter(); return; }
    var code = c.dataset.pays || 'MONDE';
    listeMorceaux(code).then(function (l) { return l.length ? l : listeMorceaux('MONDE'); }).then(function () {
      if (courante !== c) return;
      var m = choisir(c); if (!m) return;
      var a = lecteurPret();
      if (a.src !== m.url) a.src = m.url;
      dernier = m.url;
      a.volume = 1;
      var p = a.play(); if (p && p.catch) p.catch(function (er) {
        if (er && er.name === 'AbortError') return;
        signaler('lecture', er, m.url);
        if (er && er.name === 'NotSupportedError') { casses[m.url] = 1; if (courante === c && essais++ < 6) { courante = null; jouerCarte(c); } return; }
        debloque = false; majBouton();
      });
      crediter(c, m);
    });
  }
  function antenne(conteneur) {
    if (!conteneur || conteneur._antenne) return; conteneur._antenne = true;
    listeMorceaux('MONDE');
    var bouton = el('button', 'tv-antenne'); bouton.type = 'button';
    majBouton = function () {
      var joue = voulu && debloque;
      cartesMusique.forEach(function (b) { if (!document.body.contains(b)) return; b.firstChild.outerHTML = ico(joue ? 'son' : 'muet'); b.classList.toggle('actif', joue); });
    };
    basculerMusique = function () { bouton.click(); };
    majBouton();
    bouton.addEventListener('click', function (e) {
      e.stopPropagation();
      if (voulu && debloque) { voulu = false; arreter(); }
      else { voulu = true; debloquer(); if (debloque) { courante = null; jouerCarte(visible); } }
      try { localStorage.setItem('mk-tv-son', voulu ? '1' : '0'); } catch (er) {}
      majBouton();
    });
    bouton.hidden = true; // plus de bouton flottant : chaque carte a son icône de musique
    // Premier toucher n'importe où sur la page (même pour faire défiler) : la musique démarre.
    function premierGeste() { if (voulu && !debloque) debloquer(); }
    // Sur téléphone, seuls « touchend » (fin du toucher) et « click » autorisent le son — pas « pointerdown ».
    ['touchend', 'click', 'keydown'].forEach(function (t) { document.addEventListener(t, premierGeste, {capture: true, passive: true}); });
    var obs = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) listeMorceaux(e.target.dataset.pays || 'MONDE');
        if (e.isIntersecting && e.intersectionRatio > .6) { visible = e.target; jouerCarte(e.target); }
      });
    }, {threshold: [0, .6, 1], rootMargin: '0px 0px 400px 0px'});
    function suivre() { conteneur.querySelectorAll('.tv-carte-image').forEach(function (c) { if (!c._suivie) { c._suivie = true; obs.observe(c); } }); }
    suivre(); new MutationObserver(suivre).observe(conteneur, {childList: true, subtree: true});
    var veille = setInterval(function () {
      var la = document.body.contains(conteneur) && conteneur.offsetParent !== null;
      if (!la) { courante = null; arreter(); if (!document.body.contains(conteneur)) { clearInterval(veille); bouton.remove(); } }
    }, 800);
    document.addEventListener('visibilitychange', function () { if (document.hidden) { courante = null; arreter(); } else if (visible) { courante = null; jouerCarte(visible); } });
  }
  window.MakTV = {autres: autres, melanger: melanger, antenne: antenne, detail: ajouterDetail, action: boutonAction, ico: ico, partager: partager};
})();
