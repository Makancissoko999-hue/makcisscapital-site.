// L'atelier : créer une image avec une phrase, changer sa propre photo, préparer une vidéo. Et la mise en page des réponses de « Mon IA ».
(function () {
  // ---------- Texte de l'IA : titres, listes, gras, tableaux et code. Tout passe par du texte simple : rien de l'IA ne s'exécute ----------
  function ligne(z, t) {
    var r = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\s][^*\n]*\*)|\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\)/g, p = 0, m;
    while ((m = r.exec(t))) { z.append(t.slice(p, m.index)); var e;
      if (m[1]) { e = document.createElement('code'); e.textContent = m[1].slice(1, -1); } else if (m[2]) { e = document.createElement('strong'); e.textContent = m[2].slice(2, -2); }
      else if (m[3]) { e = document.createElement('em'); e.textContent = m[3].slice(1, -1); } else { e = document.createElement('a'); e.href = m[5]; e.target = '_blank'; e.rel = 'noopener noreferrer'; e.textContent = m[4]; }
      z.append(e); p = m.index + m[0].length; }
    z.append(t.slice(p)); return z;
  }
  var SUFFIXE = {javascript: 'js', js: 'js', typescript: 'ts', python: 'py', py: 'py', html: 'html', css: 'css', sql: 'sql', bash: 'sh', sh: 'sh', json: 'json', php: 'php', java: 'java', csv: 'csv'};
  function telecharger(lien, nom) { var a = document.createElement('a'); a.href = lien; a.download = nom; document.body.append(a); a.click(); a.remove(); }
  function blocCode(langue, code, o) {
    var h = o.h, b = h('div', {class: 'at-code', 'data-langue-fixe': ''}), k = (langue || '').toLowerCase();
    var copier = h('button', {type: 'button', 'data-langue-fixe': null, onclick: function () { navigator.clipboard.writeText(code).then(function () { o.toast('Code copié'); }, function () { o.toast('Copie impossible sur cet appareil'); }); }}, 'Copier');
    var garder = h('button', {type: 'button', onclick: function () { var u = URL.createObjectURL(new Blob([code], {type: 'text/plain'})); telecharger(u, 'makciss.' + (SUFFIXE[k] || 'txt')); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); }}, 'Télécharger');
    // Aperçu d'une page : cadre fermé, sans programme et sans accès à l'application
    var voir = k === 'html' ? h('button', {type: 'button', onclick: function () { var v = b.querySelector('iframe'); if (v) { v.remove(); return; } b.append(h('iframe', {sandbox: '', srcdoc: code, title: 'Aperçu de la page'})); }}, 'Aperçu') : null;
    b.append(h('header', {}, h('span', {}, langue || 'texte'), voir, copier, garder), h('pre', {}, h('code', {}, code))); return b;
  }
  window.MakTexte = function (texte, o) {
    var h = o.h, z = h('div', {class: 'at-texte'}), L = String(texte || '').replace(/\r/g, '').split('\n'), i = 0;
    var cases = function (l) { return l.trim().replace(/^\||\|$/g, '').split('|').map(function (x) { return x.trim(); }); };
    while (i < L.length) { var l = L[i], m;
      if ((m = /^\s*```([\w+#-]*)/.exec(l))) { var c = []; i++; while (i < L.length && !/^\s*```\s*$/.test(L[i])) c.push(L[i++]); i++; z.append(blocCode(m[1], c.join('\n'), o)); continue; }
      if (!l.trim()) { i++; continue; }
      if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(l)) { z.append(h('hr', {})); i++; continue; }
      if ((m = /^(#{1,6})\s+(.*)$/.exec(l))) { z.append(ligne(h(m[1].length < 3 ? 'h3' : 'h4', {}), m[2])); i++; continue; }
      if (/^\s*\|.*\|/.test(l) && /^\s*\|?[\s:|-]+\|?\s*$/.test(L[i + 1] || '') && /-/.test(L[i + 1])) { var tete = cases(l), corps = []; i += 2; while (i < L.length && /^\s*\|/.test(L[i])) corps.push(cases(L[i++]));
        z.append(h('div', {class: 'at-tableau'}, h('table', {}, h('thead', {}, h('tr', {}, tete.map(function (x) { return ligne(h('th', {}), x); }))), h('tbody', {}, corps.map(function (r) { return h('tr', {}, r.map(function (x) { return ligne(h('td', {}), x); })); }))))); continue; }
      if ((m = /^\s*([-*•]|\d+[.)])\s+/.exec(l))) { var num = /\d/.test(m[1]), liste = h(num ? 'ol' : 'ul', num && parseInt(m[1], 10) > 1 ? {start: parseInt(m[1], 10)} : {}), dernier = null;
        while (i < L.length) { var n = /^(\s*)([-*•]|\d+[.)])\s+(.*)$/.exec(L[i]); if (n && /\d/.test(n[2]) === num || n && n[1].length > 1) { dernier = ligne(h('li', {class: n[1].length > 1 ? 'dedans' : null}), n[3]); liste.append(dernier); i++; } else if (dernier && /^\s{2,}\S/.test(L[i]) && !/^\s*```/.test(L[i])) { dernier.append(' '); ligne(dernier, L[i].trim()); i++; } else break; }
        z.append(liste); continue; }
      if (/^>\s?/.test(l)) { var q = []; while (i < L.length && /^>\s?/.test(L[i])) q.push(L[i++].replace(/^>\s?/, '')); z.append(ligne(h('blockquote', {}), q.join('\n'))); continue; }
      var p = [l]; i++; while (i < L.length && L[i].trim() && !/^\s*(```|#{1,6}\s|[-*•]\s|\d+[.)]\s|>|\|)/.test(L[i])) p.push(L[i++]); z.append(ligne(h('p', {}), p.join('\n'))); }
    return z;
  };

  // ---------- L'atelier ----------
  // Les images de la séance restent sur l'appareil, le temps de la visite
  var GALERIE = [];
  function charger(src) { return new Promise(function (oui, non) { var i = new Image(); i.onload = function () { oui(i); }; i.onerror = function () { non(new Error('Cette photo ne se lit pas. Choisissez une autre image.')); }; i.src = src; }); }
  function toile(l, H) { var c = document.createElement('canvas'); c.width = l; c.height = H; return c; }
  function reduire(img, max) { var e = Math.min(1, max / Math.max(img.width, img.height)), c = toile(Math.max(1, Math.round(img.width * e)), Math.max(1, Math.round(img.height * e))), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); return c; }
  // Sans « fetch » : la protection de la page interdit de relire une image collée dans son adresse
  function enBlob(src) { var m = /^data:([^;]+);base64,(.*)$/.exec(src), b = atob(m[2]), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Blob([u], {type: m[1]}); }
  var LIEN = function (c) { return c.toDataURL('image/jpeg', .92); };
  var FORMATS = [['carre', 'Carré', 'Boutique, Instagram'], ['portrait', 'Portrait', 'Affiche'], ['story', 'Story', 'Statut, réseaux'], ['paysage', 'Paysage', 'Facebook, site']];
  var IDEES = ['Une affiche de promotion pour des tissus wax, fond clair', 'Un panier de fruits frais sur une table en bois, lumière du matin', 'Une boutique moderne de téléphones, le soir', 'Un livreur à scooter dans une ville africaine, coucher de soleil'];
  var RETOUCHES = ['Mets un fond blanc propre', 'Enlève les objets derrière', 'Ajoute une belle lumière du jour', 'Mets le produit sur une table en bois', 'Rends l’image plus professionnelle', 'Change la couleur en bleu'];
  window.MakAtelier = function (o) {
    var h = o.h, ico = o.iconePro, onglet = ['modifier', 'video'].indexOf(o.ouvrir) >= 0 ? o.ouvrir : 'creer', quotas = null, occupe = false;
    var racine = h('div', {class: 'at'}), zone = h('div', {class: 'at-zone'}), barre = h('div', {class: 'at-onglets', role: 'group', 'aria-label': 'Que voulez-vous faire ?'});
    var reste = function (k) { return quotas && quotas[k] ? quotas[k].reste : null; };
    var direReste = function (k) { var n = reste(k); return h('p', {class: 'at-reste' + (n === 0 ? ' fini' : '')}, n == null ? 'Gratuit, avec une limite par jour.' : n === 0 ? 'Plus d’essai pour aujourd’hui. Revenez demain.' : n + (n > 1 ? ' essais gratuits restants aujourd’hui' : ' essai gratuit restant aujourd’hui')); };
    var lireQuotas = function () { return o.sb.rpc('ia_reste').then(function (r) { if (!r.error && r.data) { quotas = r.data; document.querySelectorAll('.at-reste').forEach(function (e) { if (e.dataset.k) e.replaceWith(marquer(e.dataset.k)); }); } }, function () { /* sans compteur, le serveur compte quand même */ }); };
    function marquer(k) { var e = direReste(k); e.dataset.k = k; return e; }
    function puces(liste, faire) { return h('div', {class: 'at-puces'}, liste.map(function (t) { return h('button', {type: 'button', onclick: function () { faire(t); }}, t); })); }
    function demander(corps, k) {
      return o.sb.auth.getSession().then(function (s) { var j = s.data.session && s.data.session.access_token || '';
        return fetch(o.moteur, {method: 'POST', headers: {Authorization: 'Bearer ' + j, 'Content-Type': 'application/json'}, body: JSON.stringify(corps)}); })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok || !d.resultat || !d.resultat.image) throw new Error(d.erreur || 'L’IA ne répond pas. Réessayez dans un instant.'); if (quotas && quotas[k] && d.reste != null) quotas[k].reste = d.reste; return 'data:image/jpeg;base64,' + d.resultat.image; }); })
        .finally(lireQuotas);
    }
    function attente(dire, texte) { var t0 = Date.now(), s = h('span', {class: 'meta'}, '0 s'); dire.replaceChildren(h('div', {class: 'at-attente', role: 'status'}, h('span', {class: 'at-rond', 'aria-hidden': 'true'}), h('span', {}, texte), s)); var t = setInterval(function () { s.textContent = Math.round((Date.now() - t0) / 1000) + ' s'; }, 1000); return function () { clearInterval(t); dire.replaceChildren(); }; }
    function partager(src) { var f = new File([enBlob(src)], 'makciss-image.jpg', {type: 'image/jpeg'}); if (!(navigator.canShare && navigator.canShare({files: [f]}))) return telecharger(src, 'makciss-image.jpg'); navigator.share({files: [f]}).catch(function () { /* partage fermé */ }); }
    function actes(src, sauf) { return h('div', {class: 'at-actes'},
      h('button', {type: 'button', class: 'bouton bouton-indigo', onclick: function () { telecharger(src(), 'makciss-image.jpg'); }}, ico('disquette'), 'Télécharger'),
      h('button', {type: 'button', class: 'bouton bouton-ligne', onclick: function () { partager(src()); }}, ico('partage'), 'Partager'),
      sauf === 'modifier' ? null : h('button', {type: 'button', class: 'bouton bouton-ligne', onclick: function () { modifier.partir(src()); }}, ico('stylo'), 'Modifier cette image'),
      h('button', {type: 'button', class: 'bouton bouton-ligne', onclick: function () { ajouterVideo(src()); aller('video'); }}, ico('film'), 'Mettre dans une vidéo')); }

    // 1. Créer
    var creer = (function () {
      var format = 'carre', dire = h('div', {'aria-live': 'polite'}), sortie = h('div', {class: 'at-sortie'}), z = h('div', {class: 'at-pile'});
      var t = h('textarea', {rows: 3, maxlength: 600, id: 'at-demande', placeholder: 'Exemple : une affiche pour vendre des sacs en cuir, fond clair, style élégant'});
      var formats = h('div', {class: 'at-formats', role: 'group', 'aria-label': 'Format'}, FORMATS.map(function (f) { return h('button', {type: 'button', 'aria-pressed': String(f[0] === format), onclick: function (e) { format = f[0]; formats.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === e.currentTarget)); }); }}, h('i', {class: 'f-' + f[0], 'aria-hidden': 'true'}), h('strong', {}, f[1]), h('small', {}, f[2])); }));
      var b = h('button', {type: 'submit', class: 'bouton bouton-indigo at-grand'}, ico('etincelle'), 'Créer mon image');
      function lancer(e) { if (e) e.preventDefault(); var d = t.value.trim(); if (occupe) return; if (d.length < 3) { t.focus(); return; } occupe = true; b.disabled = true; var finir = attente(dire, 'L’IA dessine votre image…');
        demander({action: 'image_libre', texte: d, format: format}, 'image_libre').then(function (src) { finir(); GALERIE.unshift(src); GALERIE.length = Math.min(GALERIE.length, 12); montrer(src, d); }, function (x) { finir(); dire.replaceChildren(o.alerte(o.erreurLisible(x))); }).finally(function () { occupe = false; b.disabled = false; }); }
      function montrer(src, d) { var im = h('img', {src: src, alt: d || 'Image créée par l’IA'}); sortie.replaceChildren(h('figure', {}, im, h('figcaption', {class: 'meta'}, 'Image créée par l’IA')), actes(function () { return im.src; }), h('button', {type: 'button', class: 'bouton bouton-ligne', onclick: function () { lancer(); }}, ico('actualiser'), 'Une autre version'), vieilles()); sortie.scrollIntoView({behavior: 'smooth', block: 'start'}); }
      function vieilles() { return GALERIE.length > 1 ? h('div', {class: 'at-bande'}, h('strong', {}, 'Vos images de cette visite'), h('div', {}, GALERIE.map(function (s) { return h('button', {type: 'button', 'aria-label': 'Voir cette image', onclick: function () { montrer(s); }}, h('img', {src: s, alt: ''})); }))) : null; }
      z.append(h('form', {class: 'at-pile', onsubmit: lancer}, h('label', {for: 'at-demande'}, 'Décrivez l’image que vous voulez'), t, puces(IDEES, function (x) { t.value = x; t.focus(); }), formats, b, marquer('image_libre')), dire, sortie);
      if (GALERIE.length) montrerDoux(); function montrerDoux() { var im = h('img', {src: GALERIE[0], alt: 'Image créée par l’IA'}); sortie.replaceChildren(h('figure', {}, im), actes(function () { return im.src; }), vieilles() || ''); }
      return z;
    })();

    // 2. Modifier : chaque demande fait une nouvelle version, et on peut toujours revenir en arrière
    var modifier = (function () {
      var versions = [], ici = -1, reglage = {lum: 100, con: 100, sat: 100}, z = h('div', {class: 'at-pile'}), dire = h('div', {'aria-live': 'polite'}), base = null;
      var choisir = function () { return h('label', {class: 'at-photo'}, h('input', {type: 'file', accept: 'image/*', class: 'fichier-cache', onchange: function (e) { var f = e.target.files[0]; if (!f) return; var u = URL.createObjectURL(f); charger(u).then(function (i) { partir(LIEN(reduire(i, 1600))); }, function (x) { dire.replaceChildren(o.alerte(x.message)); }).finally(function () { URL.revokeObjectURL(u); }); }}), ico('photo'), h('strong', {}, versions.length ? 'Choisir une autre photo' : 'Choisir ma photo'), versions.length ? null : h('small', {}, 'Dans votre galerie, ou avec l’appareil photo')); };
      function partir(src) { versions = [src]; ici = 0; reglage = {lum: 100, con: 100, sat: 100}; dire.replaceChildren(); if (onglet !== 'modifier') aller('modifier'); dessiner(); }
      function poser(src) { versions = versions.slice(0, ici + 1).concat([src]).slice(-15); ici = versions.length - 1; reglage = {lum: 100, con: 100, sat: 100}; dessiner(); }
      function surToile(faire) { return charger(versions[ici]).then(function (i) { poser(LIEN(faire(i))); }); }
      function tourner() { surToile(function (i) { var c = toile(i.height, i.width), x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(Math.PI / 2); x.drawImage(i, -i.width / 2, -i.height / 2); return c; }); }
      function couper(r) { surToile(function (i) { var l = Math.min(i.width, i.height * r), H = l / r, c = toile(Math.round(l), Math.round(H)); c.getContext('2d').drawImage(i, (i.width - l) / 2, (i.height - H) / 2, l, H, 0, 0, c.width, c.height); return c; }); }
      function ecrire(texte, couleur, place) { surToile(function (i) { var c = toile(i.width, i.height), x = c.getContext('2d'); x.drawImage(i, 0, 0); var t = Math.round(i.width / 12), mots = texte.split(/\s+/), L = [], l = ''; x.font = '800 ' + t + 'px "Bricolage Grotesque", system-ui, sans-serif';
        mots.forEach(function (m) { var s = l ? l + ' ' + m : m; if (l && x.measureText(s).width > i.width * .88) { L.push(l); l = m; } else l = s; }); L.push(l); var H = L.length * t * 1.15, y0 = place === 'haut' ? t * .7 : i.height - H - t * .5; x.fillStyle = couleur === '#FFFFFF' ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.82)'; x.fillRect(0, y0 - t * .35, i.width, H + t * .6); x.fillStyle = couleur; x.textAlign = 'center'; x.textBaseline = 'top'; L.forEach(function (s, n) { x.fillText(s, i.width / 2, y0 + n * t * 1.15); }); return c; }); }
      function filtre() { return 'brightness(' + reglage.lum + '%) contrast(' + reglage.con + '%) saturate(' + reglage.sat + '%)'; }
      // Les réglages de lumière : au pixel près, pareil sur tous les téléphones (Safari ne connaît pas le filtre de la toile)
      function figer() { if (reglage.lum === 100 && reglage.con === 100 && reglage.sat === 100) return Promise.resolve(); return charger(versions[ici]).then(function (i) { var c = toile(i.width, i.height), x = c.getContext('2d'); x.drawImage(i, 0, 0); var p = x.getImageData(0, 0, c.width, c.height), d = p.data, L = reglage.lum / 100, C = reglage.con / 100, S = reglage.sat / 100;
        for (var k = 0; k < d.length; k += 4) { var r = d[k] * L, g = d[k + 1] * L, b = d[k + 2] * L; r = (r - 127.5) * C + 127.5; g = (g - 127.5) * C + 127.5; b = (b - 127.5) * C + 127.5; var y = .213 * r + .715 * g + .072 * b; d[k] = y + (r - y) * S; d[k + 1] = y + (g - y) * S; d[k + 2] = y + (b - y) * S; }
        x.putImageData(p, 0, 0); poser(LIEN(c)); }); }
      function dessiner() {
        if (ici < 0) return z.replaceChildren(choisir(), h('p', {class: 'meta'}, 'Utilisez votre photo, ou une photo que vous avez le droit d’utiliser.'), dire);
        var im = h('img', {src: versions[ici], alt: 'Votre photo, version ' + (ici + 1), class: 'at-ma-photo'}), t = h('textarea', {rows: 2, maxlength: 600, id: 'at-change', placeholder: 'Exemple : mets un fond blanc propre'}), b = h('button', {type: 'submit', class: 'bouton bouton-indigo at-grand'}, ico('etincelle'), 'Modifier avec l’IA'); base = im;
        var regle = function (k, nom, min, max) { return h('label', {class: 'at-regle'}, h('span', {}, nom), h('input', {type: 'range', min: min, max: max, value: reglage[k], oninput: function (e) { reglage[k] = +e.target.value; im.style.filter = filtre(); }})); };
        var mot = h('input', {maxlength: 80, placeholder: 'Exemple : Promotion −20 %', 'aria-label': 'Texte à écrire sur l’image'}), couleur = '#FFFFFF', place = 'bas';
        var choix = function (liste, val, faire) { var d = h('div', {class: 'at-choix'}); d.append.apply(d, liste.map(function (c) { return h('button', {type: 'button', 'aria-pressed': String(c[0] === val), onclick: function (e) { faire(c[0]); d.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === e.currentTarget)); }); }}, c[1]); })); return d; };
        z.replaceChildren(h('figure', {}, im),
          versions.length > 1 ? h('div', {class: 'at-bande'}, h('strong', {}, 'Vos versions : touchez pour revenir'), h('div', {}, versions.map(function (s, n) { return h('button', {type: 'button', 'aria-pressed': String(n === ici), 'aria-label': n ? 'Version ' + (n + 1) : 'Photo de départ', onclick: function () { ici = n; reglage = {lum: 100, con: 100, sat: 100}; dessiner(); }}, h('img', {src: s, alt: ''})); }))) : '',
          h('form', {class: 'at-pile at-carte', onsubmit: function (e) { e.preventDefault(); var d = t.value.trim(); if (occupe) return; if (d.length < 3) { t.focus(); return; } occupe = true; b.disabled = true; var finir = attente(dire, 'L’IA modifie votre photo…');
            figer().then(function () { return charger(versions[ici]); }).then(function (i) { var petit = reduire(i, 512), e2 = 1024 / Math.max(i.width, i.height); return demander({action: 'image_modifiee', texte: d, image: petit.toDataURL('image/jpeg', .9), largeur: Math.round(i.width * e2), hauteur: Math.round(i.height * e2)}, 'image_modifiee'); })
              .then(function (src) { finir(); occupe = false; poser(src); z.scrollIntoView({behavior: 'smooth', block: 'start'}); }, function (x) { finir(); dire.replaceChildren(o.alerte(o.erreurLisible(x))); }).finally(function () { occupe = false; b.disabled = false; }); }},
            h('label', {for: 'at-change'}, 'Que faut-il changer ?'), t, puces(RETOUCHES, function (x) { t.value = x; t.focus(); }), b, marquer('image_modifiee'), h('p', {class: 'meta'}, 'L’IA peut changer des détails. Si le résultat ne va pas, revenez à une version et redemandez.')), dire,
          h('details', {class: 'at-carte'}, h('summary', {}, 'Retoucher moi-même, sans limite'), h('div', {class: 'at-pile'}, regle('lum', 'Lumière', 50, 160), regle('con', 'Contraste', 60, 160), regle('sat', 'Couleurs', 0, 200),
            h('div', {class: 'at-puces'}, [['Garder ces réglages', figer], ['Tourner', tourner], ['Couper en carré', function () { couper(1); }], ['Couper en story', function () { couper(9 / 16); }], ['Couper en paysage', function () { couper(16 / 9); }]].map(function (x) { return h('button', {type: 'button', onclick: x[1]}, x[0]); })),
            h('strong', {}, 'Écrire sur l’image'), mot, choix([['#FFFFFF', 'Texte blanc'], ['#1B2150', 'Texte foncé']], couleur, function (c) { couleur = c; }), choix([['bas', 'En bas'], ['haut', 'En haut']], place, function (c) { place = c; }), h('button', {type: 'button', class: 'bouton bouton-ligne', onclick: function () { if (mot.value.trim()) ecrire(mot.value.trim(), couleur, place); else mot.focus(); }}, ico('stylo'), 'Écrire'))),
          h('div', {class: 'at-avant'}, actes(function () { return versions[ici]; }, 'modifier')), choisir());
        // Télécharger ou partager prend toujours les réglages en cours
        z.querySelector('.at-avant').addEventListener('click', function (e) { if (reglage.lum === 100 && reglage.con === 100 && reglage.sat === 100) return; var n = [].indexOf.call(z.querySelectorAll('.at-avant button'), e.target.closest('button')); if (n < 0) return; e.stopPropagation(); e.preventDefault(); figer().then(function () { z.querySelectorAll('.at-avant button')[n].click(); }); }, true);
      }
      dessiner(); return {z: z, partir: partir};
    })();

    // 3. Vidéo : les photos choisies passent dans le studio de montage qui existe déjà (textes, musique, effets)
    var pourVideo = o.photosVideo || [], video = h('div', {class: 'at-pile'});
    function ajouterVideo(src) { if (pourVideo.length < 12) pourVideo.push(src); dessinerVideo(); }
    function dessinerVideo() {
      video.replaceChildren(h('p', {}, 'Choisissez vos images, de 1 à 12. Le studio en fait une vidéo avec du mouvement, du texte et de la musique. Vous pouvez la télécharger ou la publier sur MAKCISS TV.'),
        pourVideo.length ? h('div', {class: 'at-bande'}, h('strong', {}, pourVideo.length + (pourVideo.length > 1 ? ' images dans la vidéo' : ' image dans la vidéo')), h('div', {}, pourVideo.map(function (s, n) { return h('button', {type: 'button', 'aria-label': 'Enlever cette image', onclick: function () { pourVideo.splice(n, 1); dessinerVideo(); }}, h('img', {src: s, alt: ''}), h('b', {'aria-hidden': 'true'}, '×')); }))) : '',
        h('label', {class: 'at-photo'}, h('input', {type: 'file', accept: 'image/*', multiple: true, class: 'fichier-cache', onchange: function (e) { var F = [].slice.call(e.target.files, 0, 12 - pourVideo.length); Promise.all(F.map(function (f) { var u = URL.createObjectURL(f); return charger(u).then(function (i) { return LIEN(reduire(i, 1600)); }, function () { return null; }).finally(function () { URL.revokeObjectURL(u); }); })).then(function (l) { l.filter(Boolean).forEach(function (s) { pourVideo.push(s); }); dessinerVideo(); }); }}), ico('image'), h('strong', {}, pourVideo.length ? 'Ajouter des images' : 'Choisir mes images')),
        GALERIE.length ? h('div', {class: 'at-bande'}, h('strong', {}, 'Ajouter une image de l’IA'), h('div', {}, GALERIE.map(function (s) { return h('button', {type: 'button', 'aria-label': 'Ajouter cette image', onclick: function () { ajouterVideo(s); }}, h('img', {src: s, alt: ''})); }))) : '',
        h('button', {type: 'button', class: 'bouton bouton-indigo at-grand', disabled: !pourVideo.length || null, onclick: function () { o.monterVideo(pourVideo.map(function (s, n) { return new File([enBlob(s)], 'image-' + (n + 1) + '.jpg', {type: 'image/jpeg'}); })); }}, ico('film'), 'Monter ma vidéo'),
        h('p', {class: 'at-reste'}, 'Sans limite : la vidéo se fabrique dans votre téléphone.'), h('a', {href: '#tv/publier'}, 'J’ai déjà une vidéo : la publier'));
    }
    dessinerVideo();
    var P = {creer: function () { return creer; }, modifier: function () { return modifier.z; }, video: function () { return video; }}, B = [['creer', 'etincelle', 'Créer'], ['modifier', 'photo', 'Modifier'], ['video', 'film', 'Vidéo']];
    function aller(k) { onglet = k; zone.replaceChildren(P[k]()); barre.querySelectorAll('button').forEach(function (b, i) { b.setAttribute('aria-pressed', String(B[i][0] === k)); }); if (k === 'video') dessinerVideo(); window.scrollTo(0, 0); }
    barre.append.apply(barre, B.map(function (x) { return h('button', {type: 'button', onclick: function () { aller(x[0]); }}, ico(x[1]), x[2]); }));
    racine.append(barre, zone); aller(onglet); lireQuotas(); return racine;
  };
})();
