// Démonstration : l'application entière avec de faux membres, de faux produits et de fausses commandes.
// Chargé seulement dans l'aperçu (app.html?apercu=…). Il répond à la place de la base : aucun vrai compte n'est lu, rien ne part sur internet.
// Les noms finissent par « exemple » : personne ne doit les prendre pour de vrais membres.
(function () {
const CLE = 'mk-demo-3', JOUR = 864e5;
const uid = n => '00000000-0000-4000-9000-' + String(n).padStart(12, '0');
const neuf = () => (crypto.randomUUID ? crypto.randomUUID() : '10000000-0000-4000-9000-' + String(Date.now()).padStart(12, '0').slice(-12));
const il = (j, h = 0) => new Date(Date.now() - j * JOUR - h * 36e5).toISOString();
const QUI = {acheteur: uid(1), vendeur: uid(2), livreur: uid(3), fournisseur: uid(4), usine: uid(5), partenaire: uid(6)};
const CONDITIONS = 'Montrez le vrai produit et dites son vrai prix. Écrivez « Publicité ». Pas de fausse promesse.';
const INES = uid(7), KOFFI = uid(8), MODE = uid(9);

function monde() {
  const P = (id, role, nom, plus) => ({id, role, statut: 'actif', nom, telephone: null, pays: 'Espagne', ville: 'Séville', entreprise: null, cree_le: il(60), code_invitation: 'EXEMPLE', invite_par: null, photo: null, bio: null, type_compte: null, bio_boutique: null, ...plus});
  const profils = [
    P(QUI.acheteur, 'client', 'Awa Exemple'), P(QUI.vendeur, 'vendeur', 'Marc Exemple', {entreprise: 'Boutique Soleil (exemple)', bio_boutique: 'Une boutique d’exemple, pour voir comment marche MAKCISS.'}),
    P(QUI.livreur, 'livreur', 'Moussa Exemple'), P(QUI.fournisseur, 'vendeur', 'Lina Exemple', {entreprise: 'Grossiste Atlas (exemple)', type_compte: 'fournisseur', ville: 'Málaga'}),
    P(QUI.usine, 'vendeur', 'Youssef Exemple', {entreprise: 'Usine Savane (exemple)', type_compte: 'usine', ville: 'Cadix'}), P(QUI.partenaire, 'vendeur', 'Sara Exemple', {entreprise: 'Relais Commerce (exemple)', type_compte: 'partenaire'}),
    P(INES, 'client', 'Inès Exemple', {ville: 'Jerez'}), P(KOFFI, 'client', 'Koffi Exemple', {ville: 'Cordoue'}), P(MODE, 'vendeur', 'Nora Exemple', {entreprise: 'Mode du Sud (exemple)', ville: 'Grenade'})];
  const nomDe = id => { const p = profils.find(x => x.id === id); return p.entreprise || p.nom; }, metier = id => (profils.find(x => x.id === id).type_compte || 'vendeur');
  const ex = Object.fromEntries(((window.MakExemples && window.MakExemples.liste) || []).map(e => [e.id, e]));
  let n = 100; const produits = [];
  const vend = (qui, ref, prix, stock, plus = {}) => { const e = ex[ref] || {titre: 'Produit d’exemple', unite: 'pièce', categorie: 'Autre'};
    produits.push({id: uid(n++), vendeur_id: qui, titre: e.titre, description: 'Produit d’exemple. Il montre comment une annonce apparaît sur MAKCISS : photo, prix, stock et livraison.', categorie: e.categorie, prix, devise: 'EUR', unite: e.unite, stock_disponible: stock, pays_livraison: ['Espagne', 'France'],
      photos: e.photo ? [e.photo] : [], statut: 'publie', cree_le: il(n % 20), modifie_le: il(1), vendeur_affiche: nomDe(qui), vendeur_pays: 'Espagne', vendeur_note: null, vendeur_nb_avis: 0, acceptation_auto: false, prix_barre: null, promo_fin: null, quantite_min: 1, vendeur_type: metier(qui),
      livraison_mode: 'domicile', livraison_prix: 0, delai_min: 2, delai_max: 5, rayon: null, ...plus}); return produits[produits.length - 1].id; };
  const riz = vend(QUI.vendeur, 'ex-riz', 32, 24), tablette = vend(QUI.vendeur, 'ex-tel', 149, 3, {prix_barre: 189, promo_fin: il(-6)}), creme = vend(QUI.vendeur, 'ex-creme', 8, 60), oignons = vend(QUI.vendeur, 'ex-oignons', 14, 0);
  vend(QUI.vendeur, 'ex-velo', 650, 1, {statut: 'en_verification'});
  const tissu = vend(MODE, 'ex-pagne', 19, 40), baskets = vend(MODE, 'ex-baskets', 45, 18); vend(MODE, 'ex-salon', 1200, 2, {livraison_prix: 60});
  const mangues = vend(QUI.fournisseur, 'ex-mangues', 16, 300, {quantite_min: 10}); vend(QUI.fournisseur, 'ex-pneus', 180, 40, {quantite_min: 2}); vend(QUI.fournisseur, 'ex-clim', 260, 35, {quantite_min: 5});
  const solaire = vend(QUI.usine, 'ex-solaire', 98, 500, {quantite_min: 10}); vend(QUI.usine, 'ex-ciment', 70, 900, {quantite_min: 5});
  const commandes = [], paiements = [], suivi_colis = [], conversations = [], participants = [], messages = [], notifications = [], factures = [];
  let num = 1001;
  const cmd = (client, produit, q, statut, jours, paie, livreur, plus) => { const p = produits.find(x => x.id === produit), id = uid(n++), numero = 'EX-' + num++;
    commandes.push({id, numero, client_id: client, vendeur_id: p.vendeur_id, produit_id: p.id, quantite: q, prix_unitaire: p.prix, devise: 'EUR', adresse_livraison: 'Rue d’exemple 12, Séville, Espagne', telephone_livraison: '+34 600 000 000', note: null, statut, livreur_id: livreur || null, preuve_livraison: null, cree_le: il(jours), modifie_le: il(Math.max(0, jours - 1)), gps_lat: null, gps_lng: null, telephone_confirme_le: null, ...plus});
    if (paie) paiements.push({id: uid(n++), numero: 'EXP-' + num, commande_id: id, payeur_id: client, beneficiaire_id: p.vendeur_id, montant: q * p.prix, devise: 'EUR', moyen: 'Bizum', reference: 'EXEMPLE-' + num, preuve: null, statut: paie, motif: null, declare_le: il(jours, -2), repondu_le: paie === 'confirme' ? il(Math.max(0, jours - 1)) : null});
    return id; };
  const suivre = (c, etape, lieu, j) => suivi_colis.push({id: uid(n++), commande_id: c, quand: il(j), etape, lieu, note: null, lat: null, lng: null, auteur: QUI.livreur});
  const A = QUI.acheteur;
  const c1 = cmd(A, creme, 3, 'nouvelle', 0), c2 = cmd(A, riz, 2, 'acceptee', 2, 'confirme', QUI.livreur), c3 = cmd(A, tissu, 3, 'en_livraison', 4, 'confirme', QUI.livreur), c4 = cmd(A, creme, 2, 'livree', 12, 'confirme', QUI.livreur);
  cmd(INES, creme, 4, 'nouvelle', 1, 'declare'); const c6 = cmd(KOFFI, tablette, 1, 'acceptee', 1, 'confirme'); cmd(INES, riz, 1, 'livree', 9, 'confirme', QUI.livreur); cmd(KOFFI, tablette, 1, 'nouvelle', 0);
  cmd(QUI.vendeur, mangues, 20, 'acceptee', 3, 'confirme'); cmd(MODE, mangues, 10, 'nouvelle', 1, 'declare'); cmd(MODE, mangues, 15, 'livree', 20, 'confirme');
  cmd(QUI.fournisseur, solaire, 40, 'acceptee', 2, 'confirme'); cmd(QUI.fournisseur, solaire, 20, 'nouvelle', 1, 'declare'); cmd(QUI.fournisseur, solaire, 30, 'livree', 25, 'confirme');
  suivre(c3, 'en_route', 'Grenade', 1); suivre(c4, 'en_route', 'Séville', 11); suivre(c4, 'livre', 'Séville', 10);
  const parler = (gens, cible, l) => { const id = uid(n++); conversations.push({id, commande_id: null, produit_id: null, demande_id: null, cree_le: il(3), dernier_message_le: il(0, l.length ? 1 : 5), ...cible});
    gens.forEach((g, i) => participants.push({conversation_id: id, profil_id: g, lu_le: i ? il(0) : il(2)})); l.forEach(([de, contenu], i) => messages.push({id: uid(n++), conversation_id: id, auteur_id: de, type: 'texte', contenu, fichier: null, nom_fichier: null, envoye_le: il(0, l.length - i), masque_pour: []})); return id; };
  parler([A, QUI.vendeur], {commande_id: c2}, [[A, 'Bonjour, quand part mon colis ?'], [QUI.vendeur, 'Bonjour Awa, le livreur passe aujourd’hui.']]);
  parler([QUI.livreur, A], {commande_id: c3}, [[A, 'Je suis à la maison après 17 h.']]);
  parler([QUI.vendeur, KOFFI], {commande_id: c6}, [[KOFFI, 'Merci, j’attends ma tablette !']]);
  parler([QUI.fournisseur, QUI.vendeur], {produit_id: mangues}, [[QUI.vendeur, 'Bonjour, faites-vous un prix pour 50 cartons ?']]);
  parler([QUI.usine, QUI.fournisseur], {produit_id: solaire}, [[QUI.fournisseur, 'Pouvez-vous livrer 100 panneaux en mars ?']]);
  parler([QUI.partenaire, QUI.usine], {}, [[QUI.usine, 'Merci pour la mise en relation.']]);
  const dire = (qui, type, titre, corps, lien, h) => notifications.push({id: uid(n++), profil_id: qui, type, titre, corps, lien, lu: false, cree_le: il(0, h)});
  dire(A, 'commande', 'Votre colis est en route', 'Commande EX-1003 : le livreur a votre colis.', '#commandes/EX-1003', 3); dire(A, 'argent', 'Une commande attend le paiement', 'Commande EX-1001 : payez le vendeur pour qu’il envoie.', '#portefeuille', 1);
  dire(QUI.vendeur, 'argent', 'Paiement à vérifier : 32 EUR', 'Inès dit avoir payé la commande EX-1005. Regardez votre compte avant de confirmer.', '#portefeuille', 2); dire(QUI.vendeur, 'commande', 'Nouvelle commande', 'Koffi a commandé une tablette.', '#commandes', 5);
  dire(QUI.livreur, 'commande', 'Une course vous est confiée', 'Commande EX-1002 : à récupérer chez Boutique Soleil (exemple).', '#commandes/EX-1002', 2);
  dire(QUI.fournisseur, 'argent', 'Paiement à vérifier', 'Mode du Sud (exemple) dit avoir payé sa commande.', '#portefeuille', 4); dire(QUI.usine, 'argent', 'Paiement à vérifier', 'Grossiste Atlas (exemple) dit avoir payé sa commande.', '#portefeuille', 4); dire(QUI.partenaire, 'info', 'Une affaire vous attend', 'MAKCISS vous présente un acheteur.', '#affaires', 6);
  factures.push({id: uid(n++), numero: 'EXF-001', vendeur_id: QUI.vendeur, type: 'commission', libelle: 'Commission d’exemple', commande_id: c4, periode: null, base: 16, taux: 5, montant: 0.8, devise: 'EUR', statut: 'a_payer', reference_paiement: null, declaree_le: null, payee_le: null, relance_le: null, cree_le: il(9), affaire_id: null, formule: null, reservation_id: null});
  const film = (auteur, titre, legende, chemin, produit, j) => ({id: uid(n++), auteur_id: auteur, produit_id: produit, titre, legende, chemin, duree: 15, statut: 'publie', auteur_affiche: nomDe(auteur), nb_jaime: 0, nb_vues: 0, cree_le: il(j), partenaire_produit_id: null, son_id: null, son_debut: null});
  const dem = uid(n++), marche = uid(n++);
  return {cree: Date.now(), num, t: {
    profils, produits, commandes, paiements, suivi_colis, conversations, participants, messages, notifications, factures,
    videos: [film(QUI.vendeur, 'Vidéo d’exemple', 'Une vidéo de vendeur, pour essayer MAKCISS TV.', '/assets/une/video-fr.mp4', riz, 1), film(MODE, 'Un restaurant, en exemple', 'Vidéo d’exemple.', '/tv/exemples/restaurant-fr.mp4', null, 2)],
    commentaires: [], videos_jaime: [], tv_abonnements: [{abonne_id: A, auteur_id: QUI.vendeur, le: il(5)}],
    avis: [{id: uid(n++), commande_id: commandes[6].id, client_id: INES, vendeur_id: QUI.vendeur, note: 5, commentaire: 'Avis d’exemple : colis reçu, tout est bon.', cree_le: il(7)}],
    panier: [{profil_id: A, produit_id: tablette, quantite: 1, ajoute_le: il(0)}, {profil_id: QUI.vendeur, produit_id: mangues, quantite: 10, ajoute_le: il(0)}], favoris: [{profil_id: A, produit_id: tablette, cree_le: il(2)}], produits_jaime: [],
    paiement_vendeur: [QUI.vendeur, MODE, QUI.fournisseur, QUI.usine].map(v => ({vendeur_id: v, moyens: ['Bizum', 'Virement bancaire'], instructions: 'Exemple : dans cet aperçu, ne payez personne. Écrivez une référence inventée pour continuer.', modifie_le: il(30)})),
    demandes: [{id: dem, client_id: A, titre: 'Je cherche du riz en gros', details: 'Demande d’exemple.', categorie: 'Agroalimentaire', quantite: '10 sacs', budget: 300, devise: 'EUR', pays: 'Espagne', statut: 'ouverte', cree_le: il(2)}],
    correspondances: [{id: uid(n++), demande_id: dem, produit_id: riz, score: 90, cree_le: il(2)}],
    clients_fiches: [[QUI.vendeur, INES, 'Inès Exemple'], [QUI.vendeur, KOFFI, 'Koffi Exemple'], [QUI.fournisseur, MODE, 'Mode du Sud (exemple)'], [QUI.usine, QUI.fournisseur, 'Grossiste Atlas (exemple)']].map(([p, c, nom]) => ({id: uid(n++), proprietaire_id: p, profil_id: c, nom, genre: 'client', suivi: 'actif', telephone: '+34 600 000 000', email: null, adresse: null, ville: 'Séville', pays: 'Espagne', source: 'commande', note: 'Fiche d’exemple', archive_le: null, cree_le: il(9), modifie_le: il(1)})),
    verifications: [{id: uid(n++), profil_id: QUI.livreur, pays: 'Espagne', type_document: 'carte_identite', nom_document: 'Moussa Exemple', recto: null, verso: null, selfie: null, statut: 'validee', motif: null, cree_le: il(50), traite_le: il(49), traite_par: null, vehicule: 'moto', permis_photo: null, permis_fin: il(-700).slice(0, 10), assurance_photo: null, assurance_fin: il(-200).slice(0, 10)}],
    verifications_entreprise: [QUI.fournisseur, QUI.usine, QUI.partenaire].map(p => ({id: uid(n++), profil_id: p, statut: 'validee', raison_sociale: p.entreprise || p.nom, cree_le: il(40), traite_le: il(39), motif: null})),
    formules: [], abonnements: [], moyens_makciss: [], carnet: [], annonces: [], produits_partenaires: [],
    affaires: [QUI.partenaire, QUI.vendeur, QUI.fournisseur, QUI.usine].map(p => ({id: uid(n++), pour: p, genre: 'demande', titre: 'Un acheteur cherche du riz (exemple)', etape: 'attente_vendeur', maj_le: il(1), commission_pct: 3, commission_proposee: null, valeur_estimee: 300, valeur_devise: 'EUR', role: 'vendeur', conversation_id: null, messages: [{de: 'agent', texte: 'Bonjour, un acheteur d’exemple cherche 10 sacs de riz. Voulez-vous lui répondre ?', quand: il(1)}]})),
    offres: [{id: uid(n++), auteur_id: QUI.vendeur, produit_id: tablette, pct: 10, statut: 'ouverte', cree_le: il(6)}, {id: uid(n++), auteur_id: MODE, produit_id: baskets, pct: 12, statut: 'ouverte', cree_le: il(5)}], participations: [],
    evenements: [{id: marche, genre: 'promo', titre: {fr: 'Semaine des petits prix (exemple)', es: 'Semana de precios bajos (ejemplo)', en: 'Low price week (example)'}, texte: {fr: 'Une promotion d’exemple : les vendeurs y mettent leurs produits.', es: 'Una promoción de ejemplo: los vendedores ponen sus productos.', en: 'An example promotion: sellers add their products.'}, mot: null, baisse_min: 10, debut: il(1), fin: il(-6), statut: 'ouvert', gagnant: null, gagnant_nom: null, videos: [], dedans: [tablette]}]
  }};
}

let M = null;
const FICHIERS = new Map();
const lire = () => { try { const x = JSON.parse(localStorage.getItem(CLE) || 'null'); if (x && Date.now() - x.cree < 3 * JOUR) return M = x; } catch (e) {} if (!M || Date.now() - M.cree >= 3 * JOUR) { M = monde(); ecrire(); } return M; };
const ecrire = () => { try { localStorage.setItem(CLE, JSON.stringify(M)); } catch (e) {} };
const table = t => M.t[t] || (M.t[t] = []);
const trouver = (t, id) => table(t).find(x => x.id === id);

window.MakDemo = function (role) {
  const id = QUI[role] || QUI.acheteur; lire();
  const inconnus = window.__demoInconnus = new Set();
  const prevenir = (qui, type, titre, corps, lien) => { if (qui) table('notifications').push({id: neuf(), profil_id: qui, type, titre, corps, lien, lu: false, cree_le: il(0)}); };
  const refus = message => { throw {message, code: 'P0001'}; };
  // Chacun ne voit que ses affaires, comme dans la vraie base
  const VOIR = {commandes: x => [x.client_id, x.vendeur_id, x.livreur_id].includes(id), paiements: x => [x.payeur_id, x.beneficiaire_id].includes(id) || (trouver('commandes', x.commande_id) || {}).livreur_id === id, notifications: x => x.profil_id === id, factures: x => x.vendeur_id === id,
    conversations: x => table('participants').some(p => p.conversation_id === x.id && p.profil_id === id), clients_fiches: x => x.proprietaire_id === id, produits: x => x.statut === 'publie' || x.vendeur_id === id, demandes: x => x.client_id === id, carnet: x => x.profil_id === id, panier: x => x.profil_id === id, verifications: x => x.profil_id === id};
  const ALIAS = {contacts_profils: 'profils'};

  // ----- Les filtres de la base -----
  const lit = v => v === 'null' ? null : v === 'true' ? true : v === 'false' ? false : v;
  const cmp = (a, b) => { if (a === null || a === undefined) return NaN; if (typeof a === 'number') return a - Number(b); return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0; };
  const listeDe = s => s.replace(/^\(|\)$/g, '').split(',').map(x => x.replace(/^"|"$/g, ''));
  function test(x, col, expr) {
    if (expr.startsWith('not.')) return !test(x, col, expr.slice(4));
    const i = expr.indexOf('.'), op = expr.slice(0, i), v = expr.slice(i + 1), a = x[col];
    if (op === 'eq') return String(a) === v; if (op === 'neq') return String(a) !== v; if (op === 'is') return (a === undefined ? null : a) === lit(v); if (op === 'in') return listeDe(v).includes(String(a));
    if (op === 'gt') return cmp(a, v) > 0; if (op === 'gte') return cmp(a, v) >= 0; if (op === 'lt') return cmp(a, v) < 0; if (op === 'lte') return cmp(a, v) <= 0;
    if (op === 'like' || op === 'ilike') return new RegExp('^' + v.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/[%*]/g, '.*') + '$', op === 'ilike' ? 'i' : '').test(String(a ?? ''));
    if (op === 'cs') return listeDe(v.replace(/^\{|\}$/g, '')).every(y => (a || []).includes(y)); return true;
  }
  const decouper = s => { const l = []; let p = 0, g = false, m = ''; for (const c of s) { if (c === '"') g = !g; if (!g && c === '(') p++; if (!g && c === ')') p--; if (c === ',' && !p && !g) { l.push(m); m = ''; } else m += c; } if (m) l.push(m); return l; };
  const ou = (x, s) => decouper(s.replace(/^\(|\)$/g, '')).some(c => { const i = c.indexOf('.'); return /^and\(/.test(c) ? decouper(c.slice(4, -1)).every(d => { const j = d.indexOf('.'); return test(x, d.slice(0, j), d.slice(j + 1)); }) : test(x, c.slice(0, i), c.slice(i + 1)); });
  // « produit:produits(titre) » : on va chercher la ligne reliée
  const seul = t => ({commandes: 'commande', produits: 'produit', conversations: 'conversation', demandes: 'demande', videos: 'video', profils: 'profil'}[t] || t.replace(/s$/, ''));
  function relier(t, x, select) {
    const r = {...x}; if (!select) return r;
    decouper(select).forEach(c => { const m = /^(?:([\w]+):)?([\w]+)(?:!([\w]+))?\((.*)\)$/s.exec(c.trim()); if (!m) return; const [, alias, brut, indice, dedans] = m, cible = ALIAS[brut] || brut, cle = alias || brut;
      const col = indice && !/^(inner|left)$/.test(indice) ? (indice in x ? indice : indice.replace(new RegExp('^' + t + '_'), '').replace(/_fkey$/, '')) : (cle + '_id') in x ? cle + '_id' : (seul(cible) + '_id') in x ? seul(cible) + '_id' : null;
      if (col && col in x) { const y = trouver(cible, x[col]); r[cle] = y ? relier(cible, y, dedans) : null; }
      else r[cle] = table(cible).filter(y => y[seul(t) + '_id'] === x.id).map(y => relier(cible, y, dedans)); });
    return r;
  }
  const RESERVES = new Set(['select', 'order', 'limit', 'offset', 'or', 'columns', 'on_conflict', 'and']);
  const choisir = (t, q) => table(t).filter(x => !VOIR[t] || VOIR[t](x)).filter(x => { for (const [k, v] of q) { if (k === 'or') { if (!ou(x, v)) return false; } else if (!RESERVES.has(k) && !k.includes('.') && !test(x, k, v)) return false; } return true; });

  // ----- Les règles : les mêmes que sur le vrai site -----
  const montant = c => c.quantite * c.prix_unitaire;
  function avantAjout(t, x) {
    if (t === 'commandes') { const p = trouver('produits', x.produit_id); if (!p || p.statut !== 'publie') refus('Ce produit n’est plus en vente.'); if (x.quantite < (p.quantite_min || 1)) refus('Commande minimale : ' + p.quantite_min + ' ' + p.unite + '.');
      if (p.stock_disponible !== null && p.stock_disponible < x.quantite) refus('Stock insuffisant : il reste ' + p.stock_disponible + ' ' + p.unite + '.'); if (p.stock_disponible !== null) p.stock_disponible -= x.quantite;
      Object.assign(x, {numero: 'EX-' + M.num++, statut: 'nouvelle', client_id: id, vendeur_id: p.vendeur_id, prix_unitaire: p.prix, devise: p.devise, livreur_id: null, preuve_livraison: null, telephone_confirme_le: null, modifie_le: il(0)});
      prevenir(p.vendeur_id, 'commande', 'Nouvelle commande ' + x.numero, p.titre + ' × ' + x.quantite + '. Attendez le paiement avant d’envoyer.', '#commandes/' + x.numero); }
    if (t === 'messages') { x.envoye_le = il(0); x.masque_pour = []; x.type = x.type || 'texte'; const c = trouver('conversations', x.conversation_id); if (c) c.dernier_message_le = x.envoye_le; table('participants').filter(p => p.conversation_id === x.conversation_id && p.profil_id !== id).forEach(p => prevenir(p.profil_id, 'message', 'Nouveau message', (x.contenu || 'Fichier').slice(0, 80), '#conversation/' + x.conversation_id)); }
    if (t === 'produits') { const v = trouver('profils', id); Object.assign(x, {vendeur_id: id, statut: 'publie', vendeur_affiche: v.entreprise || v.nom, vendeur_pays: v.pays, vendeur_type: v.type_compte || 'vendeur', vendeur_nb_avis: 0, vendeur_note: null, photos: x.photos || [], pays_livraison: x.pays_livraison || [], stock_disponible: x.stock_disponible ?? null, quantite_min: x.quantite_min || 1, modifie_le: il(0)}); prevenir(id, 'info', 'Produit publié', x.titre + ' : sur le vrai site, MAKCISS le vérifie d’abord.', '#vendre/produits'); }
    if (t === 'avis') { const p = trouver('commandes', x.commande_id); if (!p || p.statut !== 'livree') refus('Vous pouvez noter après la livraison.'); prevenir(x.vendeur_id, 'info', 'Nouvel avis', 'Note : ' + x.note + ' sur 5', '#vendeur/' + x.vendeur_id); }
    if (t === 'videos') Object.assign(x, {statut: 'publie', nb_jaime: 0, nb_vues: 0, auteur_affiche: (v => v.entreprise || v.nom)(trouver('profils', id))});
  }
  function avantChangement(t, x, maj) {
    if (t !== 'commandes' || !maj.statut || maj.statut === x.statut) return; const paye = table('paiements').some(p => p.commande_id === x.id && p.statut === 'confirme');
    if (['en_livraison', 'livree'].includes(maj.statut) && !paye) refus('Le paiement n’est pas confirmé : rien ne part avant l’argent.');
    const p = trouver('produits', x.produit_id), LU = {en_livraison: ['Colis en route', 'Votre colis est parti.'], livree: ['Colis livré', 'La commande est terminée.'], annulee: ['Commande annulée', 'Le client a annulé.'], refusee: ['Commande refusée', 'Ne payez pas cette commande.']}[maj.statut];
    if (['annulee', 'refusee'].includes(maj.statut) && p && p.stock_disponible !== null) p.stock_disponible += x.quantite; maj.modifie_le = il(0);
    if (LU) [x.client_id, x.vendeur_id].filter(q => q !== id).forEach(q => prevenir(q, 'commande', LU[0] + ' : ' + x.numero, LU[1], '#commandes/' + x.numero));
    if (['en_livraison', 'livree'].includes(maj.statut)) table('suivi_colis').push({id: neuf(), commande_id: x.id, quand: il(0), etape: maj.statut === 'livree' ? 'livre' : 'en_route', lieu: null, note: null, lat: null, lng: null, auteur: id});
  }
  const avisDe = f => { const l = table('avis').filter(f).sort((a, b) => a.cree_le < b.cree_le ? 1 : -1); return {note: l.length ? Math.round(l.reduce((s, a) => s + a.note, 0) / l.length * 10) / 10 : null, nb: l.length, avis: l.map(a => ({note: a.note, commentaire: a.commentaire, cree_le: a.cree_le, client: ((trouver('profils', a.client_id) || {}).nom || 'Client').split(' ')[0]}))}; };
  const RPC = {
    mes_non_lus: () => table('participants').filter(p => p.profil_id === id).map(p => { const l = table('messages').filter(m => m.conversation_id === p.conversation_id).sort((a, b) => a.envoye_le < b.envoye_le ? -1 : 1), d = l[l.length - 1] || {}; return {conversation_id: p.conversation_id, nombre: l.filter(m => m.auteur_id !== id && m.envoye_le > (p.lu_le || '')).length, dernier: d.contenu || '', dernier_type: d.type || 'texte'}; }),
    mes_affaires: () => table('affaires').filter(a => a.pour === id),
    repondre_affaire: a => { const x = trouver('affaires', a.p_affaire); if (x) { x.messages.push({de: x.role, texte: a.p_texte, quand: il(0)}); x.etape = 'brouillon_relation'; x.maj_le = il(0); } return null; },
    boutique_vendeur: a => { const p = trouver('profils', a.p_vendeur); if (!p || p.role !== 'vendeur') return null; const v = avisDe(x => x.vendeur_id === p.id); return {id: p.id, type: p.type_compte || 'vendeur', nom: p.entreprise || p.nom, logo: false, photo: p.photo, bio: p.bio_boutique, pays: p.pays, ville: p.ville, depuis: p.cree_le, note: v.note, nb_avis: v.nb, ventes: table('commandes').filter(c => c.vendeur_id === p.id && c.statut === 'livree').length, produits: table('produits').filter(x => x.vendeur_id === p.id && x.statut === 'publie'), avis: v.avis}; },
    produit_avis: a => avisDe(x => (trouver('commandes', x.commande_id) || {}).produit_id === a.p_id),
    livraison_produit: a => { const p = trouver('produits', a.p_id); return p && {mode: p.livraison_mode || 'domicile', prix: p.livraison_prix, devise: p.devise, min: p.delai_min, max: p.delai_max, pays: p.pays_livraison || [], suivi: false, depuis: p.vendeur_pays}; },
    moyens_vendeur: a => (table('paiement_vendeur').find(x => x.vendeur_id === a.p_vendeur) || {}).moyens || [],
    compteurs_produits: a => a.p_ids.map(p => ({produit_id: p, jaime: table('produits_jaime').filter(x => x.produit_id === p).length, commentaires: table('commentaires').filter(x => x.produit_id === p).length})),
    declarer_paiement_commande: a => { const c = trouver('commandes', a.p_commande); if (!c || c.client_id !== id) refus('Commande introuvable.'); if (table('paiements').some(p => p.commande_id === c.id && p.statut !== 'conteste')) refus('Un paiement est déjà déclaré pour cette commande.');
      const p = {id: neuf(), numero: 'EXP-' + M.num++, commande_id: c.id, payeur_id: id, beneficiaire_id: c.vendeur_id, montant: montant(c), devise: c.devise, moyen: a.p_moyen, reference: a.p_reference || null, preuve: a.p_preuve || null, statut: 'declare', motif: null, declare_le: il(0), repondu_le: null}; table('paiements').push(p);
      prevenir(c.vendeur_id, 'argent', 'Paiement à vérifier : ' + p.montant + ' ' + p.devise, 'Le client dit avoir payé la commande ' + c.numero + '. Regardez votre compte avant de confirmer.', '#portefeuille');
      // Une boutique d'exemple qu'on ne peut pas ouvrir confirme toute seule : la commande ne reste jamais bloquée
      if (!Object.values(QUI).includes(c.vendeur_id)) RPC.repondre_paiement({p_paiement: p.id, p_recu: true, seul: true}); return p; },
    repondre_paiement: a => { const p = trouver('paiements', a.p_paiement); if (!p || (p.beneficiaire_id !== id && !a.seul) || p.statut !== 'declare') refus('Paiement introuvable.'); p.statut = a.p_recu ? 'confirme' : 'conteste'; p.motif = a.p_recu ? null : a.p_motif || 'Rien reçu'; p.repondu_le = il(0); const c = trouver('commandes', p.commande_id);
      if (a.p_recu && c) { if (c.statut === 'nouvelle') c.statut = 'acceptee'; if (!c.livreur_id) { c.livreur_id = QUI.livreur; prevenir(QUI.livreur, 'commande', 'Une course vous est confiée', 'Commande ' + c.numero + ' : à récupérer chez le vendeur.', '#commandes/' + c.numero); } }
      prevenir(p.payeur_id, 'argent', a.p_recu ? 'Paiement confirmé par le vendeur' : 'Paiement contesté par le vendeur', a.p_recu ? 'Votre reçu est dans votre portefeuille.' : 'Le vendeur dit : ' + p.motif, '#portefeuille'); return p; },
    ajouter_suivi: a => { const x = {id: neuf(), commande_id: a.p_commande, quand: il(0), etape: a.p_etape, lieu: a.p_lieu || null, note: a.p_note || null, lat: a.p_lat ?? null, lng: a.p_lng ?? null, auteur: id}; table('suivi_colis').push(x); if (a.p_etape === 'telephone_confirme') { const c = trouver('commandes', a.p_commande); if (c) c.telephone_confirme_le = il(0); } return x.id; },
    rembourser_commande: a => { const c = trouver('commandes', a.p_commande), x = {id: neuf(), commande_id: c.id, vendeur_id: id, client_id: c.client_id, montant: montant(c), devise: c.devise, moyen: a.p_moyen, reference: a.p_reference, raison: a.p_raison || '', statut: 'attente', declare_le: il(0), repondu_le: null}; table('remboursements').push(x); prevenir(c.client_id, 'argent', 'Remboursement à vérifier · ' + c.numero, 'Regardez votre compte, puis répondez.', '#commandes'); return x.id; },
    repondre_remboursement: a => { const r = trouver('remboursements', a.p_id), c = trouver('commandes', r.commande_id); r.statut = a.p_recu ? 'recu' : 'pas_recu'; r.repondu_le = il(0); if (a.p_recu && c.statut !== 'livree') c.statut = 'annulee'; prevenir(c.vendeur_id, 'argent', (a.p_recu ? 'Remboursement reçu par le client · ' : 'Le client n’a pas reçu le remboursement · ') + c.numero, '', '#commandes'); return null; },
    signaler_commande: a => { const c = trouver('commandes', a.p_commande), v = RPC.ouvrir_conversation({p_commande: a.p_commande}); RPC.ajouter_suivi({p_commande: a.p_commande, p_etape: 'incident'}); prevenir(c.vendeur_id, 'message', 'Message de votre client', 'Problème avec la commande ' + c.numero, '#conversation/' + v); return {vendeur: true, conversation: v}; },
    ouvrir_conversation: a => { const c = a.p_commande && trouver('commandes', a.p_commande), p = a.p_produit && trouver('produits', a.p_produit), autre = c ? (c.client_id === id ? c.vendeur_id : c.client_id) : p.vendeur_id;
      const v = table('conversations').find(x => (c ? x.commande_id === c.id : x.produit_id === p.id) && [id, autre].every(g => table('participants').some(y => y.conversation_id === x.id && y.profil_id === g))); if (v) return v.id;
      const x = {id: neuf(), commande_id: c ? c.id : null, produit_id: c ? null : p.id, demande_id: null, cree_le: il(0), dernier_message_le: il(0)}; table('conversations').push(x); [id, autre].forEach(g => table('participants').push({conversation_id: x.id, profil_id: g, lu_le: il(0)})); return x.id; },
    masquer_message: a => { const m = trouver('messages', a.p_message); if (m) m.masque_pour = [...(m.masque_pour || []), id]; return null; },
    stats_vendeur: () => { const C = table('commandes').filter(c => c.vendeur_id === id), v = avisDe(x => x.vendeur_id === id), P = table('produits').filter(p => p.vendeur_id === id); return [{produits_publies: P.filter(p => p.statut === 'publie').length, vues_30j: 0, vues_7j: 0, commandes: C.length, livrees: C.filter(c => c.statut === 'livree').length, en_cours: C.filter(c => ['nouvelle', 'acceptee', 'en_livraison'].includes(c.statut)).length, ventes: C.filter(c => c.statut === 'livree').reduce((s, c) => s + montant(c), 0) + ' EUR', note: v.note, nb_avis: v.nb, favoris: table('favoris').filter(f => P.some(p => p.id === f.produit_id)).length}]; },
    confiance_compte: a => ({niveau: 'verifie', points: 0, moi: a.p_profil === id}), statut_entreprise: a => { const p = trouver('profils', a.p_profil) || {}; return {type: p.type_compte, verifiee: Boolean(p.type_compte)}; },
    tv_infos: a => Object.fromEntries((a.p_ids || []).map(v => [v, {duos: [], nb: 0, moi: false, par: null}])), tv_enregistres: () => ({}), tv_commentaires: () => [], tv_pseudo_id: () => null,
    tv_createur: a => { const p = trouver('profils', a.p_id); return p && {id: p.id, nom: p.entreprise || p.nom, pseudo: null, bio: p.bio, photo: p.photo, lieu: null, boutique: p.role === 'vendeur' && p.type_compte !== 'partenaire', metier: p.role === 'client' ? null : p.type_compte || p.role, abonnes: table('tv_abonnements').filter(x => x.auteur_id === p.id).length, suivis: table('tv_abonnements').filter(x => x.abonne_id === p.id).length, jaime: 0, suivi: table('tv_abonnements').some(x => x.abonne_id === id && x.auteur_id === p.id)}; },
    evenements_lire: a => table('evenements').filter(e => !a.p_id || e.id === a.p_id).map(e => ({...e, produits: e.dedans.map(p => trouver('produits', p)).filter(p => p && p.prix_barre).map(p => ({id: p.id, titre: p.titre, prix: p.prix, prix_barre: p.prix_barre, devise: p.devise, photo: p.photos[0], mien: p.vendeur_id === id}))})),
    evenement_rejoindre: a => { const e = trouver('evenements', a.p_evenement || a.p_id), p = trouver('produits', a.p_produit); if (e && p) { p.prix_barre = p.prix_barre || p.prix; p.prix = Number(a.p_prix || p.prix); if (!e.dedans.includes(p.id)) e.dedans.push(p.id); } return null; },
    evenement_quitter: a => { const e = trouver('evenements', a.p_evenement || a.p_id); if (e) e.dedans = e.dedans.filter(p => p !== a.p_produit); return null; },
    createurs_catalogue: () => table('offres').filter(o => o.statut === 'ouverte').map(o => { const p = trouver('produits', o.produit_id); return {id: o.id, genre: 'produit', produit_id: p.id, titre: p.titre, photo: p.photos[0], prix: p.prix, devise: p.devise, pct: o.pct, gain: p.prix * o.pct / 100, conditions: o.conditions || CONDITIONS, hashtags: '', exemplaire: false, vendeur: p.vendeur_affiche, fondateur: false, pays: p.pays_livraison, mien: o.auteur_id === id, inscrit: table('participations').some(c => c.offre_id === o.id && c.createur_id === id)}; }),
    createurs_mien: () => { const film = c => { const o = trouver('offres', c.offre_id), p = trouver('produits', o.produit_id); return {id: c.id, titre: p.titre, produit_id: p.id, photo: p.photos[0], code: 'EXEMPLE', pct: o.pct, conditions: CONDITIONS, hashtags: '', video: c.video, statut: c.statut, motif: c.motif, clics: 0, ventes: 0, createur: (trouver('profils', c.createur_id).nom || '').split(' ')[0]}; };
      return {identifie: true, videos: table('participations').filter(c => c.createur_id === id).map(film), gains: [], a_payer: [], offres: table('offres').filter(o => o.auteur_id === id && o.statut !== 'terminee').map(o => { const p = trouver('produits', o.produit_id); return {id: o.id, genre: 'produit', titre: p.titre, pct: o.pct, statut: o.statut, controle: {gain: p.prix * o.pct / 100, problemes: []}, videos: table('participations').filter(c => c.offre_id === o.id).map(film)}; })}; },
    createurs_participer: a => { if (!a.p_accord) refus('Acceptez les conditions du vendeur.'); table('participations').push({id: neuf(), offre_id: a.p_offre, createur_id: id, statut: 'inscrit', video: null, motif: null}); return null; },
    createurs_envoyer_video: a => { const c = trouver('participations', a.p_id); Object.assign(c, {video: a.p_video, statut: 'envoyee'}); prevenir(trouver('offres', c.offre_id).auteur_id, 'info', 'Une vidéo à regarder', 'Un créateur a filmé votre produit.', '#createurs/miennes'); return null; },
    createurs_juger_video: a => { const c = trouver('participations', a.p_id); Object.assign(c, {statut: a.p_decision, motif: a.p_motif || null}); prevenir(c.createur_id, 'info', 'Le vendeur a regardé votre vidéo', 'Ouvrez « Mes vidéos » pour voir sa réponse.', '#createurs/videos'); return null; },
    createurs_offre_action: a => { trouver('offres', a.p_id).statut = {ouvrir: 'ouverte', pause: 'en_pause', terminer: 'terminee'}[a.p_action]; return null; },
    createurs_proposer: ({p}) => { if (p.genre !== 'produit') refus('Dans la démonstration, choisissez un de vos produits.'); table('offres').push({id: neuf(), auteur_id: id, produit_id: p.produit_id, pct: Number(p.commission_pct), conditions: p.conditions, statut: 'ouverte', cree_le: il(0)}); return null; },
    demandes_ouvertes: () => table('demandes').filter(x => x.statut === 'ouverte' && x.client_id !== id),
    proposer_a_demande: a => { const x = trouver('demandes', a.p_demande), c = {id: neuf(), commande_id: null, produit_id: null, demande_id: x.id, cree_le: il(0), dernier_message_le: il(0)}; table('conversations').push(c); [id, x.client_id].forEach(g => table('participants').push({conversation_id: c.id, profil_id: g, lu_le: il(0)})); prevenir(x.client_id, 'message', 'Un vendeur répond à votre recherche', x.titre, '#conversation/' + c.id); return c.id; },
    opportunites_pour_moi: () => [], mes_reservations: () => [], appel_en_cours: () => [], verifier_registre: () => []
  };
  const REP = (corps, statut = 200, entetes = {}) => new Response(corps === undefined ? null : JSON.stringify(corps), {status: statut, headers: {'Content-Type': 'application/json', ...entetes}});
  const repondre = async (u, o = {}) => {
    const url = new URL(String(u && u.url || u), location.href), m = (o.method || 'GET').toUpperCase(), tete = new Headers(o.headers), chemin = url.pathname; lire();
    if (chemin.startsWith('/storage/v1/')) { if (m === 'POST' && /\/object\/sign\//.test(chemin)) { const f = decodeURIComponent(chemin.split('/object/sign/')[1]); if (f.includes('/')) return REP({signedURL: '/object/' + f}); const l = JSON.parse(o.body || '{}').paths || []; return REP(l.map(p => ({path: p, signedURL: '/object/' + p, error: null}))); }
      if (['POST', 'PUT'].includes(m)) { const k = decodeURIComponent(chemin.split('/object/')[1] || ''), c = o.body instanceof FormData ? [...o.body.values()].find(x => x instanceof Blob) : o.body; if (c instanceof Blob) FICHIERS.set(k.split('/').slice(1).join('/'), URL.createObjectURL(c)); return REP({Key: k, Id: neuf()}); } return REP([]); }
    if (chemin.startsWith('/rest/v1/rpc/')) { const nom = chemin.slice(13); let a = {}; try { a = JSON.parse(o.body || '{}'); } catch (e) {} if (!RPC[nom]) { inconnus.add('rpc ' + nom); return REP(null); }
      try { const r = RPC[nom](a); ecrire(); return REP(r ?? null); } catch (e) { return REP({message: e.message || String(e), code: e.code || 'P0001', details: null, hint: null}, 400); } }
    if (!chemin.startsWith('/rest/v1/')) { inconnus.add(m + ' ' + chemin); return REP({message: 'Cette action ne marche pas dans la démonstration.', erreur: 'Cette action ne marche pas dans la démonstration.'}, 400); }
    const t = ALIAS[chemin.slice(9)] || chemin.slice(9), q = [...url.searchParams], objet = (tete.get('accept') || '').includes('pgrst.object'), S = url.searchParams.get('select'); if (!M.t[t]) inconnus.add('table ' + t);
    let l;
    try {
      if (m === 'GET' || m === 'HEAD') { l = choisir(t, q); (url.searchParams.get('order') || '').split(',').filter(Boolean).reverse().forEach(c => { const [k, ...s] = c.split('.'), d = s.includes('desc') ? -1 : 1; l = [...l].sort((a, b) => a[k] == null ? 1 : b[k] == null ? -1 : (typeof a[k] === 'number' ? a[k] - b[k] : String(a[k]).localeCompare(String(b[k]))) * d); });
        const total = l.length, de = Number(url.searchParams.get('offset') || 0), max = url.searchParams.get('limit'); l = l.slice(de, max === null ? undefined : de + Number(max)); const e = {'Content-Range': (l.length ? de + '-' + (de + l.length - 1) : '*') + '/' + total}; if (m === 'HEAD') return REP(undefined, 200, e);
        l = l.map(x => relier(t, x, S)); if (objet) return l.length === 1 ? REP(l[0]) : REP({message: 'JSON object requested, multiple (or no) rows returned', code: 'PGRST116', details: 'The result contains ' + l.length + ' rows', hint: null}, 406); return REP(l, 200, e); }
      if (m === 'POST') { const corps = JSON.parse(o.body || '{}'), cle = url.searchParams.get('on_conflict'), fusion = /merge-duplicates/.test(tete.get('prefer') || ''); l = (Array.isArray(corps) ? corps : [corps]).map(x => { const CLES = {panier: 'profil_id,produit_id', paiement_vendeur: 'vendeur_id'}, k = (cle || CLES[t] || 'id').split(','), v = fusion && table(t).find(y => k.every(c => x[c] !== undefined && y[c] === x[c])); if (v) return Object.assign(v, x); const y = {id: neuf(), cree_le: il(0), ...(t === 'panier' ? {ajoute_le: il(0), quantite: 1} : {}), ...x}; if (t === 'verifications') Object.assign(y, {statut: 'en_attente', motif: null}); avantAjout(t, y); table(t).push(y); return y; }); }
      else if (m === 'PATCH') { const maj = JSON.parse(o.body || '{}'); l = choisir(t, q); l.forEach(x => { const f = {...maj}; avantChangement(t, x, f); Object.assign(x, f); }); }
      else if (m === 'DELETE') { l = choisir(t, q); M.t[t] = table(t).filter(x => !l.includes(x)); }
    } catch (e) { return REP({message: e.message || String(e), code: e.code || 'P0001', details: null, hint: null}, 400); }
    ecrire(); if (!/return=representation/.test(tete.get('prefer') || '')) return REP(undefined, 204); l = l.map(x => relier(t, x, S)); return REP(objet ? l[0] : l, m === 'POST' ? 201 : 200);
  };
  // Dans la démonstration, rien ne sort : les moteurs d'IA, les paiements et les e-mails répondent « pas ici »
  const vrai = window.fetch.bind(window);
  window.fetch = (u, o) => { const url = new URL(String(u && u.url || u), location.href); return url.origin === location.origin || url.protocol === 'blob:' || url.protocol === 'data:' || (url.pathname === '/api/exemples' && (!o || !o.method || o.method === 'GET')) ? vrai(u, o) : Promise.resolve(REP({erreur: 'Cette action ne marche pas dans la démonstration.', message: 'Cette action ne marche pas dans la démonstration.'}, 400)); };
  return {
    fetch: repondre, moi: () => { lire(); return {...trouver('profils', id), apercu: true}; },
    fichier: c => !c ? '' : /^(https?:|data:|blob:|\/)/.test(c) ? c : FICHIERS.get(c) || '/assets/logo.svg',
    recommencer: () => { M = monde(); ecrire(); },
    // Un geste fait dans l'autre cadre (téléphone ou ordinateur) arrive ici tout de suite
    ecouter: f => addEventListener('storage', e => { if (e.key === CLE && e.newValue) f(); }),
    // Le vrai compte ouvert sur ce téléphone n'est jamais utilisé
    brancher: sb => { const canal = () => { const c = {topic: '', on: () => c, subscribe: () => c, unsubscribe: async () => 'ok', send: async () => 'ok', track: async () => 'ok'}; return c; }; const s = {access_token: 'demonstration', user: {id, email: 'exemple@exemple.invalid'}};
      sb.channel = canal; sb.removeChannel = async () => 'ok'; sb.getChannels = () => []; const non = async () => ({data: null, error: {message: 'Cette action ne marche pas dans la démonstration.'}});
      Object.assign(sb.auth, {getSession: async () => ({data: {session: s}, error: null}), getUser: async () => ({data: {user: s.user}, error: null}), signOut: async () => ({error: null}), updateUser: non, signInWithPassword: non, signUp: non, verifyOtp: non}); sb.auth.mfa = {listFactors: async () => ({data: {totp: []}, error: null}), enroll: non, unenroll: non, challengeAndVerify: non, getAuthenticatorAssuranceLevel: async () => ({data: null})}; }
  };
};
})();
