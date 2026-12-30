// MAKCISS TV : seulement des vidéos. Celles des membres, et les nôtres avec une voix : le journal du jour,
// les produits réellement en vente, nos publicités. Aucun produit d'exemple, aucune carte fixe.
// Utilisé par l'application (app.html#tv) et par la page publique (tv.html) : une seule MAKCISS TV.
(function () {
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  var MOTEUR = 'https://makcisscapital-site.makancissoko999.workers.dev';
  var ETIQUETTE = {commerce: 'Commerce mondial', opportunites: 'Le marché cette semaine', produit: 'Nouveau produit', pub: 'Publicité', affilie: 'Publicité', maison: 'MAKCISS CAPITAL', devises: 'Devises du jour', achat: 'Achat public du jour', mission: 'MAKCISS recrute', vitrine: 'Le marché mondial · EXEMPLE'};

  // Icônes au trait, sobres (même famille que l'application)
  var SVG = {
    partager: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 3v12"/><path d="M7.5 7.5 12 3l4.5 4.5"/>',
    inscrire: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-3.9 3.1-7 7-7s7 3.1 7 7"/><path d="M19 8v6M16 11h6"/>',
    son: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    voir: '<path d="M5 12h14M13 6l6 6-6 6"/>',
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
    if (navigator.share) navigator.share({title: titre, text: titre + ' — MAKCISS TV', url: url}).catch(function () {});
    else window.open('https://wa.me/?text=' + encodeURIComponent(titre + ' — MAKCISS TV ' + url), '_blank', 'noopener');
  }

  function carte(o, app) {
    var c = el('article', 'tv-carte tv-carte-image tv-' + o.genre);
    c.dataset.genre = o.genre; if (o.texteBas) c.classList.add('tv-entiere');
    c.dataset.pays = o.pays_code || 'MONDE'; c.dataset.cle = o.cle || o.titre;
    if (o.voix) c.dataset.voix = new URL(o.voix, location.href).href;
    c.dataset.lire = [o.titre, o.texte, o.lignes ? o.lignes.map(function (l) { return l.join(' '); }).join('. ') : ''].filter(Boolean).join('. ');
    var fond = el('div', 'tv-fond');
    if (o.video) {
      // L'image est muette ici : la voix passe par le lecteur unique, le seul que l'iPhone laisse parler après un toucher.
      var v = document.createElement('video');
      v.src = o.video; v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'none';
      if (o.photo) v.poster = o.photo;
      v.className = 'tv-fond-video';
      c.classList.add('tv-carte-video-ia');
      fond.appendChild(v);
    } else if (o.photo) fond.style.backgroundImage = 'url("' + o.photo + '")'; else fond.appendChild(el('span', 'tv-embleme', o.embleme || '🌍'));
    c.appendChild(fond);
    var info = el('div', 'tv-infos');
    info.appendChild(el('span', 'tv-etiquette', ETIQUETTE[o.genre] || 'MAKCISS TV'));
    info.appendChild(el('h3', null, o.titre));
    if (o.lignes) { var t = el('div', 'tv-taux'); o.lignes.forEach(function (l) { var r = el('div'); r.appendChild(el('span', null, l[0])); r.appendChild(el('strong', null, l[1])); t.appendChild(r); }); info.appendChild(t); }
    // Le texte reste caché : seulement le titre et la vidéo. « Plus » affiche le reste.
    ajouterDetail(info, o.texte, o.source);
    if (o.lien) { var a = el('a', 'bouton bouton-plein', o.bouton || 'Voir'); a.href = o.lien; if (/^https?:/.test(o.lien)) { a.target = '_blank'; a.rel = 'noopener'; } info.appendChild(a); }
    c.appendChild(info);
    var act = el('div', 'tv-actions');
    var lienPartage = location.origin + '/tv.html' + (o.cle ? '?v=' + encodeURIComponent(o.cle) : '');
    // Musique : une icône par carte (toucher pour couper ou remettre)
    var mus = boutonAction(voulu ? 'son' : 'muet', 'Son'); mus.classList.add('tv-musique'); cartesMusique.push(mus);
    mus.addEventListener('click', function (e) { e.stopPropagation(); basculerMusique(); });
    act.appendChild(mus);
    var part = boutonAction('partager', 'Partager');
    part.addEventListener('click', function (e) {
      e.stopPropagation();
      partager(o.titre, lienPartage);
    });
    act.appendChild(part);
    if (!app) info.insertBefore(el('strong', 'tv-nom', 'MAKCISS CAPITAL'), info.firstChild);
    if (app && o.video && o.lien) { var va = el('a', 'tv-bouton tv-bouton-ico tv-voir'); va.href = o.lien; va.innerHTML = ico('voir') + '<span class="tv-libelle"></span>'; va.lastChild.textContent = 'Voir'; va.setAttribute('aria-label', o.bouton || 'Voir'); act.appendChild(va); }
    if (!app) { var ins = el('a', 'tv-bouton tv-bouton-ico tv-inscrire'); ins.href = 'app.html#inscription'; ins.innerHTML = ico('inscrire') + '<span class="tv-libelle">S’inscrire</span>'; ins.setAttribute('aria-label', 'Inscription gratuite'); act.appendChild(ins); }
    c.appendChild(act);
    return c;
  }

  // Nos vidéos avec voix, dans la langue du visiteur : le journal du jour d'abord, puis produits et publicités alternés
  function liste(sb) {
    var lg = (window.MakLangue && window.MakLangue.langue) || 'fr';
    // Les vidéos que le fondateur a cachées (Contrôle de la TV) ne passent pas à l'antenne
    var cachees = sb ? Promise.resolve(sb.from('tv_ia_cachees').select('video')).then(function (r) { return (r.data || []).map(function (x) { return x.video; }); }, function () { return []; }) : Promise.resolve([]);
    // Le journal vit 24 heures, comme une story : ensuite il n'est plus à l'antenne, même si le fichier n'est pas encore retiré
    var journaux = fetch('data/journaux.json', {cache: 'no-store'}).then(function (x) { return x.ok ? x.json() : {}; }).then(function (d) { return (d.journaux || []).filter(function (e) { return Date.now() - new Date(e.cree) < 864e5; }); }, function () { return []; });
    return Promise.all([fetch('data/videos-ia.json', {cache: 'no-store'}).then(function (x) { return x.ok ? x.json() : []; }), cachees, sb ? Promise.resolve(sb.rpc('tv_nos_publicites')).then(function (r) { return (r && r.data) || []; }, function () { return []; }) : [], journaux]).then(function (r) {
      // Les publicités de nos créations, faites chaque jour par l'Agent Publicitaire, passent en premier parmi celles de la maison
      var l = r[3].concat(r[2], r[0].filter(function (e) { return e.type !== 'journal'; })).filter(function (e) { return e.voix && r[1].indexOf(e.id) < 0; });
      var a = l.filter(function (e) { return e.langue === lg; }); if (!a.length) a = l.filter(function (e) { return e.langue === 'es'; });
      var g = function (t) { return a.filter(function (e) { return e.type === t; }); };
      var jt = g('journal').sort(function (x, y) { return x.cree < y.cree ? 1 : -1; }), p = g('produit'), m = g('maison'), af = g('affilie'), fil = jt.splice(0, 1);
      // Trop de publicités d'un coup alourdit le téléphone : 80 par jour, et la suite le lendemain. Une vidéo ouverte par un lien partagé reste toujours là.
      if (af.length > 80) {
        var d = Math.floor(Date.now() / 864e5) * 80 % af.length, demandee = new URLSearchParams(location.search).get('v'), tour = af.slice(d).concat(af.slice(0, d));
        af = tour.filter(function (e, i) { return i < 80 || e.id === demandee; });
      }
      while (p.length || m.length || jt.length || af.length) { fil = fil.concat(p.splice(0, 2), af.splice(0, 2), m.splice(0, 1), jt.splice(0, 1)); }
      return fil;
    });
  }
  function autres(sb, app) {
    return liste(sb).then(function (fil) {
      return fil.map(function (e) {
        var lien = app && e.produit_id ? '#produit/' + e.produit_id : app && /^app\.html/.test(e.lien) ? '#catalogue' : e.lien;
        var k = carte({genre: e.type, texteBas: e.type === 'journal' && !(e.modele >= 11), cle: e.id, titre: e.titre, texte: e.legende + (e.musique ? '\n🎵 ' + e.musique : ''), video: e.video, voix: e.voix, photo: e.image, lien: lien, bouton: e.appel}, app); k.dataset.genre = e.type; return k;
      });
    }).catch(function () { return []; });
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


  // ---------- Le son de MAKCISS TV : rap, drill, amapiano, afro, chansons d'amour d'artistes d'aujourd'hui ----------
  // Chaque carte a son propre titre. Le navigateur exige UN premier toucher de l'écran :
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
      lecteur.addEventListener('playing', function () { essais = 0; var v = visible && visible.dataset.voix && lecteur.src === visible.dataset.voix && visible.querySelector('video'); if (v) { v.currentTime = lecteur.currentTime; v.play().catch(function () {}); } });
    }
    return lecteur;
  }
  // Appelé DANS le geste de l'utilisateur : le navigateur autorise alors le son pour tout le reste de la visite.
  function debloquer() {
    if (debloque) return;
    var a = lecteurPret();
    var m = visible && visible.dataset.membre ? null : choisir(visible); // une vidéo de membre a déjà son propre son
    a.src = m ? m.url : SILENCE;
    var p = a.play();
    debloque = true;
    if (p && p.catch) p.catch(function (er) { if (er && er.name === 'AbortError') return; debloque = false; signaler('deblocage', er, a.src); majBouton(); });
    courante = null;
    if (m) { courante = visible; crediter(visible, m); } else jouerCarte(visible);
    majBouton();
  }
  function choisir(c) {
    if (c && c.dataset.voix) return {url: c.dataset.voix};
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
    if (!m.titre) return;
    var credit = c.querySelector('.tv-credit');
    if (!credit) { credit = el('a', 'tv-credit'); credit.target = '_blank'; credit.rel = 'noopener'; (c.querySelector('.tv-infos') || c).appendChild(credit); }
    credit.textContent = '🎵 ' + m.titre + ' — ' + m.artiste; credit.href = m.page;
  }
  // Ce qui empêche le son sur un téléphone est envoyé au moteur MAKCISS : on voit la vraie cause, on la corrige.
  var signales = 0;
  function signaler(etape, er, src) {
    if (signales++ > 4) return;
    try { fetch(MOTEUR + '/api/diag-son', {method: 'POST', headers: {'Content-Type': 'text/plain'}, body: JSON.stringify({etape: etape, erreur: er ? (er.name + ': ' + er.message) : '', src: String(src || '').slice(0, 120), ua: navigator.userAgent, page: location.pathname})}).catch(function () {}); } catch (e) {}
  }
  function arreter() { if (lecteur) lecteur.pause(); }
  function sonMembre() { var v = visible && visible.dataset.membre && visible.querySelector('video'); if (v) v.muted = !(voulu && debloque); }
  function jouerCarte(c) {
    if (!c || c === courante) return;
    courante = c; sonMembre();
    if (!voulu || !debloque || !(c.dataset.voix || MUSICALES[c.dataset.genre])) { arreter(); return; }
    if (c.dataset.voix) {
      var lv = lecteurPret(); if (lv.src !== c.dataset.voix) lv.src = c.dataset.voix; else lv.currentTime = 0;
      lv.volume = 1; var pv = lv.play(); if (pv && pv.catch) pv.catch(function (er) { if (er && er.name === 'AbortError') return; signaler('voix', er, c.dataset.voix); debloque = false; majBouton(); });
      return;
    }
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
    var bouton = el('button', 'tv-antenne'); bouton.type = 'button';
    majBouton = function () {
      var joue = voulu && debloque;
      sonMembre(); cartesMusique.forEach(function (b) { if (!document.body.contains(b)) return; b.firstChild.outerHTML = ico(joue ? 'son' : 'muet'); b.classList.toggle('actif', joue); });
    };
    basculerMusique = function () { bouton.click(); };
    majBouton();
    bouton.addEventListener('click', function (e) {
      e.stopPropagation();
      if (voulu && debloque) { voulu = false; arreter(); sonMembre(); }
      else { voulu = true; debloquer(); if (debloque) { courante = null; jouerCarte(visible); } }
      try { localStorage.setItem('mk-tv-son', voulu ? '1' : '0'); } catch (er) {}
      majBouton();
    });
    bouton.hidden = true; // plus de bouton flottant : chaque carte a son icône de musique
    // Premier toucher n'importe où sur la page (même pour faire défiler) : la musique démarre.
    // Le bouton son décide lui-même : sinon le premier toucher allume puis coupe aussitôt.
    function premierGeste(e) { if (e.target && e.target.closest && e.target.closest('.tv-musique')) return; if (voulu && !debloque) debloquer(); }
    // Sur téléphone, seuls « touchend » (fin du toucher) et « click » autorisent le son — pas « pointerdown ».
    ['touchend', 'click', 'keydown'].forEach(function (t) { document.addEventListener(t, premierGeste, {capture: true, passive: true}); });
    // La carte la plus visible joue, seule. Tout le reste s'arrête, image et son
    var parts = new Map();
    function activer(c) {
      if (c === visible) return; visible = c;
      conteneur.querySelectorAll('video').forEach(function (v) { if (c && c.contains(v)) return; v.pause(); v.muted = true; if (v.currentTime) v.currentTime = 0; });
      if (!c) { courante = null; arreter(); return; }
      var v = c.querySelector('video'); if (v) { v.muted = !(c.dataset.membre && voulu && debloque); v.play().catch(function (er) { if (visible !== c || (er && er.name === 'AbortError')) return; v.muted = true; v.play().catch(function () {}); }); }
      jouerCarte(c); c.dispatchEvent(new CustomEvent('tv-vue'));
    }
    var obs = new IntersectionObserver(function (es) {
      es.forEach(function (e) { parts.set(e.target, e.isIntersecting ? e.intersectionRatio : 0); });
      var c = null, max = .6; parts.forEach(function (r, x) { if (x.isConnected && (r > max || (r === max && x === visible))) { c = x; max = r; } });
      activer(c);
    }, {threshold: [0, .3, .6, .7, .8, .9, 1]});
    function suivre() { conteneur.querySelectorAll('.tv-carte').forEach(function (c) { if (!c._suivie) { c._suivie = true; obs.observe(c); } }); }
    suivre(); new MutationObserver(suivre).observe(conteneur, {childList: true, subtree: true});
    var veille = setInterval(function () {
      var la = document.body.contains(conteneur) && conteneur.offsetParent !== null;
      if (!la) { courante = null; arreter(); if (!document.body.contains(conteneur)) { clearInterval(veille); bouton.remove(); } }
    }, 800);
    document.addEventListener('visibilitychange', function () { var vv = visible && visible.querySelector('video'); if (document.hidden) { courante = null; arreter(); if (vv) vv.pause(); } else if (visible) { courante = null; jouerCarte(visible); if (vv) vv.play().catch(function () {}); } });
  }
  window.MakTV = {liste: liste, autres: autres, melanger: melanger, antenne: antenne, detail: ajouterDetail, action: boutonAction, ico: ico, partager: partager, boutonSon: function () { var b = boutonAction(voulu && debloque ? 'son' : 'muet', 'Son'); b.classList.add('tv-musique'); cartesMusique.push(b); b.addEventListener('click', function (e) { e.stopPropagation(); basculerMusique(); }); return b; }};
})();
