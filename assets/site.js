// Lien d'invitation venu d'une page publique : on le garde pour l'inscription
try { var codeInv = new URLSearchParams(location.search).get('invite'); if (codeInv && /^[A-Za-z0-9]{5,12}$/.test(codeInv)) localStorage.setItem('mk-invite', codeInv.toUpperCase()); } catch (e) {}
// Lien d'un créateur : gardé 30 jours sur ce téléphone, seulement pour ce produit
var codeCreateur = null; try { var qc = new URLSearchParams(location.search), cc = qc.get('c'), pc = qc.get('id'); if (/^[0-9a-f]{10}$/.test(cc || '') && /^[0-9a-f-]{36}$/.test(pc || '')) { var mc = JSON.parse(localStorage.getItem('mk-createur') || '{}'); if (!mc[pc] || mc[pc].code !== cc) codeCreateur = cc; mc[pc] = {code: cc, le: Date.now()}; localStorage.setItem('mk-createur', JSON.stringify(mc)); } } catch (e) {}
// Le chemin des visiteurs venus d'une publicité : des nombres par jour, jamais une personne. Rien n'est gardé sur son appareil : le réseau est lu dans l'adresse.
window.MK_CANAL = (/[?&]s=(whatsapp|facebook|instagram|tiktok|telegram|google|pinterest|annonces)(&|$)/.exec(location.search) || [])[1] || '';
// Sans publicité dans l'adresse, on note seulement le nom du site d'où vient la visite (Google, Fiverr…), jamais la page ni la personne.
window.MK_ORIGINE = window.MK_CANAL || (function () { try { var h = document.referrer && new URL(document.referrer).hostname.replace(/^www\./, ''); if (!h || /(^|\.)makcisscapital\.com$/.test(h) || h === location.hostname) return ''; var c = [['google', /(^|\.)google\./], ['bing', /(^|\.)bing\.com$/], ['facebook', /(^|\.)facebook\.com$/], ['instagram', /(^|\.)instagram\.com$/], ['tiktok', /(^|\.)tiktok\.com$/], ['youtube', /(^|\.)youtube\.com$/], ['pinterest', /(^|\.)pinterest\./], ['linkedin', /(^|\.)linkedin\.com$|^lnkd\.in$/], ['telegram', /(^|\.)telegram\.org$|^t\.me$/], ['whatsapp', /(^|\.)whatsapp\.com$|^wa\.me$/], ['fiverr', /(^|\.)fiverr\.com$/], ['gumroad', /(^|\.)gumroad\.com$/], ['etsy', /(^|\.)etsy\.com$/], ['hotmart', /(^|\.)hotmart\.com$/]].filter(function (x) { return x[1].test(h); })[0]; return c ? c[0] : 'autre'; } catch (e) { return ''; } })();
window.MK_ROBOT = navigator.webdriver || /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit/i.test(navigator.userAgent);
// Un robot charge la page mais ne la touche pas : rien n'est compté avant le premier geste d'une personne (toucher, défiler, clavier). Le fondateur ne compte pas ses propres visites.
window.MK_HUMAIN = (function () { var G = ['pointerdown', 'pointermove', 'touchstart', 'wheel', 'keydown'], attente = [], oui = false, rien = window.MK_ROBOT; try { rien = rien || !!localStorage.getItem('mk-maison'); } catch (e) { /* mémoire fermée */ }
  function geste(e) { if (oui || !e.isTrusted) return; oui = true; G.forEach(function (g) { removeEventListener(g, geste, true); }); attente.splice(0).forEach(function (f) { f(); }); }
  if (!rien) G.forEach(function (g) { addEventListener(g, geste, {capture: true, passive: true}); });
  // Toucher l'aperçu d'un site (une page dans la page) compte aussi : la page perd alors la main au profit de l'aperçu
  if (!rien) addEventListener('blur', function (e) { setTimeout(function () { if (document.activeElement && document.activeElement.tagName === 'IFRAME') geste(e); }, 0); });
  return function (f) { if (rien) return; if (oui) f(); else attente.push(f); }; })();
window.MK_PAS = function (etape, idee) {
  var v = etape + '/' + (idee || ''), D = window.MK_PAS, C = window.MAKCISS_CONFIG; D.vus = D.vus || {}; if (!window.MK_ORIGINE || !C || D.vus[v]) return; D.vus[v] = 1;
  window.MK_HUMAIN(function () { fetch(C.supabaseUrl + '/rest/v1/rpc/parcours_pas', {method: 'POST', keepalive: true, headers: {'Content-Type': 'application/json', apikey: C.supabaseAnonKey}, body: JSON.stringify({p_canal: window.MK_ORIGINE, p_etape: etape, p_idee: idee || '', p_humain: true})}).catch(function () {}); });
};
if (!/(^\/p\/|produit(\.html)?$)/.test(location.pathname)) window.MK_PAS('visite');
// Le réseau d'où vient la visite suit jusqu'à l'essai : sinon on ne sait jamais quelle publicité a donné un client
document.addEventListener('click', function (e) { var a = window.MK_ORIGINE && e.target.closest && e.target.closest('a[href*="mon-site.html?idee="]'); if (a && !/[?&]s=/.test(a.getAttribute('href'))) a.setAttribute('href', a.getAttribute('href') + '&s=' + window.MK_ORIGINE); }, true);
// Pages lues : un nombre par page et par jour, sans nom ni cookie. Toutes les pages publiques comptent, sauf l'espace membre. L'Agent Boussole s'en sert pour choisir le travail.
(function () { var C = window.MAKCISS_CONFIG, a = location.pathname.replace(/\.html$/, '').replace(/(^|\/)index$/, '$1').replace(/(.)\/$/, '$1'), m = a === '/' ? 'accueil' : /^\/(p|pa)\/./.test(a) ? a.split('/')[1] : (a.match(/^\/((?:marches|metiers)\/[a-z0-9-]{1,90}|[a-z][a-z0-9-]{1,39})$/) || [])[1]; if (!C || !m || m === 'app' || document.querySelector('[data-perdue]') || window.MK_ROBOT) return;
  window.MK_HUMAIN(function () { fetch(C.supabaseUrl + '/rest/v1/rpc/visite_page', {method: 'POST', keepalive: true, headers: {'Content-Type': 'application/json', apikey: C.supabaseAnonKey}, body: JSON.stringify({p_page: m, p_canal: window.MK_ORIGINE || '', p_humain: true})}).catch(function () {}); }); })();
