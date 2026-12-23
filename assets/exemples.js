// Produits d'EXEMPLE : ils montrent à quoi ressemble le marché avant l'arrivée des vrais vendeurs.
// Toujours marqués « EXEMPLE », jamais commandables. Ils disparaissent un par un quand les vrais produits arrivent :
// il en reste (7 − nombre de vrais produits affichés).
(function () {
  var compteur = 0;
  function fond(c1, c2, contenu) {
    var id = 'gx' + (compteur++);
    return '<svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs><radialGradient id="' + id + '" cx="50%" cy="40%" r="70%"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></radialGradient></defs>' +
      '<rect width="400" height="400" fill="url(#' + id + ')"/><ellipse cx="200" cy="330" rx="130" ry="18" fill="#000" opacity=".12"/>' + contenu + '</svg>';
  }
  var N = '#0E1638', S = '#E0A100';
  var DESSINS = {
    riz: fond('#FFF4D6', '#F2D48A', '<path d="M120 90h160l26 240H94z" fill="#F4EBD3" stroke="#B9A06A" stroke-width="5"/><path d="M120 90c20-16 140-16 160 0" fill="none" stroke="#B9A06A" stroke-width="5"/><rect x="140" y="170" width="120" height="80" rx="10" fill="#2E6B4F"/><text x="200" y="205" text-anchor="middle" font-family="system-ui" font-size="26" font-weight="800" fill="#fff">RIZ</text><text x="200" y="235" text-anchor="middle" font-family="system-ui" font-size="18" font-weight="700" fill="#F3C64B">25 kg</text><path d="M110 300l20 30M290 300l-20 30" stroke="#B9A06A" stroke-width="4"/>'),
    telephone: fond('#E8ECFA', '#B8C2E8', '<rect x="135" y="60" width="130" height="270" rx="24" fill="' + N + '"/><rect x="146" y="80" width="108" height="226" rx="12" fill="url(#ecran)"/><defs><linearGradient id="ecran" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + S + '"/><stop offset="1" stop-color="#C0392B"/></linearGradient></defs><circle cx="200" cy="70" r="4" fill="#555"/><rect x="160" y="250" width="80" height="10" rx="5" fill="#fff" opacity=".7"/><circle cx="170" cy="120" r="10" fill="#fff" opacity=".5"/>'),
    pagne: fond('#FFE9D6', '#F0B98A', '<g transform="rotate(-8 200 200)"><rect x="90" y="110" width="220" height="190" rx="12" fill="#1F4E9A"/><g fill="' + S + '"><circle cx="135" cy="150" r="22"/><circle cx="200" cy="150" r="22"/><circle cx="265" cy="150" r="22"/><circle cx="135" cy="215" r="22"/><circle cx="200" cy="215" r="22"/><circle cx="265" cy="215" r="22"/><circle cx="135" cy="275" r="18"/><circle cx="200" cy="275" r="18"/><circle cx="265" cy="275" r="18"/></g><g fill="#C0392B"><circle cx="135" cy="150" r="9"/><circle cx="200" cy="150" r="9"/><circle cx="265" cy="150" r="9"/><circle cx="135" cy="215" r="9"/><circle cx="200" cy="215" r="9"/><circle cx="265" cy="215" r="9"/></g><path d="M90 300c40 20 180 20 220 0" fill="#163C78"/></g>'),
    baskets: fond('#EAF3EE', '#B7D7C4', '<path d="M70 250c0-30 20-60 50-70l40-30c10-8 25-6 32 4l20 30c30 6 90 18 110 40 12 13 10 36-6 40l-210 6c-20 0-36-6-36-20z" fill="#fff" stroke="' + N + '" stroke-width="6"/><path d="M70 262h270" stroke="' + N + '" stroke-width="6"/><path d="M76 270h258c4 18-6 28-26 28H96c-16 0-24-10-20-28z" fill="' + S + '" stroke="' + N + '" stroke-width="6"/><path d="M150 170l16 22M168 158l16 22M186 148l16 22" stroke="' + N + '" stroke-width="5" stroke-linecap="round"/><path d="M230 210c20 4 50 8 70 20" stroke="#2E6B4F" stroke-width="8" stroke-linecap="round" fill="none"/>'),
    ciment: fond('#EEEEEE', '#C8C8C8', '<path d="M95 120h210l18 200H77z" fill="#D9D3C7" stroke="#8C8478" stroke-width="5"/><path d="M95 120c30-14 180-14 210 0" fill="none" stroke="#8C8478" stroke-width="5"/><rect x="120" y="170" width="160" height="90" rx="8" fill="' + N + '"/><text x="200" y="210" text-anchor="middle" font-family="system-ui" font-size="26" font-weight="800" fill="#fff">CIMENT</text><text x="200" y="242" text-anchor="middle" font-family="system-ui" font-size="18" font-weight="700" fill="' + S + '">50 kg</text>'),
    huile: fond('#FFF6DA', '#F5D36E', '<path d="M170 70h60v30l20 20v200c0 12-10 20-22 20h-56c-12 0-22-8-22-20V120l20-20z" fill="#F7C531" fill-opacity=".85" stroke="#B5891A" stroke-width="5"/><rect x="172" y="52" width="56" height="24" rx="6" fill="#C0392B"/><rect x="160" y="190" width="80" height="80" rx="10" fill="#fff"/><text x="200" y="225" text-anchor="middle" font-family="system-ui" font-size="16" font-weight="800" fill="' + N + '">HUILE</text><text x="200" y="252" text-anchor="middle" font-family="system-ui" font-size="18" font-weight="800" fill="#2E6B4F">5 L</text>'),
    mangues: fond('#FFF0D9', '#F6C27A', '<path d="M80 240h240l-16 80H96z" fill="#B8864B" stroke="#7A5530" stroke-width="5"/><path d="M90 268h220" stroke="#7A5530" stroke-width="4"/><g stroke="#5B3A1E" stroke-width="3"><ellipse cx="140" cy="220" rx="44" ry="36" fill="#F2A93B"/><ellipse cx="200" cy="205" rx="46" ry="38" fill="#E86F2C"/><ellipse cx="262" cy="222" rx="44" ry="35" fill="#9BBF3A"/></g><path d="M200 168c4-14 16-22 30-20-4 12-14 20-30 20z" fill="#2E6B4F"/><path d="M140 186c3-12 14-18 26-16-4 10-12 16-26 16z" fill="#2E6B4F"/>'),
    karite: fond('#F7EEE2', '#E3CBA8', '<rect x="115" y="150" width="170" height="150" rx="22" fill="#FFF8EC" stroke="#A9865B" stroke-width="5"/><rect x="105" y="118" width="190" height="46" rx="14" fill="#2E6B4F"/><path d="M150 230c20-30 80-30 100 0-20 30-80 30-100 0z" fill="#F0DDB8"/><text x="200" y="285" text-anchor="middle" font-family="system-ui" font-size="17" font-weight="800" fill="#7A5530">KARITÉ 500 g</text><path d="M200 196c-6 14-6 24 0 34 6-10 6-20 0-34z" fill="#2E6B4F"/>')
  };
  // Vraies photos (Unsplash : libres d'utilisation, y compris commerciale). Vérifiées une par une.
  var P = function (id) { return 'https://images.unsplash.com/' + id + '?w=800&q=70&fm=jpg&fit=crop&auto=format'; };
  var EXEMPLES = [
    {id: 'ex-riz', ia: 'ex-0001', titre: 'Riz basmati, sac de 25 kg', prix: 1800, devise: 'INR', unite: 'sac', categorie: 'Agroalimentaire', pays: ['Inde', 'Monde entier'], vendeur: 'Boutique exemple', photo: P('photo-1644377949116-c4a6b529241c')},
    {id: 'ex-tel', ia: 'ex-0002', titre: 'Tablette tactile 11 pouces, neuve', prix: 1350, devise: 'CNY', unite: 'pièce', categorie: 'Électronique', pays: ['Chine', 'Monde entier'], vendeur: 'Boutique exemple', photo: P('photo-1730094737470-585776d7f790')},
    {id: 'ex-pagne', ia: 'ex-0003', titre: 'Tissus brodés, coupon de 6 yards', prix: 12000, devise: 'XOF', unite: 'pièce', categorie: 'Textile et mode', pays: ['Mali', 'Afrique de l’Ouest', 'Europe'], vendeur: 'Boutique exemple', photo: P('photo-1756752945253-d82a638c2d51')},
    {id: 'ex-baskets', ia: 'ex-0004', titre: 'Baskets blanches, du 40 au 45', prix: 45, devise: 'EUR', unite: 'paire', categorie: 'Textile et mode', pays: ['Espagne', 'Monde entier'], vendeur: 'Boutique exemple', photo: P('photo-1634671494478-18ae96453241')},
    {id: 'ex-ciment', ia: 'ex-0005', titre: 'Parpaings de 15, le lot de 100', prix: 45000, devise: 'XOF', unite: 'lot', categorie: 'Matériaux de construction', pays: ['Sénégal'], vendeur: 'Boutique exemple', photo: P('photo-1732636838539-0c4153a450ad')},
    {id: 'ex-mangues', ia: 'ex-0006', titre: 'Mangues Kent, carton de 10 kg', prix: 85, devise: 'BRL', unite: 'carton', categorie: 'Agriculture et matières premières', pays: ['Brésil', 'Amériques', 'Europe'], vendeur: 'Boutique exemple', photo: P('photo-1757281096712-d0c9fb17d608')},
    {id: 'ex-clim', ia: 'ex-0007', titre: 'Climatiseur split 12 000 BTU, neuf', prix: 420000, devise: 'NGN', unite: 'pièce', categorie: 'Électronique', pays: ['Nigeria', 'Afrique de l’Ouest'], vendeur: 'Boutique exemple', photo: P('photo-1466027397211-20d0f2449a3f')},
    {id: 'ex-solaire', ia: 'ex-0008', titre: 'Panneaux solaires 450 W, le panneau', prix: 780, devise: 'CNY', unite: 'panneau', categorie: 'Machines et équipements', pays: ['Chine', 'Monde entier'], vendeur: 'Boutique exemple', photo: P('photo-1509391366360-2e959784a276')},
    {id: 'ex-creme', ia: 'ex-0009', titre: 'Crème visage hydratante, pot de 50 ml', prix: 8, devise: 'EUR', unite: 'pot', categorie: 'Cosmétiques et beauté', pays: ['France', 'Monde entier'], vendeur: 'Boutique exemple', photo: P('photo-1772191530787-b9546da02fbc')},
    {id: 'ex-4x4', ia: 'ex-0010', titre: '4x4 diesel tout-terrain, occasion', prix: 158000, devise: 'MAD', unite: 'véhicule', categorie: 'Automobile et pièces', pays: ['Maroc', 'Afrique du Nord', 'Afrique de l’Ouest'], vendeur: 'Boutique exemple', photo: P('photo-1593807121519-bb337564bc2b')},
    {id: 'ex-pneus', ia: 'ex-0011', titre: 'Pneus camion d’occasion, lot de 4', prix: 120000, devise: 'XOF', unite: 'lot', categorie: 'Automobile et pièces', pays: ['Côte d’Ivoire', 'Afrique de l’Ouest'], vendeur: 'Boutique exemple', photo: P('photo-1756364694508-cb2f52a80e27')},
    {id: 'ex-salon', ia: 'ex-0012', titre: 'Salon complet : canapés et fauteuils', prix: 1200, devise: 'EUR', unite: 'ensemble', categorie: 'Maison et mobilier', pays: ['France', 'Europe'], vendeur: 'Boutique exemple', photo: P('photo-1771888703723-01d85da1dae1')},
    {id: 'ex-velo', ia: 'ex-0013', titre: 'Vélo de route carbone', prix: 650, devise: 'EUR', unite: 'vélo', categorie: 'Autre', pays: ['Espagne', 'Europe', 'Afrique du Nord'], vendeur: 'Boutique exemple', photo: P('photo-1532298229144-0ec0c57515c7')},
    {id: 'ex-oignons', ia: 'ex-0014', titre: 'Oignons rouges, sac de 25 kg', prix: 95, devise: 'MAD', unite: 'sac', categorie: 'Agroalimentaire', pays: ['Maroc', 'Afrique du Nord', 'Europe'], vendeur: 'Boutique exemple', photo: P('photo-1642582037312-9b9639be89e6')}
  ];
  // Combien d'exemples montrer, selon le nombre de vrais produits déjà affichés.
  // Quelle partie des exemples montrer, selon le nombre de vrais produits déjà affichés.
  // Dans une catégorie : tous ses exemples (moins les vrais produits). Sur « Tout » : un de chaque catégorie d'abord.
  function choisir(nbReels, categorie, max) {
    if (categorie) {
      var liste = EXEMPLES.filter(function (e) { return e.categorie === categorie; });
      return liste.slice(0, Math.max(0, liste.length - nbReels));
    }
    var reste = Math.max(0, (max || 8) - nbReels), parCat = {}, ordre = [], melange = [];
    EXEMPLES.forEach(function (e) { if (!parCat[e.categorie]) { parCat[e.categorie] = []; ordre.push(e.categorie); } parCat[e.categorie].push(e); });
    for (var tour = 0; melange.length < EXEMPLES.length; tour++) ordre.forEach(function (c) { if (parCat[c][tour]) melange.push(parCat[c][tour]); });
    return melange.slice(0, reste);
  }
  // Images dessinées par l'IA MAKCISS (qualité publicitaire) ; l'ancienne photo sert de secours tant que la nouvelle n'est pas prête
  var IA = 'https://makcisscapital-site.makancissoko999.workers.dev/img/ex/';
  if (!window.__mkSecours) {
    window.__mkSecours = true;
    document.addEventListener('error', function (ev) {
      var t = ev.target; if (t && t.tagName === 'IMG' && t.dataset && t.dataset.secours && t.src !== t.dataset.secours) { var s = t.dataset.secours; t.removeAttribute('data-secours'); t.src = s; }
    }, true);
  }
  window.MakExemples = {liste: EXEMPLES, dessin: function (e) {
    if (e.ia) return '<img src="' + IA + e.ia + '.jpg" data-secours="' + (e.photo || '') + '" alt="' + e.titre.replace(/"/g, '') + '" loading="lazy" decoding="async">';
    return e.photo ? '<img src="' + e.photo + '" alt="' + e.titre.replace(/"/g, '') + '" loading="lazy" decoding="async">' : DESSINS[e.dessin];
  }, choisir: choisir};
})();

// « À la une » : une seule vidéo à la fois, puis la suivante, en boucle. La plus récente passe en premier.
// La liste est relue toutes les 10 minutes : une vidéo ou une publicité publiée arrive ici toute seule.
// Téléphone : la vidéo remplit l'écran. Ordinateur : grande scène, vidéo d'un côté, texte de l'autre.
// Musique : un vrai morceau différent par vidéo ; le navigateur exige un premier toucher (ou clic) pour l'autoriser.
window.MakUne = function (sb, app) {
  var MOTEUR = 'https://makcisscapital-site.makancissoko999.workers.dev';
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function ico(d) { return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; }
  var SON = 'M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14', MUET = 'M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6';
  var bloc = el('section', 'cat-une'), tete = el('div', 'cat-une-tete'), scene = el('div', 'cat-une-scene'), fond = el('canvas', 'cat-une-fond'),
    cadre = el('div', 'cat-une-cadre'), ecran = el('a', 'cat-une-ecran'), panneau = el('div', 'cat-une-panneau'), points = el('div', 'cat-une-points');
  bloc.hidden = true; tete.appendChild(el('h2', null, 'À la une'));
  var tout = el('a', 'cat-une-tout', 'MAKCISS TV'); tout.href = app ? '#tv' : 'tv.html'; tete.appendChild(tout);
  var bSon = el('button', 'cat-une-son'), credit = el('a', 'cat-une-credit'); bSon.type = 'button'; credit.target = '_blank'; credit.rel = 'noopener';
  fond.width = 48; fond.height = 27; fond.setAttribute('aria-hidden', 'true');
  cadre.appendChild(ecran); cadre.appendChild(bSon);
  scene.appendChild(fond); scene.appendChild(cadre); scene.appendChild(panneau);
  bloc.appendChild(tete); bloc.appendChild(scene); bloc.appendChild(points); bloc.appendChild(credit);
  var calme = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var large = window.matchMedia ? window.matchMedia('(min-width: 56rem)') : {matches: false};
  var liste = [], rang = -1, minuteur = null, visible = true, essais = 0;

  // ----- Musique -----
  var voulu = true, debloque = false, lecteur = null, morceaux = [], piste = Math.floor(Date.now() / 86400000), rates = 0;
  try { voulu = localStorage.getItem('mk-tv-son') !== '0'; } catch (e) {}
  function etatSon() {
    var joue = Boolean(lecteur && !lecteur.paused && debloque);
    bSon.innerHTML = ico(joue ? SON : MUET); bSon.classList.toggle('actif', joue);
    bSon.setAttribute('aria-label', joue ? 'Couper la musique' : 'Mettre la musique'); bSon.setAttribute('aria-pressed', String(joue));
    credit.hidden = !joue;
  }
  function jouerMusique(changer) {
    if (!voulu || !morceaux.length) return;
    if (!lecteur) {
      lecteur = new Audio(); lecteur.loop = true; lecteur.preload = 'auto'; lecteur.setAttribute('playsinline', '');
      lecteur.addEventListener('playing', function () { rates = 0; etatSon(); }); lecteur.addEventListener('pause', etatSon);
      lecteur.addEventListener('error', function () { if (rates++ < 6) jouerMusique(true); });
    }
    if (changer || !lecteur.src) {
      piste++; var m = morceaux[piste % morceaux.length]; lecteur.src = m.url; lecteur.volume = 1;
      credit.textContent = '♪ ' + String(m.titre).replace(/\s+/g, ' ') + ' — ' + m.artiste; credit.href = m.page;
    }
    var p = lecteur.play();
    debloque = true;
    if (p && p.catch) p.catch(function (e) { if (e && e.name === 'NotAllowedError') debloque = false; etatSon(); });
  }
  function regler() { // la musique suit la vidéo : elle s'arrête quand on ne la regarde plus
    if (!lecteur || !debloque) return;
    if (visible && !document.hidden && voulu) { if (lecteur.paused) jouerMusique(false); } else lecteur.pause();
  }
  function premierGeste(e) {
    if (debloque || !voulu || !visible || (e.target && bSon.contains(e.target))) return;
    if (e.type === 'click' && e.target && e.target.closest && e.target.closest('a[href]')) return; // il quitte la page
    jouerMusique(false);
  }
  ['touchend', 'click', 'keydown'].forEach(function (t) { document.addEventListener(t, premierGeste, {capture: true, passive: true}); });
  bSon.addEventListener('click', function () {
    if (lecteur && !lecteur.paused) { voulu = false; lecteur.pause(); } else { voulu = true; jouerMusique(false); }
    try { localStorage.setItem('mk-tv-son', voulu ? '1' : '0'); } catch (e) {}
    etatSon();
  });
  document.addEventListener('visibilitychange', regler);
  fetch(MOTEUR + '/api/musique').then(function (r) { return r.json(); }).then(function (d) { morceaux = d.morceaux || []; bSon.hidden = !morceaux.length; }).catch(function () { bSon.hidden = true; });
  etatSon();

  // ----- Vidéos -----
  function programmer(ms) { clearTimeout(minuteur); minuteur = setTimeout(suivant, ms); }
  function suivant() {
    if (!liste.length) return;
    if (!visible || document.hidden) { programmer(1500); return; } // personne ne regarde : on attend
    montrer((rang + 1) % liste.length);
  }
  setInterval(function () { // lumière d'ambiance derrière la vidéo, sur grand écran seulement
    var m = ecran.firstChild; if (!large.matches || !visible || !m || (m.tagName === 'VIDEO' && m.readyState < 2)) return;
    try { fond.getContext('2d').drawImage(m, 0, 0, 48, 27); } catch (e) {}
  }, 400);
  function decrire(x) {
    panneau.textContent = '';
    panneau.appendChild(el('p', 'cat-une-marque', x.marque)); panneau.appendChild(el('h3', null, x.titre));
    if (x.points.length) { var ul = el('ul'); x.points.forEach(function (p) { ul.appendChild(el('li', null, p)); }); panneau.appendChild(ul); }
    var a = el('a', 'bouton bouton-blanc', x.produit ? 'Voir le produit' : 'Voir sur MAKCISS TV'); a.href = x.lien; panneau.appendChild(a);
  }
  function montrer(n) {
    var premier = rang === -1 && !ecran.firstChild; rang = n; var x = liste[n], ancien = ecran.firstChild, media;
    ecran.href = x.lien; ecran.setAttribute('aria-label', x.marque + ' : ' + x.titre);
    if (x.video) {
      media = el('video'); media.muted = true; media.playsInline = true; media.setAttribute('playsinline', ''); media.setAttribute('muted', ''); media.preload = 'auto';
      media.loop = liste.length === 1;
      media.addEventListener('ended', suivant);
      media.addEventListener('loadedmetadata', function () { if (media.parentNode && !media.loop && isFinite(media.duration)) programmer(Math.min(media.duration, 60) * 1000 + 4000); });
      media.addEventListener('playing', function () { essais = 0; });
      media.addEventListener('error', function () { if (media.parentNode && ++essais < liste.length) programmer(300); });
      media.src = x.video;
    } else { media = el('img'); media.alt = ''; media.src = x.image; }
    ecran.textContent = ''; ecran.appendChild(media);
    if (ancien && ancien.pause) { ancien.pause(); ancien.removeAttribute('src'); ancien.load(); }
    if (!x.video || x.membre) { var t = el('span', 'cat-une-texte'); t.appendChild(el('small', null, x.marque)); t.appendChild(el('strong', null, x.titre)); ecran.appendChild(t); }
    decrire(x);
    points.textContent = ''; if (liste.length > 1) liste.forEach(function (_, i) { points.appendChild(el('i', i === n ? 'actif' : null)); });
    if (!premier && debloque && voulu) jouerMusique(true); // un morceau différent pour chaque vidéo
    if (calme) return; // mouvement réduit : l'image reste, sans enchaînement
    programmer(x.video ? 25000 : 8000);
    if (x.video) { var p = media.play(); if (p && p.catch) p.catch(function () {}); }
  }
  function enPoints(legende) {
    var l = String(legende || '').split('\n')[0].split('#')[0].replace(/\.?\s*makcisscapital\.com\s*$/i, ''), i = l.indexOf(' — ');
    return (i >= 0 ? l.slice(i + 3) : l).split(' · ').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 5);
  }
  function charger() {
    return Promise.all([
      sb.from('annonces').select('id,titre,texte,image,produit_id,vendeur_affiche,cree_le').eq('statut', 'publie').gt('fin_le', new Date().toISOString()).order('cree_le', {ascending: false}).limit(6),
      sb.from('videos').select('id,titre,legende,chemin,auteur_affiche,cree_le').eq('statut', 'publie').order('cree_le', {ascending: false}).limit(12)
    ]).then(function (r) {
      var pubs = (r[0].data || []).map(function (a) {
        return {cle: 'a' + a.id, quand: a.cree_le, titre: a.titre, points: a.texte ? [a.texte] : [], produit: Boolean(a.produit_id), marque: 'Publicité · ' + (a.vendeur_affiche || 'Vendeur'), image: sb.storage.from('publicites').getPublicUrl(a.image).data.publicUrl,
          lien: a.produit_id ? (app ? '#produit/' + a.produit_id : 'produit.html?id=' + a.produit_id) : (app ? '#tv' : 'tv.html')};
      });
      var vids = (r[1].data || []).map(function (v) {
        var maison = /\/ia-/.test(v.chemin); // nos vidéos portent déjà leur titre dans l'image
        return {cle: 'v' + v.id, quand: v.cree_le, titre: v.titre, points: enPoints(v.legende), membre: !maison, marque: maison ? 'MAKCISS CAPITAL' : (v.auteur_affiche || 'Membre'),
          video: sb.storage.from('videos').getPublicUrl(v.chemin).data.publicUrl, lien: app ? '#tv' : 'tv.html?v=' + v.id};
      });
      var neuve = pubs.concat(vids).sort(function (a, b) { return a.quand < b.quand ? 1 : -1; });
      if (!neuve.length || neuve.map(function (x) { return x.cle; }).join() === liste.map(function (x) { return x.cle; }).join()) return;
      var premiere = !liste.length; liste = neuve; bloc.hidden = false;
      if (premiere) montrer(0); else rang = -1; // du nouveau : il passe juste après la vidéo en cours
    }).catch(function () {});
  }
  if (window.IntersectionObserver) new IntersectionObserver(function (l) {
    visible = l[l.length - 1].isIntersecting; regler(); var m = ecran.querySelector('video'); if (!m || calme) return;
    if (visible) { var p = m.play(); if (p && p.catch) p.catch(function () {}); } else m.pause();
  }, {threshold: 0.3}).observe(cadre);
  charger();
  setInterval(function () { if (!document.hidden && bloc.isConnected) charger(); }, 600000);
  return bloc;
};
