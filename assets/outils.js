// Boîte à outils MAKCISS : des outils courts, utiles plusieurs fois par jour. Même code sur le site public et dans l'application.
// window.MakOutils({sb, moi, ouvrir}) : « moi » absent = visiteur (le carnet et les alertes demandent un compte).
(function () {
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function ajoute(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  var D = {
    change: 'M4 8h13l-3-3M20 16H7l3 3', benefice: 'M4 19h16M6 16l4-5 4 3 5-8M15 6h4v4', recu: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', carnet: 'M5 3h13a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5zM9 3v18M12 8h4M12 12h4',
    opportunites: 'M12 3a6 6 0 0 0-6 6c0 6-2 7-2 7h16s-2-1-2-7a6 6 0 0 0-6-6M10 20a2 2 0 0 0 4 0', plus: 'M12 5v14M5 12h14', moins: 'M5 12h14', attente: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2',
    partage: 'M12 15V4M8 8l4-4 4 4M5 13v6h14v-6', bulle: 'M4 5h16v11H9l-5 4z', ok: 'M5 12l5 5 9-10', croix: 'M6 6l12 12M18 6 6 18', main: 'M7 12V6a1.5 1.5 0 0 1 3 0v5V4a1.5 1.5 0 0 1 3 0v7V5a1.5 1.5 0 0 1 3 0v8c0 5-2 8-6 8-3 0-4-2-6-5l-2-3c1-1 2-1 3 0z'
  };
  function ico(n, t) { var s = el('span', 'ou-ico'); s.innerHTML = '<svg viewBox="0 0 24 24" width="' + (t || 24) + '" height="' + (t || 24) + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + D[n] + '"/></svg>'; return s; }
  function langue() { return ({fr: 'fr-FR', es: 'es-ES', en: 'en-GB'})[(window.MakLangue && window.MakLangue.langue) || 'fr']; }
  function nombre(t) { var n = parseFloat(String(t || '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); return isNaN(n) ? 0 : n; }
  var SANS = {XOF: 1, XAF: 1, JPY: 1, KRW: 1};
  function argent(n, d) { return Number(n).toLocaleString(langue(), {maximumFractionDigits: SANS[d] ? 0 : 2, minimumFractionDigits: 0}) + ' ' + (d === 'XOF' || d === 'XAF' ? 'F CFA' : d === 'EUR' ? '€' : d); }
  function champ(lib, attrs) { var l = el('label', null, lib), i = el(attrs.lignes ? 'textarea' : 'input'); Object.keys(attrs).forEach(function (k) { if (k !== 'lignes') i.setAttribute(k, attrs[k]); }); l.appendChild(i); l.champ = i; return l; }
  function liste(lib, options, val) { var l = el('label', null, lib), s = el('select'); options.forEach(function (o) { var x = el('option', null, o[1]); x.value = o[0]; s.appendChild(x); }); s.value = val; l.appendChild(s); l.champ = s; return l; }
  function bouton(txt, i, cl) { var b = el('button', 'ou-bouton' + (cl ? ' ' + cl : '')); b.type = 'button'; if (i) b.appendChild(ico(i, 20)); b.appendChild(el('span', null, txt)); return b; }
  function garder(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('mk-ou-' + k)); localStorage.setItem('mk-ou-' + k, JSON.stringify(v)); } catch (e) { return null; } }
  function deviseDe(moi) { var p = String((moi && moi.pays) || '').toLowerCase(); return /mali|s[ée]n[ée]gal|ivoire|burkina|b[ée]nin|togo|niger$/.test(p) ? 'XOF' : 'EUR'; }
  var DEV = [['EUR', 'Euro €'], ['XOF', 'Franc CFA'], ['USD', 'Dollar $'], ['GBP', 'Livre £'], ['CNY', 'Yuan'], ['MAD', 'Dirham'], ['CHF', 'Franc suisse'], ['CAD', 'Dollar canadien']];

  // ----- 1. Convertir -----
  function convertir(z, o) {
    var pref = garder('change') || {de: 'EUR', vers: 'XOF'}, taux = null;
    var m = champ('Montant', {type: 'text', inputmode: 'decimal', value: '100', autocomplete: 'off'}), a = el('div', 'ou-change'), res = el('p', 'ou-grand', '…'), src = el('p', 'ou-note'), rapides = el('div', 'ou-rapides');
    res.setAttribute('aria-live', 'polite');
    var de = liste('De', DEV, pref.de), vers = liste('Vers', DEV, pref.vers), inv = bouton('Inverser', 'change');
    ajoute(a, de, inv, vers); [5, 10, 50, 100, 500, 1000, 10000].forEach(function (n) { var b = el('button', null, n.toLocaleString(langue())); b.type = 'button'; b.onclick = function () { m.champ.value = n; calc(); }; rapides.appendChild(b); });
    function calc() {
      if (!taux) return; var x = nombre(m.champ.value), t = taux.taux, d = de.champ.value, v = vers.champ.value;
      if (!t[d] || !t[v]) { res.textContent = 'Taux indisponible pour cette monnaie'; return; }
      res.textContent = argent(x, d) + ' = ' + argent(x / t[d] * t[v], v); garder('change', {de: d, vers: v});
    }
    m.champ.oninput = calc; de.champ.onchange = calc; vers.champ.onchange = calc; inv.onclick = function () { var x = de.champ.value; de.champ.value = vers.champ.value; vers.champ.value = x; calc(); };
    ajoute(z, res, m, rapides, a, src);
    fetch('data/devises.json', {cache: 'no-cache'}).then(function (r) { return r.json(); }).then(function (d) { taux = d; [de, vers].forEach(function (s) { [].slice.call(s.champ.options).forEach(function (op) { if (!d.taux[op.value]) op.remove(); }); }); src.textContent = 'Taux de la Banque centrale européenne du ' + d.date_bce + '. Votre banque peut ajouter des frais.'; calc(); }).catch(function () { res.textContent = 'Les taux ne se chargent pas. Vérifiez la connexion.'; });
  }

  // ----- 2. Mon bénéfice -----
  function benefice(z, o) {
    var d = liste('Monnaie', DEV, garder('dev') || deviseDe(o.moi)), g = el('div', 'ou-deux'), res = el('p', 'ou-grand'), det = el('div', 'ou-chiffres');
    var c = {q: champ('Quantité', {type: 'text', inputmode: 'decimal', value: '1'}), a: champ('Prix d’achat (1 pièce)', {type: 'text', inputmode: 'decimal', placeholder: '0'}), f: champ('Transport et frais (total)', {type: 'text', inputmode: 'decimal', placeholder: '0'}), v: champ('Prix de vente (1 pièce)', {type: 'text', inputmode: 'decimal', placeholder: '0'}), k: champ('Commission (%)', {type: 'text', inputmode: 'decimal', placeholder: '0'})};
    ajoute(g, c.a, c.v, c.q, c.f, c.k, d); res.setAttribute('aria-live', 'polite');
    function calc() {
      var q = Math.max(nombre(c.q.champ.value), 0) || 1, a = nombre(c.a.champ.value), f = nombre(c.f.champ.value), v = nombre(c.v.champ.value), k = Math.min(nombre(c.k.champ.value), 99) / 100, dv = d.champ.value; garder('dev', dv);
      det.textContent = ''; res.className = 'ou-grand';
      if (!a && !v) { res.textContent = 'Écrivez vos prix'; return; }
      var cout = a + f / q, gain = v * (1 - k) - cout, mini = cout / (1 - k);
      if (!v) res.textContent = 'Vendez à plus de ' + argent(mini, dv);
      else { res.textContent = (gain >= 0 ? 'Vous gagnez ' : 'Vous perdez ') + argent(Math.abs(gain * q), dv); res.classList.add(gain >= 0 ? 'ou-plus' : 'ou-moins'); }
      [['Par pièce', argent(gain, dv)], ['Coût réel d’une pièce', argent(cout, dv)], ['Prix minimum pour ne pas perdre', argent(mini, dv)], v ? ['Marge', Math.round(gain / v * 100) + ' %'] : null].forEach(function (x) { if (!x || (!v && x[0] === 'Par pièce')) return; ajoute(det, ajoute(el('div'), el('span', null, x[0]), el('strong', null, x[1]))); });
    }
    Object.keys(c).forEach(function (x) { c[x].champ.oninput = calc; }); d.champ.onchange = calc; ajoute(z, res, det, g); calc();
  }

  // ----- 3. Reçu à envoyer -----
  function recu(z, o) {
    var moi = o.moi || {}, f = el('form', 'ou-form'), g = el('div', 'ou-deux');
    var v = champ('Vendeur (vous)', {required: '', maxlength: 60, value: moi.entreprise || moi.nom || garder('nom') || ''}), c = champ('Client', {required: '', maxlength: 60}), p = champ('Pour quoi ?', {required: '', maxlength: 90, placeholder: '2 sacs de riz'}), m = champ('Montant total', {required: '', type: 'text', inputmode: 'decimal'}), r = champ('Déjà payé', {type: 'text', inputmode: 'decimal', placeholder: 'tout'}), d = liste('Monnaie', DEV, garder('dev') || deviseDe(moi));
    var b = bouton('Créer le reçu', 'recu', 'ou-plein'), vue = el('div'); b.type = 'submit'; ajoute(g, c, p, m, r, d, v); ajoute(f, g, b);
    f.onsubmit = function (e) {
      e.preventDefault(); var tot = nombre(m.champ.value), paye = r.champ.value.trim() ? nombre(r.champ.value) : tot, dv = d.champ.value, reste = Math.max(tot - paye, 0); if (!tot) { m.champ.focus(); return; }
      if (paye <= 0) { vue.textContent = ''; vue.appendChild(el('p', 'ou-erreur', 'Pas de reçu sans paiement. Notez cette somme dans « On me doit ».')); return; }
      garder('nom', v.champ.value); var jour = new Date(), num = 'R-' + jour.toISOString().slice(2, 10).replace(/-/g, '') + '-' + String(jour.getTime()).slice(-4);
      var k = el('canvas', 'ou-recu'); k.width = 1080; k.height = 1240; var x = k.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1080, 1240); x.fillStyle = '#0E1638'; x.fillRect(0, 0, 1080, 210);
      function t(s, X, Y, taille, gras, coul, al) { x.fillStyle = coul || '#1B2150'; x.textAlign = al || 'left'; var T = taille; do { x.font = (gras ? '700 ' : '400 ') + T + 'px "Atkinson Hyperlegible", Arial, sans-serif'; T -= 2; } while (x.measureText(s).width > (al === 'right' ? 560 : 920) && T > 20); x.fillText(s, X, Y); }
      t('REÇU', 80, 135, 76, 1, '#fff'); t(num, 1000, 100, 34, 0, '#C9CEE8', 'right'); t(jour.toLocaleDateString(langue()), 1000, 148, 34, 0, '#C9CEE8', 'right');
      t(v.champ.value, 80, 300, 50, 1); [['Client', c.champ.value], ['Pour', p.champ.value], ['Total', argent(tot, dv)], ['Payé', argent(paye, dv)]].forEach(function (l, i) { var Y = 420 + i * 105; t(l[0], 80, Y, 38, 0, '#6B7194'); t(l[1], 1000, Y, 42, 1, null, 'right'); x.fillStyle = '#E3E6EF'; x.fillRect(80, Y + 34, 920, 2); });
      x.fillStyle = '#EEF0F6'; x.fillRect(80, 860, 920, 170); t(reste ? 'Reste à payer' : 'Payé en totalité', 120, 962, 44, 1); if (reste) t(argent(reste, dv), 960, 966, 58, 1, null, 'right');
      t('Reçu simple. Il ne remplace pas une facture légale.', 80, 1110, 28, 0, '#6B7194'); t('Fait avec makcisscapital.com', 80, 1160, 28, 0, '#6B7194');
      vue.textContent = ''; k.setAttribute('role', 'img'); k.setAttribute('aria-label', 'Reçu de ' + argent(tot, dv) + ' pour ' + c.champ.value); var env = bouton('Envoyer', 'partage', 'ou-plein');
      env.onclick = function () { k.toBlob(function (bl) { var fi = new File([bl], num + '.png', {type: 'image/png'}); if (navigator.canShare && navigator.canShare({files: [fi]})) navigator.share({files: [fi], title: 'Reçu ' + num}).catch(function () {}); else { var a = el('a'); a.href = URL.createObjectURL(bl); a.download = num + '.png'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); } }, 'image/png'); };
      var noter = null;
      if (o.moi) { noter = bouton('Noter dans mon carnet', 'carnet'); noter.onclick = function () { noter.disabled = true; var L = []; if (paye > 0) L.push({genre: 'vente', montant: Math.min(paye, tot), devise: dv, libelle: (p.champ.value + ' · ' + c.champ.value).slice(0, 120)}); if (reste > 0) L.push({genre: 'credit', montant: reste, devise: dv, libelle: c.champ.value});
        o.sb.from('carnet').insert(L).then(function (q) { if (q.error) { noter.disabled = false; noter.lastChild.textContent = 'Non noté. Réessayer'; return; } noter.lastChild.textContent = reste > 0 ? 'Noté, avec ce qu’on vous doit' : 'Noté dans le carnet'; }); }; }
      ajoute(vue, k, ajoute(el('div', 'ou-actes'), env, noter)); vue.scrollIntoView({behavior: 'smooth', block: 'start'});
    };
    ajoute(z, f, vue);
  }

  function inviter(z, texte) { var a = el('a', 'ou-bouton ou-plein', 'Créer mon compte gratuit'); a.href = 'app.html#inscription'; ajoute(z, ajoute(el('div', 'ou-invite'), el('p', null, texte), a)); }

  // Démonstration : le vrai carnet, avec des lignes d'exemple gardées seulement dans cette page (rien n'est envoyé ni enregistré)
  function carnetEssai() {
    var es = langue() === 'es-ES', J = function (n) { return new Date(Date.now() - n * 864e5).toISOString(); }, n = 0, id = function () { return 'demo-' + (++n); };
    var L = [{id: id(), genre: 'credit', montant: 45, verse: 15, devise: 'EUR', libelle: 'Carmen', telephone: null, cree_le: J(12), echeance: J(2).slice(0, 10), jeton: null, reponse: 'juste'}, {id: id(), genre: 'credit', montant: 20, verse: 0, devise: 'EUR', libelle: 'Antonio', telephone: null, cree_le: J(1), echeance: null, jeton: null},
      {id: id(), genre: 'vente', montant: 86.5, verse: 0, devise: 'EUR', libelle: es ? 'Ventas de la mañana' : 'Ventes du matin', cree_le: J(0)}, {id: id(), genre: 'depense', montant: 32, verse: 0, devise: 'EUR', libelle: es ? 'Compra de pan y leche' : 'Achat de pain et de lait', cree_le: J(0)}, {id: id(), genre: 'vente', montant: 140, verse: 0, devise: 'EUR', libelle: es ? 'Ventas de ayer' : 'Ventes d’hier', cree_le: J(1)}];
    var ok = function (d) { return Promise.resolve({data: d, error: null}); }, trouve = function (i) { return L.filter(function (x) { return x.id === i; })[0]; };
    return {from: function () { return {
      select: function () { return {order: function () { return {limit: function () { return ok(L.slice().sort(function (a, b) { return a.cree_le < b.cree_le ? 1 : -1; })); }}; }}; },
      insert: function (x) { [].concat(x).forEach(function (y) { var z = {id: id(), verse: 0, cree_le: new Date().toISOString(), jeton: null}; Object.keys(y).forEach(function (k) { z[k] = y[k]; }); L.push(z); }); return ok(null); },
      update: function (v) { return {eq: function (c, i) { var x = trouve(i); if (x) Object.keys(v).forEach(function (k) { x[k] = v[k]; }); return ok(null); }}; }, delete: function () { return {eq: function (c, i) { L = L.filter(function (x) { return x.id !== i; }); return ok(null); }}; }}; },
      rpc: function (f, a) { var x = trouve(a.p_id); if (f === 'carnet_partager') { x.jeton = 'demo'; return ok('demo'); } var r = +x.montant - x.verse; if (a.p_montant > r) return Promise.resolve({error: {message: 'Écrivez un montant entre 1 et ce qui reste'}});
        if (a.p_montant === r) x.regle_le = new Date().toISOString(); else { x.verse += a.p_montant; L.push({id: id(), genre: 'vente', montant: a.p_montant, verse: 0, devise: x.devise, libelle: (es ? 'Entrega de ' : 'Versement de ') + x.libelle, cree_le: new Date().toISOString()}); } return ok(0); }};
  }

  // ----- 4. Mon carnet -----
  function carnet(z, o) {
    if (!o.moi) { var ex = el('div', 'ou-demo'), cr = el('a', 'ou-bouton ou-plein', 'Créer mon carnet gratuit'); cr.href = 'app.html#inscription-commerce'; ajoute(ex, el('p', null, 'Exemple : touchez tout, rien n’est enregistré.'), cr); z.appendChild(ex); o = {sb: carnetEssai(), moi: {pays: 'Espagne'}, essai: true}; }
    var dv = o.essai ? 'EUR' : garder('dev') || deviseDe(o.moi), genre = 'vente', tout = [], tete = el('div', 'ou-chiffres'), f = el('form', 'ou-form'), choix = el('div', 'ou-genres'), msg = el('p', 'ou-erreur'), l = el('div', 'ou-lignes');
    var G = {vente: ['plus', 'Vente'], depense: ['moins', 'Dépense'], credit: ['attente', 'On me doit'], dette: ['moins', 'Je dois']};
    var m = champ('Montant', {type: 'text', inputmode: 'decimal', required: ''}), n = champ('Quoi ?', {maxlength: 120}), tel = champ('Son téléphone (facultatif)', {type: 'tel', maxlength: 30}), ech = champ('À payer avant le (facultatif)', {type: 'date'}), d = liste('Monnaie', DEV, dv), b = bouton('Noter', 'ok', 'ou-plein'); b.type = 'submit';
    Object.keys(G).forEach(function (k) { var x = bouton(G[k][1], G[k][0]); x.onclick = function () { genre = k; maj(); }; x.dataset.k = k; choix.appendChild(x); });
    function maj() { [].forEach.call(choix.children, function (x) { x.setAttribute('aria-pressed', String(x.dataset.k === genre)); }); n.firstChild.nodeValue = genre === 'credit' ? 'Qui vous doit ?' : genre === 'dette' ? 'À qui devez-vous ?' : 'Quoi ?'; n.champ.required = genre === 'credit' || genre === 'dette'; tel.hidden = ech.hidden = !n.champ.required; }
    // Le client lit dans sa langue : espagnol pour un numéro d'Espagne ou si l'application est en espagnol
    function enEs(x) { return /^(\+|00)?34/.test((x.telephone || '').replace(/[^\d+]/g, '')) || langue() === 'es-ES'; }
    function lienD(x, j) { return location.origin + '/dette.html' + (enEs(x) ? '?l=es' : '') + '#' + j; }
    function charger() { o.sb.from('carnet').select('*').order('cree_le', {ascending: false}).limit(500).then(function (r) { if (r.error) { msg.textContent = ''; msg.append(el('span', null, 'Le carnet ne s’ouvre pas :'), ' ', el('span', null, r.error.message)); return; } tout = r.data || []; dessiner(); }); }
    function dessiner() {
      var jour = new Date().toDateString(), mois = new Date().toISOString().slice(0, 7), s = {j: 0, mo: 0, c: 0, d: 0}; tete.textContent = ''; l.textContent = '';
      tout.forEach(function (x) { if (x.devise !== dv) return; var v = +x.montant - (+x.verse || 0), dt = new Date(x.cree_le), sg = x.genre === 'vente' ? v : x.genre === 'depense' ? -v : x.regle_le ? (x.genre === 'dette' ? -v : v) : 0; if (x.genre === 'credit' || x.genre === 'dette') { if (!x.regle_le) s[x.genre === 'dette' ? 'd' : 'c'] += v; else dt = new Date(x.regle_le); } if (dt.toDateString() === jour) s.j += sg; if (dt.toISOString().slice(0, 7) === mois) s.mo += sg; });
      [['Aujourd’hui', s.j], ['Ce mois', s.mo], ['On me doit', s.c]].concat(s.d ? [['Je dois', s.d]] : []).forEach(function (x) { ajoute(tete, ajoute(el('div'), el('span', null, x[0]), el('strong', null, argent(x[1], dv)))); });
      if (!tout.length) l.appendChild(el('p', 'ou-note', 'Votre carnet est vide. Notez votre première vente.'));
      tout.slice().sort(function (a, b) { return (b.genre === 'credit' && !b.regle_le) - (a.genre === 'credit' && !a.regle_le); }).slice(0, 80).forEach(function (x) {
        var due = (x.genre === 'credit' || x.genre === 'dette') && !x.regle_le, r = el('div', 'ou-ligne' + (due ? ' due' : '')), t = el('div'), act = el('div', 'ou-actes');
        ajoute(t, el('strong', null, x.libelle || G[x.genre][1]), ajoute(el('small'), el('span', null, G[x.genre][1]), el('span', null, ' · ' + new Date(x.cree_le).toLocaleDateString(langue())), x.regle_le ? el('span', null, ' ✓') : null)); var rest = +x.montant - (+x.verse || 0), tard = due && x.echeance && new Date(x.echeance + 'T23:59:59') < new Date();
        if (due) [+x.verse ? ['Déjà versé :', argent(x.verse, x.devise)] : null, x.echeance ? [tard ? 'En retard depuis le' : 'À payer avant le', new Date(x.echeance + 'T12:00:00').toLocaleDateString(langue())] : null, x.reponse ? {juste: 'Le client confirme la dette', paye: 'Le client dit avoir payé : vérifiez', erreur: 'Le client signale une erreur'}[x.reponse] : x.vu_le ? 'Le client a ouvert le suivi' : null].forEach(function (y) { if (y) t.appendChild(typeof y === 'string' ? el('small', null, y) : ajoute(el('small'), el('span', null, y[0]), el('span', null, ' ' + y[1]))); });
        ajoute(r, ico(G[x.genre][0], 20), t, el('strong', 'ou-montant', (x.genre === 'depense' ? '− ' : '') + argent(due ? rest : x.montant, x.devise)), act);
        if (due) { var ok = bouton('Payé', 'ok'); ok.onclick = function () { ok.disabled = true; o.sb.from('carnet').update({regle_le: new Date().toISOString()}).eq('id', x.id).then(charger); }; act.appendChild(ok);
          var part = bouton('Une partie', 'plus'); part.onclick = function () { var q = prompt(langue() === 'es-ES' ? '¿Cuánto has recibido?' : langue() === 'en-GB' ? 'How much did you receive?' : x.genre === 'dette' ? 'Combien avez-vous payé ?' : 'Combien avez-vous reçu ?'); if (q === null) return; var mt = nombre(q); if (!(mt > 0)) return; o.sb.rpc('carnet_verser', {p_id: x.id, p_montant: mt}).then(function (r3) { msg.textContent = r3.error ? r3.error.message : ''; charger(); }); }; act.appendChild(part);
          var envoi = function (jt) { if (o.essai) { var a3 = el('a', 'ou-bouton'); a3.href = 'dette.html?l=' + langue().slice(0, 2) + '#demo'; a3.target = '_blank'; a3.rel = 'noopener'; return ajoute(a3, ico('partage', 20), el('span', null, 'Voir ce que voit le client')); } var a2 = el('a', 'ou-bouton'), num = (x.telephone || '').replace(/\D/g, ''); a2.href = 'https://wa.me/' + num + '?text=' + encodeURIComponent(enEs(x) ? 'Hola ' + (x.libelle || '') + ', aquí tiene el seguimiento de su cuenta conmigo. Quedan ' + argent(rest, x.devise) + ': ' + lienD(x, jt) : 'Bonjour ' + (x.libelle || '') + ', voici le suivi de votre compte chez moi. Il reste ' + argent(rest, x.devise) + ' : ' + lienD(x, jt)); a2.target = '_blank'; a2.rel = 'noopener'; return ajoute(a2, ico('partage', 20), el('span', null, 'Envoyer le suivi')); };
          if (x.genre === 'dette') {} else if (x.jeton) act.appendChild(envoi(x.jeton)); else { var sv = bouton('Créer le suivi', 'partage'); sv.onclick = function () { sv.disabled = true; o.sb.rpc('carnet_partager', {p_id: x.id}).then(function (r4) { if (r4.error) { sv.disabled = false; msg.textContent = r4.error.message; msg.scrollIntoView({block: 'center'}); return; } x.jeton = r4.data; sv.replaceWith(envoi(r4.data)); }); }; act.appendChild(sv); }
          if (x.telephone && x.genre === 'credit') { var w = el('a', 'ou-bouton'); w.href = 'https://wa.me/' + (window.MK_TEL ? window.MK_TEL(x.telephone) : x.telephone).replace(/\D/g, '') + '?text=' + encodeURIComponent(enEs(x) ? 'Hola ' + x.libelle + ', un pequeño recordatorio: quedan ' + argent(rest, x.devise) + ' por pagar.' + (x.jeton ? ' Detalle: ' + lienD(x, x.jeton) : '') + ' ¡Gracias!' : 'Bonjour ' + x.libelle + ', petit rappel : il reste ' + argent(rest, x.devise) + ' à régler.' + (x.jeton ? ' Détail : ' + lienD(x, x.jeton) : '') + ' Merci !'); w.target = '_blank'; w.rel = 'noopener'; ajoute(w, ico('bulle', 20), el('span', null, 'Rappeler')); act.appendChild(w); } }
        var s2 = bouton('', 'croix', 'ou-petit'); s2.setAttribute('aria-label', 'Effacer cette ligne'); s2.onclick = function () { if (confirm('Effacer cette ligne du carnet ?')) o.sb.from('carnet').delete().eq('id', x.id).then(charger); }; act.appendChild(s2); l.appendChild(r);
      });
    }
    d.champ.onchange = function () { dv = d.champ.value; garder('dev', dv); dessiner(); };
    f.onsubmit = function (e) { e.preventDefault(); var v = nombre(m.champ.value); msg.textContent = ''; if (v <= 0) { m.champ.focus(); return; } b.disabled = true;
      o.sb.from('carnet').insert({genre: genre, montant: v, devise: dv, libelle: n.champ.value.trim(), telephone: n.champ.required ? tel.champ.value.trim() || null : null, echeance: n.champ.required ? ech.champ.value || null : null}).then(function (r) { b.disabled = false; if (r.error) { msg.textContent = ''; msg.append(el('span', null, 'Non enregistré :'), ' ', el('span', null, r.error.message)); return; } m.champ.value = n.champ.value = tel.champ.value = ech.champ.value = ''; charger(); }); };
    ajoute(f, choix, ajoute(el('div', 'ou-deux'), m, n, tel, ech, d), msg, b); ajoute(z, tete, f, l); maj(); dessiner(); charger();
  }

  // ----- 5. Mes opportunités -----
  function nomPays(c) { var A = {AUT: 'AT', BEL: 'BE', BGR: 'BG', CAN: 'CA', CHE: 'CH', CYP: 'CY', CZE: 'CZ', DEU: 'DE', DNK: 'DK', ESP: 'ES', EST: 'EE', FIN: 'FI', FRA: 'FR', GHA: 'GH', GRC: 'GR', HRV: 'HR', HUN: 'HU', IRL: 'IE', ISL: 'IS', ITA: 'IT', LTU: 'LT', LUX: 'LU', LVA: 'LV', MLT: 'MT', NLD: 'NL', NOR: 'NO', POL: 'PL', PRT: 'PT', ROU: 'RO', SVK: 'SK', SVN: 'SI', SWE: 'SE', TUR: 'TR', UKR: 'UA', GBR: 'GB', MKD: 'MK', ALB: 'AL', MDA: 'MD', JOR: 'JO'}; try { return A[c] ? new Intl.DisplayNames([langue()], {type: 'region'}).of(A[c]) : c; } catch (e) { return c; } }
  function opportunites(z, o) {
    var f = el('form', 'ou-form'), m = champ('Que vendez-vous ?', {type: 'search', maxlength: 60, placeholder: 'pneus, meubles, ordinateurs…'}), b = bouton(o.moi ? 'Suivre ce produit' : 'Voir les acheteurs', 'opportunites', 'ou-plein'), msg = el('p', 'ou-erreur'), l = el('div'); b.type = 'submit'; msg.setAttribute('role', 'status'); ajoute(f, m, b, msg); ajoute(z, f, l);
    if (!o.moi) {
      f.onsubmit = function (e) { e.preventDefault(); if (m.champ.value.trim().length < 3) return; o.sb.rpc('combien_acheteurs', {p_texte: m.champ.value.trim()}).then(function (r) { l.textContent = ''; if (r.error) { msg.textContent = 'Recherche impossible. Réessayez.'; return; } ajoute(l, el('p', 'ou-grand', r.data.nb + (r.data.nb > 1 ? ' achats ouverts' : ' achat ouvert')), el('p', 'ou-note', (r.data.pays || []).map(nomPays).join(' · '))); inviter(l, 'Avec un compte gratuit, vous êtes prévenu à chaque nouvel achat.'); }); }; return;
    }
    function charger() { o.sb.rpc('mes_opportunites').then(function (r) { l.textContent = ''; if (r.error || !r.data) { msg.textContent = r.error ? r.error.message : 'Recherche impossible. Réessayez.'; return; } var a = r.data.alertes || [];
      l.appendChild(el('p', 'ou-note', a.length + ' / ' + r.data.limite + ' produits suivis. L’agent regarde les nouveaux achats toutes les 30 minutes et vous prévient.'));
      a.forEach(function (x) { var c = el('details', 'ou-alerte'), s = el('summary'), st = bouton('Ne plus suivre', 'croix'); c.open = a.length === 1; ajoute(s, el('strong', null, x.mot), el('span', null, x.achats.length + (x.achats.length > 1 ? ' achats ouverts' : ' achat ouvert'))); c.appendChild(s);
        x.achats.forEach(function (h) { var r2 = el('article', 'ou-achat'), t = el('a', null, h.titre), act = el('div', 'ou-actes'); t.href = /^https?:/.test(h.lien || '') ? h.lien : '#'; t.target = '_blank'; t.rel = 'noopener'; var fin = h.fin ? Math.ceil((new Date(h.fin) - Date.now()) / 864e5) : null;
          ajoute(r2, t, el('small', null, [h.pays ? nomPays(h.pays) : null, fin != null ? 'encore ' + fin + ' jours' : null].filter(Boolean).join(' · ')), act);
          var ai = bouton(h.aide ? 'Aide demandée' : 'Aidez-moi à répondre', h.aide ? 'ok' : 'main'); ai.disabled = h.aide; ai.onclick = function () { if (!confirm('MAKCISS regarde cet achat avec vous. Aucun frais maintenant. Si vous continuez, un accord écrit fixe la commission avant tout. Demander l’aide ?')) return; ai.disabled = true; o.sb.rpc('demander_aide', {p_radar: h.id}).then(function (q) { if (q.error) { ai.disabled = false; msg.textContent = q.error.message; } else ai.lastChild.textContent = 'Aide demandée'; }); }; act.appendChild(ai); c.appendChild(r2); });
        if (!x.achats.length) c.appendChild(el('p', 'ou-note', 'Rien aujourd’hui. Vous serez prévenu.')); st.onclick = function () { o.sb.rpc('arreter_opportunite', {p_id: x.id}).then(charger); }; c.appendChild(st); l.appendChild(c); });
      if (a.length) l.appendChild(el('p', 'ou-note', 'Ce sont surtout des achats publics : l’acheteur demande un dossier et choisit librement. La vente n’est pas garantie.')); }); }
    f.onsubmit = function (e) { e.preventDefault(); msg.textContent = ''; b.disabled = true; o.sb.rpc('suivre_opportunite', {p_mot: m.champ.value}).then(function (r) { b.disabled = false; if (r.error) { msg.textContent = r.error.message; return; } m.champ.value = ''; charger(); }); };
    charger();
  }

  var OUTILS = [['convertir', 'change', 'Convertir', 'Euro, franc CFA, dollar…', convertir], ['benefice', 'benefice', 'Mon bénéfice', 'Combien je gagne ?', benefice], ['recu', 'recu', 'Faire un reçu', 'Image à envoyer au client', recu], ['carnet', 'carnet', 'Mon carnet', 'Ventes, dépenses, dettes', carnet], ['opportunites', 'opportunites', 'Opportunités', 'Qui achète ce que je vends ?', opportunites]];
  var STYLE = '.ou{display:grid;gap:1.2rem}.ou [hidden]{display:none!important}.ou-tuiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(9.5rem,1fr));gap:.7rem}.ou-tuile{display:grid;justify-items:start;gap:.3rem;padding:1rem;border:1px solid #E3E6EF;border-radius:1.1rem;background:#fff;color:var(--marque);font:inherit;text-align:left;cursor:pointer}.ou-tuile small{color:#5B6186}.ou-tuile[aria-pressed=true]{background:var(--marque);color:#fff;border-color:var(--marque)}.ou-tuile[aria-pressed=true] small{color:#C9CEE8}.ou-ico{display:inline-grid;flex:none}'
    + '.ou-zone{background:#fff;border:1px solid #E3E6EF;border-radius:1.2rem;padding:1.3rem;display:grid;gap:1rem;max-width:46rem;width:100%;box-sizing:border-box}.ou-zone>*{min-width:0}.ou-zone h2{margin:0;color:var(--marque)}.ou label{display:grid;gap:.3rem;font-weight:700;font-size:.92rem;color:var(--marque)}.ou input,.ou select{font:inherit;font-weight:400;padding:.75rem .85rem;border:1.5px solid #C9CEDD;border-radius:.8rem;background:#fff;color:var(--marque);width:100%;box-sizing:border-box;min-width:0}'
    + '.ou-grand{margin:0;font-size:clamp(1.5rem,6vw,2.3rem);font-weight:800;line-height:1.15;color:var(--marque);overflow-wrap:anywhere}.ou-moins{color:#9A1F2B}.ou-note{margin:0;color:#5B6186;font-size:.9rem}.ou-erreur{margin:0;color:#9A1F2B;font-weight:700}.ou-erreur:empty{display:none}.ou-form{display:grid;gap:1rem}.ou-deux{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,11rem),1fr));gap:.8rem;align-items:end}.ou-change{display:grid;grid-template-columns:1fr;gap:.7rem}@media(min-width:34rem){.ou-change{grid-template-columns:1fr auto 1fr;align-items:end}}'
    + '.ou-rapides{display:flex;flex-wrap:wrap;gap:.5rem}.ou-rapides button,.ou-bouton{font:inherit;font-weight:700;min-height:2.8rem;padding:.5rem 1rem;border-radius:2rem;border:1.5px solid #C9CEDD;background:#fff;color:var(--marque);cursor:pointer}.ou-bouton{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;text-decoration:none;box-sizing:border-box}.ou-bouton:disabled{opacity:.6}.ou-plein,.ou-genres [aria-pressed=true]{background:var(--marque);color:#fff;border-color:var(--marque)}.ou-petit{min-width:2.8rem;padding:.4rem}.ou-petit span:last-child{display:none}.ou-petit .ou-ico{display:inline-grid!important}'
    + '.ou-demo{display:flex;flex-wrap:wrap;gap:.7rem;align-items:center;justify-content:space-between;background:#EEF0F6;border-radius:.9rem;padding:.8rem 1rem}.ou-demo p{margin:0;font-weight:700;color:var(--marque)}.ou-chiffres{display:grid;grid-template-columns:repeat(auto-fit,minmax(8.5rem,1fr));gap:.6rem}.ou-chiffres div{display:grid;gap:.2rem;background:#F4F5F9;border-radius:.9rem;padding:.8rem}.ou-chiffres span{font-size:.85rem;color:#5B6186}.ou-chiffres strong{font-size:1.15rem;color:var(--marque);overflow-wrap:anywhere}.ou-genres{display:flex;flex-wrap:wrap;gap:.5rem}.ou-lignes{display:grid;gap:.5rem}.ou-ligne{display:grid;grid-template-columns:auto 1fr auto;gap:.7rem;align-items:center;border:1px solid #E3E6EF;border-radius:.9rem;padding:.7rem .8rem;color:var(--marque)}.ou-ligne>div:first-of-type{display:grid;min-width:0;overflow-wrap:anywhere}.ou-ligne small,.ou-achat small{color:#5B6186}.ou-ligne.due{border-color:var(--marque)}.ou-actes{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:.5rem;justify-content:flex-end}'
    + '.ou-recu{width:100%;max-width:26rem;height:auto;border:1px solid #E3E6EF;border-radius:.8rem;display:block;margin:0 auto 1rem}.ou-invite{display:grid;gap:.8rem;justify-items:start}.ou-invite p{margin:0;color:var(--marque)}.ou-alerte{border:1px solid #E3E6EF;border-radius:.9rem;padding:.9rem;margin-top:.7rem}.ou-alerte summary{display:flex;justify-content:space-between;gap:1rem;cursor:pointer;color:var(--marque)}.ou-achat{display:grid;gap:.3rem;padding:.8rem 0;border-bottom:1px solid #E3E6EF}.ou-achat a{color:var(--marque);font-weight:700;overflow-wrap:anywhere}.ou-achat .ou-actes{justify-content:flex-start}.ou-alerte>.ou-bouton{margin-top:.8rem}.ou button:focus-visible,.ou a:focus-visible,.ou input:focus-visible,.ou select:focus-visible{outline:3px solid #6C7BFF;outline-offset:2px}';
  window.MakOutils = function (o) {
    if (!document.getElementById('ou-style')) { var s = el('style'); s.id = 'ou-style'; s.textContent = STYLE; document.head.appendChild(s); }
    var r = el('div', 'ou'), t = el('div', 'ou-tuiles'), z = el('section', 'ou-zone');
    function ouvrir(cle, bouge) { var x = OUTILS.filter(function (y) { return y[0] === cle; })[0] || OUTILS[0]; [].forEach.call(t.children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.k === x[0])); }); z.textContent = ''; z.appendChild(el('h2', null, x[2])); x[4](z, o); garder('dernier', x[0]); if (bouge) z.scrollIntoView({behavior: 'smooth', block: 'start'}); }
    if (o.limite) { var permis = OUTILS.filter(function (x) { return x[0] !== 'opportunites'; }); if (o.ouvrir === 'opportunites') o.ouvrir = 'carnet'; }
    (permis || OUTILS).forEach(function (x) { var b = el('button', 'ou-tuile'); b.type = 'button'; b.dataset.k = x[0]; ajoute(b, ico(x[1], 28), el('strong', null, x[2]), el('small', null, x[3])); b.onclick = function () { ouvrir(x[0], true); }; t.appendChild(b); });
    ajoute(r, t, z); ouvrir(o.ouvrir || (o.limite ? 'carnet' : garder('dernier')) || 'convertir', false); return r;
  };
})();