// Page introuvable : on montre la bonne porte selon l'adresse demandée
(function () { var z = document.querySelectorAll('[data-perdue]'), d = location.pathname.split('/')[1]; [].forEach.call(z, function (x) { x.hidden = x.dataset.perdue !== d; }); })();
// Les prix écrits sur les pages viennent de la base : quand le fondateur les change, ils changent ici. Un lot n'est montré que s'il coûte moins cher que les vidéos séparées.
(function () {
  var P = document.querySelectorAll('[data-prix]'), K = document.querySelectorAll('[data-pack]'), C = window.MAKCISS_CONFIG; if (!(P.length + K.length) || !C || !window.fetch) return;
  fetch(C.supabaseUrl + '/rest/v1/rpc/idees_lecons', {method: 'POST', headers: {'Content-Type': 'application/json', apikey: C.supabaseAnonKey}, body: '{}'}).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { var T = d && d.prix; if (!T) return;
    [].forEach.call(P, function (x) { var n = Number((T[x.dataset.prix] || {}).simple); if (n) x.textContent = x.textContent.replace(/\d+(\s*€)/, n + '$1'); });
    var une = Number((T.video || {}).simple), N = {trois: 3, cinq: 5, mois: 4}; [].forEach.call(K, function (x) { var s = x.querySelector('strong'), n = N[x.dataset.pack], v = parseInt(s.textContent, 10); if (x.dataset.pack === 'une' && une) s.textContent = une + '\u00a0€'; if (n) x.hidden = !(une && v < une * n); });
  }).catch(function () {});
})();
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

  var LOC = ({fr: 'fr-FR', es: 'es-ES', en: 'en-GB'})[(window.MakLangue && window.MakLangue.langue) || 'fr'];
  function remise(p) { return p.prix_barre && Number(p.prix_barre) > Number(p.prix) ? Math.round((1 - p.prix / p.prix_barre) * 100) : 0; }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function jour(iso) {
    if (!iso) return '';
    var d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
    return isNaN(d) ? iso : d.toLocaleDateString(LOC, {day: 'numeric', month: 'long', year: 'numeric'});
  }

  var boiteO = document.getElementById('boite-outils');
  if (boiteO && window.MakOutils && window.supabase) boiteO.appendChild(window.MakOutils({sb: sbPublic(), ouvrir: location.hash.slice(1)}));
  // Convertisseur de devises
  var conv = document.getElementById('convertisseur');
  if (conv) {
    conv.addEventListener('submit', function (e) { e.preventDefault(); }); // « Entrée » ne recharge plus la page
    fetch('data/devises.json', {cache: 'no-store'}).then(function (r) { if (!r.ok) throw new Error(); return r.json(); }).then(function (d) {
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
        sortie.textContent = m.toLocaleString(LOC) + ' ' + de.value + ' = ' + r.toLocaleString(LOC, {maximumFractionDigits: r < 10 ? 4 : 2}) + ' ' + vers.value;
      }
      [de, vers, montant].forEach(function (x) { x.addEventListener('input', calc); x.addEventListener('change', calc); });
      document.getElementById('conv-inverser').addEventListener('click', function () { var v = de.value; de.value = vers.value; vers.value = v; calc(); });
      document.getElementById('conv-source').textContent = 'Taux de référence de la Banque centrale européenne du ' + jour(d.date_bce) + '. Franc CFA : parité fixe de 655,957 XOF pour 1 euro. Indicatif, hors frais bancaires.';
      calc();
    }).catch(function () { document.getElementById('conv-resultat').textContent = 'Les taux n’ont pas pu être chargés. Réessayez dans quelques minutes.'; });
  }

  // Catalogue public : produits publiés uniquement, en lecture seule
  try {
  var grille = document.getElementById('cat-grille');
  if (grille && window.supabase && window.MAKCISS_CONFIG && window.MAKCISS_CONFIG.supabaseUrl) {
    var sb = window.supabase.createClient(window.MAKCISS_CONFIG.supabaseUrl, window.MAKCISS_CONFIG.supabaseAnonKey, {auth: {persistSession: false}});
    var texte = document.getElementById('cat-texte') || {value: '', addEventListener: function () {}};
    var cat = document.getElementById('cat-categorie') || {value: '', addEventListener: function () {}};
    var etat = document.getElementById('cat-etat');
    var max = parseInt(grille.getAttribute('data-max') || '60', 10);
    var demande = new URLSearchParams(location.search).get('categorie');
    if (demande && cat.options) cat.value = demande;
    var minuterie, minuterieR;
    function photo(chemin) { return sb.storage.from('produits').getPublicUrl(chemin).data.publicUrl; }
    function charger() {
      var tri = document.getElementById('cat-tri'), paysF = document.getElementById('cat-pays'), promoF = document.getElementById('cat-promo');
      var req = sb.from('produits').select('id,titre,prix,prix_barre,devise,unite,photos,categorie,pays_livraison,vendeur_affiche,vendeur_pays,vendeur_note,vendeur_nb_avis').eq('statut', 'publie').limit(max);
      req = tri && tri.value === 'prix_asc' ? req.order('prix', {ascending: true}) : tri && tri.value === 'prix_desc' ? req.order('prix', {ascending: false}) : req.order('cree_le', {ascending: false});
      if (paysF && paysF.value.trim()) req = req.contains('pays_livraison', [paysF.value.trim()]);
      if (promoF && promoF.checked) req = req.not('prix_barre', 'is', null);
      if (cat.value) req = req.eq('categorie', cat.value);
      if (texte.value.trim()) req = req.ilike('titre', '%' + texte.value.trim() + '%');
      req.then(function (res) {
        grille.innerHTML = '';
        if (res.error) { etat.textContent = 'Le catalogue n’a pas pu être chargé. Réessayez dans quelques minutes.'; return; }
        var data = res.data || [];
        clearTimeout(minuterieR); if (texte.value.trim().length > 2) { var motR = texte.value.trim(); minuterieR = setTimeout(function () { sb.rpc('noter_recherche', {p_mot: motR, p_trouves: data.length}).then(function () {}); }, 2500); }
        etat.textContent = data.length ? data.length + ' produit' + (data.length > 1 ? 's' : '') + ' publié' + (data.length > 1 ? 's' : '') + '.' : '';
        var exemples = (!texte.value.trim() && window.MakExemples) ? window.MakExemples.choisir(data.length, cat.value, Math.min(max, 12)) : [];
        if (!data.length && !exemples.length) {
          var v = el('div', 'vide-public');
          v.appendChild(el('strong', null, texte.value || cat.value ? 'Aucun produit ne correspond.' : 'Les premiers produits arrivent bientôt.'));
          v.appendChild(el('p', null, 'Les vendeurs vérifiés publient ici leurs produits. Vous avez des produits à vendre ? Créez un compte vendeur.'));
          var a = el('a', 'bouton bouton-indigo', 'Devenir vendeur'); a.href = 'app.html#inscription-vendeur'; v.appendChild(a);
          if (texte.value.trim()) { var jc = el('a', 'bouton bouton-plein', 'Dites-nous ce que vous cherchez'); jc.href = 'je-cherche.html#' + encodeURIComponent(texte.value.trim()); v.appendChild(jc); }
          grille.appendChild(v); return;
        }
        data.forEach(function (p) {
          var carte = el('a', 'carte-produit'); carte.href = 'produit.html?id=' + p.id;
          var img = el('div', 'carte-produit-image');
          if (p.photos && p.photos[0]) img.style.backgroundImage = 'url("' + photo(p.photos[0]) + '")'; else img.textContent = 'Pas de photo';
          if (remise(p)) img.appendChild(el('span', 'badge-promo', '-' + remise(p) + ' %'));
          carte.appendChild(img);
          var corps = el('div', 'carte-produit-corps');
          corps.appendChild(titreLangue(sb, p));
          corps.appendChild(el('p', 'prix', prixUnite(p)));
          if (remise(p)) corps.appendChild(el('s', 'prix-barre', prixNet(p.prix_barre, p.devise)));
          corps.appendChild(el('p', 'meta', [p.vendeur_affiche, p.vendeur_pays].filter(Boolean).join(', ')));
          if (p.vendeur_nb_avis) { var n = Math.round(p.vendeur_note); corps.appendChild(el('p', 'etoiles-publiques', '★'.repeat(n) + '☆'.repeat(5 - n) + ' ' + p.vendeur_nb_avis + ' avis')); }
          if (p.pays_livraison && p.pays_livraison.length) corps.appendChild(el('p', 'meta', 'Livre : ' + p.pays_livraison.join(', ')));
          carte.appendChild(corps);
          grille.appendChild(carte);
        });
        if (exemples.length) {
          var note = el('p', 'note-exemples', 'Le marché démarre. Les produits marqués EXEMPLE vous montrent comment ça marche : ils disparaissent quand les vrais vendeurs publient.');
          grille.parentNode.insertBefore(note, grille);
          if (grille._note) grille._note.remove(); grille._note = note;
          exemples.forEach(function (e) {
            var c = el('a', 'carte-produit carte-exemple'); c.href = 'app.html#exemple/' + e.id;
            c.setAttribute('aria-label', 'Exemple : ' + e.titre + '. Essayer de l’acheter.');
            var img = el('div', 'carte-produit-image'); img.innerHTML = window.MakExemples.dessin(e);
            img.appendChild(el('span', 'ruban-exemple', 'EXEMPLE'));
            c.appendChild(img);
            var corps = el('div', 'carte-produit-corps');
            corps.appendChild(el('h3', null, e.titre));
            corps.appendChild(el('p', 'prix', prixUnite(e)));
            corps.appendChild(el('p', 'meta', 'Livre : ' + e.pays.join(', ')));
            c.appendChild(corps); grille.appendChild(c);
          });
        } else if (grille._note) { grille._note.remove(); grille._note = null; }
      });
    }
    texte.addEventListener('input', function () { clearTimeout(minuterie); minuterie = setTimeout(charger, 300); });
    cat.addEventListener('change', charger);
    ['cat-tri', 'cat-pays', 'cat-promo'].forEach(function (i) { var x = document.getElementById(i); if (x) x.addEventListener('change', charger); });
    charger();
  }

  } catch (e) { if (window.console) console.error(e); }
  // Publicités « À la une » : créées par les vendeurs, validées par MAKCISS CAPITAL, 30 jours.
  try {
  var zonePubs = document.getElementById('pubs');
  if (zonePubs && window.supabase && window.MAKCISS_CONFIG && window.MAKCISS_CONFIG.supabaseUrl) {
    var sbp = window.supabase.createClient(window.MAKCISS_CONFIG.supabaseUrl, window.MAKCISS_CONFIG.supabaseAnonKey, {auth: {persistSession: false}});
    sbp.from('annonces').select('id,titre,texte,image,produit_id,vendeur_affiche').eq('statut', 'publie').gt('fin_le', new Date().toISOString()).order('cree_le', {ascending: false}).limit(10)
      .then(function (res) {
        var data = ((res && res.data) || []).slice();
        // Publicités de MAKCISS CAPITAL elle-même : de vrais services, avec de vraies photos.
        var U = function (id) { return 'https://images.unsplash.com/' + id + '?w=900&q=70&fm=jpg&fit=crop&auto=format'; };
        var MAISON = [
          {titre: 'Vendez sans boutique : on vous trouve les acheteurs', texte: 'Publiez vos produits gratuitement. Vendeurs vérifiés, paiement direct.', photo: U('photo-1756752945253-d82a638c2d51'), lien: 'app.html#inscription-vendeur'},
          {titre: 'Dites ce que vous cherchez, on le trouve pour vous', texte: 'Le Courtier MAKCISS prévient les vendeurs qui l’ont.', photo: U('photo-1644377949116-c4a6b529241c'), lien: 'app.html#inscription'},
          {titre: 'Devenez livreur MAKCISS', texte: 'À moto, à vélo ou en camion : livrez près de chez vous.', photo: U('photo-1532298229144-0ec0c57515c7'), lien: 'livrer.html'},
          {titre: 'Usines, plateformes, marques : collaborons', texte: 'Catalogue ouvert, vendeurs vérifiés, la porte est ouverte.', photo: U('photo-1509391366360-2e959784a276'), lien: 'partenaires.html'}
        ];
        var piste = document.getElementById('pubs-piste');
        MAISON.slice(0, Math.max(1, 6 - data.length)).forEach(function (m) { data.push({maison: true, titre: m.titre, texte: m.texte, photo: m.photo, lien: m.lien}); });
        data.forEach(function (a) {
          var c = el('a', 'pub'); c.href = a.maison ? a.lien : a.produit_id ? 'produit.html?id=' + a.produit_id : 'catalogue.html';
          var img = el('img'); img.src = a.maison ? a.photo : sbp.storage.from('publicites').getPublicUrl(a.image).data.publicUrl; img.alt = ''; img.loading = 'lazy';
          c.appendChild(img);
          var t = el('div', 'pub-texte');
          t.appendChild(el('span', 'pub-marque', a.maison ? 'MAKCISS CAPITAL' : 'Publicité · ' + a.vendeur_affiche));
          t.appendChild(el('strong', null, a.titre));
          if (a.texte) t.appendChild(el('span', null, a.texte));
          c.appendChild(t); piste.appendChild(c);
        });
        zonePubs.hidden = false;
      });
  }

  } catch (e) { if (window.console) console.error(e); }
  // Guide illustré (exemples pas à pas, avec la voix)
  function demarrerGuides() {
    if (!window.MakGuide) return;
    document.querySelectorAll('[data-guide]').forEach(function (bloc) {
      var zone = bloc.querySelector('.zone-guide'), boutons = bloc.querySelectorAll('[data-parcours]');
      function choisir(cle, parle) {
        boutons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-parcours') === cle)); });
        zone.replaceChildren(window.MakGuide.lecteur(cle, {parlerDebut: parle}));
      }
      boutons.forEach(function (b) { b.addEventListener('click', function () { choisir(b.getAttribute('data-parcours'), true); }); });
      choisir('acheter', false);
    });
  }
  // Formulaire de partenariat
  try {
  var fp = document.getElementById('form-partenaire');
  if (fp && window.supabase && window.MAKCISS_CONFIG) {
    var sbf = window.supabase.createClient(window.MAKCISS_CONFIG.supabaseUrl, window.MAKCISS_CONFIG.supabaseAnonKey, {auth: {persistSession: false}});
    fp.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = new FormData(fp), msg = document.getElementById('partenaire-msg'), b = fp.querySelector('button[type=submit]');
      if (f.get('site_web')) return; // piège à robots
      var d = {}; f.forEach(function (v, n) { if (typeof v === 'string') d[n] = v; }); msg.className = 'alerte alerte-erreur'; d.telephone = (d.telephone || '').trim(); if (d.telephone) { d.telephone = window.MK_TEL ? window.MK_TEL(d.telephone, d.pays) : d.telephone; if (window.MK_TEL_BON && !window.MK_TEL_BON(d.telephone)) { msg.textContent = 'Écrivez le téléphone avec l’indicatif du pays, par exemple +34 ou +33'; msg.scrollIntoView({block: 'center'}); return; } }
      b.disabled = true; msg.textContent = 'Envoi…'; msg.className = '';
      sbf.rpc('proposer_collaboration', {p: d}).then(function (r) {
        b.disabled = false;
        if (r.error) { msg.className = 'alerte alerte-erreur'; msg.textContent = /Trop/.test(r.error.message) ? 'Trop de demandes. Réessayez demain.' : 'Envoi impossible. Vérifiez les champs et réessayez.'; return; }
        var x = r.data || {}; msg.textContent = '';
        if (x.decision === 'accepte') { fp.reset(); msg.className = 'alerte alerte-ok'; msg.appendChild(el('strong', null, 'Votre proposition est retenue. ')); msg.appendChild(el('span', null, 'Créez votre compte partenaire pour continuer. Une pièce d’identité sera demandée. ')); var l = el('a', 'bouton bouton-petit bouton-plein', 'Créer mon compte'); l.href = 'app.html#inscription'; msg.appendChild(l); }
        else if (x.decision === 'a_completer') { msg.className = 'alerte'; msg.appendChild(el('strong', null, 'Il manque des informations. ')); (x.manque || []).forEach(function (r) { msg.appendChild(el('span', null, r)); msg.appendChild(document.createTextNode('. ')); }); msg.appendChild(el('span', null, 'Complétez le formulaire, puis renvoyez-le. Vous vendez sans site internet ? Ouvrez directement un compte vendeur.')); msg.appendChild(document.createTextNode(' ')); var v = el('a', 'bouton bouton-petit', 'Ouvrir un compte vendeur'); v.href = 'app.html#inscription'; msg.appendChild(v); }
        else if (x.decision === 'refuse') { fp.reset(); msg.className = 'alerte'; msg.textContent = 'Merci. Cette proposition ne correspond pas à ce que nous recherchons.'; }
        else { fp.reset(); msg.className = 'alerte alerte-ok'; msg.textContent = 'Merci ! Votre proposition est arrivée. Nous l’étudions et nous vous répondons par email.'; }
        msg.scrollIntoView({block: 'center'});
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrerGuides); else demarrerGuides();

  } catch (e) { if (window.console) console.error(e); }
  // ---------- Page produit publique (partageable) ----------
  // Le compte ouvert dans l'espace membre sert aussi ici : commander demande toujours d'être connecté
  var sbMembre = null; function sbCompte() { if (!sbMembre) sbMembre = window.supabase.createClient(window.MAKCISS_CONFIG.supabaseUrl, window.MAKCISS_CONFIG.supabaseAnonKey); return sbMembre; }
  // Un membre a déjà ouvert son compte sur cet appareil. La base vérifie toujours elle-même : ceci choisit seulement ce que la page montre.
  function clair(m) { return window.MK_CLAIR ? window.MK_CLAIR(m) : m; }
  function membre() { try { return !!localStorage.getItem('sb-enwpmycfpbuavyvihiov-auth-token'); } catch (e) { return false; } }
  function retenir(ou) { try { localStorage.setItem('mk-retour', JSON.stringify({ou: ou, le: Date.now()})); } catch (e) { /* mémoire fermée */ } }
  // Panier du visiteur : gardé sur son appareil, retrouvé après la connexion
  function panierV() { try { var l = JSON.parse(localStorage.getItem('mk-panier-visiteur') || '[]'); return Array.isArray(l) ? l.slice(0, 30) : []; } catch (e) { return []; } }
  function panierVChanger(x) { var l = panierV(), n = l.filter(function (y) { return y.id !== x.id; }), mis = n.length === l.length; if (mis) n.unshift({id: x.id, titre: x.titre, prix: x.prix, devise: x.devise || 'EUR', image: x.image || null}); try { localStorage.setItem('mk-panier-visiteur', JSON.stringify(n.slice(0, 30))); } catch (e) { return false; } document.dispatchEvent(new Event('panier-visiteur')); return mis; }
  function boiteCompte(titre, texte) {
    var f = el('div', 'outil'), garder = function () { try { localStorage.setItem('mk-retour', JSON.stringify({ou: location.pathname + location.search + (location.hash.length > 1 ? location.hash : '#reserver'), le: Date.now()})); } catch (e) { /* mémoire fermée */ } };
    f.id = 'reserver'; f.appendChild(el('h2', null, titre)); f.appendChild(el('p', 'meta', texte));
    var b = el('div', 'boutons'), c = el('a', 'bouton bouton-indigo', 'Se connecter'), n = el('a', 'bouton bouton-plein', 'Créer mon compte'); c.href = '/app.html'; n.href = '/app.html#inscription-client'; c.onclick = n.onclick = garder; b.appendChild(n); b.appendChild(c); f.appendChild(b); return f;
  }
  // Un membre reste un membre sur toutes les pages : son espace en haut, et un vrai retour là d'où il vient
  (function () {
    var installee = false; try { installee = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { /* ancien navigateur */ }
    if (!membre() && !installee) return; var c = document.querySelector('.nav-connexion'), a = document.querySelector('.nav-action');
    if (membre()) { if (c) c.textContent = 'Mon espace'; if (a) a.remove(); }
    var m = document.querySelector('main'); if (!m || /^\/(tv|app)(\.html)?$/.test(location.pathname)) return;
    var n = el('nav', 'retour-membre'), r = el('button', null, 'Retour'), e = el('a', null, membre() ? 'Mon espace' : 'Ouvrir l’application'); n.setAttribute('aria-label', 'Retour'); r.type = 'button'; r.insertBefore(el('span', null, '‹'), r.firstChild).setAttribute('aria-hidden', 'true'); e.href = '/app.html';
    var dedans = false; try { dedans = new URL(document.referrer).origin === location.origin; } catch (x) { /* venu d'ailleurs */ }
    r.onclick = function () { if (history.length > 1 && (dedans || installee)) history.back(); else location.href = '/app.html'; }; n.appendChild(r); n.appendChild(e); m.parentNode.insertBefore(n, m);
  })();
  // Une page à nous ne s'ouvre jamais dans une autre fenêtre
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[target="_blank"]'); if (!a || a.hasAttribute('download')) return; var u; try { u = new URL(a.href); } catch (x) { return; } if ((u.origin === location.origin || /^(www\.)?makcisscapital\.com$/.test(u.hostname)) && !/\.(pdf|jpe?g|png|webp|mp4|xml|json|txt)$/i.test(u.pathname)) a.removeAttribute('target'); }, true);
  // Barre du visiteur : ce qu'il a choisi, et la porte pour continuer
  (function () {
    if (membre() || !/^\/((es|en|(index|catalogue|acheter|produit|services|vu-en-video|vu-sur-tiktok)(-es|-en)?)(\.html)?|pa\/.+|p\/.+)?$/.test(location.pathname)) return;
    var b = el('aside', 'barre-visiteur'), t = el('p'), d = el('div'), n = el('a', 'bouton bouton-plein', 'Créer mon compte'), c = el('a', 'lien-fort', 'Se connecter'); b.setAttribute('aria-label', 'Compte'); n.href = '/app.html#inscription-client'; c.href = '/app.html';
    var dire = function () { var q = panierV().length; t.textContent = ''; if (q) { t.appendChild(el('strong', null, String(q))); t.appendChild(document.createTextNode(' ')); t.appendChild(el('span', null, q > 1 ? 'produits dans votre panier. Connectez-vous pour commander.' : 'produit dans votre panier. Connectez-vous pour commander.')); } else t.appendChild(el('span', null, 'Créez votre compte gratuit pour voir tout le marché et commander.')); };
    n.addEventListener('click', function () { if (panierV().length) retenir('/app.html#panier'); }); c.addEventListener('click', function () { if (panierV().length) retenir('/app.html#panier'); });
    d.appendChild(n); d.appendChild(c); b.appendChild(t); b.appendChild(d); dire(); document.addEventListener('panier-visiteur', dire); document.body.appendChild(b); document.body.classList.add('a-barre-visiteur');
    // Sur l'accueil, la barre attend que le visiteur ait passé le haut de la page, sauf s'il a déjà un panier
    var ht = document.querySelector('.ac-site'); if (ht && window.IntersectionObserver && !panierV().length) { b.style.display = 'none'; new IntersectionObserver(function (x) { b.style.display = x[0].isIntersecting && !panierV().length ? 'none' : ''; }).observe(ht); }
  })();
  function sbPublic() { return window.supabase.createClient(window.MAKCISS_CONFIG.supabaseUrl, window.MAKCISS_CONFIG.supabaseAnonKey, {auth: {persistSession: false}}); }
  function prixNet(m, d) { try { return Number(m).toLocaleString(LOC, {style: 'currency', currency: d}); } catch (e) { return Number(m).toLocaleString(LOC) + ' ' + d; } }
  // Titre du produit dans la langue du client, quand la traduction existe ; et morceaux séparés pour être traduits un par un
  function titreLangue(sb, p) { var h = el('h3', null, p.titre), lg = window.MakLangue && window.MakLangue.langue; if (lg === 'es') sb.rpc('produit_traduit', {p_id: p.id, p_langue: lg}).then(function (r) { if (r.data && r.data.titre) h.textContent = r.data.titre; }); return h; }
  // Carte d'un vrai produit, partagée par la boutique et le catalogue ; les produits livrés dans le pays du client passent devant
  function carteVraie(sb, p) {
    var carte = el('a', 'carte-produit'), img = el('div', 'carte-produit-image'), corps = el('div', 'carte-produit-corps'); carte.href = 'produit.html?id=' + p.id;
    if (p.photos && p.photos[0]) img.style.backgroundImage = 'url("' + sb.storage.from('produits').getPublicUrl(p.photos[0]).data.publicUrl + '")'; else img.textContent = 'Pas de photo';
    corps.appendChild(titreLangue(sb, p)); corps.appendChild(el('p', 'prix', prixUnite(p)));
    if (p.pays_livraison && p.pays_livraison.length) corps.appendChild(el('p', 'meta', 'Livre : ' + p.pays_livraison.join(', ')));
    carte.appendChild(img); carte.appendChild(corps); return carte;
  }
  function chezMoiDabord(l) { var chez = LOC === 'fr-FR' ? 'France' : 'Espagne', la = function (x) { return (x.pays_livraison || []).indexOf(chez) >= 0 ? 0 : 1; }; return l.sort(function (x, y) { return la(x) - la(y); }); }
  function morceaux(classe, liste) { var z = el('p', classe); liste.filter(Boolean).forEach(function (x, i) { if (i) z.appendChild(document.createTextNode(' · ')); z.appendChild(el('span', null, x)); }); return z; }
  function prixUnite(x) { return prixNet(x.prix, x.devise) + (!x.unite || /^(pi[èe]ce|unité)s?$/i.test(x.unite) ? '' : ' / ' + x.unite); }
  function boutonsPartage(lien, texte) {
    var z = el('div', 'partage');
    var w = el('a', 'bouton bouton-whatsapp', 'Partager sur WhatsApp'); z.dire = function (t) { texte = t; w.href = 'https://wa.me/?text=' + encodeURIComponent(t + ' ' + lien); }; z.dire(texte); w.target = '_blank'; w.rel = 'noopener'; z.appendChild(w);
    var f = el('a', 'bouton bouton-ligne-sombre', 'Facebook'); f.href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(lien); f.target = '_blank'; f.rel = 'noopener'; z.appendChild(f);
    var c = el('button', 'bouton bouton-ligne-sombre', navigator.share ? 'Partager…' : 'Copier le lien'); c.type = 'button';
    c.addEventListener('click', function () { if (navigator.share) navigator.share({title: texte, url: lien}).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(lien).then(function () { c.textContent = 'Lien copié'; }); });
    z.appendChild(c); return z;
  }
  // Le panneau publicitaire. Sans compte, et sur l'accueil : seulement nos services. Dans le catalogue, un membre voit aussi les produits.
  (function () { var une = document.getElementById('alaune'); if (une && window.MakAlaUne && (!membre() || !document.getElementById('chez-partenaires'))) window.MakAlaUne.poser(une, {visiteur: !membre(), retenir: retenir}); })();
  // Produits des partenaires (affiliation) : lien direct vers leur site, jamais modifié, toujours signalé comme publicité
  (function () {
    var z = document.getElementById('chez-partenaires'); if (!z || !window.supabase || !window.MAKCISS_CONFIG) return;
    var sb = sbPublic(), vide = function () { return {value: '', parentNode: {}, addEventListener: function () {}}; }, choix = z.querySelector('select') || vide(), grille = z.querySelector('.grille-publique'), plus = z.querySelector('button') || vide(), champ = z.querySelector('input') || vide(), boite = champ.parentNode, INVITE = !membre(), PAGE = Math.min(+z.getAttribute('data-max') || 24, INVITE ? 4 : 99), // l’accueil et les anciens produits montrent quelques cartes, sans recherche
      n = 0, tour = 0, attente;
    var sansReseau = function (t) { return String(t).replace(/ sur TikTok( Shop)?/g, '').replace('celui de TikTok', 'celui du vendeur'); };
    // Vitrine sans lien direct : le client voit quoi chercher avant d'ouvrir la vitrine
    function guideVitrine(x, compter) {
      var d = el('dialog'), photo, lien = el('a', 'bouton bouton-plein', 'Ouvrir notre vitrine'), fermer = el('button', 'bouton', 'Fermer'), liste = el('ol');
      d.style.cssText = 'max-width:420px;width:92%;border:0;border-radius:16px;padding:20px';
      if (x.image && /^https:\/\//.test(x.image)) { photo = el('img'); photo.src = x.image; photo.alt = ''; photo.referrerPolicy = 'no-referrer'; photo.style.cssText = 'display:block;max-height:220px;max-width:100%;margin:0 auto'; d.appendChild(photo); }
      d.appendChild(el('h3', null, x.titre)); if (x.prix != null) d.appendChild(el('p', 'prix', prixNet(x.prix, x.devise || 'EUR')));
      var ordi = !(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      if (ordi) { var q = el('img'); q.src = '/assets/qr-vitrine-tiktok.png'; q.alt = 'Code QR de notre profil'; q.style.cssText = 'display:block;width:200px;height:200px;margin:8px auto'; d.appendChild(el('p', null, 'Scannez ce code avec votre téléphone pour acheter.')); d.appendChild(q); if (photo) photo.style.maxHeight = '110px'; }
      [ordi ? 'Scannez le code avec l’appareil photo du téléphone.' : 'Ouvrez notre profil avec le bouton ci-dessous.', 'Touchez « Vitrine ».', 'Choisissez le produit avec la même photo.'].forEach(function (t) { liste.appendChild(el('li', null, t)); }); d.appendChild(liste);
      if (/^Vendu par /.test(x.description || '')) d.appendChild(el('p', 'meta', sansReseau(x.description))); d.appendChild(el('p', 'meta', 'Paiement et livraison par la boutique'));
      lien.href = x.lien; lien.target = '_blank'; lien.rel = 'sponsored nofollow noopener'; lien.addEventListener('click', compter);
      fermer.type = 'button'; fermer.addEventListener('click', function () { d.close(); }); d.addEventListener('close', function () { d.remove(); });
      var bas = el('div', 'boutons'); bas.appendChild(lien); bas.appendChild(fermer); d.appendChild(bas); document.body.appendChild(d); d.showModal();
    }
    // Le visiteur voit quelques produits. Toucher un produit ouvre le compte ; le panier l'attend.
    function carte(x) {
      var c = carteLien(x), d = el('div', 'carte-panier'), b = el('button', 'panier-rond'), dit = function (oui) { b.setAttribute('aria-pressed', String(oui)); b.setAttribute('aria-label', (oui ? 'Retirer du panier : ' : 'Mettre au panier : ') + x.titre); };
      b.type = 'button'; b.innerHTML = '<svg class="ico-pro" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h3l2.5 11h10L21 8H7M10 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM18 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z"/></svg>';
      dit(panierV().some(function (y) { return y.id === x.id; })); b.addEventListener('click', function () { dit(panierVChanger(x)); }); d.appendChild(c); d.appendChild(b); return d;
    }
    function invitation(total) {
      if (!INVITE || z.querySelector('.porte-membre')) return; var p = el('div', 'porte-membre'), g = el('div'), r = el('div', 'boutons'), n = el('a', 'bouton bouton-plein', 'Créer mon compte gratuit'), c = el('a', 'bouton bouton-ligne-sombre', 'J’ai déjà un compte');
      g.appendChild(el('h3', null, 'Tout le marché est pour les membres')); g.appendChild(el('p', null, 'Créez votre compte pour voir tous les produits, commander et suivre vos achats. Votre panier vous attend.')); n.href = '/app.html#inscription-client'; c.href = '/app.html'; n.onclick = c.onclick = function () { retenir('/app.html#catalogue'); }; r.appendChild(n); r.appendChild(c); p.appendChild(g); p.appendChild(r); grille.parentNode.insertBefore(p, grille.nextSibling);
    }
    function carteLien(x) {
      var a = el('a', 'carte-produit'), chez = /^https:\/\/makcisscapital\.com\/pa\//.test(x.lien); if (INVITE || chez) { a.href = '/app.html#offre/' + x.id; if (INVITE) a.addEventListener('click', function () { retenir('/app.html#offre/' + x.id); }); } else { a.href = x.lien; a.target = '_blank'; a.rel = 'sponsored nofollow noopener'; } var compter = function () { sb.rpc('clic_partenaire', {p_id: x.id}).then(function () {}, function () {}); }; if (!INVITE && !chez) a.addEventListener('click', function (e) { if (/sur TikTok$/.test(x.partenaire_nom || '') && /tiktok\.com\/@[^\/]+\/?$/.test(x.lien) && window.HTMLDialogElement) { e.preventDefault(); guideVitrine(x, compter); } else compter(); });
      var dessin = RY && RY.esim(x.titre, x.image); if (dessin) { var ce = el('div', 'carte-produit-image'); ce.appendChild(dessin); a.appendChild(ce); }
      else if (x.image && /^https:\/\//.test(x.image)) { var c = el('div', 'carte-produit-image'), i = el('img'); i.src = x.image; i.alt = ''; i.loading = 'lazy'; i.referrerPolicy = 'no-referrer'; i.onerror = function () { c.remove(); }; c.appendChild(i); a.appendChild(c); } else { var v = el('div', 'carte-produit-image carte-sans-photo'); v.appendChild(el('strong', null, x.partenaire_nom || 'Partenaire')); v.appendChild(el('span', null, 'Voir les photos chez ' + (x.partenaire_nom || 'le partenaire'))); a.appendChild(v); }
      var wa = chez; var b = el('div', 'carte-produit-corps'); b.appendChild(el('p', 'meta', (wa ? '' : 'Publicité · ') + sansReseau(x.partenaire_nom || 'Partenaire'))); b.appendChild(el('h3', null, x.titre));
      if (x.prix != null) b.appendChild(el('p', 'prix', prixNet(x.prix, x.devise || 'EUR'))); if (x.pays && x.pays.length) b.appendChild(el('p', 'meta', 'Vend en : ' + x.pays.join(', '))); var vp = /^Vendu par .+? sur TikTok Shop/.exec(x.description || ''); if (vp) b.appendChild(el('p', 'meta', sansReseau(vp[0]))); var tk = /sur TikTok$/.test(x.partenaire_nom || ''); b.appendChild(el('p', 'bouton bouton-plein bouton-petit', wa || INVITE ? 'Acheter' : tk ? (/tiktok\.com\/@[^\/]+\/?$/.test(x.lien) ? 'Voir la boutique' : 'Acheter dans la boutique ↗') : 'Acheter dans la boutique ↗')); a.appendChild(b); return a;
    }
    // Avec la liste des rayons, tout est lu une fois puis trié ici : recherche dans les trois langues, sans accents
    var RY = window.MAK_RAYONS, lg = (window.MakLangue && window.MakLangue.langue) || 'fr', lus = {}, zr = document.getElementById('rayons-publics'), ici = null;
    function parler(x) { var t = x['titre_' + lg]; if (t) { x.titre_source = x.titre; x.titre = t; } return x; }
    function tousLire() {
      var k = choix.value || '*'; if (lus[k]) return lus[k];
      var q = sb.from('produits_partenaires').select('id,titre,titre_fr,titre_es,titre_en,description,prix,devise,image,lien,partenaire_nom,pays,categorie,rayon').eq('statut', 'publie').eq('complet', true).order('id').limit(1000);
      if (choix.value) q = q.or('pays.is.null,pays.cs.{"' + choix.value + '"}');
      return lus[k] = q.then(function (r) { if (r.error) { delete lus[k]; return null; } return (r.data || []).filter(function (x) { return /^https:\/\//.test(x.lien); }).map(function (x) { x.place = RY.ranger(x); return parler(x); }); });
    }
    // Les catégories sont de petits mots : d'abord celles qui ont des produits, le reste derrière « Toutes les catégories »
    function dessinerRayons(l) {
      if (!zr) return; var n = {}; l.forEach(function (x) { n[x.place.rayon] = (n[x.place.rayon] || 0) + 1; });
      var b = zr.querySelector('.rayons-barre'), ouvert = zr.classList.contains('ouvert'); b.textContent = '';
      var mot = function (cle, nom, court) { var a = el('a', null, court); a.href = 'catalogue.html' + (cle ? '?rayon=' + cle : ''); if (cle === (ici || '')) a.setAttribute('aria-current', 'page'); a.title = nom; a.addEventListener('click', function (e) { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); ici = cle || null; champ.value = ''; history.replaceState(null, '', a.href); lire(true); z.scrollIntoView({block: 'start'}); }); b.appendChild(a); };
      mot('', 'Tout', 'Tout'); RY.liste.slice().sort(function (x, y) { return (n[y.cle] || 0) - (n[x.cle] || 0); }).forEach(function (r) { if (n[r.cle] || r.cle === ici || (ouvert && r.cle !== 'autre')) mot(r.cle, r.nom, r.court); });
      var p = el('button', null, ouvert ? 'Voir moins' : 'Toutes les catégories'); p.type = 'button'; p.setAttribute('aria-expanded', String(ouvert)); p.onclick = function () { zr.classList.toggle('ouvert'); dessinerRayons(l); }; b.appendChild(p); zr.hidden = INVITE;
    }
    function lireRayons(neuf) {
      var t = ++tour, mot = champ.value.trim(); if (neuf) n = 0; plus.disabled = true;
      tousLire().then(function (tous) {
        if (t !== tour) return; plus.disabled = false; if (!tous) return;
        if (!tous.length && choix.value && !choix.touche) { choix.value = ''; return lireRayons(true); }
        if (neuf) dessinerRayons(tous);
        var r = ici && RY.parCle[ici], l = RY.chercher(mot ? tous : r ? tous.filter(function (x) { return x.place.rayon === ici; }) : tous, mot);
        // Sans choix, chaque rayon passe à son tour : la page montre de tout
        if (!mot && !r) { var piles = {}, m = []; l.forEach(function (x) { (piles[x.place.rayon] = piles[x.place.rayon] || []).push(x); }); for (var i = 0; m.length < l.length; i++) Object.keys(piles).forEach(function (k) { if (piles[k][i]) m.push(piles[k][i]); }); l = m; }
        if (neuf) grille.textContent = ''; var h2 = z.querySelector('h2'); if (zr && h2) h2.textContent = mot || !r ? 'Chez nos partenaires' : r.nom;
        l.slice(n, n + PAGE).forEach(function (x) { grille.appendChild(carte(x)); }); n += PAGE; plus.hidden = INVITE || l.length <= n; boite.hidden = INVITE; choix.parentNode.hidden = INVITE; z.hidden = false; invitation(tous.length);
        if (neuf && !l.length) { var v = el('div', 'rayon-vide'); v.appendChild(el('strong', null, mot ? 'Nous ne l’avons pas encore' : 'Pas encore de produit ici')); v.appendChild(el('p', null, 'Dites-nous ce que vous cherchez : nous prévenons les vendeurs.')); var a = el('a', 'bouton bouton-plein', 'Je le cherche'), s = el('a', 'bouton bouton-ligne-sombre', 'Vendre dans ce rayon'); a.href = 'je-cherche.html' + (mot ? '#' + encodeURIComponent(mot) : ''); s.href = 'vendre.html'; var d = el('div', 'boutons'); d.appendChild(a); if (!mot) d.appendChild(s); v.appendChild(d); grille.appendChild(v); }
      });
    }
    var une = document.getElementById('alaune');
    if (une && !INVITE && window.MakAlaUne && RY) Promise.all([window.MakAlaUne.textes(), tousLire()]).then(function (r) { window.MakAlaUne.poser(une, {textes: r[0], produits: r[1] || [], lien: function (x) { return '/app.html#offre/' + x.id; }}); });
    if (zr && RY) { var pr = new URLSearchParams(location.search); ici = RY.parCle[pr.get('rayon')] ? pr.get('rayon') : (RY.parNom[pr.get('categorie')] || {}).cle || null; if (pr.get('q')) champ.value = pr.get('q').slice(0, 60); }
    function lire(neuf) {
      if (zr && RY) return lireRayons(neuf);
      var t = ++tour, mot = champ.value.trim().replace(/[%_,()*\\]/g, ' '); if (neuf) n = 0; plus.disabled = true;
      var q = sb.from('produits_partenaires').select('id,titre,titre_fr,titre_es,titre_en,description,prix,devise,image,lien,partenaire_nom,pays').eq('statut', 'publie').eq('complet', true).order('id').range(n, n + PAGE);
      if (choix.value) q = q.or('pays.is.null,pays.cs.{"' + choix.value + '"}');
      if (mot.length > 1) q = q.ilike('titre', '%' + mot + '%');
      q.then(function (r) {
        if (t !== tour) return; plus.disabled = false; if (r.error) return; var l = r.data || [], reste = l.length > PAGE; if (neuf) grille.textContent = '';
        l.slice(0, PAGE).forEach(function (x) { if (/^https:\/\//.test(x.lien)) grille.appendChild(carte(parler(x))); }); n += PAGE; plus.hidden = INVITE || !reste; if (reste) boite.hidden = INVITE;
        if (neuf && !l.length && !mot && choix.value && !choix.touche) { choix.value = ''; return lire(true); }
        if (l.length) choix.parentNode.hidden = false;
        if (neuf && !l.length && (mot || choix.touche)) grille.appendChild(el('p', 'meta', 'Rien trouvé chez nos partenaires.')); if (l.length) z.hidden = false;
      });
    }
    sb.from('produits_partenaires').select('titre,lien,partenaire_nom').eq('statut', 'publie').eq('complet', false).order('maj_le', {ascending: false}).limit(6).then(function (r) {
      var b = z.querySelector('.boutiques-publiques'); if (!b || INVITE) return; (r.data || []).forEach(function (x) { if (!/^https:\/\//.test(x.lien)) return; var a = el('a', 'bouton', x.titre); a.href = x.lien; a.target = '_blank'; a.rel = 'sponsored nofollow noopener'; b.appendChild(a); z.hidden = false; });
    });
    // Pays du visiteur, deviné par l'heure de son téléphone ; il peut le changer
    var FUSEAUX = {'Europe/Madrid': 'Espagne', 'Atlantic/Canary': 'Espagne', 'Europe/Paris': 'France', 'Europe/Berlin': 'Allemagne', 'Europe/Rome': 'Italie', 'Europe/Lisbon': 'Portugal', 'Europe/Brussels': 'Belgique', 'Europe/Amsterdam': 'Pays-Bas', 'Europe/Vienna': 'Autriche', 'Europe/Zurich': 'Suisse', 'Europe/London': 'Royaume-Uni', 'Europe/Warsaw': 'Pologne', 'America/New_York': 'États-Unis', 'America/Chicago': 'États-Unis', 'America/Los_Angeles': 'États-Unis', 'America/Denver': 'États-Unis', 'America/Toronto': 'Canada', 'America/Sao_Paulo': 'Brésil', 'America/Mexico_City': 'Mexique'};
    try { choix.value = FUSEAUX[Intl.DateTimeFormat().resolvedOptions().timeZone] || ''; } catch (e) {}
    choix.addEventListener('change', function () { choix.touche = true; lire(true); });
    plus.addEventListener('click', function () { lire(false); }); champ.addEventListener('input', function () { clearTimeout(attente); attente = setTimeout(function () { lire(true); }, 350); }); lire(true);
  })();
  // Vu en vidéo : un numéro par produit (data/vu-tiktok.json), prix et disponibilité lus en direct
  (function () {
    var g = document.getElementById('vu-tiktok'), f = document.querySelector('.vt-tete .vt-numero'); if (!g || !f || !window.supabase || !window.MAKCISS_CONFIG) return;
    var sb = sbPublic(), lg = (window.MakLangue && window.MakLangue.langue) || 'fr', etat = f.querySelector('[role=status]'), liste = [], num = function (n) { return 'N° ' + (n < 10 ? '0' : '') + n; };
    function suite(l) { var z = el('p', 'meta'); l.forEach(function (x) { z.appendChild(el('span', null, x)); z.appendChild(document.createTextNode(' ')); }); return z; }
    function dire(t) { etat.textContent = t; }
    function photo(x) { var c = window.MAK_RAYONS && window.MAK_RAYONS.esim(x.nom, x.image); if (c) return c; var i = el('img'); i.src = x.image; i.alt = ''; i.referrerPolicy = 'no-referrer'; return i; }
    function ouvrir(x) {
      var d = el('dialog', 'vt-fiche'), c = el('div'), titre = el('h2', null, x.nom), direct = !/tiktok\.com\/@[^\/]+\/?$/.test(x.lien), ordi = !(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      titre.id = 'vt-titre'; d.setAttribute('aria-labelledby', 'vt-titre'); if (/^https:\/\//.test(x.image || '')) d.appendChild(photo(x));
      c.appendChild(el('p', 'meta', num(x.n))); c.appendChild(titre); if (x.prix != null) c.appendChild(el('p', 'vt-prix', prixNet(x.prix, x.devise || 'EUR')));
      var v = /^Vendu par (.+?) sur TikTok Shop/.exec(x.description || ''), j = /Prix vu le (\d\d\/\d\d\/\d{4})/.exec(x.description || '');
      if (j) c.appendChild(suite(['Prix vu le', j[1] + '.', 'Le prix final est celui du vendeur.']));
      if (v) c.appendChild(suite(['Vendu et livré par', v[1]]));
      c.appendChild(el('p', 'meta', 'Publicité : MAKCISS peut recevoir une commission.'));
      if (!direct) {
        if (ordi) { var q = el('img', 'vt-qr'); q.src = '/assets/qr-vitrine-tiktok.png'; q.alt = 'Code QR de notre profil'; c.appendChild(q); }
        var ol = el('ol'); [ordi ? 'Scannez le code avec l’appareil photo du téléphone.' : 'Ouvrez notre profil avec le bouton ci-dessous.', 'Touchez « Vitrine ».', 'Choisissez le produit avec la même photo.'].forEach(function (t) { ol.appendChild(el('li', null, t)); }); c.appendChild(ol);
      }
      var inv = !membre(), chezV = /^https:\/\/makcisscapital\.com\/pa\//.test(x.lien), a = el('a', 'bouton bouton-plein', inv || chezV ? 'Acheter' : direct ? 'Acheter dans la boutique' : 'Ouvrir notre vitrine'), b = el('a', 'bouton bouton-ligne-sombre', 'Trouver un vendeur sur MAKCISS'), z = el('button', 'bouton bouton-ligne-sombre', 'Fermer');
      if (inv || chezV) { a.href = '/app.html#offre/' + x.id; if (inv) a.addEventListener('click', function () { retenir('/app.html#offre/' + x.id); }); } else { a.href = x.lien; a.target = '_blank'; a.rel = 'sponsored nofollow noopener'; } if (!inv && !chezV) a.addEventListener('click', function () { sb.rpc('clic_partenaire', {p_id: x.id}).then(function () {}, function () {}); });
      b.href = 'je-cherche.html#' + encodeURIComponent(x.nom); z.type = 'button'; z.addEventListener('click', function () { d.close(); });
      [a, b, z].forEach(function (e) { c.appendChild(e); }); d.appendChild(c); d.addEventListener('click', function (e) { if (e.target === d) d.close(); }); d.addEventListener('close', function () { d.remove(); }); document.body.appendChild(d); d.showModal();
    }
    function chercher(t) {
      var n = parseInt(t, 10), x = liste.filter(function (y) { return y.n === n; })[0];
      if (!x) return dire('Ce numéro n’existe pas. Regardez la fin de la vidéo.');
      if (!x.vivant) return dire('Ce produit n’est plus en vente. Regardez les autres.');
      dire('Le numéro est à la fin de la vidéo.'); ouvrir(x);
    }
    var panne = function () { g.textContent = ''; g.appendChild(el('p', 'meta', 'Les produits ne s’affichent pas. Réessayez dans un moment.')); };
    fetch('/data/vu-tiktok.json').then(function (r) { if (!r.ok) throw r; return r.json(); }).then(function (d) {
      liste = d.produits; return sb.rpc('numeros_video').then(function (r) { var vus = {}; liste.forEach(function (x) { vus[x.n] = 1; }); (r.data || []).forEach(function (x) { if (!vus[x.n]) liste.push(x); }); }, function () {});
    }).then(function () { return sb.from('produits_partenaires').select('id,titre,description,description_es,description_en,prix,devise,image,lien').eq('statut', 'publie').eq('complet', true).in('id', liste.map(function (x) { return x.id; }));
    }).then(function (r) {
      if (r.error) throw r.error; var par = {}; r.data.forEach(function (x) { if (/^https:\/\//.test(x.lien)) par[x.id] = x; });
      liste = liste.map(function (y) { var x = par[y.id] || {}; return {n: y.n, id: y.id, vivant: !!x.id, nom: y[lg] || x.titre, prix: x.prix, devise: x.devise, image: x.image, lien: x.lien, description: x['description_' + lg] || x.description}; });
      g.textContent = ''; var visibles = liste.filter(function (x) { return x.vivant; }); if (!visibles.length) { var rien = el('div'), vers = el('a', 'bouton bouton-plein', 'Voir les produits en vente'); vers.href = 'catalogue.html'; rien.style.gridColumn = '1 / -1'; rien.appendChild(el('p', null, 'Pas de produit en ce moment.')); rien.appendChild(vers); g.appendChild(rien); f.hidden = true; }
      visibles.forEach(function (x) { var b = el('button', 'carte-produit vt-carte'), i = el('div', 'carte-produit-image'), c = el('div', 'carte-produit-corps'); b.type = 'button'; if (/^https:\/\//.test(x.image || '')) { var p = photo(x); p.loading = 'lazy'; i.appendChild(p); }
        c.appendChild(el('p', 'meta', num(x.n))); c.appendChild(el('h3', null, x.nom)); if (x.prix != null) c.appendChild(el('p', 'prix', prixNet(x.prix, x.devise || 'EUR'))); b.appendChild(i); b.appendChild(c); b.addEventListener('click', function () { ouvrir(x); }); g.appendChild(b); });
      f.addEventListener('submit', function (e) { e.preventDefault(); chercher(f.n.value); });
      var q = new URLSearchParams(location.search).get('n'); if (q) { f.n.value = q.slice(0, 4); chercher(q); }
    }).catch(panne);
  })();
  function champR(lib, nom, type, plus) { var l = el('label', null, lib), i = el(type === 'zone' ? 'textarea' : 'input'); i.name = nom; if (type !== 'zone') i.type = type; else i.rows = 3; Object.keys(plus || {}).forEach(function (k) { i.setAttribute(k, plus[k]); }); l.appendChild(i); return l; }
  function ouvrirReservation(p, canal, place) {
    var sc = sbCompte(); sc.auth.getSession().then(function (r) {
      var se = r.data && r.data.session; if (!se) return place.replaceWith(boiteCompte('Connectez-vous pour commander', 'Le compte est gratuit. Il protège votre commande et vos informations. Vous revenez ici juste après.'));
      sc.from('profils').select('nom,telephone,statut').eq('id', se.user.id).maybeSingle().then(function (x) { var m = x.data;
        if (!m || m.statut !== 'actif') { var z = boiteCompte('Finissez d’ouvrir votre compte', 'Votre compte n’est pas encore ouvert. Ouvrez votre espace pour finir, puis revenez ici.'); z.querySelector('.bouton-indigo').remove(); z.querySelector('.bouton-plein').textContent = 'Ouvrir mon espace'; return place.replaceWith(z); }
        formReservation(sc, p, canal, place); var f = document.getElementById('reserver'); f.nom.value = m.nom || ''; f.telephone.value = m.telephone || ''; f.email.value = se.user.email || ''; });
    });
  }
  function formReservation(sb, p, canal, place) {
    var f = el('form', 'outil materiel-form'), m = el('p'), b = el('button', 'bouton bouton-plein', 'Demander ce produit'); b.type = 'submit'; m.setAttribute('role', 'alert'); f.id = 'reserver';
    f.appendChild(el('h2', null, 'Commander')); f.appendChild(el('p', 'meta', 'Nous confirmons d’abord que le produit est disponible, puis vous payez.'));
    var max = Math.min(p.stock_disponible || 20, 20);
    f.appendChild(champR('Quantité', 'quantite', 'number', {min: 1, max: max, value: 1, required: ''}));
    f.appendChild(champR('Votre nom', 'nom', 'text', {required: '', maxlength: 80, autocomplete: 'name'}));
    f.appendChild(champR('Téléphone (WhatsApp)', 'telephone', 'tel', {required: '', maxlength: 30, autocomplete: 'tel', placeholder: p.pays_livraison[0] === 'France' ? '+33 …' : '+34 …'}));
    f.appendChild(champR('Email, pour suivre votre commande (facultatif)', 'email', 'email', {maxlength: 160, autocomplete: 'email'}));
    f.appendChild(champR('Adresse, code postal et ville', 'adresse', 'zone', {required: '', minlength: 10, maxlength: 300, autocomplete: 'street-address'}));
    var lp = el('label', null, 'Pays'), sel = el('select'); sel.name = 'pays'; p.pays_livraison.forEach(function (x) { var o = el('option', null, x); o.value = x; sel.appendChild(o); }); lp.appendChild(sel); f.appendChild(lp);
    var c = el('label', 'materiel-case'), k = el('input'); k.type = 'checkbox'; k.required = true; k.name = 'accord'; c.appendChild(k); c.appendChild(el('span', null, 'MAKCISS peut utiliser ces informations pour me répondre et me livrer.')); f.appendChild(c);
    var piege = champR('Site', 'site', 'text', {tabindex: -1, autocomplete: 'off'}); piege.className = 'materiel-piege'; piege.setAttribute('aria-hidden', 'true'); f.appendChild(piege);
    var tot = el('p', 'fiche-prix'); var fr = 0, calc = function () { tot.textContent = 'Total : ' + prixNet(Math.max(1, +f.quantite.value || 1) * p.prix + fr, p.devise) + ', livraison comprise'; }; if (p.livraison) p.livraison.then(function (d) { fr = p.vendeur_type === 'proprietaire' ? 0 : Number(d.prix) || 0; calc(); }); f.quantite.addEventListener('input', calc); f.appendChild(tot); calc(); f.appendChild(b); f.appendChild(m);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var d = {}; new FormData(f).forEach(function (v, n) { d[n] = v; }); d.accord = k.checked; d.produit = p.id; d.canal = canal; d.langue = (window.MakLangue || {}).langue || 'fr'; if (d.telephone) { d.telephone = window.MK_TEL ? window.MK_TEL(d.telephone, d.pays) : d.telephone; if (window.MK_TEL_BON && !window.MK_TEL_BON(d.telephone)) { m.textContent = 'Écrivez le téléphone avec l’indicatif du pays, par exemple +34 ou +33'; m.scrollIntoView({block: 'center'}); return; } } b.disabled = true; m.textContent = '';
      sb.rpc('reserver_produit', {p: d}).then(function (r) { if (r.error) { b.disabled = false; m.textContent = clair(r.error.message); return; } var lu = new URLSearchParams(location.search).get('l') || document.documentElement.getAttribute('data-langue'); var va = function () { location.href = 'reservation.html' + (lu ? '?l=' + encodeURIComponent(lu) : '') + '#' + r.data; }, cv = null; try { cv = JSON.parse(localStorage.getItem('mk-createur') || '{}')[p.id]; } catch (x) {} if (cv && Date.now() - cv.le < 2592e6) sb.rpc('createur_attribuer', {p_code: cv.code, p_reservation: r.data}).then(va, va); else va(); });
    });
    place.replaceWith(f);
    var ga = document.getElementById('garantie'); if (ga) ga.textContent = p.vendeur_type !== 'proprietaire' ? 'Vendu et livré par ce vendeur vérifié. MAKCISS CAPITAL confirme, puis le vendeur confirme. Vous payez seulement après ; vous avez 14 jours après réception pour changer d’avis.' : 'Vendu par MAKCISS CAPITAL. Vous payez seulement après notre confirmation. Livré par transporteur ; vous avez 14 jours après réception pour changer d’avis.';
  }
  // Suivi d'une réservation : le jeton reste après le #, jamais envoyé au serveur du site
  var boiteR = document.getElementById('reservation');
  if (boiteR && window.supabase && window.MAKCISS_CONFIG) {
    var jr = location.hash.slice(1), sbR = sbCompte();
    var montrerR = function () {
      if (!/^[0-9a-f-]{36}$/.test(jr)) { boiteR.textContent = 'Réservation introuvable. Ouvrez le lien complet que vous avez reçu.'; return; }
      sbR.auth.getSession().then(function (q) { if (!q.data || !q.data.session) { boiteR.textContent = ''; boiteR.appendChild(boiteCompte('Connectez-vous pour voir votre commande', 'Seule la personne qui a commandé peut la voir.')); return; }
      sbR.rpc('lire_reservation', {p_jeton: jr}).then(function (r) {
        var d = r.data; boiteR.textContent = ''; if (r.error || !d) { boiteR.appendChild(el('p', null, r.error ? 'Connexion impossible. Rechargez la page.' : 'Réservation introuvable.')); return; }
        var T = {nouvelle: ['Réservation reçue', 'Nous vérifions que le produit est disponible, puis nous vous répondons avec la façon de payer.'], acceptee: ['C’est disponible !', 'Touchez le bouton pour payer. Votre colis part ensuite.'], paiement_declare: ['Paiement annoncé', 'Le vendeur vérifie qu’il a bien reçu l’argent.'], payee: ['Paiement reçu', 'Votre commande est en préparation.'], commandee: ['En route', 'Votre colis a été commandé et part vers vous.'], livree: ['Livré', 'Merci ! Vous avez 14 jours après réception pour changer d’avis.'], refusee: ['Non disponible', 'Désolé, nous ne pouvons pas vous livrer ce produit. Vous n’avez rien à payer.'], annulee: ['Réservation annulée', 'Vous n’avez rien à payer.']}[d.statut];
        if (d.chez_vendeur && d.statut === 'nouvelle') T = ['Le vendeur prépare sa réponse', 'MAKCISS a vérifié votre réservation. Le vendeur confirme maintenant qu’il peut vous livrer.']; boiteR.appendChild(el('h1', null, T[0])); boiteR.appendChild(el('p', null, T[1])); boiteR.appendChild(el('p', 'meta', 'Réservation n° ' + d.numero)); boiteR.appendChild(el('p', null, d.quantite + ' × ' + d.titre)); boiteR.appendChild(el('p', 'fiche-prix', Number(d.total).toLocaleString(LOC, {minimumFractionDigits: 2}) + ' ' + d.devise + ', livraison comprise'));
        if (d.suivi) boiteR.appendChild(el('p', null, 'Numéro de suivi : ' + d.suivi));
        var agir = function (a, info) { sbR.rpc('repondre_reservation', {p_jeton: jr, p_action: a, p_info: info || null}).then(function (x) { if (x.error) alert(clair(x.error.message)); montrerR(); }); };
        // Les coordonnées du vendeur ne sont jamais envoyées d'avance : le client accepté les demande, pendant 3 jours
        if (d.statut === 'acceptee' && !d.a_payer) boiteR.appendChild(el('p', null, 'Le délai de 3 jours est passé. Écrivez à contact@makcisscapital.com.'));
        if (d.a_payer) { var zp = el('div'), bp = el('button', 'bouton bouton-plein', d.carte ? 'Payer par carte, Apple Pay ou Google Pay' : 'Voir comment payer'); bp.type = 'button'; zp.appendChild(bp); boiteR.appendChild(zp);
          if (new URLSearchParams(location.search).get('carte') === 'retour') { bp.hidden = true; zp.appendChild(el('p', null, 'Merci. Nous attendons la confirmation du paiement : cette page se met à jour toute seule.')); if ((montrerR.n = (montrerR.n || 0) + 1) < 12) setTimeout(montrerR, 5000); else bp.hidden = false; }
          bp.onclick = function () { bp.disabled = true;
            if (d.carte) return fetch(window.MAKCISS_CONFIG.supabaseUrl + '/functions/v1/paiement', {method: 'POST', headers: {'Content-Type': 'application/json', apikey: window.MAKCISS_CONFIG.supabaseAnonKey}, body: JSON.stringify({jeton: jr})}).then(function (x) { return x.json(); }).then(function (x) { if (x.url) location.href = x.url; else { bp.disabled = false; alert(x.erreur); } }).catch(function () { bp.disabled = false; alert('Connexion impossible. Rechargez la page.'); });
            sbR.rpc('voir_paiement', {p_jeton: jr}).then(function (v) { if (v.error) { bp.disabled = false; return alert(clair(v.error.message)); } bp.hidden = true;
              (v.data.payer || []).forEach(function (x) { var z = el('div', 'carte-paiement'); z.setAttribute('data-langue-fixe', ''); z.setAttribute('translate', 'no'); z.appendChild(el('strong', null, x.nom)); var t = el('p', null, x.instructions); t.style.whiteSpace = 'pre-line'; z.appendChild(t); zp.appendChild(z); });
              zp.appendChild(el('p', 'meta', 'Écrivez « Réservation ' + d.numero + ' » avec votre paiement.')); zp.appendChild(el('p', 'meta', 'Ces coordonnées sont pour vous seul. Ne les partagez pas.'));
              if (v.data.vendeur) zp.appendChild(el('p', 'source', 'Vendeur : ' + v.data.vendeur.nom + ', ' + v.data.vendeur.adresse + (v.data.vendeur.nif ? ', ' + v.data.vendeur.nif : '') + ', contact@makcisscapital.com. Vous avez 14 jours après réception pour changer d’avis.'));
              var pa = el('button', 'bouton bouton-plein', 'J’ai payé'); pa.type = 'button'; pa.onclick = function () { agir('paye'); }; zp.appendChild(pa); }); }; }
        if (d.vendeur) { var qv = el('details'); qv.appendChild(el('summary', null, 'Informations légales du vendeur')); boiteR.appendChild(qv); } if (d.vendeur) qv.appendChild(el('p', 'source', 'Vendeur : ' + d.vendeur.nom + ', ' + d.vendeur.adresse + (d.vendeur.nif ? ', ' + d.vendeur.nif : '') + ', contact@makcisscapital.com. Vous avez 14 jours après réception pour changer d’avis.'));
        var ac = el('div', 'boutons'), g = el('button', 'bouton', navigator.share ? 'Garder ce lien' : 'Copier ce lien'); g.type = 'button'; g.onclick = function () { if (navigator.share) navigator.share({title: 'Ma réservation ' + d.numero, url: location.href}).catch(function () {}); else navigator.clipboard.writeText(location.href).then(function () { g.textContent = 'Lien copié'; }); }; ac.appendChild(g);
        if (d.statut === 'nouvelle' || d.statut === 'acceptee') { var an = el('button', 'bouton', 'Annuler'); an.type = 'button'; an.onclick = function () { if (confirm('Annuler cette réservation ?')) agir('annuler'); }; ac.appendChild(an); }
        boiteR.appendChild(ac); if (['nouvelle', 'acceptee', 'paiement_declare', 'payee', 'commandee'].indexOf(d.statut) >= 0) boiteR.appendChild(el('p', 'meta', 'Gardez ce lien : il montre où en est votre commande.'));
      }); });
    }; montrerR();
  }
  var fiche = document.getElementById('fiche-produit');
  if (fiche && window.supabase && window.MAKCISS_CONFIG) {
    var sbf = sbPublic(), idp = fiche.getAttribute('data-id') || new URLSearchParams(location.search).get('id');
    var pasTrouve = function () { fiche.innerHTML = ''; var v = el('div', 'vide-public'); v.appendChild(el('strong', null, 'Ce produit n’est plus en vente.')); var a = el('a', 'bouton bouton-plein', 'Voir le marché'); a.href = 'catalogue.html'; v.appendChild(a); fiche.appendChild(v); };
    if (!idp || !/^[0-9a-f-]{36}$/.test(idp)) pasTrouve();
    else sbf.from('produits').select('id,titre,description,prix,prix_barre,promo_fin,devise,unite,photos,categorie,pays_livraison,vendeur_id,vendeur_affiche,vendeur_pays,vendeur_note,vendeur_nb_avis,vendeur_type,stock_disponible').eq('id', idp).eq('statut', 'publie').maybeSingle().then(function (res) {
      var p = res.data; if (!p) return pasTrouve();
      document.title = p.titre + ' — MAKCISS CAPITAL';
      // Une vue par personne et par visite ; sans « then », l'appel ne part jamais
      var dejaVu = false; try { dejaVu = sessionStorage.getItem('vu-' + p.id) === '1'; sessionStorage.setItem('vu-' + p.id, '1'); } catch (e) { /* mémoire fermée */ }
      if (!dejaVu) sbf.rpc('produit_vue', {p_id: p.id}).then(function () {});
      fiche.innerHTML = '';
      var gal = el('div', 'fiche-photos');
      (p.photos && p.photos.length ? p.photos : [null]).forEach(function (c) {
        if (!c) { gal.appendChild(el('div', 'fiche-sans-photo', 'Pas de photo')); return; }
        var i = el('img'); i.src = sbf.storage.from('produits').getPublicUrl(c).data.publicUrl; i.alt = p.titre; i.loading = 'lazy'; gal.appendChild(i);
      });
      var info = el('div', 'fiche-info');
      info.appendChild(el('span', 'etiquette-secteur', p.categorie));
      info.appendChild(el('h1', null, p.titre));
      info.appendChild(el('p', 'fiche-prix', prixUnite(p)));
      if (remise(p)) { var pr = el('p', 'fiche-promo'); pr.appendChild(el('s', 'prix-barre', prixNet(p.prix_barre, p.devise))); pr.appendChild(el('span', 'badge-promo en-ligne', '-' + remise(p) + ' % jusqu’au ' + new Date(p.promo_fin).toLocaleDateString(LOC))); info.appendChild(pr); }
      var vend = el('a', 'fiche-vendeur'); vend.href = 'boutique.html?v=' + p.vendeur_id;
      vend.appendChild(el('strong', null, '✓ ' + (p.vendeur_affiche || 'Vendeur vérifié')));
      var dv = el('span'); [p.vendeur_pays, p.vendeur_nb_avis ? '★ ' + Number(p.vendeur_note).toFixed(1) + ' (' + p.vendeur_nb_avis + ' avis)' : 'Nouveau vendeur', 'Voir sa boutique ›'].filter(Boolean).forEach(function (x, i) { if (i) dv.appendChild(document.createTextNode(' · ')); dv.appendChild(el('span', null, x)); }); vend.appendChild(dv);
      info.appendChild(vend);
      if (p.pays_livraison && p.pays_livraison.length) info.appendChild(el('p', 'meta', 'Livraison : ' + p.pays_livraison.join(', ')));
      // Livraison claire : où, combien, quand
      var liv = el('ul', 'livraison-claire'); info.appendChild(liv);
      p.livraison = sbf.rpc('livraison_produit', {p_id: p.id}).then(function (r) { var d = r.data; if (!d) return {};
        var li = function (t) { liv.appendChild(el('li', null, t)); }, jour = function (n) { var t = new Date(); while (n > 0) { t.setDate(t.getDate() + 1); if (t.getDay() % 6) n--; } return t.toLocaleDateString(LOC, {day: 'numeric', month: 'long'}); };
        li({domicile: 'Livré chez vous', relais: 'À retirer au point relais ou à la poste', retrait: 'À retirer chez le vendeur'}[d.mode]);
        li(Number(d.prix) > 0 ? 'Livraison en plus : ' + prixNet(d.prix, d.devise) : 'Livraison comprise dans le prix');
        if (d.max) { li('Délai après l’envoi : ' + (d.min && d.min !== d.max ? d.min + '-' : '') + d.max + ' jours'); li('Payé aujourd’hui, reçu vers : ' + jour((d.min || d.max) + 1) + ' - ' + jour(d.max + 2)); }
        return d; });
      if (p.stock_disponible != null) info.appendChild(el('p', 'meta fiche-stock', p.stock_disponible > 0 ? p.stock_disponible + ' disponibles' : 'Rupture de stock'));
      var moyens = el('p', 'meta'); info.appendChild(moyens);
      sbf.rpc('moyens_vendeur', {p_vendeur: p.vendeur_id}).then(function (r) {
        // N'afficher que ce qui est possible : Bizum ne marche qu'en Espagne ; pas d'espèces pour un envoi depuis l'entrepôt du fournisseur
        var liste = (r.data || []).filter(function (m) { return !(m === 'Bizum' && (p.pays_livraison || []).indexOf('Espagne') < 0) && !(m === 'Espèces à la livraison' && /Expédié par notre fournisseur/.test(p.description || '')); });
        if (liste.length) moyens.textContent = 'Paiement accepté : ' + liste.join(', ') + ' (directement au vendeur)'; });
      var partage = boutonsPartage(fiche.getAttribute('data-id') ? location.origin + location.pathname : location.origin + '/produit.html?id=' + p.id, p.titre + ', ' + prixNet(p.prix, p.devise) + ' sur MAKCISS CAPITAL');
      var desc = el('p', 'fiche-description', p.description || ''); if (p.description) info.appendChild(desc);
      var lg = window.MakLangue && window.MakLangue.langue; if (lg === 'es') sbf.rpc('produit_traduit', {p_id: p.id, p_langue: lg}).then(function (r) { if (!r.data) return; partage.dire(r.data.titre + ', ' + prixNet(p.prix, p.devise) + ' en MAKCISS CAPITAL'); info.querySelector('h1').textContent = r.data.titre; document.title = r.data.titre + ' — MAKCISS CAPITAL'; desc.textContent = p.nonVendu ? r.data.description.split('\n\n')[0] : r.data.description + '\n\nEnvío incluido a España. Tienes 14 días desde la recepción para cambiar de opinión.'; });
      var canal = new URLSearchParams(location.search).get('s') || 'site'; if (codeCreateur) window.MK_HUMAIN(function () { sbf.rpc('createur_clic', {p_code: codeCreateur}).then(function () {}); }); if (canal !== 'site') window.MK_HUMAIN(function () { sbf.rpc('visite_canal', {p_produit: p.id, p_canal: canal, p_humain: true}).then(function () {}); });
      var actions = el('div', 'boutons');
      // Produit vendu par MAKCISS : réservation avec un compte, rien à payer avant l'accord
      // MAKCISS n'a pas de stock : ses fiches ne se commandent pas tant qu'un vendeur n'est pas trouvé
      sbf.rpc('pas_en_vente', {p_produit: p.id}).then(function (n) { if (n.data === true) {
        var av = el('div', 'outil'); av.appendChild(el('h2', null, 'Pas encore en vente')); av.appendChild(el('p', 'meta', 'Nous cherchons un vendeur pour ce produit. Dites-nous qu’il vous intéresse.'));
        var jv = el('a', 'bouton bouton-plein', 'Ce produit m’intéresse'); jv.href = 'je-cherche.html#' + encodeURIComponent(p.titre); av.appendChild(jv); actions.replaceWith(av);
        p.nonVendu = true; desc.textContent = desc.textContent.split('\n\n')[0]; [liv, moyens, vend, info.querySelector('.fiche-stock')].forEach(function (x) { if (x) x.remove(); });
        var g = document.getElementById('garantie'); if (g) g.remove(); var ac = document.querySelector('.barre-achat'); if (ac) ac.remove(); return; }
      sbf.rpc('vente_directe', {p_produit: p.id}).then(function (r) { if (r.data !== true) return;
        sbf.rpc('paiement_ouvert', {p_produit: p.id}).then(function (o) {
          if (o.data !== false) return ouvrirReservation(p, canal, actions);
          var av = el('div', 'outil'); av.appendChild(el('h2', null, 'Bientôt disponible dans votre pays')); av.appendChild(el('p', 'meta', 'Le paiement n’est pas encore ouvert pour ce pays. Dites-nous que ce produit vous intéresse : nous vous écrirons.'));
          var jv = el('a', 'bouton bouton-plein', 'Ce produit m’intéresse'); jv.href = 'je-cherche.html#' + encodeURIComponent(p.titre); av.appendChild(jv); actions.replaceWith(av);
        }); });
      });
      var cmd = el('a', 'bouton bouton-plein', 'Commander'); cmd.href = 'app.html#produit/' + p.id; actions.appendChild(cmd);
      var ecr = el('a', 'bouton bouton-indigo', 'Écrire au vendeur'); ecr.href = 'app.html#produit/' + p.id; actions.appendChild(ecr);
      info.appendChild(actions);
      var garantie = el('p', 'aide-publique', 'Vous payez le vendeur directement. MAKCISS CAPITAL ne garde jamais votre argent. ' + (/Expédié par notre fournisseur/.test(p.description || '') ? 'Envoi par transporteur.' : 'Livraison confirmée par une photo du livreur.')); garantie.id = 'garantie'; info.appendChild(garantie);
      info.appendChild(partage);
      var bloc = el('div', 'fiche-grille'); bloc.appendChild(gal); bloc.appendChild(info); fiche.appendChild(bloc);
    });
  }

  // ---------- Boutique publique d'un vendeur ----------
  try {
  var boutique = document.getElementById('boutique');
  if (boutique && window.supabase && window.MAKCISS_CONFIG) {
    var sbb = sbPublic(), idv = new URLSearchParams(location.search).get('v'), gb = document.getElementById('boutique-grille');
    if (!idv || !/^[0-9a-f-]{36}$/.test(idv)) boutique.innerHTML = '<div class="page-vide"><h1>Boutique introuvable</h1><p>Le lien est peut-être incomplet, ou cette boutique a fermé.</p><div class="boutons"><a class="bouton bouton-plein" href="catalogue.html">Voir tous les produits</a><a class="bouton bouton-ligne-sombre" href="je-cherche.html">Je cherche un produit</a></div></div>';
    else sbb.from('produits').select('id,titre,prix,prix_barre,devise,unite,photos,categorie,pays_livraison,vendeur_affiche,vendeur_pays,vendeur_note,vendeur_nb_avis,vendeur_type').eq('vendeur_id', idv).eq('statut', 'publie').order('cree_le', {ascending: false}).limit(120).then(function (res) {
      var l = chezMoiDabord(res.data || []); boutique.innerHTML = '';
      if (!l.length) { boutique.appendChild(el('p', 'radar-etat', 'Cette boutique prépare ses premiers produits.')); var jc = el('a', 'bouton bouton-plein', 'Dites-nous ce que vous cherchez'); jc.href = 'je-cherche.html'; boutique.appendChild(jc); return; }
      var v = l[0]; document.title = (v.vendeur_affiche || 'Boutique') + ' — MAKCISS CAPITAL';
      var tete = el('div', 'boutique-tete');
      var av = el('div', 'boutique-avatar', (v.vendeur_affiche || 'M').trim().charAt(0).toUpperCase()); if (v.vendeur_type === 'proprietaire') { av.textContent = ''; var lo = el('img'); lo.src = 'assets/icone-192.png'; lo.alt = ''; av.appendChild(lo); } tete.appendChild(av);
      var t = el('div'); t.appendChild(el('h1', null, v.vendeur_affiche || 'Boutique'));
      t.appendChild(morceaux('meta', ['✓ Vendeur vérifié', v.vendeur_pays, v.vendeur_nb_avis ? '★ ' + Number(v.vendeur_note).toFixed(1) + ' (' + v.vendeur_nb_avis + ' avis)' : null, l.length + ' produit' + (l.length > 1 ? 's' : '')]));
      t.appendChild(boutonsPartage(location.origin + '/boutique.html?v=' + idv, LOC === 'es-ES' ? 'Descubre la tienda ' + (v.vendeur_affiche || '') + ' en MAKCISS CAPITAL' : 'Découvrez la boutique ' + (v.vendeur_affiche || '') + ' sur MAKCISS CAPITAL'));
      tete.appendChild(t); boutique.appendChild(tete);
      l.forEach(function (p) { gb.appendChild(carteVraie(sbb, p)); });
    });
  }

  } catch (e) { if (window.console) console.error(e); }
  // ---------- MAKCISS TV publique : regarder et partager sans compte ----------
  try {
  var tvp = document.getElementById('tv-public');
  // Une seule MAKCISS TV : l'ancienne page ouvre celle de l'application, à la même vidéo
  if (tvp) { var vv = new URLSearchParams(location.search), idv0 = vv.get('v') || ''; location.replace('/app.html' + (vv.get('l') ? '?l=' + encodeURIComponent(vv.get('l')) : '') + '#tv' + (/^[a-z0-9-]+$/.test(idv0) ? '/v-' + idv0 : '')); }
  if (false && tvp && window.supabase && window.MAKCISS_CONFIG) {
    var sbt = sbPublic(), vSeule = new URLSearchParams(location.search).get('v'), vues = {};
    var req = sbt.from('videos').select('id,titre,legende,chemin,produit_id,auteur_affiche,nb_jaime,nb_vues,cree_le').eq('statut', 'publie').order('cree_le', {ascending: false}).limit(40);
    Promise.all([req, window.MakTV ? window.MakTV.autres(sbt, false).catch(function () { return []; }) : Promise.resolve([])]).then(function (rr) {
      var res = rr[0], autresCartes = rr[1], cartesV = [];
      var l = res.data || []; tvp.innerHTML = '';
      l = l.filter(function (x) { return !/\/ia-/.test(x.chemin); });
      if (vSeule) { var i = l.findIndex(function (x) { return x.id === vSeule; }); if (i > 0) l.unshift(l.splice(i, 1)[0]); }
      if (!l.length && !autresCartes.length) {
        var v = el('div', 'vide-public'); v.appendChild(el('strong', null, 'Les premières vidéos arrivent.'));
        v.appendChild(el('p', null, 'Vendeurs : filmez votre produit, votre boutique ou une livraison. Après vérification, tout le monde la verra ici.'));
        var a = el('a', 'bouton bouton-plein', 'Publier ma vidéo'); a.href = 'app.html#tv'; v.appendChild(a); tvp.appendChild(v); return;
      }
      l.forEach(function (x) {
        var carte = el('article', 'tv-carte' + (/\/ia-/.test(x.chemin) ? ' tv-titre-incruste' : ''));
        var vid = document.createElement('video'); vid.src = sbt.storage.from('videos').getPublicUrl(x.chemin).data.publicUrl;
        vid.playsInline = true; vid.loop = true; vid.muted = true; vid.preload = 'metadata'; vid.dataset.id = x.id; vid.setAttribute('playsinline', '');
        vid.addEventListener('click', function () { vid.paused ? vid.play() : vid.pause(); });
        carte.dataset.membre = '1'; carte.dataset.cle = x.id; carte.appendChild(vid);
        carte.addEventListener('tv-vue', function () { if (!vues[x.id]) { vues[x.id] = 1; sbt.rpc('video_vue', {p_id: x.id}).then(function () {}); } });
        var info = el('div', 'tv-infos'); info.appendChild(el('strong', null, x.auteur_affiche || 'Vendeur MAKCISS')); info.appendChild(el('h3', null, x.titre));
        if (window.MakTV) window.MakTV.detail(info, x.legende); else if (x.legende) info.appendChild(el('p', null, x.legende));
        if (x.produit_id) { var vp = el('a', 'bouton bouton-plein', 'Voir le produit'); vp.href = 'produit.html?id=' + x.produit_id; info.appendChild(vp); }
        carte.appendChild(info);
        var act = el('div', 'tv-actions');
        if (window.MakTV) act.appendChild(window.MakTV.boutonSon());
        var lien = location.origin + '/tv.html?v=' + x.id;
        if (window.MakTV) {
          var pt = window.MakTV.action('partager', 'Partager'); pt.addEventListener('click', function () { window.MakTV.partager(x.titre, lien); }); act.appendChild(pt);
          var ins = el('a', 'tv-bouton tv-bouton-ico tv-inscrire'); ins.href = 'app.html#inscription'; ins.innerHTML = window.MakTV.ico('inscrire') + '<span class="tv-libelle">S’inscrire</span>'; ins.setAttribute('aria-label', 'Inscription gratuite'); act.appendChild(ins);
        }
        act.appendChild(el('span', 'tv-vues', '♥ ' + x.nb_jaime + ' · 👁 ' + x.nb_vues));
        carte.appendChild(act); cartesV.push(carte);
      });
      var filTV = window.MakTV ? window.MakTV.melanger(cartesV, autresCartes) : cartesV;
      if (vSeule) { var iv = filTV.findIndex(function (c) { return c.dataset.cle === vSeule; }); if (iv > 0) filTV.unshift(filTV.splice(iv, 1)[0]); }
      filTV.forEach(function (c) { tvp.appendChild(c); });
      if (window.MakTV && window.MakTV.antenne) window.MakTV.antenne(tvp);
    });
  }

  } catch (e) { if (window.console) console.error(e); }
  // ---------- Le marché en direct : achats ouverts par secteur (chiffres publics, jamais de nom d'acheteur) ----------
  try {
  var direct = document.getElementById('marche-direct');
  if (direct && window.supabase && window.MAKCISS_CONFIG) {
    // Icônes au trait (même famille que l'application)
    var ICONES = {"Automobile et pièces": "M5 17h14v-5l-2-5H7l-2 5zM5 12h14M7 20a1 1 0 1 0 0-2M17 20a1 1 0 1 0 0-2", "Électronique": "M7 2h10v20H7zM11 18h2", "Machines et équipements": "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1", "Maison et mobilier": "M4 10V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M2 11a2 2 0 0 1 4 0v3h12v-3a2 2 0 0 1 4 0v6H2zM5 17v2M19 17v2", "Agroalimentaire": "M2 12h20a10 10 0 0 1-20 0zM7 12a5 5 0 0 1 10 0", "Matériaux de construction": "M3 4h18v16H3zM3 9h18M3 14h18M9 4v5M15 9v5M9 14v6", "Textile et mode": "M20.4 6.6 16 4a4 4 0 0 1-8 0L3.6 6.6 5 11h2v9h10v-9h2z", "Agriculture et matières premières": "M12 22V10M12 10c0-4 3-6 7-6 0 4-3 6-7 6zM12 14c0-3-2-5-6-5 0 3 2 5 6 5z", "Cosmétiques et beauté": "M12 22c4 0 7-3 7-7 0-4-3-6-4-9-1 2-2 3-4 4 0-2-1-4-2-5-1 4-4 6-4 10 0 4 3 7 7 7z"};
    sbPublic().rpc('marche_en_direct').then(function (r) {
      var d = r.data; if (!d || !d.total) { direct.hidden = true; return; }
      direct.querySelector('.direct-titre').textContent = Number(d.total).toLocaleString(LOC) + ' achats ouverts dans ' + d.pays + ' pays';
      var g = direct.querySelector('.direct-grille'); g.innerHTML = '';
      (d.secteurs || []).forEach(function (s) {
        var c = el('a', 'direct-carte'); c.href = 'app.html#inscription-vendeur';
        var ic = el('span', 'direct-icone'); ic.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (ICONES[s.secteur] || 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8') + '"/></svg>'; c.appendChild(ic);
        c.appendChild(el('strong', null, s.secteur));
        c.appendChild(el('span', 'direct-nombre', s.achats + ' achats · ' + s.pays + ' pays'));
        c.appendChild(el('span', 'direct-place', s.vendeurs ? s.vendeurs + ' vendeur(s) MAKCISS' : 'Place libre : soyez le premier vendeur'));
        g.appendChild(c);
      });
      direct.hidden = false; direct.removeAttribute('aria-busy');
    }, function () { direct.hidden = true; });
  } else if (direct) direct.hidden = true;
  } catch (e) { if (window.console) console.error(e); }



  // Livraison et prix « chez vous » (calculés par le moteur selon le pays du visiteur)
  window.MakLivraison = function (x) {
    var l = x.livraison || [];
    if (l.indexOf('Monde') >= 0) return 'Livraison dans le monde entier';
    if (l.indexOf('Local') >= 0) return 'Livraison en ' + x.pays + ' seulement';
    return 'Livraison : ' + [x.pays].concat(l).join(', ');
  };
  window.MakPrixChezVous = function (x) { return x.prix_visiteur ? '≈ ' + Number(x.prix_visiteur).toLocaleString(LOC) + ' ' + x.devise_visiteur : ''; };

  // ---------- Galerie mondiale d'EXEMPLES (images dessinées par l'IA MAKCISS, jamais à vendre) ----------
  try {
  var MOTEUR = 'https://makcisscapital-site.makancissoko999.workers.dev';
  var boite = null;
  function ouvrir(x) {
    if (!boite) {
      boite = document.createElement('dialog'); boite.className = 'galerie-boite';
      boite.addEventListener('click', function (e) { if (e.target === boite) boite.close(); });
      document.body.appendChild(boite);
    }
    boite.innerHTML = '';
    var fermer = el('button', 'galerie-fermer', '✕'); fermer.type = 'button'; fermer.setAttribute('aria-label', 'Fermer'); fermer.addEventListener('click', function () { boite.close(); });
    var img = document.createElement('img'); img.src = MOTEUR + x.image; img.alt = x.titre;
    var info = el('div', 'galerie-boite-info');
    info.appendChild(el('span', 'badge-exemple', 'EXEMPLE'));
    info.appendChild(el('h3', null, x.titre));
    info.appendChild(el('p', 'galerie-lieu', '📍 ' + x.ville + ', ' + x.pays + ' · ' + x.categorie));
    info.appendChild(el('p', 'galerie-prix', 'Prix indicatif : ' + prixUnite(x)));
    if (x.prix_visiteur) info.appendChild(el('p', 'galerie-chez-vous', 'Soit ' + window.MakPrixChezVous(x) + ' dans votre monnaie'));
    info.appendChild(el('p', x.livrable ? 'galerie-livrable oui' : 'galerie-livrable', (x.livrable ? '🚚 Livrable chez vous · ' : '🌍 ') + window.MakLivraison(x)));
    info.appendChild(el('p', 'galerie-note', 'Image d’exemple dessinée par l’IA MAKCISS : ce produit n’est pas à vendre. Il montre ce que vous pouvez vendre ou acheter ici.'));
    var a = el('a', 'bouton bouton-plein', 'Vendre un produit comme celui-ci'); a.href = 'app.html#inscription-vendeur';
    var tv = el('a', 'bouton', '📺 Voir sur MAKCISS TV'); tv.href = 'tv.html';
    var b = el('a', 'bouton', 'Je cherche ce produit'); b.href = 'app.html#inscription';
    var act = el('div', 'galerie-boite-actions'); act.appendChild(a); act.appendChild(b); act.appendChild(tv); info.appendChild(act);
    boite.appendChild(fermer); boite.appendChild(img); boite.appendChild(info);
    if (boite.showModal) boite.showModal(); else boite.setAttribute('open', '');
  }
  window.MakOuvrir = ouvrir;
  // Venu de MAKCISS TV : on ouvre directement la fiche du produit
  var exDemande = new URLSearchParams(location.search).get('ex');
  if (exDemande && /^[a-z]{2}-\d{4}$/.test(exDemande)) {
    fetch(MOTEUR + '/api/exemples?n=1&id=' + exDemande).then(function (r) { return r.json(); }).then(function (d) { if (d.items && d.items[0]) ouvrir(d.items[0]); }).catch(function () {});
  }
  document.querySelectorAll('[data-galerie]').forEach(function (sec) {
    var grille = sec.querySelector('.galerie-grille'), plus = sec.querySelector('.galerie-plus'), compte = sec.querySelector('.galerie-compte');
    var lie = sec.getAttribute('data-lie') === 'catalogue';
    var fc = lie ? document.getElementById('cat-categorie') : sec.querySelector('.galerie-cat'), fp = sec.querySelector('.galerie-pays');
    var fq = lie ? document.getElementById('cat-texte') : null;
    if (lie && sec.querySelector('.galerie-cat')) sec.querySelector('.galerie-cat').parentNode.removeChild(sec.querySelector('.galerie-cat'));
    var n = parseInt(sec.getAttribute('data-n') || '24', 10), page = 0;
    function carte(x) {
      var c = el('button', 'galerie-carte'); c.type = 'button';
      c.setAttribute('aria-label', 'Exemple : ' + x.titre + ', ' + x.ville + ', ' + x.pays);
      var f = el('span', 'galerie-photo');
      var img = document.createElement('img'); img.loading = 'lazy'; img.decoding = 'async'; img.alt = ''; img.src = MOTEUR + x.image;
      f.appendChild(img); f.appendChild(el('span', 'badge-exemple', 'EXEMPLE'));
      c.appendChild(f);
      var t = el('span', 'galerie-texte');
      t.appendChild(el('strong', null, x.titre));
      t.appendChild(el('span', 'galerie-lieu', '📍 ' + x.ville + ', ' + x.pays));
      t.appendChild(el('span', 'galerie-prix', prixNet(x.prix, x.devise)));
      if (x.prix_visiteur) t.appendChild(el('span', 'galerie-chez-vous', window.MakPrixChezVous(x)));
      if (x.livrable) f.appendChild(el('span', 'badge-livrable', '🚚 Livrable chez vous'));
      c.appendChild(t);
      c.addEventListener('click', function () { ouvrir(x); });
      return c;
    }
    function charger(ajout) {
      var q = '?n=' + n + '&page=' + page + (fc && fc.value ? '&categorie=' + encodeURIComponent(fc.value) : '') + (fp && fp.value ? '&pays=' + encodeURIComponent(fp.value) : '') + (fq && fq.value.trim() ? '&q=' + encodeURIComponent(fq.value.trim()) : '');
      if (ajout && sec._enCours) return; sec._enCours = true;
      fetch(MOTEUR + '/api/exemples' + q).then(function (r) { if (!r.ok) throw new Error(); return r.json(); }).then(function (d) {
        if (!ajout) grille.innerHTML = '';
        if (!d.prets) { sec.hidden = true; return; }
        sec.hidden = false;
        if (compte) compte.textContent = d.prets.toLocaleString(LOC) + ' exemples déjà dessinés sur ' + Number(d.objectif).toLocaleString(LOC) + ', de nouveaux chaque jour.';
        (d.items || []).forEach(function (x) { grille.appendChild(carte(x)); });
        if (!d.items.length && !ajout) grille.appendChild(el('p', 'galerie-vide', 'Pas encore d’exemple pour ce choix : l’IA en dessine de nouveaux chaque jour.'));
        if (plus) plus.hidden = (page + 1) * n >= d.total;
        sec._enCours = false;
      }).catch(function () { sec._enCours = false; if (!ajout) sec.hidden = true; });
    }
    if (plus) plus.addEventListener('click', function () { page++; charger(true); });
    // Défilement sans fin : la suite arrive toute seule quand on approche du bas
    if (plus && lie && 'IntersectionObserver' in window) new IntersectionObserver(function (es) { if (es[0].isIntersecting && !plus.hidden && !sec._enCours) plus.click(); }, {rootMargin: '600px'}).observe(plus);
    [fc, fp].forEach(function (s) { if (s) s.addEventListener('change', function () { page = 0; charger(false); }); });
    var mq; if (fq) fq.addEventListener('input', function () { clearTimeout(mq); mq = setTimeout(function () { page = 0; charger(false); }, 350); });
    charger(false);
  });
  } catch (e) { if (window.console) console.error(e); }


  // ---------- Catalogue intelligent : catégories en images, recherche à la voix ----------
  try {
  var puces = document.querySelectorAll('.cat-puce'), selCat = document.getElementById('cat-categorie'), champ = document.getElementById('cat-texte');
  if (puces.length && selCat) {
    function marquer() { puces.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-cat') === selCat.value)); }); }
    puces.forEach(function (b) {
      b.addEventListener('click', function () {
        selCat.value = b.getAttribute('data-cat'); marquer();
        selCat.dispatchEvent(new Event('change'));
        b.scrollIntoView({behavior: 'smooth', inline: 'center', block: 'nearest'});
      });
    });
    setTimeout(marquer, 0);
  }
  var effacer = document.getElementById('cat-effacer');
  if (champ && effacer) {
    var maj = function () { effacer.hidden = !champ.value; };
    champ.addEventListener('input', maj); maj();
    effacer.addEventListener('click', function () { champ.value = ''; maj(); champ.dispatchEvent(new Event('input')); champ.focus(); });
  }
  var micro = document.getElementById('cat-micro'), Reco = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (micro && champ && Reco) {
    micro.hidden = false;
    micro.addEventListener('click', function () {
      var r = new Reco(), l = (document.documentElement.lang || 'fr').slice(0, 2);
      r.lang = l === 'es' ? 'es-ES' : l === 'en' ? 'en-US' : 'fr-FR'; r.interimResults = true; r.maxAlternatives = 1;
      micro.classList.add('ecoute'); micro.setAttribute('aria-label', 'J’écoute…');
      r.onresult = function (e) { champ.value = Array.prototype.map.call(e.results, function (x) { return x[0].transcript; }).join(' ').replace(/[.?!]$/, ''); champ.dispatchEvent(new Event('input')); };
      r.onend = r.onerror = function () { micro.classList.remove('ecoute'); micro.setAttribute('aria-label', 'Chercher en parlant'); };
      try { r.start(); } catch (e) { micro.classList.remove('ecoute'); }
    });
  }
  } catch (e) { if (window.console) console.error(e); }


  // ---------- Vitrine façon application média : à la une, histoires, rangées par catégorie et par pays ----------
  try {
  var vit = document.getElementById('vitrine'), vrais = document.getElementById('vrais-produits');
  if (vrais && window.supabase && window.MAKCISS_CONFIG) {
    var sbV = sbPublic(), montrer = function () { var x = document.getElementById('exemples'); if (x) x.hidden = false; };
    sbV.from('produits').select('id,titre,prix,devise,unite,photos,pays_livraison').eq('statut', 'publie').order('cree_le', {ascending: false}).limit(60).then(function (r) {
      var l = chezMoiDabord(r.data || []); vrais.innerHTML = ''; var mx = +vrais.getAttribute('data-max') || 60; l.slice(0, mx).forEach(function (p) { vrais.appendChild(carteVraie(sbV, p)); }); if (!l.length) vrais.closest('section').hidden = true; document.querySelectorAll('[data-parcours-achat]').forEach(function (x) { x.hidden = (x.getAttribute('data-parcours-achat') === 'reserver') !== !!l.length; }); if (l.length < 6) montrer();
    }, montrer);
  }
  if (vit) {
    var MOT = 'https://makcisscapital-site.makancissoko999.workers.dev';
    var cSel = document.getElementById('cat-categorie'), cTxt = document.getElementById('cat-texte');
    var DRAP = {'Mali': '🇲🇱', 'Sénégal': '🇸🇳', 'Côte d\'Ivoire': '🇨🇮', 'Maroc': '🇲🇦', 'Nigeria': '🇳🇬', 'France': '🇫🇷', 'Espagne': '🇪🇸', 'Chine': '🇨🇳', 'Inde': '🇮🇳', 'Brésil': '🇧🇷'};
    var COURT = {}; document.querySelectorAll('.cat-puce').forEach(function (b) { COURT[b.getAttribute('data-cat')] = b.textContent.trim(); });
    function mode() {
      var recherche = (cTxt && cTxt.value.trim()) || (cSel && cSel.value);
      document.body.classList.toggle('cat-mode-vitrine', !recherche);
    }
    function choisirCat(c) {
      var b = document.querySelector('.cat-puce[data-cat="' + c.replace(/"/g, '') + '"]');
      if (b) b.click(); window.scrollTo({top: 0, behavior: 'smooth'});
    }
    function carte(x, grand) {
      var c = el('button', grand ? 'une-carte' : 'v-carte'); c.type = 'button';
      c.setAttribute('aria-label', 'Exemple : ' + x.titre + ', ' + x.ville + ', ' + x.pays);
      var img = document.createElement('img'); img.src = MOT + x.image; img.alt = ''; img.decoding = 'async'; if (!grand) img.loading = 'lazy';
      c.appendChild(img);
      c.appendChild(el('span', 'badge-exemple', 'EXEMPLE'));
      var t = el('span', 'v-texte');
      if (grand) t.appendChild(el('span', 'v-sur', (COURT[x.categorie] || x.categorie)));
      t.appendChild(el('strong', null, x.titre));
      t.appendChild(el('span', 'v-lieu', (DRAP[x.pays] || '📍') + ' ' + x.ville + ', ' + x.pays));
      t.appendChild(el('span', 'v-prix', prixNet(x.prix, x.devise)));
      if (x.prix_visiteur) t.appendChild(el('span', 'v-chez-vous', window.MakPrixChezVous(x)));
      if (x.livrable) c.appendChild(el('span', 'badge-livrable', '🚚 Livrable chez vous'));
      c.appendChild(t);
      c.addEventListener('click', function () { if (window.MakOuvrir) window.MakOuvrir(x); });
      return c;
    }
    function rangee(titre, items, action) {
      if (!items || items.length < 2) return null;
      var r = el('section', 'rangee'), h = el('div', 'rangee-tete');
      h.appendChild(el('h2', null, titre));
      if (action) { var v = el('button', 'rangee-tout', 'Voir tout'); v.type = 'button'; v.addEventListener('click', action); h.appendChild(v); }
      r.appendChild(h);
      var piste = el('div', 'rangee-piste'); items.forEach(function (x) { piste.appendChild(carte(x)); });
      r.appendChild(piste); return r;
    }
    fetch(MOT + '/api/vitrine').then(function (r) { if (!r.ok) throw new Error(); return r.json(); }).then(function (d) {
      if (!d.prets) { vit.hidden = true; if (vit.hasAttribute('data-apercu')) vit.closest('section').hidden = true; document.body.classList.remove('cat-mode-vitrine'); return; }
      // Page d'accueil des visiteurs : une seule rangée d'exemples (tout le reste est dans le Marché des membres)
      if (vit.hasAttribute('data-apercu')) {
        var zA = vit.querySelector('.rangees'); zA.innerHTML = '';
        var nA = rangee('Nouveautés', (d.nouveautes || []).slice(0, 10)); if (nA) zA.appendChild(nA);
        return;
      }
      // À la une : carrousel qui défile tout seul
      var piste = vit.querySelector('.une-piste'), points = vit.querySelector('.une-points');
      piste.innerHTML = '';
      d.une.forEach(function (x, i) {
        piste.appendChild(carte(x, true));
        var p = el('button', 'une-point'); p.type = 'button'; p.setAttribute('aria-label', 'Image ' + (i + 1));
        p.addEventListener('click', function () { piste.scrollTo({left: piste.clientWidth * i, behavior: 'smooth'}); });
        points.appendChild(p);
      });
      var actif = 0;
      function marque() { actif = Math.round(piste.scrollLeft / Math.max(1, piste.clientWidth)); points.querySelectorAll('.une-point').forEach(function (p, i) { p.classList.toggle('actif', i === actif); }); }
      piste.addEventListener('scroll', function () { window.requestAnimationFrame(marque); }); marque();
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && d.une.length > 1) {
        var touche = false; piste.addEventListener('pointerdown', function () { touche = true; });
        setInterval(function () { if (touche || document.hidden || !document.body.classList.contains('cat-mode-vitrine')) return; piste.scrollTo({left: piste.clientWidth * ((actif + 1) % d.une.length), behavior: 'smooth'}); }, 5000);
      }
      // Histoires : une bulle par catégorie
      var hist = vit.querySelector('.histoires'); hist.innerHTML = '';
      d.categories.forEach(function (g) {
        var b = el('button', 'histoire'); b.type = 'button';
        var anneau = el('span', 'histoire-anneau'), im = document.createElement('img'); im.src = MOT + g.items[0].image; im.alt = ''; im.loading = 'lazy';
        anneau.appendChild(im); b.appendChild(anneau); b.appendChild(el('span', 'histoire-nom', COURT[g.nom] || g.nom));
        b.addEventListener('click', function () { choisirCat(g.nom); });
        hist.appendChild(b);
      });
      // Rangées : nouveautés, puis chaque catégorie, puis chaque pays
      var zone = vit.querySelector('.rangees'); zone.innerHTML = '';
      if (d.visiteur && d.chez_vous) { var cv = rangee('Livrable chez vous · ' + (DRAP[d.visiteur.nom] || '📍') + ' ' + d.visiteur.nom, d.chez_vous); if (cv) { cv.classList.add('rangee-chez-vous'); zone.appendChild(cv); } }
      var n1 = rangee('Nouveautés du monde', d.nouveautes); if (n1) zone.appendChild(n1);
      d.categories.forEach(function (g) { var r = rangee(COURT[g.nom] || g.nom, g.items, function () { choisirCat(g.nom); }); if (r) zone.appendChild(r); });
      d.pays.forEach(function (g) { var r = rangee((DRAP[g.nom] || '') + ' ' + g.nom, g.items); if (r) zone.appendChild(r); });
      vit.querySelector('.vitrine-compte').textContent = Number(d.prets).toLocaleString(LOC) + ' exemples déjà dessinés sur ' + Number(d.objectif).toLocaleString(LOC) + ', de nouveaux chaque jour.';
    }).catch(function () { vit.hidden = true; if (vit.hasAttribute('data-apercu')) vit.closest('section').hidden = true; document.body.classList.remove('cat-mode-vitrine'); });
    if (cTxt) cTxt.addEventListener('input', mode);
    if (cSel) cSel.addEventListener('change', mode);
    mode();
  }
  } catch (e) { if (window.console) console.error(e); }

  // ---------- Désinscription : l'adresse n'est plus jamais contactée ----------
  // Confier du matériel : combien d'acheteurs, dépôt sans compte, suivi par lien privé
  var matR = document.getElementById('materiel-recherche');
  if (matR && window.supabase && window.MAKCISS_CONFIG) {
    var sbm = sbPublic(), matF = document.getElementById('materiel-form'), matN = document.getElementById('mat-nb'), matP = document.getElementById('mat-pays');
    var nomPays = function (c) {
      var A3 = {ALB: 'AL', AUT: 'AT', BEL: 'BE', BGR: 'BG', CAN: 'CA', CHE: 'CH', CYP: 'CY', CZE: 'CZ', DEU: 'DE', DNK: 'DK', ESP: 'ES', EST: 'EE', FIN: 'FI', FRA: 'FR', GHA: 'GH', GRC: 'GR', HRV: 'HR', HUN: 'HU', IRL: 'IE', ISL: 'IS', ITA: 'IT', JOR: 'JO', LTU: 'LT', LUX: 'LU', LVA: 'LV', MDA: 'MD', MKD: 'MK', MLT: 'MT', NLD: 'NL', NOR: 'NO', POL: 'PL', PRT: 'PT', ROU: 'RO', SVK: 'SK', SVN: 'SI', SWE: 'SE', TUR: 'TR', UKR: 'UA', GBR: 'GB'};
      try { return A3[c] ? new Intl.DisplayNames([LOC], {type: 'region'}).of(A3[c]) : c; } catch (e) { return c; }
    };
    var suivi = document.getElementById('materiel-suivi'), jm = new URLSearchParams(location.hash.slice(1)).get('suivi');
    var montrerSuivi = function (jeton) {
      document.getElementById('materiel-depot').hidden = true; suivi.hidden = false; suivi.textContent = 'Un instant…';
      sbm.rpc('suivre_materiel', {p_jeton: jeton}).then(function (r) {
        suivi.textContent = ''; var d = r.data;
        if (r.error || !d) { suivi.appendChild(el('p', null, 'Lien introuvable. Vérifiez l’adresse complète.')); return; }
        suivi.appendChild(el('h2', null, d.produit));
        suivi.appendChild(el('p', null, ({nouveau: 'Reçu : MAKCISS le vérifie.', actif: 'Vérifié : la recherche continue jour et nuit.', refuse: 'Refusé par MAKCISS.', retire: 'Retiré : vos coordonnées sont effacées.', conclu: 'Vente conclue.'})[d.statut]));
        if (d.motif) suivi.appendChild(el('p', 'source', d.motif));
        if (d.statut === 'nouveau' || d.statut === 'actif') {
          suivi.appendChild(el('p', 'resultat', String(d.acheteurs.length)));
          suivi.appendChild(el('p', null, d.acheteurs.length ? 'achats ouverts correspondent à votre matériel (30 affichés au plus)' : 'Aucun achat ouvert pour l’instant. L’agent continue de chercher.'));
          var ul = el('ul', 'materiel-liste');
          d.acheteurs.forEach(function (a) { var li = el('li'); [a.pays ? nomPays(a.pays) : null, a.secteur, a.fin ? '→ ' + jour(a.fin) : null].filter(Boolean).forEach(function (x, i) { if (i) li.appendChild(document.createTextNode(' · ')); li.appendChild(el('span', null, x)); }); ul.appendChild(li); });
          suivi.appendChild(ul);
        }
        if (['nouveau', 'actif', 'refuse'].indexOf(d.statut) >= 0) {
          var b = el('button', 'bouton', 'Retirer mon matériel'); b.type = 'button';
          b.addEventListener('click', function () { if (!confirm('Retirer ce matériel et effacer vos coordonnées ?')) return; b.disabled = true; sbm.rpc('retirer_materiel', {p_jeton: jeton}).then(function (x) { if (x.error) { b.disabled = false; return alert('Retrait impossible. Réessayez.'); } var g = document.getElementById('materiel-garde'); if (g) g.remove(); montrerSuivi(jeton); }); });
          suivi.appendChild(b);
        }
      });
    };
    if (jm && /^[0-9a-f-]{36}$/.test(jm)) montrerSuivi(jm);
    // Lien d'une annonce de l'équipe : le produit est déjà écrit et la recherche part toute seule
    var hv = new URLSearchParams(location.hash.slice(1)), refAnnonce = /^[0-9a-f]{8}$/.test(hv.get('r') || '') ? hv.get('r') : null;
    if (!jm && hv.get('v')) { document.getElementById('mat-mot').value = hv.get('v').slice(0, 80); setTimeout(function () { matR.requestSubmit ? matR.requestSubmit() : matR.querySelector('button').click(); }, 0); }
    matR.addEventListener('submit', function (e) {
      e.preventDefault(); var mot = document.getElementById('mat-mot').value.trim();
      if (mot.length < 3) { matN.textContent = 'Écrivez au moins 3 lettres'; return; }
      matN.textContent = '…'; matP.textContent = '';
      sbm.rpc('combien_acheteurs', {p_texte: mot}).then(function (r) {
        if (r.error) { matN.textContent = 'Recherche impossible. Réessayez.'; return; }
        var d = r.data; matN.textContent = '';
        matN.appendChild(el('span', null, String(d.nb))); matN.appendChild(document.createTextNode(' ')); matN.appendChild(el('span', null, d.nb === 1 ? 'achat ouvert' : 'achats ouverts'));
        matP.textContent = d.nb ? (d.pays || []).map(nomPays).join(' · ') : 'Rien aujourd’hui. Confiez votre matériel : l’agent cherche dans chaque nouvel achat.';
        matF.hidden = false; matF.produit.value = mot;
      });
    });
    matF.addEventListener('submit', function (e) {
      e.preventDefault(); var f = new FormData(matF), p = {}, m = document.getElementById('mat-message'), b = matF.querySelector('button[type=submit]');
      f.forEach(function (v, k) { p[k] = v; }); p.accord = matF.accord.checked; p.envoi_direct = matF.envoi_direct.checked; p.langue = document.documentElement.lang; if (refAnnonce) p.ref = refAnnonce;
      b.disabled = true; m.textContent = '';
      sbm.rpc('deposer_materiel', {p: p}).then(function (r) {
        b.disabled = false;
        if (r.error) { m.textContent = clair(r.error.message); return; }
        if (!r.data.jeton) return;
        history.replaceState(null, '', '#suivi=' + r.data.jeton); montrerSuivi(r.data.jeton); window.scrollTo(0, 0);
        var g = el('div', 'encadre'), cop = el('button', 'bouton bouton-plein', 'Copier mon lien privé'); cop.type = 'button'; g.id = 'materiel-garde';
        g.appendChild(el('p', null, 'C’est déposé. Gardez l’adresse de cette page : c’est votre lien privé pour suivre ou retirer votre matériel.'));
        cop.addEventListener('click', function () { var dit = function () { cop.textContent = 'Lien copié'; }; if (navigator.share && window.matchMedia('(pointer:coarse)').matches) navigator.share({title: 'MAKCISS CAPITAL', url: location.href}).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(dit, function () { prompt('Copiez ce lien', location.href); }); else prompt('Copiez ce lien', location.href); });
        g.appendChild(cop); suivi.parentNode.insertBefore(g, suivi);
      });
    });
  }
  var desin = document.getElementById('desinscription');
  if (desin && window.supabase && window.MAKCISS_CONFIG) {
    var jt = new URLSearchParams(location.search).get('j');
    if (!jt || !/^[0-9a-f-]{36}$/.test(jt)) desin.innerHTML = '<p>Lien incomplet. Écrivez-nous à contact@makcisscapital.com et nous retirerons votre adresse.</p>';
    else {
      // On ne désinscrit QUE sur un vrai clic : les robots de sécurité des entreprises ouvrent tous les liens des emails
      desin.innerHTML = '';
      desin.appendChild(el('p', null, 'Vous ne voulez plus recevoir de messages de MAKCISS CAPITAL ? / You no longer want to receive messages from MAKCISS CAPITAL?'));
      var bDes = el('button', 'bouton', 'Confirmer la désinscription / Confirm unsubscribe'); bDes.type = 'button';
      desin.appendChild(bDes);
      bDes.addEventListener('click', function () {
        bDes.disabled = true;
        sbPublic().rpc('se_desinscrire', {p_jeton: jt}).then(function (r) {
          desin.innerHTML = '';
          desin.appendChild(el('p', null, r.data === 'ok' ? 'C’est fait : votre adresse ne recevra plus aucun message de MAKCISS CAPITAL. / Done: your address will not receive any more messages from MAKCISS CAPITAL.'
            : 'Lien inconnu. Écrivez-nous à contact@makcisscapital.com et nous retirerons votre adresse.'));
        });
      });
    }
  }

  // « Je cherche » : une demande simple, sans compte
  var besF = document.getElementById('besoin-form');
  if (besF && window.supabase && window.MAKCISS_CONFIG) {
    try { if (location.hash.length > 1) besF.mot.value = decodeURIComponent(location.hash.slice(1)).slice(0, 80); } catch (e) {}
    besF.addEventListener('submit', function (e) {
      e.preventDefault(); var p = {}, m = document.getElementById('besoin-message'), b = besF.querySelector('button[type=submit]'); new FormData(besF).forEach(function (v, k) { p[k] = v; }); p.accord = besF.accord.checked; p.langue = document.documentElement.lang;
      if (!p.telephone.trim() && !p.email.trim()) { m.textContent = 'Laissez un téléphone ou un email.'; return; }
      b.disabled = true; m.textContent = '';
      sbPublic().rpc('deposer_besoin', {p: p}).then(function (r) { b.disabled = false; if (r.error) { m.textContent = clair(r.error.message); return; }
        var ok = el('div', 'outil'); ok.setAttribute('role', 'status'); ok.appendChild(el('h2', null, 'Demande reçue')); ok.appendChild(el('p', null, 'Nos agents cherchent. Nous vous répondons si nous trouvons quelque chose qui convient.'));
        // Ce que nous avons déjà se montre tout de suite : la personne n'attend pas une réponse pour rien
        var l = (r.data && r.data.produits) || []; if (l.length) { var dz = el('h3', null, 'Déjà chez nous'); dz.style.margin = '1.2rem 0 .6rem'; ok.appendChild(dz); var ul = el('ul', 'materiel-liste'); l.forEach(function (x) { var li = el('li'), a = el('a', null, x.titre + (x.prix != null ? ' · ' + prixNet(x.prix, x.devise || 'EUR') : '')); a.href = x.lien; li.appendChild(a); ul.appendChild(li); }); ok.appendChild(ul); }
        var vp = el('a', 'bouton bouton-plein', 'Voir les produits'); vp.style.marginTop = '1rem'; vp.href = 'catalogue.html'; ok.appendChild(vp); besF.replaceWith(ok); ok.scrollIntoView({block: 'center'}); });
    });
  }
  // Le marché des créations, sur la page des services
  var crZ = document.getElementById('creations-zone');
  if (crZ && window.MakCreations) window.MakCreations.poser(crZ, window.supabase && window.MAKCISS_CONFIG ? sbPublic() : null);
  // Les sites créés par les agents et publiés par le fondateur
  var sitesL = document.getElementById('sites-liste');
  if (sitesL) fetch('data/sites.json').then(function (r) { return r.ok ? r.json() : []; }).then(function (l) { l.slice(0, 9).forEach(function (x) { if (!/^[\d-]+$/.test(x.cle)) return; var a = el('a'), im = el('img'); a.href = 'sites/' + x.cle + '/' + (document.documentElement.lang === 'es' ? 'index' : 'fr') + '.html'; im.src = 'sites/' + x.cle + '/vue.jpg'; im.alt = ''; im.loading = 'lazy'; im.width = 1200; im.height = 750; a.appendChild(im); a.appendChild(el('strong', null, x.nom)); sitesL.appendChild(a); }); if (sitesL.children.length) document.getElementById('sites').hidden = false; }, function () {});
  // Un site ou une automatisation : les bonnes questions, puis la même suite (alerte au fondateur, devis, contrat, paiement)
  var prF = document.getElementById('projet-form');
  if (prF && window.supabase && window.MAKCISS_CONFIG) (function () {
    var i = {es: 1, en: 2}[document.documentElement.lang] || 0, t = function (a, b, c) { return [a, b, c][i]; }, m = document.getElementById('projet-message'), v = function (k) { return prF.elements[k].value.trim(); };
    var regler = function () { prF.querySelectorAll('[data-pour]').forEach(function (x) { var oui = x.dataset.pour === prF.offre.value; x.hidden = !oui; x.querySelectorAll('input,select,textarea').forEach(function (y) { y.disabled = !oui; }); }); };
    if (!membre()) { prF.replaceWith(boiteCompte(t('Un compte gratuit pour demander un devis', 'Una cuenta gratuita para pedir presupuesto', 'A free account to ask for a quote'), t('Votre devis, votre contrat et votre livraison restent dans votre compte.', 'Tu presupuesto, tu contrato y tu entrega se guardan en tu cuenta.', 'Your quote, contract and delivery stay in your account.'))); return; }
    prF.offre.addEventListener('change', regler); regler();
    document.querySelectorAll('[data-projet]').forEach(function (a) { a.addEventListener('click', function () { prF.offre.value = a.dataset.projet; regler(); }); });
    var modele = null; try { modele = JSON.parse(sessionStorage.getItem('mk_idee')); } catch (x) { /* rangement refusé */ } if (!modele || modele.genre !== 'site' || modele.idee !== new URLSearchParams(location.search).get('idee')) modele = null;
    if (modele) { prF.offre.value = 'site'; regler(); prF.querySelector('[data-q="Métier"]').value = modele.metier || ''; prF.commerce.value = modele.commerce || ''; prF.telephone.value = /^[+\d][\d ().-]{6,}$/.test(modele.tel || '') ? modele.tel : ''; var vuM = el('div', 'vp-idee vp-idee-site'), imM = el('img'); imM.src = 'modeles/' + modele.idee + '-s-' + document.documentElement.lang + '.webp'; imM.alt = ''; vuM.appendChild(imM); vuM.appendChild(el('p', null, t('Le site que vous avez choisi', 'La web que has elegido', 'The website you chose'))); prF.insertBefore(vuM, prF.firstChild); }
    prF.addEventListener('submit', function (e) { e.preventDefault(); var b = prF.querySelector('button[type=submit]'), L = modele ? ['Modèle choisi : ' + modele.idee + ' · niveau ' + modele.niveau + ' · ' + modele.euros] : [];
      prF.querySelectorAll('[data-q]').forEach(function (x) { if (!x.disabled && x.value.trim()) L.push(x.dataset.q + ' : ' + (x.tagName === 'SELECT' ? x.options[x.selectedIndex].value : x.value.trim())); });
      if (!v('telephone') && !v('email')) { m.textContent = t('Laissez un téléphone ou un email.', 'Deja un teléfono o un email.', 'Leave a phone number or an email.'); return; }
      var tp = v('telephone').trim(); if (tp) { tp = window.MK_TEL ? window.MK_TEL(tp, v('pays')) : tp; if (window.MK_TEL_BON && !window.MK_TEL_BON(tp)) { m.textContent = 'Écrivez le téléphone avec l’indicatif du pays, par exemple +34 ou +33'; m.scrollIntoView({block: 'center'}); return; } }
      b.disabled = true; m.textContent = ''; sbCompte().rpc('video_demander', {p: {langue: ['fr', 'es', 'en'][i], offre: v('offre'), modele: 'service', langues_video: [], sujet: L.join('\n').slice(0, 1500), lien: v('lien'), commerce: v('commerce'), pays: v('pays'), nom: v('nom'), telephone: tp, email: v('email'), accord: prF.accord.checked, site: v('site')}}).then(function (r) { b.disabled = false; if (r.error) { m.textContent = clair(r.error.message); return; } location.href = 'video-pro.html#' + r.data.jeton; }); });
  })();
  // Service vidéo : la commande, puis le suivi (devis, contrat, paiement, livraison) avec le lien privé du client
  // Produit numérique : la vente s'ouvre seulement si la base dit « en vente »
  document.querySelectorAll('[data-capture]').forEach(function (m) { var l = document.documentElement.lang; m.src = 'assets/numerique/' + m.dataset.capture + '-' + (l === 'es' || l === 'en' ? l : 'fr') + '.webp'; });
  // Les pages qui mènent au classeur : la porte s'ouvre seulement si la base dit « en vente »
  document.querySelectorAll('[data-numerique]').forEach(function (z) { if (!window.supabase || !window.MAKCISS_CONFIG) return; sbPublic().rpc('numerique_lire', {p_cle: z.dataset.numerique}).then(function (r) { if (r.error || !r.data) return; z.querySelector('[data-nu-prix]').textContent = Number(r.data.prix).toLocaleString(document.documentElement.lang, {style: 'currency', currency: 'EUR', minimumFractionDigits: r.data.prix % 1 ? 2 : 0}); z.hidden = false; }); });
  var nuF = document.getElementById('numerique-form');
  if (nuF && window.supabase && window.MAKCISS_CONFIG) (function () {
    var LN = document.documentElement.lang, i = LN === 'es' ? 1 : LN === 'en' ? 2 : 0, g = ['fr', 'es', 'en'][i], sbN = membre() ? sbCompte() : sbPublic(), msg = document.getElementById('numerique-message');
    sbN.rpc('numerique_lire', {p_cle: nuF.dataset.cle}).then(function (r) {
      if (r.error || !r.data) { document.querySelector('.nu-ferme').hidden = false; return; }
      document.querySelector('[data-nu-prix]').textContent = Number(r.data.prix).toLocaleString(LN, {style: 'currency', currency: 'EUR', minimumFractionDigits: r.data.prix % 1 ? 2 : 0}); document.querySelectorAll('.nu-vente').forEach(function (x) { x.hidden = false; }); window.MK_PAS('idee', nuF.dataset.cle + '-01');
      if (!membre()) nuF.replaceWith(boiteCompte(['Un compte gratuit pour acheter', 'Una cuenta gratuita para comprar', 'A free account to buy'][i], ['Vos fichiers et votre contrat restent dans votre compte.', 'Tus archivos y tu contrato quedan en tu cuenta.', 'Your files and contract stay in your account.'][i]));
    });
    nuF.addEventListener('submit', function (e) { e.preventDefault(); var v = new FormData(nuF), b = nuF.querySelector('[type=submit]'); b.disabled = true; msg.textContent = '';
      sbN.rpc('numerique_commander', {p: {cle: nuF.dataset.cle, langue: g, commerce: v.get('commerce'), nom: v.get('nom'), email: v.get('email'), pays: v.get('pays'), accord: v.get('accord') === 'on', site: v.get('site')}}).then(function (r) { if (r.error) { b.disabled = false; msg.textContent = clair(r.error.message); return; } window.MK_PAS('commande', nuF.dataset.cle + '-01'); location.href = 'video-pro.html#' + r.data.jeton; }); });
  })();
  var vpF = document.getElementById('video-form');
  if (vpF && window.supabase && window.MAKCISS_CONFIG) (function () {
    var LV = document.documentElement.lang, i = LV === 'es' ? 1 : LV === 'en' ? 2 : 0, t = function (a, b, c) { return [a, b, c][i]; }, G = ['fr', 'es', 'en'][i], INV = !membre(), sbV = INV ? sbPublic() : sbCompte(), suivi = document.getElementById('video-suivi'), vente = document.getElementById('video-vente');
    document.querySelectorAll('[data-exemple]').forEach(function (v) { v.src = v.dataset.exemple + '-' + G + '.mp4'; v.poster = v.dataset.exemple + '-' + G + '.jpg'; v.addEventListener('play', function () { document.querySelectorAll('[data-exemple]').forEach(function (w) { if (w !== v) w.pause(); }); }); });
    // Les créations que le fondateur a publiées s'ajoutent aux exemples
    var zoneEx = document.querySelector('.vp-exemples');
    if (zoneEx) sbV.rpc('atelier_publiques').then(function (r) { (r.data || []).slice(0, 6).forEach(function (c) {
      if (!/^https:\/\/enwpmycfpbuavyvihiov\.supabase\.co\//.test(c.url)) return;
      var f = document.createElement('figure'), m = document.createElement(c.genre === 'video' ? 'video' : 'img');
      if (c.genre === 'video') { m.controls = true; m.playsInline = true; m.preload = 'none'; m.poster = c.apercu; } else { m.alt = c.titre; m.loading = 'lazy'; m.style.width = '100%'; }
      m.src = c.url; f.appendChild(m); f.appendChild(el('figcaption', null, c.titre)); zoneEx.appendChild(f); }); }, function () {});
    document.querySelectorAll('[data-offre]').forEach(function (a) { a.addEventListener('click', function () { vpF.offre.value = a.dataset.offre; regler(); }); });
    var cases = [].slice.call(vpF.querySelectorAll('[name=lv]')), regler = function () { var trois = vpF.offre.value === 'trois'; cases.forEach(function (c) { if (trois) c.checked = true; c.disabled = trois; }); };
    cases.forEach(function (c) { c.checked = c.value === G; c.addEventListener('change', function () { if (c.checked && /^(une|cinq|mois)$/.test(vpF.offre.value)) cases.forEach(function (d) { d.checked = d === c; }); }); });
    vpF.offre.addEventListener('change', function () { regler(); if (vpF.offre.value !== 'trois') cases.forEach(function (c) { c.checked = c.value === G; }); });
    var prix = function (n) { return Number(n).toLocaleString(LV, {style: 'currency', currency: 'EUR'}); };
    var ligne = function (parent, nom, texte, cls) { var e = el(nom, cls || null, texte); parent.appendChild(e); return e; };
    var montrer = function (d, jeton) {
      vente.hidden = true; suivi.hidden = false; suivi.textContent = ''; var s = el('section', 'section'), z = el('div', 'contenu etroit vp-suivi'); s.appendChild(z); suivi.appendChild(s);
      if (!d) { ligne(z, 'h1', t('Commande introuvable', 'Pedido no encontrado', 'Order not found')); ligne(z, 'p', t('Vérifiez le lien reçu.', 'Comprueba el enlace recibido.', 'Check the link you received.')); return; }
      ligne(z, 'p', t('Commande n° ', 'Pedido n.º ', 'Order no. ') + d.numero, 'meta'); ligne(z, 'h1', d.commerce);
      var etapes = [t('Demande', 'Pedido', 'Request'), t('Devis', 'Presupuesto', 'Quote'), t('Paiement', 'Pago', 'Payment'), t('Création', 'Creación', 'Creation'), t('Livraison', 'Entrega', 'Delivery')], rang = {nouvelle: 0, devis: 1, acceptee: 2, payee: 3, livree: 4, terminee: 4}[d.statut];
      if (rang != null) { var ol = el('ol', 'vp-etapes'); etapes.forEach(function (x, n) { var li = el('li', n < rang ? 'fait' : n === rang ? 'ici' : null, x); if (n === rang) li.setAttribute('aria-current', 'step'); ol.appendChild(li); }); z.appendChild(ol); }
      var err = el('p', 'alerte alerte-erreur'); err.setAttribute('role', 'alert'); err.hidden = true;
      var agir = function (b, a, x) { b.disabled = true; err.hidden = true; sbV.rpc('video_repondre', {p_jeton: jeton, p_action: a, p_texte: x || null}).then(function (r) { if (r.error) { b.disabled = false; err.textContent = clair(r.error.message); err.hidden = false; return; } montrer(r.data, jeton); window.scrollTo(0, 0); }); };
      var bouton = function (txt, plein, f) { var b = el('button', 'bouton ' + (plein ? 'bouton-plein' : 'bouton-ligne'), txt); b.type = 'button'; b.addEventListener('click', function () { f(b); }); return b; };
      var annuler = function () { return bouton(t('Annuler', 'Anular', 'Cancel'), false, function (b) { if (confirm(t('Annuler cette commande ?', '¿Anular este pedido?', 'Cancel this order?'))) agir(b, 'annuler'); }); };
      var c = el('div', 'carte vp-carte'), act = el('div', 'boutons'); z.appendChild(c);
      if (d.statut === 'nouvelle') { ligne(c, 'h2', t('Demande reçue', 'Pedido recibido', 'Request received')); ligne(c, 'p', t('Nous préparons votre devis. Gardez cette page : il apparaîtra ici. Si vous avez donné un email, nous vous écrirons aussi.', 'Preparamos tu presupuesto. Guarda esta página: aparecerá aquí. Si diste un email, también te escribiremos.', 'We are preparing your quote. Keep this page: it will appear here. If you gave an email, we will also write to you.')); act.appendChild(bouton(t('Copier mon lien', 'Copiar mi enlace', 'Copy my link'), true, function (b) { navigator.clipboard.writeText(location.href).then(function () { b.textContent = t('Lien copié', 'Enlace copiado', 'Link copied'); }, function () {}); })); act.appendChild(annuler()); }
      var affiche = d.offre === 'affiche', num = d.offre === 'numerique', projet = d.offre === 'site' || d.offre === 'automatisation', auto = !!d.mots && d.offre !== 'site';
      if (d.statut === 'devis' && auto && d.photos_min) { ligne(c, 'p', t('Photos reçues : ', 'Fotos recibidas: ', 'Photos received: ') + d.photos, 'alerte ' + (d.photos >= d.photos_min ? 'alerte-ok' : 'alerte-erreur'));
        if (d.photos < d.photos_min) { var lp = el('label', null, t('Ajoutez vos photos', 'Añade tus fotos', 'Add your photos') + ' (' + d.photos_min + '–6)'), fp = el('input'); fp.type = 'file'; fp.accept = 'image/*'; fp.multiple = true; lp.appendChild(fp); c.appendChild(lp); fp.addEventListener('change', function () { fp.disabled = true; err.hidden = true; envoyerPhotos(jeton, fp.files, d.photos).then(ouvrir, function (x) { fp.disabled = false; err.textContent = x.message; err.hidden = false; }); }); } }
      if (d.statut === 'devis') { ligne(c, 'h2', t('Votre devis', 'Tu presupuesto', 'Your quote')); ligne(c, 'p', prix(d.prix), 'vp-prix'); ligne(c, 'p', num ? t('Les fichiers arrivent ici dès que le paiement est vérifié.', 'Los archivos llegan aquí en cuanto comprobamos el pago.', 'The files arrive here as soon as the payment is checked.') : t('Livré en ', 'Entrega en ', 'Delivered in ') + d.jours + t(' jour(s)', ' día(s)', ' day(s)')); ligne(c, 'h3', t('Le contrat', 'El contrato', 'The contract')); ligne(c, 'p', d.contrat, 'vp-contrat');
        var l = el('label', null, t('Votre nom et prénom', 'Tu nombre y apellidos', 'Your full name')), ch = el('input'); ch.maxLength = 80; ch.autocomplete = 'name'; l.appendChild(ch); c.appendChild(l); act.appendChild(bouton(t('J’accepte le devis et le contrat', 'Acepto el presupuesto y el contrato', 'I accept the quote and contract'), true, function (b) { agir(b, 'accepter', ch.value); })); act.appendChild(annuler()); }
      if (d.statut === 'acceptee') { ligne(c, 'h2', t('Payer ', 'Pagar ', 'Pay ') + prix(d.prix)); if (d.carte) { act.appendChild(bouton(t('Payer par carte', 'Pagar con tarjeta', 'Pay by card'), true, function (b) { b.disabled = true; err.hidden = true; fetch(window.MAKCISS_CONFIG.supabaseUrl + '/functions/v1/paiement', {method: 'POST', headers: {'Content-Type': 'application/json', apikey: window.MAKCISS_CONFIG.supabaseAnonKey}, body: JSON.stringify({jeton: jeton})}).then(function (x) { return x.json(); }).then(function (x) { if (/^https:\/\/checkout\.stripe\.com\//.test(x.url || '')) { location.href = x.url; return; } throw new Error(x.erreur); }).catch(function (x) { b.disabled = false; err.textContent = x.message || t('Réessayez dans un instant.', 'Inténtalo de nuevo en un momento.', 'Please try again in a moment.'); err.hidden = false; }); })); ligne(c, 'h3', t('Ou sans carte', 'O sin tarjeta', 'Or without a card')); }
        ligne(c, 'p', t('Écrivez « commande ', 'Escribe «pedido ', 'Write “order ') + d.numero + t(' » avec votre paiement.', '» en tu pago.', '” with your payment.'));
        (d.payer || []).forEach(function (m) { ligne(c, 'h3', m.nom); ligne(c, 'p', m.instructions, 'vp-contrat'); }); if (!(d.payer || []).length) ligne(c, 'p', t('Nous vous envoyons les informations de paiement.', 'Te enviamos los datos de pago.', 'We will send you the payment details.'));
        if (d.paye_dit) ligne(c, 'p', t('Merci. Nous vérifions que le paiement est arrivé.', 'Gracias. Comprobamos que el pago ha llegado.', 'Thank you. We are checking that the payment has arrived.'), 'alerte alerte-ok'); else act.appendChild(bouton(t('J’ai payé', 'Ya he pagado', 'I have paid'), true, function (b) { agir(b, 'paye'); })); if (!d.paye_dit) act.appendChild(annuler()); }
      if (d.statut === 'payee') { ligne(c, 'h2', projet ? t('Paiement reçu. Nous préparons votre projet.', 'Pago recibido. Preparamos tu proyecto.', 'Payment received. We are preparing your project.') : affiche ? t('Paiement reçu. Nous créons votre affiche.', 'Pago recibido. Creamos tu cartel.', 'Payment received. We are creating your poster.') : t('Paiement reçu. Nous créons votre vidéo.', 'Pago recibido. Creamos tu vídeo.', 'Payment received. We are creating your video.')); ligne(c, 'p', auto ? t('Elle apparaîtra ici, et vous recevrez un email.', 'Aparecerá aquí y recibirás un email.', 'It will appear here, and you will get an email.') : projet ? t('Il apparaîtra ici. Si vous avez donné un email, nous vous écrirons aussi.', 'Aparecerá aquí. Si diste un email, también te escribiremos.', 'It will appear here. If you gave an email, we will also write to you.') : t('Elle apparaîtra ici. Si vous avez donné un email, nous vous écrirons aussi.', 'Aparecerá aquí. Si diste un email, también te escribiremos.', 'It will appear here. If you gave an email, we will also write to you.')); }
      if (d.statut === 'livree' || d.statut === 'terminee') { ligne(c, 'h2', num ? t('Vos fichiers sont prêts', 'Tus archivos están listos', 'Your files are ready') : projet ? t('Votre projet est prêt', 'Tu proyecto está listo', 'Your project is ready') : affiche ? t('Votre affiche est prête', 'Tu cartel está listo', 'Your poster is ready') : t('Votre vidéo est prête', 'Tu vídeo está listo', 'Your video is ready')); if (auto) ligne(c, 'p', t('Téléchargez-la dans les 90 jours.', 'Descárgalo en los próximos 90 días.', 'Download it within 90 days.')); if ((num || auto && d.mots.niveau && !projet) && /^https:\/\//.test(d.livraison || '')) { var zf = el('div', 'vp-fichiers'); c.appendChild(zf); fetch(d.livraison.replace('?fichier=', '?liste=')).then(function (r) { return r.json(); }).then(function (l) { l.fichiers.forEach(function (f) { var a = el('a', 'bouton bouton-ligne', f.nom); a.href = f.url; a.target = '_blank'; a.rel = 'noopener'; zf.appendChild(a); if (!/^(Affiche A4|Cartel A4|A4 poster|Liste de prix|Lista de precios|Price list|Carte cadeau|Tarjeta regalo|Gift card|Carte de visite|Tarjeta de visita|Business card)/.test(f.nom)) return; var mot = t('PDF pour l’imprimeur', 'PDF para la imprenta', 'PDF for the printer'), im = el('button', 'bouton bouton-plein', mot); im.type = 'button'; zf.appendChild(im);
        im.addEventListener('click', function () { im.disabled = true; im.textContent = t('Préparation…', 'Preparando…', 'Preparing…'); (window.MakImprimeur ? Promise.resolve() : new Promise(function (bon, non) { var x = el('script'); x.src = 'assets/imprimeur.js'; x.onload = bon; x.onerror = non; document.head.appendChild(x); })).then(function () { return window.MakImprimeur(f.url, d.commerce + ' ' + f.nom); }).then(function () { im.disabled = false; im.textContent = mot; }, function () { im.disabled = false; im.textContent = t('Réessayer le PDF', 'Reintentar el PDF', 'Try the PDF again'); }); }); }); }).catch(function () { zf.textContent = t('Les fichiers ne se chargent pas. Rouvrez cette page.', 'Los archivos no se cargan. Vuelve a abrir esta página.', 'The files did not load. Open this page again.'); }); } else if (/^https:\/\//.test(d.livraison || '')) { var a = el('a', 'bouton bouton-plein', projet && d.mots ? t('Voir mon site', 'Ver mi web', 'View my website') : t('Voir et télécharger', 'Ver y descargar', 'View and download')); a.href = d.livraison; a.target = '_blank'; a.rel = 'noopener'; act.appendChild(a); if (projet && d.mots) { var ms = el('a', 'bouton bouton-ligne', t('Gérer mon site', 'Gestionar mi web', 'Manage my website')); ms.href = 'mon-site.html#' + d.mots.site; act.appendChild(ms); } }
        if (d.statut === 'livree') { act.appendChild(bouton(t('C’est parfait', 'Está perfecto', 'It is perfect'), false, function (b) { agir(b, 'valider'); })); if (d.correction_possible && auto) { ligne(c, 'h3', t('Une correction est comprise', 'Una corrección incluida', 'One round of changes included')); ligne(c, 'p', t('Changez les mots. Nous refaisons le fichier.', 'Cambia las palabras. Rehacemos el archivo.', 'Change the words. We remake the file.')); var CH = [['nom', t('Nom', 'Nombre', 'Name'), 40], ['atout1', t('Atout', 'Ventaja', 'Benefit'), 46], ['atout2', t('Deuxième atout', 'Segunda ventaja', 'Second benefit'), 46], ['prix', t('Prix', 'Precio', 'Price'), 14], ['appel', t('Où acheter', 'Dónde comprar', 'Where to buy'), 40]].map(function (k) { var lb = el('label', null, k[1]), inp = el('input'); inp.maxLength = k[2]; inp.value = d.mots[k[0]] || ''; lb.appendChild(inp); c.appendChild(lb); return [k[0], inp]; });
          c.appendChild(bouton(t('Refaire avec ces mots', 'Rehacer con estas palabras', 'Remake with these words'), false, function (b) { b.disabled = true; err.hidden = true; var m2 = {}; CH.forEach(function (k) { m2[k[0]] = k[1].value; }); sbV.rpc('video_corriger', {p_jeton: jeton, p: m2}).then(function (r) { if (r.error) { b.disabled = false; err.textContent = clair(r.error.message); err.hidden = false; return; } montrer(r.data, jeton); window.scrollTo(0, 0); }); })); } else if (d.correction_possible) { var l2 = el('label', null, t('Une correction ? Dites ce qu’il faut changer.', '¿Una corrección? Di qué hay que cambiar.', 'A change? Tell us what to fix.')), ta = el('textarea'); ta.rows = 3; ta.maxLength = 1000; l2.appendChild(ta); c.appendChild(l2); c.appendChild(bouton(t('Demander la correction', 'Pedir la corrección', 'Ask for the change'), false, function (b) { agir(b, 'correction', ta.value); })); } } else ligne(c, 'p', t('Merci pour votre confiance.', 'Gracias por tu confianza.', 'Thank you for your trust.')); }
      if (d.statut === 'annulee' || d.statut === 'refusee') { ligne(c, 'h2', d.statut === 'annulee' ? t('Commande annulée', 'Pedido anulado', 'Order cancelled') : t('Nous ne pouvons pas accepter cette commande', 'No podemos aceptar este pedido', 'We cannot take this order')); ligne(c, 'p', t('Rien à payer.', 'No hay nada que pagar.', 'Nothing to pay.')); }
      c.appendChild(err); if (INV && /^(nouvelle|devis|acceptee|livree)$/.test(d.statut)) { var lv = d.statut === 'livree' && act.querySelector('a'); act = el('div', 'boutons'); if (lv) act.appendChild(lv); c.querySelectorAll('input,textarea').forEach(function (x) { x.disabled = true; }); c.appendChild(boiteCompte(t('Connectez-vous pour continuer', 'Inicia sesión para continuar', 'Log in to continue'), t('Accepter, payer et corriger se font dans votre compte.', 'Aceptar, pagar y corregir se hace en tu cuenta.', 'You accept, pay and ask for changes in your account.'))); }
      if (act.childNodes.length) c.appendChild(act);
      if (d.contrat && d.accepte_le) { var dt = el('details', 'carte'); dt.appendChild(el('summary', null, t('Contrat accepté par ', 'Contrato aceptado por ', 'Contract accepted by ') + d.signataire + ' · ' + new Date(d.accepte_le).toLocaleDateString(LV))); dt.appendChild(el('p', 'vp-contrat', d.contrat)); z.appendChild(dt); }
    };
    var ouvrir = function () { var j = location.hash.slice(1); if (!/^[0-9a-f-]{36}$/.test(j)) return; sbV.rpc('video_lire', {p_jeton: j}).then(function (r) { if (!r.error) montrer(r.data, j); }); };
    // Commande automatique : les photos sont allégées sur le téléphone, puis déposées dans un dossier privé
    function alleger(f) { return new Promise(function (bon, non) { var u = URL.createObjectURL(f), im = new Image(); im.onload = function () { URL.revokeObjectURL(u); if (Math.min(im.naturalWidth, im.naturalHeight) < 700) return non(new Error(t('Une photo est trop petite. Prenez l’originale.', 'Una foto es demasiado pequeña. Usa la original.', 'One photo is too small. Use the original.')));
      var k = Math.min(1, 2600 / Math.max(im.naturalWidth, im.naturalHeight)), z = document.createElement('canvas'); z.width = Math.round(im.naturalWidth * k); z.height = Math.round(im.naturalHeight * k); var g = z.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, z.width, z.height); g.drawImage(im, 0, 0, z.width, z.height); z.toBlob(function (b) { if (b) bon(b); else non(new Error(t('Cette photo ne s’ouvre pas.', 'Esta foto no se abre.', 'This photo does not open.'))); }, 'image/jpeg', .9); };
      im.onerror = function () { URL.revokeObjectURL(u); non(new Error(t('Cette photo ne s’ouvre pas.', 'Esta foto no se abre.', 'This photo does not open.'))); }; im.src = u; }); }
    function deposer(jeton, blobs, deja) { return blobs.reduce(function (p, b, n) { return p.then(function () { return sbV.storage.from('commandes-video').upload(jeton + '/' + (deja + n + 1) + '.jpg', b, {contentType: 'image/jpeg'}); }).then(function (r) { if (r.error) throw new Error(t('Une photo n’est pas partie. Réessayez.', 'Una foto no se ha enviado. Inténtalo de nuevo.', 'A photo was not sent. Try again.')); }); }, Promise.resolve()); }
    function envoyerPhotos(jeton, liste, deja) { return Promise.all([].slice.call(liste, 0, 6 - deja).map(alleger)).then(function (b) { return deposer(jeton, b, deja); }); }
    var exF = document.getElementById('express-form'), exS = document.getElementById('express');
    function dessinerIdee(idee, dessinI, nom, tel) { window.MakCreations.charger().then(function (D) { if (!D) return; D.metiers.forEach(function (M) { M.idees.forEach(function (I) { if (I.cle !== idee.idee) return; Promise.all((idee.photos || []).map(function (u) { return new Promise(function (bon) { var im = new Image(); im.onload = function () { var z = document.createElement('canvas'); z.width = z.height = 60; z.getContext('2d').drawImage(im, 0, 0, 60, 60); bon({photo: u, x: 50, y: 50, teintes: window.MakModeles.teintes(z)}); }; im.onerror = function () { bon(null); }; im.src = u; }); })).then(function (P) { P = P.filter(Boolean);
          var q = window.MakCreations.lister(Object.assign(window.MakCreations.donnees(M, I, idee.genre, 0, idee.langue), {format: 'a4', accroche: idee.accroche, service: idee.service, prix: idee.prix}, P[0] || {}), idee.mots[idee.langue].liste, P); if (nom) q.nom = nom; if (tel) q.tel = tel; var r = window.MakModeles.creer(q, idee.genre, idee.niveau); dessinI.replaceChildren(r); r.pret.then(function () { if (r.jouer) r.jouer(); }); }); }); }); }); }
    // Une idée choisie dans « Créations » : la page ne montre plus que cette commande. Une copie sans les photos attend un jour sur l'appareil, le temps de créer le compte.
    var idee = null, cleIdee = new URLSearchParams(location.search).get('idee'); try { idee = JSON.parse(sessionStorage.getItem('mk_idee')); if (!idee || idee.idee !== cleIdee) { idee = JSON.parse(localStorage.getItem('mk-idee')); if (idee && Date.now() - idee.le > 864e5) { idee = null; localStorage.removeItem('mk-idee'); } } } catch (x) { /* rangement refusé */ } if (!idee || idee.idee !== cleIdee || idee.genre === 'site') idee = null;
    if (idee) { [].forEach.call(vente.children, function (x) { if (x !== exS) x.style.display = 'none'; }); exS.querySelector('h2').textContent = idee.genre === 'video' ? t('Votre vidéo', 'Tu vídeo', 'Your video') : t('Votre affiche', 'Tu cartel', 'Your poster'); exS.querySelector('p').textContent = t('Vous signez, vous payez, puis l’atelier crée le fichier et vous prévient par email.', 'Firmas, pagas, y el taller crea el archivo y te avisa por email.', 'You sign, you pay, then the workshop makes the file and emails you.'); }
    if (INV) { exS.hidden = false; if (idee) { try { localStorage.setItem('mk-idee', JSON.stringify(Object.assign({}, idee, {photos: [], aRemettre: !!(idee.photos || []).length, le: Date.now()}))); } catch (x) { /* mémoire fermée */ } var boiteV = el('div', 'vp-idee'), dessinV = el('div'); boiteV.style.marginBottom = '16px'; boiteV.setAttribute('translate', 'no'); boiteV.appendChild(dessinV); boiteV.appendChild(el('p', null, idee.titre + ' · ' + idee.euros)); exF.parentNode.insertBefore(boiteV, exF); if (window.MakCreations) dessinerIdee(idee, dessinV, idee.commerce, idee.tel); } exF.replaceWith(boiteCompte(t('Un compte gratuit pour commander', 'Una cuenta gratuita para pedir', 'A free account to order'), t('Vous gardez vos commandes, vos fichiers et vos corrections au même endroit.', 'Guardas tus pedidos, archivos y correcciones en un solo lugar.', 'Your orders, files and changes stay in one place.'))); exF = null; document.getElementById('commander').hidden = true; document.querySelectorAll('a[href="#commander"]').forEach(function (a) { a.setAttribute('href', '#express'); }); if (/^#(express|commander)$/.test(location.hash)) setTimeout(function () { exS.scrollIntoView(); }, 50); }
    if (exF) sbV.rpc('atelier_clients_ouvert').then(function (r) { if (r.data !== true) return; exS.hidden = false; var vo = new URLSearchParams(location.search).get('offre'); if (vo === 'une' || vo === 'affiche') { exF.offre.value = vo; exF.offre.dispatchEvent(new Event('change')); } if (location.hash === '#express') setTimeout(function () { exS.scrollIntoView(); }, 50); document.querySelectorAll('[data-offre=une], .tete-page a[href="#commander"]').forEach(function (a) { a.setAttribute('href', '#express'); });
      var exM = document.getElementById('express-message'), vues = document.getElementById('express-photos'), mini = function () { return exF.offre.value === 'affiche' ? 1 : 3; };
      var reglerX = function () { var a = exF.offre.value === 'affiche'; exF.querySelectorAll('[data-video]').forEach(function (x) { x.hidden = a; }); document.getElementById('express-photos-titre').textContent = a ? t('Votre photo', 'Tu foto', 'Your photo') : t('Vos photos (3 à 6)', 'Tus fotos (de 3 a 6)', 'Your photos (3 to 6)'); };
      exF.langue_video.value = G; exF.offre.addEventListener('change', reglerX); reglerX();
      exF.photos.addEventListener('change', function () { vues.textContent = ''; [].slice.call(exF.photos.files, 0, 6).forEach(function (f) { var im = el('img'); im.alt = ''; im.src = URL.createObjectURL(f); im.onload = function () { URL.revokeObjectURL(im.src); }; vues.appendChild(im); }); });
      var perdues = t('Vos photos sont à remettre : touchez « Changer les mots ou les photos ».', 'Tienes que volver a poner tus fotos: toca «Cambiar las palabras o las fotos».', 'Please add your photos again: tap “Change the words or photos”.'); if (idee && idee.aRemettre) exM.textContent = perdues;
      // Une idée choisie dans « Créations » : tout est déjà rempli, il reste à dire qui commande
      if (idee) { exF.elements.m_nom.value = idee.service; exF.elements.m_atout1.value = idee.accroche; exF.elements.m_prix.value = idee.prix || ''; exF.elements.m_appel.value = idee.tel || ''; exF.commerce.value = idee.commerce || ''; exF.langue_video.value = idee.langue; exF.offre.value = idee.genre === 'video' ? 'une' : 'affiche'; exF.photos.required = false;
        [exF.offre, exF.modele, exF.langue_video, exF.photos].concat(['m_nom', 'm_atout1', 'm_atout2', 'm_prix'].map(function (k) { return exF.elements[k]; })).forEach(function (i) { var l = i.closest('label'); l.hidden = true; l.removeAttribute('data-video'); }); exF.elements.m_appel.closest('label').firstChild.textContent = t('Téléphone ou adresse à montrer', 'Teléfono o dirección que se verá', 'Phone or address to show');
        var boiteI = el('div', 'vp-idee'), dessinI = el('div'), changerI = el('button', 'lien-bouton', t('Changer les mots ou les photos', 'Cambiar las palabras o las fotos', 'Change the words or photos')); changerI.type = 'button'; changerI.onclick = function () { if (/\/services(-es|-en)?(\.html)?([?#]|$)/.test(document.referrer) && history.length > 1) history.back(); else location.href = 'services.html?g=' + idee.genre + '#creations'; }; boiteI.setAttribute('translate', 'no'); boiteI.appendChild(dessinI); boiteI.appendChild(el('p', null, idee.titre + ' · ' + idee.euros)); boiteI.appendChild(changerI); exF.insertBefore(boiteI, exF.firstChild);
        var montrerIdee = function () { dessinerIdee(idee, dessinI, exF.commerce.value.trim(), exF.elements.m_appel.value.trim()); };
        [exF.commerce, exF.elements.m_appel].forEach(function (i) { i.addEventListener('input', function () { clearTimeout(idee.attente); idee.attente = setTimeout(montrerIdee, 400); }); });
        if (window.MakCreations) montrerIdee(); mini = function () { return 0; }; }
      exF.addEventListener('submit', function (e) { e.preventDefault(); var b = exF.querySelector('button[type=submit]'), F = exF.photos.files; exM.textContent = ''; if (idee && idee.aRemettre) { exM.textContent = perdues; return; }
        if (F.length < mini() || F.length > 6) { exM.textContent = mini() === 1 ? t('Ajoutez une photo.', 'Añade una foto.', 'Add a photo.') : t('Ajoutez de 3 à 6 photos.', 'Añade de 3 a 6 fotos.', 'Add 3 to 6 photos.'); return; }
        var v = function (k) { return exF.elements[k].value; }, p = {langue: G, offre: v('offre'), modele: v('modele'), langue_video: v('langue_video'), nom: v('nom'), commerce: v('commerce'), pays: v('pays'), email: v('email'), site: v('site'), accord: exF.accord.checked, mots: {nom: v('m_nom'), atout1: v('m_atout1'), atout2: v('m_atout2'), prix: v('m_prix'), appel: v('m_appel')}}; if (idee) Object.assign(p.mots, {idee: idee.idee, niveau: idee.niveau, textes: idee.mots});
        b.disabled = true; exM.textContent = t('Envoi des photos…', 'Enviando las fotos…', 'Sending the photos…');
        (idee ? Promise.all((idee.photos || []).map(function (u) { return fetch(u).then(function (x) { return x.blob(); }); })) : Promise.all([].slice.call(F, 0, mini() === 1 ? 1 : 6).map(alleger))).then(function (blobs) { return sbV.rpc('video_express', {p: p}).then(function (r) { if (r.error) throw r.error; return deposer(r.data.jeton, blobs, 0).catch(function () {}).then(function () { window.MK_PAS('commande', idee ? idee.idee : ''); try { localStorage.removeItem('mk-idee'); } catch (x) { /* mémoire fermée */ } location.hash = r.data.jeton; window.scrollTo(0, 0); }); }); }).then(function () { b.disabled = false; exM.textContent = ''; }, function (x) { b.disabled = false; exM.textContent = x.message; }); }); });
    ouvrir(); window.addEventListener('hashchange', ouvrir);
    vpF.addEventListener('submit', function (e) {
      e.preventDefault(); var p = {}, m = document.getElementById('video-message'), b = vpF.querySelector('button[type=submit]'); new FormData(vpF).forEach(function (v, k) { p[k] = v; }); delete p.lv; p.accord = vpF.accord.checked; p.langue = G; p.langues_video = cases.filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
      if (!p.telephone.trim() && !p.email.trim()) { m.textContent = t('Laissez un téléphone ou un email.', 'Deja un teléfono o un email.', 'Leave a phone number or an email.'); return; }
      p.telephone = p.telephone.trim(); if (p.telephone) { p.telephone = window.MK_TEL ? window.MK_TEL(p.telephone, p.pays) : p.telephone; if (window.MK_TEL_BON && !window.MK_TEL_BON(p.telephone)) { m.textContent = 'Écrivez le téléphone avec l’indicatif du pays, par exemple +34 ou +33'; m.scrollIntoView({block: 'center'}); return; } }
      b.disabled = true; m.textContent = ''; sbV.rpc('video_demander', {p: p}).then(function (r) { b.disabled = false; if (r.error) { m.textContent = clair(r.error.message); return; } location.hash = r.data.jeton; window.scrollTo(0, 0); });
    });
  })();
  // Suivi d'une dette : le client voit ce qui reste et répond au commerçant. Le jeton reste après le #.
  var boiteD = document.getElementById('dette');
  if (boiteD && window.supabase && window.MAKCISS_CONFIG) (function () {
    var jd = location.hash.slice(1), sbD = sbPublic(), LD = document.documentElement.lang, i = LD === 'es' ? 1 : LD === 'en' ? 2 : 0, t = function (a, b, c) { return [a, b, c][i]; };
    var date = function (d) { return new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString(LD, {day: 'numeric', month: 'long', year: 'numeric'}); };
    var argent = function (n, d) { return Number(n).toLocaleString(LD, {maximumFractionDigits: d === 'XOF' ? 0 : 2}) + ' ' + (d === 'EUR' ? '€' : d === 'XOF' ? 'F CFA' : d); };
    // Exemple pour la démonstration : les mêmes écrans, sans aucune vraie personne
    var essai = jd === 'demo' ? {commerce: t('Ma boutique (exemple)', 'Mi tienda (ejemplo)', 'My shop (example)'), client: 'Carmen', montant: 45, verse: 15, reste: 30, devise: 'EUR', cree_le: new Date(Date.now() - 12 * 864e5).toISOString(), echeance: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), regle_le: null, reponse: null} : null;
    var demander = function (p) { if (!essai) return sbD.rpc('dette_publique', p); if (p.p_action !== 'lire') essai.reponse = p.p_action; return Promise.resolve({data: essai, error: null}); };
    function montrer(action) {
      if (!essai && !/^[0-9a-f-]{36}$/.test(jd)) { boiteD.textContent = t('Ce lien n’est pas complet.', 'Este enlace no está completo.', 'This link is not complete.'); return; }
      demander({p_jeton: jd, p_action: action || 'lire'}).then(function (r) {
        boiteD.textContent = ''; if (r.error) { boiteD.appendChild(el('p', null, t('Ce suivi n’existe plus.', 'Este seguimiento ya no existe.', 'This record no longer exists.'))); return; }
        var d = r.data, l = function (a, b) { var p = el('p', 'dette-ligne'); p.appendChild(el('span', null, a)); p.appendChild(el('strong', null, b)); boiteD.appendChild(p); };
        boiteD.appendChild(el('h1', null, d.commerce)); boiteD.appendChild(el('p', null, t('Compte de ', 'Cuenta de ', 'Account of ') + (d.client || '—')));
        boiteD.appendChild(el('p', 'marche-nombre', d.regle_le ? t('Tout est payé', 'Todo pagado', 'All paid') : argent(d.reste, d.devise))); if (!d.regle_le) boiteD.appendChild(el('p', null, t('reste à payer', 'queda por pagar', 'left to pay')));
        l(t('Total', 'Total', 'Total'), argent(d.montant, d.devise)); if (+d.verse && !d.regle_le) l(t('Déjà versé', 'Ya entregado', 'Already paid'), argent(d.verse, d.devise)); l(t('Noté le', 'Anotado el', 'Recorded on'), date(d.cree_le)); if (d.echeance && !d.regle_le) l(t('À payer avant le', 'Pagar antes del', 'Due by'), date(d.echeance)); if (d.regle_le) { l(t('Payé le', 'Pagado el', 'Paid on'), date(d.regle_le)); return; }
        var B = [['juste', t('C’est juste', 'Es correcto', 'This is correct')], ['paye', t('J’ai payé', 'Ya he pagado', 'I have paid')], ['erreur', t('Il y a une erreur', 'Hay un error', 'There is a mistake')]], z = el('div', 'boutons');
        B.forEach(function (x) { var b = el('button', 'bouton' + (d.reponse === x[0] ? ' bouton-plein' : ''), x[1]); b.type = 'button'; b.setAttribute('aria-pressed', String(d.reponse === x[0])); b.addEventListener('click', function () { montrer(x[0]); }); z.appendChild(b); }); boiteD.appendChild(z);
        if (d.reponse) boiteD.appendChild(el('p', null, t('Votre réponse est envoyée à ', 'Tu respuesta se ha enviado a ', 'Your answer was sent to ') + d.commerce + '.'));
        boiteD.appendChild(el('p', 'source', t('Payez toujours directement le commerçant que vous connaissez. MAKCISS CAPITAL ne reçoit pas cet argent.', 'Paga siempre directamente al comercio que conoces. MAKCISS CAPITAL no recibe este dinero.', 'Always pay the shop you know directly. MAKCISS CAPITAL does not receive this money.')));
      });
    }
    montrer(); setTimeout(function () { if (!document.hidden && /^[0-9a-f-]{36}$/.test(jd)) sbD.rpc('dette_publique', {p_jeton: jd, p_action: 'vu'}).then(function () {}); }, 5000);
  })();
  // Rendez-vous : le client choisit la prestation, le jour et l'heure. #demo montre la page sans rien enregistrer.
  var boiteRdv = document.getElementById('rdv-client');
  if (boiteRdv && location.hash.length > 2) (function () {
    var cle = decodeURIComponent(location.hash.slice(1)), LD = document.documentElement.lang, i = LD === 'es' ? 1 : LD === 'en' ? 2 : 0, t = function (a, b, c) { return [a, b, c][i]; }, demo = cle === 'demo', lien = /^r\/[0-9a-f-]{36}$/.test(cle) ? cle.slice(2) : null, sbR = demo ? null : sbPublic(), zone = el('div', 'contenu etroit'), c = el('div', 'outil rdv-boite'), choix = {}, info, mois = 0;
    document.getElementById('rdv-vente').hidden = true; boiteRdv.hidden = false; zone.appendChild(c); boiteRdv.appendChild(zone); addEventListener('hashchange', function () { location.reload(); });
    var fmt = function (d, o) { return new Intl.DateTimeFormat(LD, Object.assign({timeZone: info.fuseau}, o)).format(new Date(d)); }, prix = function (p) { return p === '' || p == null ? '' : Number(p).toLocaleString(LD, {style: 'currency', currency: 'EUR', minimumFractionDigits: p % 1 ? 2 : 0}); }, jourPlein = function (d) { return new Date(d + 'T12:00:00').toLocaleDateString(LD, {weekday: 'long', day: 'numeric', month: 'long'}); };
    var ERR = [[/prise/, 'Cette heure vient d’être prise. Choisissez-en une autre.', 'Esa hora se acaba de ocupar. Elige otra.', 'That time was just taken. Please choose another.'], [/3 rendez-vous/, 'Vous avez déjà 3 rendez-vous ici. Appelez le commerce.', 'Ya tienes 3 citas aquí. Llama al negocio.', 'You already have 3 appointments here. Please call the shop.'], [/Téléphone/, 'Ce téléphone n’est pas valable.', 'El teléfono no es válido.', 'This phone number is not valid.'], [/nom/, 'Écrivez votre nom.', 'Escribe tu nombre.', 'Enter your name.'], [/ferm/, 'Les réservations sont fermées. Appelez le commerce.', 'Las reservas están cerradas. Llama al negocio.', 'Bookings are closed. Please call the shop.']];
    var dire = function (e) { var x = ERR.filter(function (y) { return y[0].test(e.message); })[0]; return x ? x[i + 1] : t('Cela n’a pas marché. Réessayez.', 'No ha funcionado. Inténtalo de nuevo.', 'That did not work. Please try again.'); };
    function faux(nom, p) { // démonstration : les mêmes écrans, aucune vraie personne
      var J = [], n = new Date(); for (var k = 1; k < 30; k++) { var d = new Date(n.getTime() + k * 864e5); if (d.getDay()) J.push(d.toISOString().slice(0, 10)); }
      if (nom === 'rdv_prendre') { faux.r = p.p; return Promise.resolve({data: {jeton: 'demo'}}); }
      var base = {ouvert: true, commerce: t('Salon Exemple', 'Salón Ejemplo', 'Example Salon'), adresse: 'Calle Ejemplo 1, Jerez', telephone: null, fuseau: 'Europe/Madrid', prestations: [{nom: t('Coupe', 'Corte', 'Haircut'), minutes: 30, prix: 15}, {nom: t('Couleur', 'Color', 'Colour'), minutes: 90, prix: 45}], jours: J};
      if (nom === 'rdv_lien') { var s = base.prestations[faux.r.prestation]; return Promise.resolve({data: Object.assign({}, base, {nom: faux.r.nom, prestation: s.nom, prix: s.prix, debut: faux.r.debut, statut: p.p_annuler ? 'annule_client' : 'confirme', annulable: !p.p_annuler})}); }
      if (p.p_jour) base.heures = [10, 10.5, 11.5, 12, 13, 17, 17.5, 18.5].map(function (q) { return p.p_jour + 'T' + ('0' + Math.floor(q)).slice(-2) + ':' + (q % 1 ? '30' : '00') + ':00' + (/-(0[4-9]|10)-/.test(p.p_jour) ? '+02:00' : '+01:00'); }); return Promise.resolve({data: base}); }
    var rpc = function (nom, p) { return demo ? faux(nom, p) : sbR.rpc(nom, p); };
    function bouton(txt, cl, f) { var b = el('button', cl, txt); b.type = 'button'; b.addEventListener('click', f); return b; }
    function tete() { c.textContent = ''; if (demo) c.appendChild(el('p', 'rdv-demo', t('Démonstration : rien n’est enregistré.', 'Demostración: no se guarda nada.', 'Demo: nothing is saved.'))); c.appendChild(el('h1', null, info.commerce)); if (info.adresse) c.appendChild(el('p', 'meta', info.adresse)); }
    function appel() { if (!info.telephone) return; var a = el('a', 'bouton', t('Appeler', 'Llamar', 'Call')); a.href = 'tel:' + info.telephone; c.appendChild(a); }
    function pied() { if (demo) { var a = el('a', 'bouton bouton-plein', t('Je veux cette page pour mon commerce', 'Quiero esta página para mi comercio', 'I want this page for my shop')); a.href = 'app.html#inscription-commerce'; c.appendChild(a); } }
    function etapes() {
      tete(); if (!info.ouvert) { c.appendChild(el('p', null, t('Les réservations en ligne sont fermées pour le moment.', 'Las reservas en línea están cerradas por ahora.', 'Online booking is closed for now.'))); appel(); return; }
      c.appendChild(el('h2', null, t('1. La prestation', '1. El servicio', '1. The service'))); var L = el('div', 'rdv-choix');
      info.prestations.forEach(function (p, n) { var b = bouton('', 'rdv-carte', function () { choix = {prestation: n}; etapes(); }); b.setAttribute('aria-pressed', String(choix.prestation === n)); b.appendChild(el('strong', null, p.nom)); b.appendChild(el('span', null, p.minutes + ' min' + (prix(p.prix) ? ' · ' + prix(p.prix) : ''))); L.appendChild(b); }); c.appendChild(L);
      if (choix.prestation == null) return pied();
      c.appendChild(el('h2', null, t('2. Le jour', '2. El día', '2. The day'))); var J = el('div', 'rdv-jours'); info.jours.slice(mois, mois + 14).forEach(function (d) { var x = new Date(d + 'T12:00:00'), b = bouton('', 'rdv-date', function () { choix = {prestation: choix.prestation, jour: d}; etapes(); }); b.setAttribute('aria-label', jourPlein(d)); b.setAttribute('aria-pressed', String(choix.jour === d)); b.appendChild(el('small', null, x.toLocaleDateString(LD, {weekday: 'short'}))); b.appendChild(el('strong', null, String(x.getDate()))); b.appendChild(el('small', null, x.toLocaleDateString(LD, {month: 'short'}))); J.appendChild(b); }); c.appendChild(J);
      var nav = el('div', 'boutons'); if (mois) nav.appendChild(bouton(t('Avant', 'Antes', 'Earlier'), 'bouton', function () { mois -= 14; etapes(); })); if (info.jours.length > mois + 14) nav.appendChild(bouton(t('Plus de jours', 'Más días', 'More days'), 'bouton', function () { mois += 14; etapes(); })); c.appendChild(nav);
      if (!choix.jour) return pied();
      c.appendChild(el('h2', null, t('3. L’heure', '3. La hora', '3. The time'))); var H = el('div', 'rdv-heures', '…'); c.appendChild(H); var garde = choix;
      rpc('agenda_public', {p_slug: cle, p_jour: choix.jour, p_prestation: choix.prestation}).then(function (r) {
        if (garde !== choix) return; H.textContent = ''; if (r.error) { H.textContent = dire(r.error); return; } if (!(r.data.heures || []).length) { H.textContent = t('Ce jour est complet. Choisissez-en un autre.', 'Este día está completo. Elige otro.', 'This day is full. Please choose another.'); return; }
        r.data.heures.forEach(function (x) { var b = bouton(fmt(x, {hour: '2-digit', minute: '2-digit'}), 'rdv-heure', function () { choix.debut = x; [].forEach.call(H.children, function (y) { y.setAttribute('aria-pressed', String(y === b)); }); formulaire(); }); b.setAttribute('aria-pressed', 'false'); H.appendChild(b); }); });
      c.appendChild(el('div', 'rdv-form')); pied();
    }
    function formulaire() {
      var z = c.querySelector('.rdv-form'), f = el('form', 'materiel-form'), champ = function (lib, o) { var l = el('label', null, lib), x = el('input'); Object.keys(o).forEach(function (k) { x[k] = o[k]; }); l.appendChild(x); f.appendChild(l); return x; }; z.textContent = '';
      f.appendChild(el('h2', null, t('4. Vous', '4. Tus datos', '4. You'))); f.appendChild(el('p', null, jourPlein(choix.jour) + ', ' + fmt(choix.debut, {hour: '2-digit', minute: '2-digit'}) + ' · ' + info.prestations[choix.prestation].nom));
      var n = champ(t('Votre nom', 'Tu nombre', 'Your name'), {required: true, minLength: 2, maxLength: 80, autocomplete: 'name'}), tl = champ(t('Votre téléphone', 'Tu teléfono', 'Your phone'), {required: true, type: 'tel', maxLength: 20, autocomplete: 'tel'}), piege = el('input', 'materiel-piege'); piege.tabIndex = -1; piege.autocomplete = 'off'; piege.setAttribute('aria-hidden', 'true'); f.appendChild(piege);
      var k = el('label', 'materiel-case'), ok = el('input'); ok.type = 'checkbox'; ok.required = true; k.appendChild(ok); k.appendChild(el('span', null, t('J’accepte que ', 'Acepto que ', 'I agree that ') + info.commerce + t(' utilise mon nom et mon téléphone pour ce rendez-vous. Effacés après 12 mois.', ' use mi nombre y mi teléfono para esta cita. Se borran a los 12 meses.', ' uses my name and phone for this appointment. Erased after 12 months.'))); f.appendChild(k);
      var msg = el('p', 'rdv-erreur'), b = el('button', 'bouton bouton-plein', t('Confirmer le rendez-vous', 'Confirmar la cita', 'Confirm appointment')); msg.setAttribute('role', 'alert'); f.appendChild(msg); f.appendChild(b);
      f.addEventListener('submit', function (e) { e.preventDefault(); b.disabled = true; msg.textContent = ''; rpc('rdv_prendre', {p: {slug: cle, prestation: choix.prestation, debut: choix.debut, nom: n.value, telephone: tl.value, accord: ok.checked, langue: LD, site: piege.value}}).then(function (r) { b.disabled = false; if (r.error) { msg.textContent = dire(r.error); return; } lien = r.data.jeton; if (!demo) history.replaceState(null, '', '#r/' + lien); voir(false, true); }); });
      z.appendChild(f); z.scrollIntoView({behavior: 'smooth', block: 'start'}); n.focus({preventScroll: true});
    }
    function calendrier() { // un fichier que tous les agendas de téléphone savent ouvrir
      var h = function (d) { return new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, ''); }, s = function (x) { return String(x || '').replace(/([\\,;])/g, '\\$1').replace(/\r?\n/g, ' '); }, url = demo ? '' : 'https://makcisscapital.com/rendez-vous.html#r/' + lien;
      var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MAKCISS CAPITAL//Rendez-vous//FR', 'BEGIN:VEVENT', 'UID:' + lien + '@makcisscapital.com', 'DTSTAMP:' + h(Date.now()), 'DTSTART:' + h(info.debut), 'DTEND:' + h(+new Date(info.debut) + (info.minutes || 30) * 6e4), 'SUMMARY:' + s(info.prestation + ' · ' + info.commerce), 'LOCATION:' + s(info.adresse), 'DESCRIPTION:' + s(url), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + s(info.commerce), 'TRIGGER:-PT2H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'];
      var a = el('a'); a.href = URL.createObjectURL(new Blob([L.join('\r\n') + '\r\n'], {type: 'text/calendar;charset=utf-8'})); a.download = 'rendez-vous.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 6e4);
    }
    function voir(annuler, neuf) {
      rpc('rdv_lien', {p_jeton: lien, p_annuler: !!annuler}).then(function (r) {
        if (r.error) { c.textContent = t('Ce rendez-vous n’existe plus.', 'Esta cita ya no existe.', 'This appointment no longer exists.'); return; } info = r.data; tete();
        c.appendChild(el('p', 'rdv-etat', info.statut === 'confirme' ? t('Rendez-vous confirmé', 'Cita confirmada', 'Appointment confirmed') : info.statut === 'venu' ? t('Merci de votre visite', 'Gracias por tu visita', 'Thank you for your visit') : info.statut === 'absent' ? t('Rendez-vous passé', 'Cita pasada', 'Past appointment') : t('Rendez-vous annulé', 'Cita anulada', 'Appointment cancelled')));
        c.appendChild(el('p', 'rdv-quand', fmt(info.debut, {weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'}))); c.appendChild(el('p', null, info.prestation + (prix(info.prix) ? ' · ' + prix(info.prix) : '')));
        if (info.annulable) { if (neuf) c.appendChild(el('p', 'meta', t('Gardez le lien : il permet de voir ou d’annuler.', 'Guarda el enlace: permite ver o anular.', 'Keep the link: use it to view or cancel.'))); var z = el('div', 'boutons');
          z.appendChild(bouton(t('Ajouter à mon agenda', 'Añadir a mi calendario', 'Add to my calendar'), 'bouton bouton-plein', calendrier)); if (!demo) { var wa = el('a', 'bouton', t('M’envoyer le lien', 'Enviarme el enlace', 'Send me the link')); wa.href = 'https://wa.me/?text=' + encodeURIComponent(info.commerce + ' · ' + fmt(info.debut, {weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'}) + ' · https://makcisscapital.com/rendez-vous.html#r/' + lien); wa.target = '_blank'; wa.rel = 'noopener'; z.appendChild(wa); } z.appendChild(bouton(t('Annuler ce rendez-vous', 'Anular esta cita', 'Cancel this appointment'), 'bouton', function (e) { if (confirm(t('Annuler ce rendez-vous ?', '¿Anular esta cita?', 'Cancel this appointment?'))) { e.target.disabled = true; voir(true); } })); c.appendChild(z); }
        appel(); pied(); if (neuf) { scrollTo(0, 0); var titre = c.querySelector('.rdv-etat'); titre.tabIndex = -1; titre.focus({preventScroll: true}); } });
    }
    c.textContent = '…'; if (lien) voir(false); else rpc('agenda_public', {p_slug: cle}).then(function (r) { if (r.error) { c.textContent = ''; c.appendChild(el('p', null, t('Cette page n’existe pas. Vérifiez le lien.', 'Esta página no existe. Comprueba el enlace.', 'This page does not exist. Check the link.'))); return; } info = r.data; etapes(); });
  })();
  // Radar des achats publics : choisir un secteur et un pays, voir les achats ouverts, s'inscrire (confirmation par email). Le jeton reste après le #.
  var boiteRadar = document.getElementById('radar-vip');
  if (boiteRadar && window.supabase && window.MAKCISS_CONFIG) (function () {
    var q = new URLSearchParams(location.search), sbR = sbPublic(), jr = location.hash.slice(1), LR = document.documentElement.lang; if (['fr', 'es', 'en'].indexOf(LR) < 0) LR = 'fr';
    var i = LR === 'es' ? 1 : LR === 'en' ? 2 : 0, t = function (a, b, c) { return [a, b, c][i]; };
    var SEC = {'Automobile et pièces': ['Automoción y recambios', 'Vehicles and parts'], 'Électronique': ['Electrónica e informática', 'Electronics and IT'], 'Maison et mobilier': ['Hogar y mobiliario', 'Home and furniture'], 'Machines et équipements': ['Maquinaria y equipos', 'Machinery and equipment'], 'Matériaux de construction': ['Materiales de construcción', 'Building materials'], 'Agroalimentaire': ['Alimentación', 'Food'], 'Textile et mode': ['Textil y ropa', 'Textiles and clothing'], 'Agriculture et matières premières': ['Agricultura y materias primas', 'Agriculture and raw materials'], 'Cosmétiques et beauté': ['Higiene y belleza', 'Hygiene and beauty']};
    var sec = function (s) { return i && SEC[s] ? SEC[s][i - 1] : s; }, jour = function (d) { return new Date(d + 'T12:00:00').toLocaleDateString(LR, {day: 'numeric', month: 'long', year: 'numeric'}); };
    var bouton = function (txt, f, cl) { var b = el('button', cl || 'bouton bouton-plein', txt); b.type = 'button'; b.addEventListener('click', f); return b; };
    var rate = function (x) { return i === 1 ? {'Écrivez un email correct': 'Escribe un email correcto', 'Lien inconnu': 'Este enlace ya no sirve', 'Le VIP n’est pas encore ouvert': 'El VIP aún no está abierto', 'Trop d’inscriptions aujourd’hui. Réessayez demain': 'Demasiadas inscripciones hoy. Inténtalo mañana'}[x] || x : x; };
    function mon(action) {
      sbR.rpc('radar_abonnement', {p_jeton: jr, p_action: action || 'lire'}).then(function (r) {
        boiteRadar.textContent = ''; if (r.error) { boiteRadar.appendChild(el('p', null, rate(clair(r.error.message)))); return; }
        var d = r.data, nom = sec(d.secteur) + ' · ' + (d.pays[LR] || d.pays.fr);
        if (d.arrete) { boiteRadar.appendChild(el('h2', null, t('C’est arrêté', 'Se ha detenido', 'Stopped'))); boiteRadar.appendChild(el('p', null, t('Vous ne recevrez plus ces alertes. Votre email est effacé.', 'No recibirás más alertas. Tu email se ha borrado.', 'You will not receive these alerts any more. Your email has been erased.'))); return; }
        if (!d.confirme) { boiteRadar.appendChild(el('h2', null, nom)); boiteRadar.appendChild(bouton(t('Confirmer mes alertes', 'Confirmar mis alertas', 'Confirm my alerts'), function () { mon('confirmer'); })); return; }
        boiteRadar.appendChild(el('h2', null, t('Vos alertes sont actives', 'Tus alertas están activas', 'Your alerts are active'))); boiteRadar.appendChild(el('p', null, nom));
        boiteRadar.appendChild(el('p', null, d.vip ? t('VIP jusqu’au ', 'VIP hasta el ', 'VIP until ') + jour(d.vip_fin.slice(0, 10)) + t(' : jusqu’à 15 achats chaque jour.', ': hasta 15 compras cada día.', ': up to 15 purchases every day.') : t('Vous recevez jusqu’à 3 achats par semaine, gratuitement.', 'Recibes hasta 3 compras por semana, gratis.', 'You receive up to 3 purchases a week, free.')));
        if (!d.vip && d.vip_demande) boiteRadar.appendChild(el('p', null, t('Demande VIP reçue. Nous vous écrivons par email pour le paiement.', 'Solicitud VIP recibida. Te escribiremos por email para el pago.', 'VIP request received. We will email you about payment.')));
        else if (!d.vip && d.offre.ouvert) boiteRadar.appendChild(bouton(t('Demander le VIP : ', 'Pedir el VIP: ', 'Request VIP: ') + d.offre.prix + t(' € par mois', ' € al mes', ' € a month'), function () { mon('vip'); }));
        boiteRadar.appendChild(bouton(t('Arrêter et effacer mon email', 'Detener y borrar mi email', 'Stop and erase my email'), function () { mon('arreter'); }, 'bouton'));
      });
    }
    if (/^[0-9a-f-]{36}$/.test(jr)) { mon('lire'); return; }
    function choix(d) {
      boiteRadar.textContent = ''; var f = el('form', 'materiel-form'), zone = el('div'), m = el('p'); m.setAttribute('role', 'alert');
      boiteRadar.appendChild(el('p', null, d.radars + t(' radars suivent ', ' radares siguen ', ' radars follow ') + d.achats + t(' achats ouverts, jour et nuit.', ' compras abiertas, día y noche.', ' open purchases, day and night.')));
      var champ = function (lib, n) { var l = el('label', null, lib), s = el('select'); s.name = n; l.appendChild(s); s.l = l; return s; };
      var ss = champ(t('Que vendez-vous ?', '¿Qué vendes?', 'What do you sell?'), 'secteur'), sp = champ(t('Où ?', '¿Dónde?', 'Where?'), 'pays');
      Object.keys(SEC).filter(function (s) { return d.liste.some(function (x) { return x.s === s; }); }).forEach(function (s) { var o = el('option', null, sec(s)); o.value = s; ss.appendChild(o); });
      if (q.get('s') && SEC[q.get('s')]) ss.value = q.get('s'); if (!ss.value) ss.selectedIndex = 0; var voulu = q.get('p') || (LR === 'es' ? 'ESP' : 'FRA');
      function pays() { sp.textContent = ''; d.liste.filter(function (x) { return x.s === ss.value; }).forEach(function (x) { var o = el('option', null, (x[LR] || x.fr) + ' (' + x.n + ')'); o.value = x.p; sp.appendChild(o); }); sp.value = voulu; if (!sp.value) sp.selectedIndex = 0; montrer(); }
      function montrer() {
        var s = ss.value, p = sp.value; zone.textContent = '';
        sbR.rpc('radar_public', {p_secteur: s, p_pays: p}).then(function (r) { if (r.error || s !== ss.value || p !== sp.value) return; zone.textContent = ''; zone.appendChild(el('h2', null, t('En ce moment', 'Ahora mismo', 'Right now')));
          if (!r.data.exemples.length) zone.appendChild(el('p', null, t('Les achats ouverts finissent dans moins de 3 jours. Inscrivez-vous pour les prochains.', 'Las compras abiertas terminan en menos de 3 días. Inscríbete para las próximas.', 'The open purchases end in less than 3 days. Sign up for the next ones.')));
          var u = el('ul', 'marche-liste'); r.data.exemples.forEach(function (x) { var li = el('li', 'marche-ligne'); var sx = x.simple && x.simple[t('fr', 'es', 'en')]; li.appendChild(el('strong', null, sx || x.titre)); if (sx) li.appendChild(el('span', 'meta', x.titre)); if (sx) li.appendChild(el('span', 'meta', t('Expliqué par une IA, relu. L’annonce officielle fait foi.', 'Explicado por una IA y revisado. Vale el anuncio oficial.', 'Explained by AI and reviewed. The official notice prevails.'))); if (x.date_limite) li.appendChild(el('span', 'meta', t('Date limite : ', 'Fecha límite: ', 'Deadline: ') + jour(x.date_limite))); u.appendChild(li); }); zone.appendChild(u); });
      }
      ss.addEventListener('change', pays); sp.addEventListener('change', function () { voulu = sp.value; montrer(); });
      var le = el('label', null, t('Votre email', 'Tu email', 'Your email')), ie = el('input'); ie.type = 'email'; ie.name = 'email'; ie.required = true; ie.maxLength = 160; ie.autocomplete = 'email'; le.appendChild(ie);
      var lc = el('label', 'materiel-case'), c = el('input'); c.type = 'checkbox'; c.required = true; lc.appendChild(c); lc.appendChild(el('span', null, t('Je veux recevoir ces alertes par email. Je peux arrêter à tout moment.', 'Quiero recibir estas alertas por email. Puedo pararlas cuando quiera.', 'I want to receive these alerts by email. I can stop at any time.')));
      var lp = el('label', 'materiel-piege', 'Site'), ip = el('input'); ip.tabIndex = -1; ip.autocomplete = 'off'; lp.setAttribute('aria-hidden', 'true'); lp.appendChild(ip);
      var b = el('button', 'bouton bouton-plein', t('Recevoir gratuitement', 'Recibir gratis', 'Get them free')); b.type = 'submit';
      [ss.l, sp.l, zone, le, lc, lp, b, m].forEach(function (x) { f.appendChild(x); });
      f.appendChild(el('p', 'source', t('Gratuit : jusqu’à 3 achats par semaine. Source : avis publics officiels (TED, AchatsCanada). MAKCISS CAPITAL n’est pas une administration et ne garantit pas de gagner un marché.', 'Gratis: hasta 3 compras por semana. Fuente: anuncios públicos oficiales (TED, CanadaBuys). MAKCISS CAPITAL no es una administración y no garantiza ganar un contrato.', 'Free: up to 3 purchases a week. Source: official public notices (TED, CanadaBuys). MAKCISS CAPITAL is not a public body and does not guarantee winning a contract.')));
      f.addEventListener('submit', function (e) { e.preventDefault(); b.disabled = true; m.textContent = ''; sbR.rpc('radar_abonner', {p: {email: ie.value, secteur: ss.value, pays: sp.value, langue: LR, accord: c.checked, site: ip.value, canal: q.get('c') || window.MK_ORIGINE || 'site'}}).then(function (r) { b.disabled = false; if (r.error) { m.textContent = rate(clair(r.error.message)); return; }
        boiteRadar.textContent = ''; boiteRadar.appendChild(el('h2', null, t('Regardez vos emails', 'Mira tu email', 'Check your email'))); boiteRadar.appendChild(el('p', null, t('Touchez « Confirmer » dans le message que nous vous envoyons. Regardez aussi dans les indésirables.', 'Pulsa «Confirmar» en el mensaje que te enviamos. Mira también en el correo no deseado.', 'Tap “Confirm” in the message we send you. Check your spam folder too.'))); boiteRadar.scrollIntoView({block: 'center'}); }); });
      boiteRadar.appendChild(f); pays();
    }
    sbR.rpc('radar_public').then(function (r) { if (r.error || !r.data) { boiteRadar.textContent = t('Réessayez dans un instant.', 'Inténtalo en un momento.', 'Try again in a moment.'); return; } choix(r.data); });
  })();
  // Accord de commission : l'entreprise lit, signe, puis reçoit l'avis officiel. Le jeton reste après le # (jamais envoyé au serveur du site).
  var boiteA = document.getElementById('accord');
  if (boiteA && window.supabase && window.MAKCISS_CONFIG) {
    var ja, cadre, sbA = sbPublic(), lireHash = function () { cadre = /^#f-/.test(location.hash); ja = location.hash.slice(cadre ? 3 : 1); }; lireHash(); // f- : accord avec un fournisseur, valable pour chaque client présenté
    var TA = {
      fr: {signer: 'Signer l’accord', nom: 'Votre nom et prénom', fonction: 'Votre fonction dans l’entreprise', email: 'Votre email', lu: 'J’ai lu cet accord, je l’accepte et j’ai le droit d’engager l’entreprise.', non: 'Pas intéressé', surNon: 'Confirmer : vous n’êtes pas intéressé ?', info: 'Votre nom, votre fonction et votre email servent seulement à cet accord. Signature électronique simple. Vous pouvez poser vos questions avant de signer : contact@makcisscapital.com', signe: 'Accord signé', par: 'Signé par', avis: 'Voir l’avis officiel', acheteur: 'Acheteur', limite: 'Date limite', copie: 'Garder une copie', fini: 'Le résultat', gagne: 'Nous avons gagné', perdu: 'Nous n’avons pas gagné', montant: 'Montant du contrat hors taxes', devise: 'Monnaie', envoyer: 'Envoyer', du: 'Commission prévue', facture: 'MAKCISS CAPITAL vous enverra une facture.', rien: 'Rien n’est dû. Merci pour votre réponse.', refuse: 'C’est noté. Merci pour votre réponse.', mort: 'Ce lien n’est plus valable. Écrivez à contact@makcisscapital.com.', no: 'Accord n°'},
      en: {signer: 'Sign the agreement', nom: 'Your full name', fonction: 'Your role in the company', email: 'Your email', lu: 'I have read this agreement, I accept it and I am entitled to commit the company.', non: 'Not interested', surNon: 'Confirm: you are not interested?', info: 'Your name, role and email are used only for this agreement. Simple electronic signature. You can ask questions before signing: contact@makcisscapital.com', signe: 'Agreement signed', par: 'Signed by', avis: 'See the official notice', acheteur: 'Buyer', limite: 'Deadline', copie: 'Keep a copy', fini: 'The result', gagne: 'We won', perdu: 'We did not win', montant: 'Contract value excluding tax', devise: 'Currency', envoyer: 'Send', du: 'Commission due', facture: 'MAKCISS CAPITAL will send you an invoice.', rien: 'Nothing is due. Thank you for your answer.', refuse: 'Noted. Thank you for your answer.', mort: 'This link is no longer valid. Write to contact@makcisscapital.com.', no: 'Agreement no.'},
      es: {signer: 'Firmar el acuerdo', nom: 'Su nombre y apellidos', fonction: 'Su cargo en la empresa', email: 'Su email', lu: 'He leído este acuerdo, lo acepto y tengo derecho a comprometer a la empresa.', non: 'No me interesa', surNon: '¿Confirma que no le interesa?', info: 'Su nombre, cargo y email solo se usan para este acuerdo. Firma electrónica simple. Puede preguntar antes de firmar: contact@makcisscapital.com', signe: 'Acuerdo firmado', par: 'Firmado por', avis: 'Ver el anuncio oficial', acheteur: 'Comprador', limite: 'Fecha límite', copie: 'Guardar una copia', fini: 'El resultado', gagne: 'Hemos ganado', perdu: 'No hemos ganado', montant: 'Importe del contrato sin impuestos', devise: 'Moneda', envoyer: 'Enviar', du: 'Comisión prevista', facture: 'MAKCISS CAPITAL le enviará una factura.', rien: 'No se debe nada. Gracias por su respuesta.', refuse: 'Anotado. Gracias por su respuesta.', mort: 'Este enlace ya no es válido. Escribe a contact@makcisscapital.com.', no: 'Acuerdo n.º'}};
    var champA = function (lib, type, max) { var l = el('label', null, lib), i = el('input'); i.type = type; i.required = true; if (max) i.maxLength = max; l.appendChild(i); l.champ = i; return l; };
    var btnA = function (txt, cl) { var b = el('button', cl || 'bouton', txt); b.type = 'button'; return b; };
    var afficherA = function () {
      if (!/^[0-9a-f-]{36}$/.test(ja)) { boiteA.textContent = TA.fr.mort; return; }
      sbA.rpc(cadre ? 'accord_cadre_lire' : 'lire_accord', {p_jeton: ja}).then(function (r) {
        var d = r.data, t = TA[(d && d.langue) || 'fr']; boiteA.textContent = ''; boiteA.setAttribute('data-langue-fixe', '');
        if (r.error) { boiteA.appendChild(el('p', null, 'Connexion impossible. Rechargez la page.')); return; }
        if (!d || d.statut === 'annule' || d.statut === 'expire') { boiteA.appendChild(el('p', null, t.mort)); return; }
        if (d.statut === 'refuse') { boiteA.appendChild(el('p', null, t.refuse)); return; }
        boiteA.lang = d.langue; var lignes = d.texte.split('\n'); boiteA.appendChild(el('h1', null, lignes[0])); boiteA.appendChild(el('p', 'accord-num', t.no + ' ' + d.numero));
        lignes.slice(1).forEach(function (l) { if (l) boiteA.appendChild(el('p', null, l)); });
        var err = el('p', 'accord-erreur'); err.setAttribute('role', 'alert');
        if (d.statut === 'propose') {
          var f = el('form', 'accord-form'), n = champA(t.nom, 'text', 100), fo = champA(t.fonction, 'text', 80), em = champA(t.email, 'email', 160), lu = el('label', 'accord-case'), ca = el('input'), b = el('button', 'bouton bouton-plein', t.signer), non = btnA(t.non);
          n.champ.autocomplete = 'name'; em.champ.autocomplete = 'email'; ca.type = 'checkbox'; ca.required = true; lu.appendChild(ca); lu.appendChild(el('span', null, t.lu)); b.type = 'submit';
          [n, fo, em, lu, err, b, non, el('p', 'accord-num', t.info)].forEach(function (x) { f.appendChild(x); }); boiteA.appendChild(f);
          f.addEventListener('submit', function (e) { e.preventDefault(); b.disabled = true; sbA.rpc(cadre ? 'accord_cadre_signer' : 'signer_accord', {p_jeton: ja, p_accepte: true, p_nom: n.champ.value, p_fonction: fo.champ.value, p_email: em.champ.value, p_lu: ca.checked}).then(function (q) { b.disabled = false; if (q.error) { err.textContent = clair(q.error.message); return; } afficherA(); window.scrollTo(0, 0); }); });
          non.addEventListener('click', function () { if (confirm(t.surNon)) sbA.rpc(cadre ? 'accord_cadre_signer' : 'signer_accord', {p_jeton: ja, p_accepte: false}).then(function (q) { if (q.error) err.textContent = clair(q.error.message); else afficherA(); }); }); return;
        }
        var s = el('div', 'accord-signe'); s.appendChild(el('h2', null, t.signe)); s.appendChild(el('p', null, t.par + ' ' + d.signataire + ', ' + d.fonction + ' · ' + new Date(d.signe_le).toLocaleString(d.langue === 'en' ? 'en-GB' : d.langue)));
        if (d.acheteur) s.appendChild(el('p', null, t.acheteur + ' : ' + d.acheteur)); if (d.limite) s.appendChild(el('p', null, t.limite + ' : ' + new Date(d.limite).toLocaleDateString(d.langue === 'en' ? 'en-GB' : d.langue)));
        if (/^https?:/.test(d.lien || '')) { var a = el('a', 'bouton bouton-plein', t.avis); a.href = d.lien; a.target = '_blank'; a.rel = 'noopener'; s.appendChild(a); }
        var cp = btnA(t.copie); cp.addEventListener('click', function () { window.print(); }); s.appendChild(cp); s.appendChild(el('p', 'accord-num accord-empreinte', 'SHA-256 ' + d.empreinte)); boiteA.appendChild(s);
        if (cadre) return;
        var z = el('div', 'accord-resultat'); z.appendChild(el('h2', null, t.fini));
        if (d.resultat) z.appendChild(el('p', null, d.resultat === 'gagne' ? t.du + ' : ' + (Math.round(d.montant * d.pct) / 100).toLocaleString(d.langue) + ' ' + d.devise + '. ' + t.facture : t.rien));
        else {
          var g = el('form', 'accord-form'), mo = champA(t.montant, 'number'), dv = champA(t.devise, 'text', 3), ge = el('button', 'bouton bouton-plein', t.envoyer), oui = btnA(t.gagne), pe = btnA(t.perdu); mo.champ.min = 1; mo.champ.step = 'any'; dv.champ.value = 'EUR'; ge.type = 'submit'; g.hidden = true;
          [mo, dv, ge].forEach(function (x) { g.appendChild(x); }); var env = function (o) { sbA.rpc('resultat_accord', o).then(function (q) { if (q.error) err.textContent = clair(q.error.message); else afficherA(); }); };
          oui.addEventListener('click', function () { g.hidden = false; mo.champ.focus(); }); pe.addEventListener('click', function () { if (confirm(t.perdu + ' ?')) env({p_jeton: ja, p_gagne: false}); });
          g.addEventListener('submit', function (e) { e.preventDefault(); env({p_jeton: ja, p_gagne: true, p_montant: Number(mo.champ.value), p_devise: dv.champ.value.toUpperCase()}); });
          [oui, pe, g, err].forEach(function (x) { z.appendChild(x); });
        }
        boiteA.appendChild(z);
      });
    };
    afficherA();
    // On note l'ouverture après 6 secondes de lecture réelle (les robots des messageries ne restent pas) ; pas quand le fondateur regarde
    if (!cadre && /^[0-9a-f-]{36}$/.test(ja) && !/[?&]apercu/.test(location.search)) setTimeout(function () { if (!document.hidden) sbA.rpc('accord_vu', {p_jeton: ja}).then(function () {}); }, 6000);
    window.addEventListener('hashchange', function () { lireHash(); afficherA(); });
  }
})();
