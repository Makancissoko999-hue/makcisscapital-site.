// Application MAKCISS CAPITAL : comptes par rôle, catalogue, commandes, livraisons,
// messagerie (texte, photo, document, vocal) et appels audio.
const { createClient } = window.supabase;

const CFG = window.MAKCISS_CONFIG || {};
const racine = document.getElementById('app');
const FORM = 'contact.html';
const CATEGORIES = ['Agroalimentaire', 'Agriculture et matières premières', 'Textile et mode', 'Électronique', 'Matériaux de construction', 'Machines et équipements', 'Cosmétiques et beauté', 'Automobile et pièces', 'Maison et mobilier', 'Autre'];
// Les rayons du marché (assets/rayons.js) ; les dix noms ci-dessus restent les secteurs larges des agents
const RAYONS = window.MAK_RAYONS;
const DEVISES = ['EUR', 'XOF', 'USD', 'GBP', 'CNY', 'XAF'];
const ROLES = {client: 'Client', vendeur: 'Vendeur', livreur: 'Livreur', fondateur: 'Fondateur', fournisseur: 'Fournisseur', usine: 'Usine', partenaire: 'Collaborateur'};
// Le bon nom du rôle, selon role ET type_compte (même logique que espace()) : un fournisseur/usine/collaborateur n'est pas « Vendeur ».
const libelleRole = m => !m ? '' : m.role === 'fondateur' ? ROLES.fondateur : (['fournisseur', 'usine', 'partenaire'].includes(m.type_compte) ? ROLES[m.type_compte] : ROLES[m.role]) || ROLES.client;
const ETAPES_SUIVI = {commandee: 'Commande passée', acceptee: 'Paiement reçu par le vendeur', refusee: 'Refusée par le vendeur', annulee: 'Annulée', livreur: 'Livreur désigné', telephone_confirme: 'Téléphone du client confirmé', pris_en_charge: 'Colis parti', en_route: 'En route', position: 'Position du livreur', arrive_ville: 'Arrivé dans votre ville', tentative: 'Tentative de livraison (absent)', incident: 'Souci signalé', livree: 'Livré'};
// Où en est l'argent d'une commande : null (rien), 'declare' (le client dit avoir payé), 'confirme' (le vendeur l'a reçu)
const paieCmd = c => { const l = (c.paiements || []).map(p => p.statut); return l.includes('confirme') ? 'confirme' : l.includes('declare') ? 'declare' : null; };
const etatCmd = c => !['nouvelle', 'acceptee'].includes(c.statut) ? ETATS_CMD[c.statut] : {confirme: 'Payée, à envoyer', declare: 'Paiement à vérifier'}[paieCmd(c)] || 'À payer';
const ETATS_CMD = {nouvelle: 'À payer', acceptee: 'Payée, à envoyer', refusee: 'Refusée', en_livraison: 'En livraison', livree: 'Livrée', annulee: 'Annulée'};
const ETATS_PROD = {brouillon: 'Brouillon', en_verification: 'En vérification', publie: 'Publié', retire: 'Retiré'};

// ---------- Petits outils d'affichage ----------
// Un morceau absent (null, false) ne s'écrit jamais à l'écran
for (const m of ['replaceChildren', 'append', 'prepend']) { const natif = Element.prototype[m]; Element.prototype[m] = function (...x) { return natif.apply(this, x.filter(c => c != null && c !== false)); }; }
function h(tag, attrs, ...enfants) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'style') e.setAttribute('style', v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  const brut = TEXTE_BRUT.has(tag);
  for (const c of enfants.flat()) if (c != null && c !== false) {
    if (c instanceof Node) e.append(c);
    else if (brut) e.append(document.createTextNode(String(c)));
    else e.append(...texteAvecIcones(String(c)));
  }
  return e;
}
// Icônes au trait, d'une seule couleur (comme les grandes applications) : chaque émoji de l'interface devient une icône sobre.
const ICONES_PRO = {"barres": "M4 7h16M4 12h16M4 17h16", "valide": "M5 12.5 10 17.5 19 7", "ok": "M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4 12 14l-3-3", "colis": "M16.5 9.4 7.5 4.2M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.3 7 12 12l8.7-5M12 22V12", "camion": "M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.6a1 1 0 0 0-.2-.6l-3.5-4.4A1 1 0 0 0 17.5 8H14M7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z", "chariot": "M3 4h3l2.5 11h10L21 8H7M10 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM18 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z", "repere": "M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "bulle": "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z", "sac": "M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0", "billet": "M2 6h20v12H2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 12h.01M18 12h.01", "etincelle": "M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2zM19 3v4M21 5h-4", "accord": "M8 13l3 3 5-5M2 11l4-4 4 2 4-3 4 2 4 3v4l-6 6-2-1-2 1-6-6z", "film": "M3 3h18v18H3zM7 3v18M17 3v18M3 7.5h4M3 12h18M3 16.5h4M17 7.5h4M17 16.5h4", "cadenas": "M5 11h14v10H5zM7 11V7a5 5 0 0 1 10 0v4", "coeur": "M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z", "sablier": "M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9", "liste": "M8 2h8v4H8zM16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 12h6M9 16h4", "carte": "M2 5h20v14H2zM2 10h20", "scooter": "M5 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8 15h7l2-6h3M14 9h-3", "appel": "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z", "ecran": "M3 6h18v12H3zM8 21h8M10 9.5l5 2.5-5 2.5z", "recu": "M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1zM8 8h8M8 12h8M8 16h5", "lien": "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7", "cloche": "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0", "etiquette": "M12.6 2.6a2 2 0 0 0-1.4-.6H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4zM7.5 8h.01", "courrier": "M2 4h20v16H2zM22 7l-10 6L2 7", "rond": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "boutique": "M4 10h16l-2-5H6zM6 10v9h12v-9M10 19v-5h4v5", "corbeille": "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6", "stylo": "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z", "image": "M3 3h18v18H3zM9 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM21 15l-5-5L5 21", "alerte": "M12 3l10 18H2zM12 10v5M12 18h.01", "plus": "M12 5v14M5 12h14", "robot": "M5 8h14v12H5zM12 8V4M9 13v2M15 13v2M2 14h3M19 14h3", "bouclier": "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z", "main": "M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15", "point": "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "question": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01", "photo": "M4 8h4l2-3h4l2 3h4v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z", "pouce": "M7 10v12M15 5.9 14 10h5.8a2 2 0 0 1 2 2.3l-1.4 8A2 2 0 0 1 18.4 22H7V10l4-8a3 3 0 0 1 4 3.9z", "croix": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15 9l-6 6M9 9l6 6", "fleche": "M5 12h14M13 6l6 6-6 6", "accueil": "M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5", "affaires": "M8 13l3 3 5-5M2 11l4-4 4 2 4-3 4 2 4 3v4l-6 6-2-1-2 1-6-6z", "retour": "M19 12H5M11 18l-6-6 6-6", "trophee": "M6 9H4a2 2 0 0 1 0-4h2M18 9h2a2 2 0 0 0 0-4h-2M6 3h12v6a6 6 0 0 1-12 0zM12 15v4M8 21h8", "son": "M4 9v6h4l5 4V5L8 9zM16 8a5 5 0 0 1 0 8M19 5a9 9 0 0 1 0 14", "muet": "M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6", "disquette": "M5 3h11l5 5v13H5zM7 3v5h8M7 21v-7h10v7", "globe": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18", "personne": "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0", "porte-voix": "M3 10v4h3l6 4V6L6 10zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12", "loupe": "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4", "plan": "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14", "oeil": "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "bol": "M2 12h20a10 10 0 0 1-20 0zM7 12a5 5 0 0 1 10 0", "pousse": "M12 22V10M12 10c0-4 3-6 7-6 0 4-3 6-7 6zM12 14c0-3-2-5-6-5 0 3 2 5 6 5z", "vetement": "M20.4 6.6 16 4a4 4 0 0 1-8 0L3.6 6.6 5 11h2v9h10v-9h2z", "mobile": "M7 2h10v20H7zM11 18h2", "briques": "M3 4h18v16H3zM3 9h18M3 14h18M9 4v5M15 9v5M9 14v6", "engrenage": "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1", "voiture": "M5 17h14v-5l-2-5H7l-2 5zM5 12h14M7 20a1 1 0 1 0 0-2M17 20a1 1 0 1 0 0-2", "canape": "M4 10V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M2 11a2 2 0 0 1 4 0v3h12v-3a2 2 0 0 1 4 0v6H2zM5 17v2M19 17v2", "flamme": "M12 22c4 0 7-3 7-7 0-4-3-6-4-9-1 2-2 3-4 4 0-2-1-4-2-5-1 4-4 6-4 10 0 4 3 7 7 7z", "palette": "M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4 4h-2a2 2 0 0 0-1.5 3.3A2 2 0 0 1 12 22zM7.5 11.5h.01M10.5 7.5h.01M15.5 8.5h.01", "actualiser": "M21 12a9 9 0 0 1-15 6.7L3 16M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M3 21v-5h5", "dossier": "M3 5h6l2 3h10v11H3z", "partage": "M4 12v8h16v-8M12 3v13M7 8l5-5 5 5", "boussole": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM16 8l-2 6-6 2 2-6z", "musique": "M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z", "fusee": "M5 15c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.2 2.2 0 0 0-2.9-.1zM12 15l-3-3a22 22 0 0 1 2-4A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22 22 0 0 1-4 2z", "cle": "M15.5 7.5l3 3L22 7l-3-3M21 2l-9.6 9.6M7.5 21a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11z", "livre": "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5", "immeuble": "M4 21V3h10v18M14 9h6v12M8 7h2M8 11h2M8 15h2M2 21h20", "couronne": "M2 18h20M3 7l4 5 5-7 5 7 4-5-2 11H5z", "diplome": "M22 10 12 5 2 10l10 5zM6 12v5c3 2 9 2 12 0v-5", "sortie": "M9 21H5V3h4M16 17l5-5-5-5M21 12H9", "bouee": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5.6 5.6l3.6 3.6M14.8 14.8l3.6 3.6M14.8 9.2l3.6-3.6M5.6 18.4l3.6-3.6", "usine": "M2 20V9l6 4V9l6 4V4h8v16zM17 16h1M12 16h1M7 16h1", "batiment": "M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2l10 6H2z", "cadenas-ouvert": "M5 11h14v10H5zM7 11V7a5 5 0 0 1 9.9-1", "boite": "M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8"};
const EMOJI_ICONE = {"ℹ": "question", "🗓": "liste", "🔍": "loupe", "🛠": "engrenage", "📌": "repere", "💼": "boutique", "🏬": "boutique", "✅": "ok", "✔": "ok", "📦": "colis", "🚚": "camion", "🛒": "chariot", "📍": "repere", "💬": "bulle", "🛍": "sac", "💶": "billet", "💸": "billet", "💰": "billet", "✨": "etincelle", "🤝": "accord", "🎬": "film", "🔒": "cadenas", "🔓": "cadenas-ouvert", "❤": "coeur", "⏳": "sablier", "📋": "liste", "💳": "carte", "🛵": "scooter", "📞": "appel", "📺": "ecran", "🧾": "recu", "🔗": "lien", "🔔": "cloche", "🏷": "etiquette", "✉": "courrier", "📨": "courrier", "⚪": "rond", "🟢": "point", "🟠": "point", "🏪": "boutique", "🗑": "corbeille", "✍": "stylo", "📝": "stylo", "🖼": "image", "⚠": "alerte", "➕": "plus", "🤖": "robot", "🛡": "bouclier", "👋": "main", "❓": "question", "📸": "photo", "👍": "pouce", "✖": "croix", "❌": "croix", "⛔": "croix", "👉": "fleche", "🏆": "trophee", "🔊": "son", "🔇": "muet", "💾": "disquette", "🌐": "globe", "🌍": "globe", "🙋": "main", "👤": "personne", "📣": "porte-voix", "🔎": "loupe", "🗺": "plan", "👀": "oeil", "👁": "oeil", "🍚": "bol", "🌾": "pousse", "👗": "vetement", "📱": "mobile", "🧱": "briques", "⚙": "engrenage", "🚗": "voiture", "🛋": "canape", "🔥": "flamme", "🎨": "palette", "🔄": "actualiser", "📁": "dossier", "📤": "partage", "🧭": "boussole", "🎵": "musique", "🚀": "fusee", "🔑": "cle", "📚": "livre", "🏙": "immeuble", "👑": "couronne", "🎓": "diplome", "🚪": "sortie", "🆘": "bouee", "🏭": "usine", "🏛": "batiment", "📄": "liste", "📰": "liste", "📊": "liste", "👥": "personne", "📈": "fleche", "🔐": "cadenas", "📢": "porte-voix", "🎉": "etincelle", "💡": "etincelle", "📅": "liste", "⭐": "etincelle", "🌅": "etincelle", "🏠": "boutique", "✈": "fleche", "🌟": "etincelle", "🎁": "boite"};
const TEXTE_BRUT = new Set(['textarea', 'option', 'title', 'pre', 'script', 'style', 'input']);
const RE_EMOJI = new RegExp('(' + Object.keys(EMOJI_ICONE).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\uFE0F?', 'gu');
function iconePro(nom) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('class', 'ico-e');
  s.setAttribute('stroke-width', '1.8'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONES_PRO[nom]); s.append(p);
  return s;
}
// Remplace les émojis d'un texte par des icônes au trait (le texte reste lisible par les lecteurs d'écran).
function texteAvecIcones(t) {
  if (!RE_EMOJI.test(t)) return [document.createTextNode(t)];
  RE_EMOJI.lastIndex = 0;
  const out = []; let i = 0, m;
  while ((m = RE_EMOJI.exec(t))) {
    if (m.index > i) out.push(document.createTextNode(t.slice(i, m.index)));
    out.push(iconePro(EMOJI_ICONE[m[1]]));
    i = m.index + m[0].length;
  }
  if (i < t.length) out.push(document.createTextNode(t.slice(i)));
  return out;
}
const ICONES = {
  outils: 'M5 3h13a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5zM9 3v18M12 8h4M12 12h4',
  panier: 'M3 4h3l2.5 11h10L21 8H7M10 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM18 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  catalogue: 'M4 7h16l-1.5 10h-13zM8 7V5a4 4 0 0 1 8 0v2',
  commandes: 'M5 4h14v16H5zM9 9h6M9 13h6M9 17h3',
  portefeuille: 'M3 7h16v12H3zM3 7l12-3v3M15 13h4M17 13v.01',
  messages: 'M4 5h16v11H9l-5 4z',
  vendre: 'M4 10h16l-2-5H6zM6 10v9h12v-9M10 19v-5h4v5',
  prive: 'M6 11V8a6 6 0 0 1 12 0v3M5 11h14v9H5zM12 15v2',
  profil: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  photo: 'M4 8h4l2-3h4l2 3h4v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  fichier: 'M14 3H6v18h12V7zM14 3v4h4',
  micro: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  envoyer: 'M4 12l16-8-6 16-3-7z',
  telephone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  stop: 'M7 7h10v10H7z',
  verification: 'M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6zM9 12l2 2 4-4',
  passeport: 'M6 3h12v18H6zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM9 17h6',
  carte: 'M3 6h18v12H3zM8 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5 16a3 3 0 0 1 6 0M13 10h5M13 14h4',
  permis: 'M3 6h18v12H3zM6 10h6M6 14h4M15 9h3v6h-3z',
  sejour: 'M3 6h18v12H3zM8 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM13 9l2 2 3-3M13 15h5',
  selfie: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0M17 3h4v4',
  sablier: 'M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9',
  academie: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5',
  video: 'M3 7h12v10H3zM15 10l6-3v10l-6-3',
  demandes: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  livrer: 'M2 7h12v9H2zM14 10h4l3 3v3h-7zM6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  filtres: 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4',
  chercher: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  bouclier: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM12 9v4M12 16h.01',
  cloche: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  aide: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01',
  son: 'M4 9v6h4l5 4V5L8 9zM16 8a5 5 0 0 1 0 8M19 5a9 9 0 0 1 0 14',
  agents: 'M8 8h8v8H8zM12 3v5M12 16v5M3 12h5M16 12h5M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3',
  journal: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5',
  pub: 'M3 10v4h3l6 4V6L6 10zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12',
  alerte: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  tv: 'M3 6h18v12H3zM8 21h8M10 9.5l5 2.5-5 2.5z',
  argent: 'M3 7h18v10H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 10v4M18 10v4'
};
function icone(nom) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONES[nom] || ICONES_PRO[nom] || ICONES.aide); s.append(p);
  return s;
}
const remise = p => p.prix_barre && Number(p.prix_barre) > Number(p.prix) ? Math.round((1 - p.prix / p.prix_barre) * 100) : 0;
const LOC = ({fr: 'fr-FR', es: 'es-ES', en: 'en-GB'})[(window.MakLangue && window.MakLangue.langue) || 'fr'];
// « 29,49 € » ; les centimes s'écrivent toujours à deux chiffres
const argent = (m, d) => Number(m).toLocaleString(LOC, {minimumFractionDigits: Number(m) % 1 ? 2 : 0, maximumFractionDigits: 2}) + ' ' + (d === 'EUR' ? '€' : d);
const date = iso => new Date(iso).toLocaleString(LOC, {dateStyle: 'medium', timeStyle: 'short'});
const heure = iso => new Date(iso).toLocaleTimeString(LOC, {hour: '2-digit', minute: '2-digit'});
function alerte(texte, type = 'erreur') { return h('div', {class: 'alerte alerte-' + type, role: type === 'erreur' ? 'alert' : 'status'}, texte); }
// Lecture à voix haute d'UN texte (comme ChatGPT ou Claude) : un toucher lit ce texte seulement, un deuxième toucher arrête.
// Voix du téléphone lui-même (gratuite, rien n'est envoyé ailleurs).
let lectureEnCours = null;
function boutonLire(texte) {
  if (!('speechSynthesis' in window)) return null;
  const b = h('button', {type: 'button', class: 'bouton-lire', 'aria-label': 'Lire à voix haute', title: 'Lire à voix haute'}, iconePro('son'));
  const arreter = () => { speechSynthesis.cancel(); if (lectureEnCours) { lectureEnCours.classList.remove('lit'); lectureEnCours.replaceChildren(iconePro('son')); lectureEnCours.setAttribute('aria-label', 'Lire à voix haute'); } lectureEnCours = null; };
  b.addEventListener('click', ev => {
    ev.preventDefault(); ev.stopPropagation();
    if (lectureEnCours === b) return arreter();
    arreter();
    const t = String(typeof texte === 'function' ? texte() : texte).replace(RE_EMOJI, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return;
    const u = new SpeechSynthesisUtterance(t);
    u.lang = LOC; const v = speechSynthesis.getVoices().find(x => x.lang && x.lang.toLowerCase().startsWith(LOC.slice(0, 2)));
    if (v) u.voice = v;
    u.rate = 1; u.onend = u.onerror = () => { if (lectureEnCours === b) arreter(); };
    lectureEnCours = b; b.classList.add('lit'); b.replaceChildren(iconePro('muet')); b.setAttribute('aria-label', 'Arrêter la lecture');
    speechSynthesis.speak(u);
  });
  return b;
}
window.addEventListener('hashchange', () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); });
// Écrans vides : chaque espace a son propre message (un propriétaire ne voit jamais « Vos achats arrivent ici »)
function videEspace(ecran) {
  const lien = (href, t) => h('a', {class: 'bouton bouton-plein', href}, t);
  const V = {
    commandes: {
      acheteur: ['🛍️', 'Vos achats arrivent ici', [['🛍️', 'Choisissez un produit', '#catalogue'], ['🛒', 'Commandez depuis le panier', '#panier'], ['🚚', 'Suivez la livraison ici']], lien('#catalogue', '🛍️ Aller au marché')],
      vendeur: ['📦', 'Vos ventes arrivent ici', [['📸', 'Publiez un produit', '#vendre'], ['💳', 'Un client commande et vous paie'], ['🚚', 'Vous confirmez l’argent puis vous envoyez']], lien('#vendre', '➕ Ajouter un produit')],
      fournisseur: ['🏭', 'Vos commandes en gros arrivent ici', [['🏭', 'Ajoutez votre catalogue', '#vendre'], ['💳', 'Un acheteur commande et vous paie'], ['🚚', 'Vous confirmez l’argent puis vous envoyez']], lien('#vendre', '➕ Ajouter au catalogue')],
      partenaire: ['🤝', 'Vos commandes arrivent ici', [['🤝', 'MAKCISS vous présente des affaires', '#affaires'], ['🛒', 'Vous commandez si besoin', '#catalogue'], ['🚚', 'Suivez la livraison ici']], lien('#affaires', '🤝 Mes affaires')],
      livreur: ['🛵', 'Vos courses arrivent ici', [['📍', 'Une commande près de vous'], ['📦', 'Récupérez le colis'], ['📸', 'Livrez et prenez la photo']], null],
      proprietaire: ['📦', 'Aucune commande sur le marché pour l’instant', [['🏷️', 'Les vendeurs publient : produits à valider', '#prive/produits'], ['🔔', 'Les clients commandent'], ['👁', 'Vous suivez tout ici']], lien('#prive', '🔒 Mon espace privé')],
    },
    messages: {
      acheteur: ['💬', 'Vos discussions arrivent ici', [['🛍️', 'Ouvrez un produit', '#catalogue'], ['💬', 'Touchez « Écrire » sur sa page'], ['🤝', 'Le vendeur vous répond ici']], lien('#catalogue', '🛍️ Aller au marché')],
      vendeur: ['💬', 'Vos discussions arrivent ici', [['🏷️', 'Un client voit votre boutique', '#vendeur/' + moi.id], ['💬', 'Il vous écrit'], ['🔔', 'Vous répondez ici']], lien('#vendre', '🏷️ Mes produits')],
      fournisseur: ['💬', 'Vos discussions arrivent ici', [['🏭', 'Un acheteur voit votre vitrine', '#vendeur/' + moi.id], ['💬', 'Il vous écrit'], ['🔔', 'Vous répondez ici']], lien('#vendre', '🏭 Mon catalogue')],
      partenaire: ['💬', 'Vos discussions arrivent ici', [['🤝', 'MAKCISS vous présente un membre', '#affaires'], ['💬', 'Vous discutez ici'], ['✍️', 'Vous décidez ensemble']], lien('#affaires', '🤝 Mes affaires')],
      livreur: ['💬', 'Vos discussions arrivent ici', [['📦', 'Une course vous est confiée', '#commandes'], ['💬', 'Le client ou le vendeur vous écrit'], ['📍', 'Vous vous retrouvez']], lien('#commandes', '🛵 Mes courses')],
      proprietaire: ['💬', 'Aucune discussion pour l’instant', [['💬', 'Les membres vous écrivent ici'], ['🆘', 'Les questions à l’Assistance sont dans Privé', '#prive/assistance'], ['🔔', 'Vous êtes prévenu']], lien('#prive/assistance', '🆘 Questions des membres')],
    },
  };
  const [ico, titre, etapes, action] = (V[ecran] || {})[espace() === 'usine' ? 'fournisseur' : espace()] || V[ecran].acheteur;
  return videIcones(ico, titre, etapes, action);
}
function videIcones(ico, titre, etapes, action) {
  return h('div', {class: 'vide-icones carte'}, h('span', {class: 'vide-ico', 'aria-hidden': 'true'}, ico), h('strong', {}, titre),
    h('ol', {class: 'etapes-vide'}, etapes.map(([i, t, lien], k) => h('li', {class: lien ? 'etape-lien' : 'etape-texte'},
      lien ? h('a', {href: lien}, h('span', {class: 'etape-ico', 'aria-hidden': 'true'}, i), h('span', {}, (k + 1) + '. ' + t), h('span', {class: 'etape-fleche', 'aria-hidden': 'true'}, '›'))
        : [h('span', {class: 'etape-ico', 'aria-hidden': 'true'}, i), h('span', {}, (k + 1) + '. ' + t)]))), action || null);
}
function vide(titre, texte, action) { return h('div', {class: 'vide carte'}, h('strong', {}, titre), h('p', {}, texte), action || null); }
// Le bouclier a coupé cet accès : rien d'autre ne s'affiche. Une personne coupée par erreur peut écrire.
function ecranCoupe() {
  racine.replaceChildren(h('main', {class: 'ecran-coupe'}, iconePro('cadenas'), h('h1', {}, 'Accès coupé'), h('p', {}, 'Notre système de sécurité a fermé cet accès.'), h('p', {}, 'C’est une erreur ? ', h('a', {href: 'contact.html'}, 'Écrivez-nous'), '.')));
}
function erreurLisible(e) {
  const m = (e && (e.message || e.error_description)) || String(e);
  if (/Invalid login credentials/i.test(m)) return 'Email ou mot de passe incorrect.';
  if (/already registered/i.test(m)) return 'Un compte existe déjà avec cet email. Connectez-vous.';
  if (/Email not confirmed/i.test(m)) return 'Confirmez d’abord votre email : ouvrez le lien reçu dans votre boîte.';
  if (/row-level security/i.test(m) && moi && moi.statut !== 'actif') return espace() === 'acheteur' ? 'Donnez d’abord votre date de naissance (onglet « Identité »).' : 'Montrez d’abord votre pièce d’identité (onglet « Identité »).';
  if (/bouclier MAKCISS/.test(m)) { ecranCoupe(); return 'Accès coupé.'; }
  if (/Password should be/i.test(m)) return 'Le mot de passe doit contenir au moins 8 caractères.';
  return m;
}

// ---------- Aide : exemples en images et voix ----------
const PARCOURS_ROLE = {client: 'acheter', vendeur: 'vendre', fournisseur: 'vendre', usine: 'vendre', partenaire: 'acheter', livreur: 'livrer', fondateur: 'acheter'};
// Où commencer l'exemple : après l'inscription si le compte existe déjà, à la pièce d'identité s'il n'est pas vérifié.
const DEBUT_ACTIF = {acheter: 4, vendre: 4, livrer: 4}, DEBUT_IDENTITE = {acheter: 3, vendre: 2, livrer: 2};
function debutGuide(cle) { return !moi ? 0 : moi.statut === 'actif' ? DEBUT_ACTIF[cle] : DEBUT_IDENTITE[cle]; }
function ouvrirGuide(cle, debut) {
  if (debut == null) debut = cle === PARCOURS_ROLE[moi && moi.role] ? debutGuide(cle) : 0;
  if (!window.MakGuide) return;
  fermerGuide();
  const fermer = h('button', {class: 'guide-fermer', type: 'button', 'aria-label': 'Fermer l’exemple', onclick: fermerGuide}, '✕');
  const onglets = h('div', {class: 'onglets-guide'}, [['acheter', 'catalogue', 'J’achète'], ['vendre', 'vendre', 'Je vends'], ['livrer', 'livrer', 'Je livre']].map(([k, ic, l]) =>
    h('button', {type: 'button', 'aria-pressed': String(k === cle), onclick: () => ouvrirGuide(k)}, icone(ic), l)));
  document.body.append(h('div', {class: 'fenetre-guide', id: 'fenetre-guide', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Exemple en images'},
    h('div', {class: 'fenetre-guide-corps'}, fermer, onglets, window.MakGuide.lecteur(cle, {parlerDebut: true, fin: fermerGuide, debut}))));
  fermer.focus();
}
function fermerGuide() { window.MakGuide && window.MakGuide.taire(); document.getElementById('fenetre-guide')?.remove(); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') fermerGuide(); });
function boutonsAide(cle) {
  return h('div', {class: 'boutons-aide'},
    h('button', {class: 'aide-rond', type: 'button', 'aria-label': 'Voir l’exemple en images', onclick: () => ouvrirGuide(cle)}, icone('aide')));
}

// ---------- Démarrage ----------
if (!CFG.supabaseUrl || !CFG.supabaseAnonKey) {
  racine.replaceChildren(h('main', {class: 'contenu', style: 'padding:3rem 1.5rem'},
    vide('Application en cours de raccordement', 'L’espace membres ouvrira dès que la base de données sera branchée. En attendant, vous pouvez déposer une demande.',
      h('a', {class: 'bouton bouton-plein', href: FORM}, 'Nous contacter'))));
  throw new Error('Configuration Supabase absente');
}
const sb = createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {global: {fetch: async (u, o) => {
  const r = await fetch(u, o); if (r.status === 403) r.clone().json().then(j => { if (j && j.hint === 'BOUCLIER') ecranCoupe(); }).catch(() => {}); return r; }}});
// Lien d'invitation : app.html?invite=CODE (gardé jusqu'à l'inscription)
try { const code = new URLSearchParams(location.search).get('invite'); if (code && /^[A-Za-z0-9]{5,12}$/.test(code)) localStorage.setItem('mk-invite', code.toUpperCase()); } catch (e) {}
// Vente venue d'un créateur : le code du lien est gardé 30 jours, produit par produit
const venteCreateur = (produit, numero) => { try { const c = JSON.parse(localStorage.getItem('mk-createur') || '{}')[produit]; if (c && Date.now() - c.le < 2592e6) sb.rpc('createur_attribuer', {p_code: c.code, p_commande: numero}).then(() => {}); } catch (e) {} };
const codeInvite = () => { try { return localStorage.getItem('mk-invite') || ''; } catch (e) { return ''; } };
let moi = null;      // profil connecté
let nonLus = 0;
let canalPerso = null;
// Mode aperçu (fondateur qui regarde un espace métier) : on ignore la vraie session, rien ne doit recharger l'adresse.
// Retour de la connexion d'une IA : le code quitte tout de suite l'adresse, « Mon IA » termine le branchement
try { const q = new URLSearchParams(location.search); if (q.get('cerveau') === 'openrouter') { const code = q.get('code'), g = JSON.parse(localStorage.getItem('mk-lien-ia') || 'null'); if (code && g && g.fenetre && Date.now() - g.le < 9e5) { localStorage.setItem('mk-lien-code', code); window.close(); } else if (code) sessionStorage.setItem('mk-lien-code', code); history.replaceState(null, '', location.pathname + '#prive/mon-ia'); } } catch (e) {}
const EST_APERCU = (() => { try { return !!new URLSearchParams(location.search).get('apercu'); } catch (e) { return false; } })();
// ---------- Toujours la dernière version ----------
// Une application restée ouverte se met à jour seule, à un moment qui ne coupe rien : ni saisie, ni appel, ni vidéo
const MA_VERSION = (/app\.([0-9a-f]{8,})\.js/.exec((document.querySelector('script[src*="min/app."]') || {src: ''}).src) || [])[1];
const versionEnLigne = async () => { const t = await (await fetch('app.html?maj=' + Date.now(), {cache: 'no-store'})).text(); return (/min\/app\.([0-9a-f]{8,})\.js/.exec(t) || [])[1] || null; };
(function () {
  if (!MA_VERSION || EST_APERCU) return;
  let neuve = null, lue = Date.now(), touche = Date.now();
  ['pointerdown', 'keydown'].forEach(e => addEventListener(e, () => { touche = Date.now(); }, {passive: true, capture: true}));
  const occupe = () => !!document.querySelector('dialog[open]') || [...document.querySelectorAll('video,audio')].some(v => !v.paused && (v.srcObject || !v.muted))
    || [...document.querySelectorAll('input,textarea')].some(e => e.type === 'file' ? e.files.length : !/checkbox|radio|hidden|range|button|submit/.test(e.type) && e.value !== e.defaultValue) || document.activeElement?.isContentEditable;
  // Une seule fois par version : jamais de rechargement en boucle
  const passer = () => { try { if (sessionStorage.getItem('mk-maj') === neuve) return; sessionStorage.setItem('mk-maj', neuve); } catch (e) { return; } location.reload(); };
  const essayer = () => { if (neuve && !occupe() && (document.hidden || Date.now() - touche > 20000)) passer(); };
  const verifier = async ev => { if (neuve || Date.now() - lue < (ev && ev.type ? 60000 : 300000) || !navigator.onLine) return; lue = Date.now(); try { const v = await versionEnLigne(); if (v && v !== MA_VERSION) { neuve = v; essayer(); } } catch (e) {} };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) verifier({type: 'retour'}); essayer(); }); addEventListener('focus', verifier); addEventListener('online', verifier);
  setInterval(() => { verifier(); essayer(); }, 30000);
  // Changer de page est le bon moment : la nouvelle page s'ouvre déjà à jour
  addEventListener('hashchange', () => { if (neuve && !occupe()) passer(); });
})();

sb.auth.onAuthStateChange((evt, session) => {
  if (EST_APERCU) return;
  if (evt === 'PASSWORD_RECOVERY') return afficherNouveauMotDePasse();
  // Un écran n'appartient qu'à un seul compte : si le compte change, tout est effacé et rechargé
  if (evt === 'SIGNED_OUT' && moi) return location.replace(location.pathname);
  if (evt === 'SIGNED_IN' && moi) { if (session && session.user.id !== moi.id) location.replace(location.pathname); return; }
  if (evt === 'SIGNED_OUT' || evt === 'SIGNED_IN') demarrer();
});
// Les notifications du téléphone suivent le compte ouvert : l'ancien compte n'en reçoit plus ici
async function monAppareil() {
  if (!pushPossible()) return null;
  const reg = await navigator.serviceWorker.getRegistration('/'); return reg ? {reg, abo: await reg.pushManager.getSubscription()} : null;
}
async function lierAppareil() {
  try {
    const a = await monAppareil(); if (!a) return;
    if (localStorage.getItem('mk-appareil') !== moi.id) { (await a.reg.getNotifications()).forEach(n => n.close()); localStorage.setItem('mk-appareil', moi.id); }
    if (a.abo) { const j = a.abo.toJSON(); await sb.rpc('appareil_a_moi', {p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_appareil: navigator.userAgent}); }
  } catch (e) {}
}
async function seDeconnecter() {
  try { const a = await monAppareil(); if (a && a.abo) await sb.rpc('oublier_appareil', {p_endpoint: a.abo.endpoint}); if (a) (await a.reg.getNotifications()).forEach(n => n.close()); } catch (e) {}
  sb.auth.signOut({scope: 'local'});
}
function afficherNouveauMotDePasse() {
  const msg = h('div');
  const form = h('form', {class: 'form', onsubmit: async ev => {
    ev.preventDefault();
    const {error} = await sb.auth.updateUser({password: new FormData(form).get('motdepasse')});
    if (error) return msg.replaceChildren(alerte(erreurLisible(error)));
    msg.replaceChildren(alerte('Mot de passe changé. Vous êtes connecté.', 'ok'));
    setTimeout(() => { location.hash = 'catalogue'; demarrer(); }, 1200);
  }}, msg,
    h('label', {}, 'Nouveau mot de passe', h('input', {name: 'motdepasse', type: 'password', required: true, minlength: 8, autocomplete: 'new-password'}), h('span', {class: 'aide'}, 'Au moins 8 caractères.')),
    h('button', {class: 'bouton bouton-indigo', type: 'submit'}, 'Enregistrer le mot de passe'));
  racine.replaceChildren(h('main', {class: 'app-corps contenu', id: 'principal'}, h('div', {class: 'titre-vue'}, h('h1', {}, 'Nouveau mot de passe')), form));
}
// Le bouton Retour revient à la page d'avant ; si l'on vient d'arriver, il ramène à l'accueil
const PILE = [location.hash];
window.addEventListener('hashchange', () => { if (PILE.length > 1 && PILE[PILE.length - 2] === location.hash) PILE.pop(); else PILE.push(location.hash);
  // On change de page : les fenêtres ouvertes se ferment et la nouvelle page commence en haut
  document.querySelectorAll('.feuille-comm,dialog.feuille-achat[open]').forEach(x => x.close ? x.close() : x.remove()); afficher(); window.scrollTo({top: 0, behavior: 'instant'}); });
function revenir(e) { if (e) e.preventDefault(); if (PILE.length > 1) history.back(); else location.hash = '#' + (ESPACES[espace()] || ESPACES.acheteur).accueil; }
// Emails de compte : ils partent de notre adresse, dans la langue du membre
async function compte(action, champs) {
  let r; try { r = await fetch(CFG.supabaseUrl + '/functions/v1/compte', {method: 'POST', headers: {'Content-Type': 'application/json', apikey: CFG.supabaseAnonKey}, body: JSON.stringify({action, langue: (window.MakLangue && window.MakLangue.langue) || 'fr', ...champs})}); } catch (e) { throw new Error('Connexion impossible. Vérifiez internet puis réessayez.'); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.erreur || 'Réessayez dans un instant.'); return d;
}
// Lien reçu par email : on confirme ici, puis on efface le jeton de l'adresse
(async () => {
  const q = new URLSearchParams(location.search), jeton = q.get('confirmer'), genre = q.get('genre');
  if (!jeton) return demarrer();
  history.replaceState(null, '', location.pathname);
  const magique = jeton.startsWith('m.'), {error} = await sb.auth.verifyOtp({token_hash: magique ? jeton.slice(2) : jeton, type: genre === 'recovery' ? 'recovery' : magique ? 'magiclink' : 'signup'});
  if (error) return afficherConnexion('connexion', alerte(genre === 'recovery' ? 'Ce lien ne marche plus. Touchez « Mot de passe oublié » pour en recevoir un autre.' : 'Ce lien a déjà servi ou est trop vieux. Essayez de vous connecter.', 'info'));
})();

// Venu d'une page produit pour commander : on y retourne dès que le compte est ouvert
function retourAchat() {
  if (!moi || moi.statut !== 'actif') return false;
  try {
    const r = JSON.parse(localStorage.getItem('mk-retour') || 'null'); if (!r) return false; localStorage.removeItem('mk-retour');
    if (Date.now() - r.le > 864e5 || !/^\/(p\/[0-9a-f-]{36}(-es)?\.html|produit\.html|reservation\.html)([?#][\w=&?#.%-]*)?$/.test(r.ou)) return false;
    location.replace(r.ou); return true;
  } catch (e) { return false; }
}
// Aperçu fondateur : voir chaque espace métier sans s'y connecter. Données vides, ne touche jamais aux vrais comptes.
function apercuEspace(role) {
  const M = {acheteur: {role: 'client'}, vendeur: {role: 'vendeur'}, livreur: {role: 'livreur'},
    fournisseur: {role: 'vendeur', type_compte: 'fournisseur'}, usine: {role: 'vendeur', type_compte: 'usine'},
    partenaire: {role: 'vendeur', type_compte: 'partenaire'}};
  const base = M[role] || M.acheteur;
  moi = {id: 'apercu-00000000-0000-0000-0000-000000000000', nom: 'Aperçu', statut: 'actif', role: base.role, type_compte: base.type_compte || null, apercu: true};
  document.body.classList.add('mode-apercu');
  afficher();
}
async function demarrer() {
  const {data: {session}} = await sb.auth.getSession();
  const apr = new URLSearchParams(location.search).get('apercu');
  if (apr) return apercuEspace(apr);
  if (location.hash.startsWith('#exemple/')) {
    if (session && !moi) { const {data} = await sb.from('profils').select('*').eq('id', session.user.id).single(); moi = data; }
    return vueExemple(location.hash.split('/')[1]);
  }
  if (location.hash.startsWith('#bienvenue') && window.MakAccueil) { if (!session) moi = null; return afficherBienvenue(location.hash.split('/')[1]); }
  if (!session) {
    moi = null;
    const ancre = location.hash.slice(1);
    if (ancre.startsWith('inscription')) return afficherConnexion('inscription', null, ancre.split('-')[1]);
    return afficherConnexion();
  }
  try {
    const {data: niveau} = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (niveau && niveau.currentLevel === 'aal1' && niveau.nextLevel === 'aal2') return afficherCodeConnexion();
  } catch (e) {}
  const {data, error} = await sb.from('profils').select('*').eq('id', session.user.id).single();
  if (error) { racine.replaceChildren(h('main', {class: 'contenu'}, alerte('Profil introuvable : ' + error.message))); return; }
  moi = data;
  if (!await reglesAcceptees()) return afficherRegles();
  sb.rpc('appareil_signaler', {p_genre: estIOS() ? 'iphone' : /Android/.test(navigator.userAgent) ? 'android' : 'ordinateur', p_installee: estInstallee()}).then(() => {}, () => {});
  if (retourAchat()) return;
  ecouterAppels();
  ecouterMessages();
  ecouterNotifs();
  lierAppareil();
  afficher();
  try {
    const cle = 'mk-guide-vu-' + moi.id;
    if (moi.role !== 'fondateur' && !location.hash.startsWith('#outils') && !(moi.role === 'vendeur' && moi.statut === 'a_verifier') && !localStorage.getItem(cle)) { localStorage.setItem(cle, '1'); setTimeout(() => ouvrirGuide(PARCOURS_ROLE[moi.role]), 600); }
  } catch (e) {}
}

// ---------- Coque ----------
// Chaque membre a SON espace : ce qu'il voit, ses onglets, son accueil et sa couleur dépendent de qui il est.
const ESPACES = {
  acheteur: {nom: 'Espace acheteur', ico: 'sac', accueil: 'catalogue', onglets: [['catalogue', 'Marché'], ['tv', 'TV'], ['commandes', 'Mes achats', 'colis'], ['portefeuille', 'Payer', 'billet'], ['messages', 'Messages']]},
  vendeur: {nom: 'Espace vendeur', ico: 'boutique', accueil: 'catalogue', travail: 'accueil', onglets: [['catalogue', 'Marché'], ['tv', 'TV'], ['commandes', 'Ventes', 'etiquette'], ['stock', 'Stock', 'boite'], ['messages', 'Clients', 'messages'], ['accueil', 'Mon espace', 'boutique']]},
  fournisseur: {nom: 'Espace fournisseur', ico: 'boite', accueil: 'catalogue', travail: 'accueil', onglets: [['catalogue', 'Marché'], ['tv', 'TV'], ['commandes', 'Ventes', 'etiquette'], ['stock', 'Stock', 'boite'], ['messages', 'Clients', 'messages'], ['accueil', 'Mon espace', 'boite']]},
  usine: {nom: 'Espace usine', ico: 'usine', accueil: 'catalogue', travail: 'accueil', onglets: [['catalogue', 'Marché'], ['tv', 'TV'], ['commandes', 'À fabriquer', 'engrenage'], ['stock', 'Stock', 'boite'], ['messages', 'Clients', 'messages'], ['accueil', 'Mon espace', 'usine']]},
  partenaire: {nom: 'Espace collaborateur', ico: 'accord', accueil: 'catalogue', travail: 'accueil', onglets: [['catalogue', 'Marché'], ['tv', 'TV'], ['affaires', 'Affaires', 'accord'], ['portefeuille', 'Mes gains', 'billet'], ['messages', 'Messages'], ['accueil', 'Mon espace', 'accord']]},
  livreur: {nom: 'Espace livreur', ico: 'scooter', accueil: 'catalogue', travail: 'accueil', onglets: [['catalogue', 'Marché'], ['tv', 'TV'], ['commandes', 'Courses', 'scooter'], ['portefeuille', 'Mes gains', 'billet'], ['messages', 'Messages'], ['accueil', 'Mon espace', 'scooter']]},
  proprietaire: {nom: 'Espace privé du fondateur', ico: 'cadenas', accueil: 'catalogue', travail: 'prive', onglets: [['prive', 'Privé']]},
};
const espace = () => !moi ? 'visiteur' : moi.role === 'fondateur' ? 'proprietaire' : moi.type_compte === 'fournisseur' ? 'fournisseur' : moi.type_compte === 'usine' ? 'usine'
  : moi.type_compte === 'partenaire' ? 'partenaire' : moi.role === 'vendeur' ? 'vendeur' : moi.role === 'livreur' ? 'livreur' : 'acheteur';
// Chaque métier a son travail. La base applique les mêmes règles (peut_acheter).
const VEND_EN_GROS = () => ['fournisseur', 'usine'].includes(espace());
const FOURNISSEURS_DE = {vendeur: ['fournisseur', 'usine'], fournisseur: ['usine']};
const peutAcheter = p => espace() === 'acheteur' || (FOURNISSEURS_DE[espace()] || []).includes(p && p.vendeur_type);
const PAS_ICI = {acheteur: ['clients', 'accueil', 'stock', 'vendre', 'studio', 'argent', 'prive'], vendeur: ['prive', 'demandes'], fournisseur: ['prive', 'demandes'], usine: ['prive', 'demandes', 'panier'],
  partenaire: ['prive', 'stock', 'vendre', 'studio', 'argent', 'panier', 'demandes', 'commandes'], livreur: ['clients', 'prive', 'stock', 'vendre', 'studio', 'argent', 'panier', 'demandes', 'affaires']};
function onglets() {
  if (moi.role !== 'fondateur' && moi.statut !== 'actif') return [...(moi.statut === 'a_verifier' ? [['tv', 'TV'], ['catalogue', 'Marché'], ['outils', 'Outils']] : []), ['verification', 'Identité'], ['profil', 'Profil']];
  return (ESPACES[espace()] || ESPACES.acheteur).onglets;
}
function coque(vue, contenu) {
  const O = onglets(), ici = location.hash.slice(1), exact = O.some(o => o[0] === ici);
  const proprio = espace() === 'proprietaire';
  const actif = moi.role === 'fondateur' || moi.statut === 'actif';
  // La même barre partout : marché, télé, profil. Une page sans onglet à elle appartient à « Mon espace »
  const allume = O.some(o => o[0] === vue) || ['profil', 'notifications', 'verification'].includes(vue) ? vue : vue === 'clients' ? O.some(o => o[1] === 'Clients') ? 'messages' : 'accueil' : 'accueil';
  const nav = proprio ? navPrive() : h('nav', {class: 'app-nav nav-membre', 'aria-label': 'Navigation de l’application'}, h('a', {class: 'marque-prive', href: '#' + O[0][0]}, h('img', {src: 'assets/logo.svg', alt: ''}), 'MAKCISS CAPITAL'),
    O.map(([id, nom, ico]) => h('a', {href: '#' + id, 'aria-current': (exact ? id === ici : allume === id) ? 'page' : null}, icone(ico || id), nom,
      id === 'messages' && nonLus ? h('span', {class: 'pastille'}, nonLus) : null)));
  const E = ESPACES[espace()];
  racine.replaceChildren(h('div', {class: 'app espace-' + espace()},
    h('header', {class: 'app-haut'}, h('div', {class: 'contenu'},
      ici && ici !== (ESPACES[espace()] || ESPACES.acheteur).accueil ? h('button', {type: 'button', class: 'retour-app', 'aria-label': 'Retour', onclick: revenir}, h('span', {'aria-hidden': 'true'}, '‹'), h('b', {}, 'Retour')) : null,
      h('a', {class: 'logo', href: 'index.html'}, h('img', {src: 'assets/logo.svg', alt: '', width: 32, height: 32}), h('span', {}, 'MAKCISS CAPITAL')),
      E && (moi.role === 'fondateur' || moi.statut === 'actif') ? h('a', {class: 'puce-espace', href: '#' + (E.travail || 'commandes'), title: E.nom}, iconePro(E.ico), h('span', {}, E.nom)) : null,
      proprio ? h('button', {type: 'button', class: 'cherche-prive', onclick: chercherPrive}, iconePro('loupe'), h('span', {}, 'Chercher', h('span', {class: 'cherche-suite'}, ' une page ou un produit'))) : null,
      h('div', {class: 'app-droite'}, proprio ? null : h('a', {class: 'aide-rond', href: '#profil', 'aria-label': 'Mon profil', 'aria-current': vue === 'profil' ? 'page' : null}, iconePro('personne')), boutonPanier(), boutonCloche(), proprio ? h('a', {class: 'aide-rond', href: '#profil', 'aria-label': 'Mon profil', 'aria-current': vue === 'profil' ? 'page' : null}, iconePro('personne')) : boutonsAide(PARCOURS_ROLE[moi.role])))),
    window.innerWidth >= 960 ? nav : null,
    h('main', {class: 'app-corps', id: 'principal'}, h('div', {class: 'contenu'}, proprio && !['catalogue', 'tv', 'profil', 'notifications'].includes(vue) ? h('p', {class: 'bande-fondateur'}, iconePro('cadenas'), h('strong', {}, 'Espace privé du fondateur'), h('span', {}, 'Vous seul')) : null, contenu)),
    window.innerWidth < 960 ? nav : null));
  if (proprio && (vue === 'tv' || vue === 'catalogue')) { const t = nav.querySelector(vue === 'tv' ? '[data-menu="TV"]' : '[data-menu="Marché"]'); t.classList.add('ouvert'); t.firstChild.setAttribute('aria-current', 'page'); } else if (proprio && !['prive', 'profil', 'notifications'].includes(vue)) marquerNavPrive((Object.entries(ECRANS_PRIVE).find(([, l]) => l.some(e => e[1] === vue)) || [])[0]);
}

function afficher() {
  if (!moi) {
    const ancre = location.hash.slice(1);
    if (ancre.startsWith('exemple/')) return vueExemple(ancre.split('/')[1]);
    if (ancre.startsWith('bienvenue') && window.MakAccueil) return afficherBienvenue(ancre.split('/')[1]);
    if (ancre.startsWith('inscription')) return afficherConnexion('inscription', null, ancre.split('-')[1]);
    return afficherConnexion();
  }
  let ancre = location.hash.slice(1);
  // Le carnet et les calculs s'ouvrent avant la pièce d'identité ; tout ce qui touche d'autres membres la demande toujours
  const maison = moi.role === 'vendeur' && moi.statut === 'a_verifier' && espace() === 'vendeur' ? 'outils/carnet' : (ESPACES[espace()] || ESPACES.acheteur).accueil;
  if (ancre.startsWith('inscription')) { ancre = maison; history.replaceState(null, '', '#' + maison); }
  const [vue, id] = (ancre || maison).split('/');
  if (vue === 'exemple') return vueExemple(id);
  if ((PAS_ICI[espace()] || []).includes(vue)) { history.replaceState(null, '', '#' + maison); return afficher(); }
  if (moi.role !== 'fondateur' && moi.statut !== 'actif' && !['profil', 'notifications'].includes(vue) && !(moi.statut === 'a_verifier' && ['outils', 'clients', 'catalogue', 'offre', 'produit', 'tv', 'vendeur'].includes(vue))) return vueVerification();
  const vues = {clients: vueClients, outils: vueOutils, accueil: vueAccueil, assistance: vueAssistance, vendeur: vueVendeur, panier: vuePanier, demandes: vueDemandes, notifications: vueNotifications, catalogue: vueCatalogue, stock: vueStock, offre: vueOffre, produit: vueProduit, commandes: vueCommandes, messages: vueMessages, conversation: vueConversation, vendre: vueVendre, prive: vuePrive, profil: vueProfil, argent: vueArgent, portefeuille: vuePortefeuille, tv: vueTV, son: vueSon, affaires: vueAffaires, studio: vueStudio, createurs: vueCreateurs, piece: vueVerification, apercu: vueApercu};
  (vues[vue] || vueCatalogue)(id);
}

// Poste de contrôle du fondateur : chaque métier en téléphone + ordinateur, cliquable, sans données réelles.
function vueApercu(role) {
  const ROLESAP = [['acheteur', 'Acheteur', 'sac'], ['vendeur', 'Vendeur', 'boutique'], ['livreur', 'Livreur', 'scooter'], ['fournisseur', 'Fournisseur', 'boite'], ['usine', 'Usine', 'usine'], ['partenaire', 'Collaborateur', 'accord']];
  const r = ROLESAP.some(x => x[0] === role) ? role : 'acheteur';
  const src = 'app.html?apercu=' + r + (r === 'acheteur' ? '' : '#accueil');
  const choix = h('div', {class: 'apercu-choix', style: 'display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 18px'},
    ROLESAP.map(([id, nom, ico]) => h('a', {class: 'bouton bouton-petit' + (id === r ? ' bouton-plein' : ''), href: '#apercu/' + id}, iconePro(ico), nom)));
  const cadre = (titre, flex, w) => h('div', {style: 'background:#fff;border:1px solid rgba(0,0,0,.12);border-radius:16px;overflow:hidden;flex:' + flex},
    h('div', {style: 'padding:8px 12px;font-weight:600;border-bottom:1px solid rgba(0,0,0,.08)'}, titre),
    h('iframe', {src, title: titre, loading: 'lazy', style: 'display:block;border:0;background:#fff;height:720px;width:' + (w || '100%')}));
  coque('apercu', [
    h('div', {class: 'titre-vue'}, h('h1', {}, 'Aperçu des espaces'),
      h('p', {class: 'meta'}, 'Voyez chaque métier comme lui le voit — téléphone et ordinateur. Cliquez dans les cadres pour naviguer. Rien n’est modifié chez les vrais membres (données vides).')),
    choix,
    h('div', {style: 'display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start'}, cadre('📱 Téléphone', '0 0 390px', '390px'), cadre('💻 Ordinateur', '1 1 960px'))]);
}

// ---------- Accueil de chaque espace : ce qui compte pour CE membre, avec de vrais chiffres ----------
function vueOutils(cle) { coque('outils', [h('div', {class: 'titre-vue'}, h('h1', {}, 'Mes outils')), moi.role !== 'fondateur' && moi.statut !== 'actif' ? h('p', {class: 'meta'}, 'Pour vendre ou envoyer un suivi à un client : ', h('a', {href: '#verification'}, 'vérifier mon identité')) : null, window.MakOutils ? window.MakOutils({sb, moi, ouvrir: cle, limite: moi.role !== 'fondateur' && moi.statut !== 'actif'}) : alerte('Les outils ne se chargent pas. Rouvrez l’application.')]); }
async function vueAccueil() {
  const es = espace();
  if (es === 'proprietaire' || !ESPACES[es]) { location.hash = '#' + (ESPACES[es] || ESPACES.acheteur).accueil; return; }
  const E = ESPACES[es], prenom = String(moi.nom || '').split(' ')[0];
  const chiffres = h('div', {class: 'accueil-chiffres'});
  const chiffre = (n, lib, lien) => h('a', {class: 'accueil-chiffre', href: lien}, h('strong', {}, String(n ?? 0)), h('span', {}, lib));
  const TV_LIGNE = ['ecran', 'MAKCISS TV', 'Publier et gagner des abonnés', '#tv'];
  const boutique = '#vendeur/' + moi.id, aide = ['Aide', [['engrenage', 'Mes outils', 'Carnet, reçu, bénéfice, change', '#outils'], ['bouee', 'Assistance', 'Une question ? On répond ici', '#assistance']]];
  const groupePub = ['Ma publicité', [TV_LIGNE, ['etincelle', 'Mes publicités', 'Montrer mes produits à plus de monde', '#vendre/pub'], ['film', 'Mes vidéos', 'Publicité de vos produits', '#studio'], ['porte-voix', 'Créateurs', 'Des gens filment vos produits', '#createurs/miennes']]];
  const GROUPES = {
    acheteur: [['Acheter', [['sac', 'Voir le marché', 'Tous les produits', '#catalogue'], ['loupe', 'Je cherche un produit', 'Dites ce qu’il vous faut', '#demandes'], ['chariot', 'Mon panier', 'Ce que vous avez choisi', '#panier']]],
      ['Mes achats', [['colis', 'Mes commandes', 'Suivre mes colis, donner mon avis', '#commandes'], ['billet', 'Payer', 'Paiements et reçus', '#portefeuille'], ['bulle', 'Messages', 'Parler avec le vendeur', '#messages']]],
      ['Collaborer', [['film', 'Créateurs', 'Filmer un produit, gagner', '#createurs'], TV_LIGNE]], aide],
    livreur: [['Mes livraisons', [['scooter', 'Mes courses', 'À récupérer et à livrer', '#commandes'], ['bulle', 'Messages', 'Parler avec le client ou le vendeur', '#messages']]],
      ['Me faire connaître', [TV_LIGNE]],
      ['Mon argent', [['billet', 'Mes gains', 'Courses payées et reçus', '#portefeuille']]], aide],
    vendeur: [['Mes produits', [['plus', 'Ajouter un produit', 'Photos, prix, pays de livraison', '#vendre/ajouter'], ['etiquette', 'Mes produits', 'Prix, stock, promotions', '#vendre/produits'], ['boutique', 'Ma boutique', 'Ce que voient les clients', boutique], ['boite', 'Mon stock', 'Quantités, ventes et clients', '#stock'], ['camion', 'Acheter en gros', 'Chez les fournisseurs et usines', '#catalogue/gros'], ['etiquette', 'Prix du marché', 'Par rayon, et qui cherche à acheter', '#catalogue/infos']]],
      ['Mes ventes', [['colis', 'Mes commandes', 'Payées, à envoyer', '#commandes'], ['personne', 'Mes clients', 'Numéros, notes, et ce que chacun doit', '#clients'], ['billet', 'Mon argent', 'Paiements à vérifier, reçus', '#portefeuille']]], groupePub,
      ['Collaborer', [['affaires', 'Mes affaires', 'Acheteurs présentés par MAKCISS', '#affaires'], ['cloche', 'Opportunités', 'Qui achète ce que je vends ?', '#outils/opportunites']]], aide],
    fournisseur: [['Mon catalogue', [['plus', 'Ajouter un produit', 'Vos produits en gros', '#vendre/ajouter'], ['etiquette', 'Mon catalogue', 'Prix, stock, quantité minimale', '#vendre/produits'], ['boite', 'Mon stock', 'Quantités, ventes et clients', '#stock'], ['boutique', 'Ma vitrine', 'Ce que voient les vendeurs', boutique], ['usine', 'Acheter aux usines', 'Votre stock au prix de l’usine', '#catalogue/gros'], ['etiquette', 'Prix du marché', 'Par rayon, et qui cherche à acheter', '#catalogue/infos']]],
      ['Mes ventes', [['colis', 'Commandes en gros', 'Payées, à envoyer', '#commandes'], ['personne', 'Mes clients', 'Numéros, notes, et ce que chacun doit', '#clients'], ['billet', 'Mon argent', 'Paiements à vérifier, reçus', '#portefeuille']]], groupePub,
      ['Collaborer', [['loupe', 'Vendeurs qui cherchent', 'À qui vendre en gros', '#vendre/acheteurs'], ['affaires', 'Mes affaires', 'Présentées par MAKCISS', '#affaires'], ['cloche', 'Opportunités', 'Grands achats ouverts', '#outils/opportunites']]], aide],
    usine: [['Ma production', [['plus', 'Ajouter un produit', 'Ce que l’usine fabrique', '#vendre/ajouter'], ['etiquette', 'Ma production', 'Prix usine, stock, quantité minimale', '#vendre/produits'], ['boite', 'Mon stock', 'Quantités, ventes et clients', '#stock'], ['boutique', 'Vitrine de l’usine', 'Ce que voient les professionnels', boutique], ['etiquette', 'Prix du marché', 'Par rayon, et qui cherche à acheter', '#catalogue/infos']]],
      ['Mes ventes', [['colis', 'Commandes', 'Payées, à fabriquer et envoyer', '#commandes'], ['personne', 'Mes clients', 'Numéros, notes, et ce que chacun doit', '#clients'], ['billet', 'Mon argent', 'Paiements à vérifier, reçus', '#portefeuille']]], groupePub,
      ['Collaborer', [['loupe', 'Fournisseurs et vendeurs', 'Ceux qui cherchent une usine', '#vendre/acheteurs'], ['globe', 'Grands marchés', 'Administrations et projets qui achètent', '#outils/opportunites'], ['affaires', 'Mes affaires', 'Présentées par MAKCISS', '#affaires']]], aide],
    partenaire: [['Collaborer', [['affaires', 'Mes affaires', 'Mises en relation proposées par MAKCISS', '#affaires'], ['cloche', 'Opportunités', 'Les achats ouverts à suivre', '#outils/opportunites'], ['etiquette', 'Prix du marché', 'Par rayon, et qui cherche à acheter', '#catalogue/infos'], ['bulle', 'Messages', 'Discuter avec les membres', '#messages']]],
      ['Publicité', [['film', 'Créateurs', 'Filmer un produit, gagner', '#createurs'], TV_LIGNE]], ['Argent', [['billet', 'Mon argent', 'Paiements et factures', '#portefeuille']]], aide],
  };
  const ETAPES = {
    acheteur: ['Choisissez un produit au marché', 'Vous payez directement le vendeur', 'Le vendeur envoie, vous suivez votre colis ici'],
    livreur: ['Une course vous est confiée', 'Vous récupérez le colis chez le vendeur', 'Vous livrez et le client confirme'],
    vendeur: ['Ajoutez vos produits avec de vraies photos', 'MAKCISS vérifie puis les montre aux acheteurs', 'Le client vous paie, vous confirmez l’argent, puis vous envoyez'],
    fournisseur: ['Faites vérifier votre entreprise (cadre ci-dessous)', 'Ajoutez votre catalogue en gros', 'MAKCISS vous présente des acheteurs et des vendeurs'],
    usine: ['Faites vérifier votre usine (cadre ci-dessous)', 'Ajoutez votre production et la quantité minimale', 'Fournisseurs et vendeurs commandent, vous payent, puis vous envoyez'],
    partenaire: ['Faites vérifier votre entreprise (cadre ci-dessous)', 'MAKCISS vous propose des mises en relation', 'Vous discutez et décidez directement avec le membre'],
  };
  coque('accueil', [h('section', {class: 'accueil-espace'},
    h('div', {class: 'accueil-bandeau'}, h('span', {class: 'accueil-bandeau-ico'}, iconePro(E.ico)),
      h('div', {}, h('span', {class: 'accueil-bandeau-nom'}, E.nom), h('h1', {}, 'Bonjour' + (prenom ? ' ' + prenom : '')))),
    chiffres,
    h('div', {class: 'groupes-espace'}, GROUPES[es].map(([nom, l]) => h('section', {class: 'groupe-reglages'}, h('h2', {class: 'titre-liste-prive'}, nom), h('div', {class: 'liste-prive'}, l.map(([ico, titre, texte, lien]) => lignePrive(ico, titre, texte, undefined, {href: lien})))))),
    ['fournisseur', 'usine', 'partenaire'].includes(es) ? blocPreuveEntreprise() : null,
    h('div', {class: 'carte accueil-etapes'}, h('strong', {}, 'Comment ça marche pour vous'), h('ol', {}, ETAPES[es].map(t => h('li', {}, t)))))]);
  // Les chiffres : seulement des données réelles du membre
  if (es === 'acheteur' || es === 'livreur') {
    const nb = etats => sb.from('commandes').select('id', {count: 'exact', head: true}).eq(es === 'acheteur' ? 'client_id' : 'livreur_id', moi.id).in('statut', etats);
    const [a, b, c] = await Promise.all([nb([es === 'acheteur' ? 'nouvelle' : 'acceptee']), nb(es === 'acheteur' ? ['acceptee', 'en_livraison'] : ['en_livraison']), nb(['livree'])]), mots = es === 'acheteur' ? ['à payer', 'en cours', 'reçue(s)'] : ['à récupérer', 'en route', 'livrée(s)'];
    return chiffres.replaceChildren(chiffre(a.count, mots[0], '#commandes'), chiffre(b.count, mots[1], '#commandes'), chiffre(c.count, mots[2], '#commandes'), chiffre(nonLus, 'message(s) non lu(s)', '#messages'));
  }
  const [mesAff] = await Promise.all([sb.rpc('mes_affaires').then(r => r.data || []).catch(() => [])]);
  const attend = mesAff.filter(a => (a.role === 'acheteur' && a.etape === 'attente_acheteur') || (a.role === 'vendeur' && a.etape === 'attente_vendeur')).length;
  if (es === 'partenaire') return chiffres.replaceChildren(chiffre(mesAff.length, 'affaire(s)', '#affaires'), chiffre(attend, 'attendent votre réponse', '#affaires'), chiffre(nonLus, 'message(s) non lu(s)', '#messages'));
  const [pub, verif, cmd, arg] = await Promise.all([
    sb.from('produits').select('id', {count: 'exact', head: true}).eq('vendeur_id', moi.id).eq('statut', 'publie'),
    sb.from('produits').select('id', {count: 'exact', head: true}).eq('vendeur_id', moi.id).eq('statut', 'en_verification'),
    sb.from('commandes').select('id', {count: 'exact', head: true}).eq('vendeur_id', moi.id).eq('statut', 'acceptee'),
    sb.from('paiements').select('id', {count: 'exact', head: true}).eq('beneficiaire_id', moi.id).eq('statut', 'declare')]);
  chiffres.replaceChildren(chiffre(arg.count, 'paiement(s) à vérifier', '#portefeuille'), chiffre(cmd.count, 'colis à envoyer', '#commandes'), chiffre(pub.count, 'produit(s) en ligne', '#vendre'),
    chiffre(verif.count, 'en vérification', '#vendre'), chiffre(attend, 'affaire(s) à voir', '#affaires'));
}

// ---------- Connexion / inscription ----------
// Pays proposés à l'inscription (le nom est gardé tel quel dans le profil) et leur indicatif téléphonique
const PAYS_INSCRIPTION = [['Espagne', '+34'], ['France', '+33'], ['Belgique', '+32'], ['Luxembourg', '+352'], ['Suisse', '+41'], ['Allemagne', '+49'], ['Italie', '+39'], ['Portugal', '+351'], ['Royaume-Uni', '+44'], ['États-Unis', '+1'], ['Canada', '+1'],
  ['Mali', '+223'], ['Sénégal', '+221'], ['Côte d’Ivoire', '+225'], ['Burkina Faso', '+226'], ['Niger', '+227'], ['Guinée', '+224'], ['Mauritanie', '+222'], ['Togo', '+228'], ['Bénin', '+229'], ['Cameroun', '+237'], ['Gabon', '+241'], ['Congo', '+242'], ['RD Congo', '+243'],
  ['Maroc', '+212'], ['Algérie', '+213'], ['Tunisie', '+216'], ['Nigeria', '+234'], ['Ghana', '+233'], ['Chine', '+86'], ['Inde', '+91'], ['Turquie', '+90'], ['Émirats arabes unis', '+971'], ['Brésil', '+55']];
function champMotDePasse(nouveau) {
  const inp = h('input', {name: 'motdepasse', type: 'password', required: true, minlength: 8, autocomplete: nouveau ? 'new-password' : 'current-password'});
  const oeil = h('button', {type: 'button', class: 'mdp-oeil', 'aria-label': 'Afficher le mot de passe', onclick: () => {
    const vu = inp.type === 'text'; inp.type = vu ? 'password' : 'text'; oeil.setAttribute('aria-label', vu ? 'Afficher le mot de passe' : 'Cacher le mot de passe'); oeil.replaceChildren(iconePro(vu ? 'oeil' : 'croix'));
  }}, iconePro('oeil'));
  return h('label', {}, 'Mot de passe', h('span', {class: 'mdp-champ'}, inp, oeil), nouveau ? h('span', {class: 'aide'}, 'Au moins 8 caractères.') : null);
}
// Après un envoi, 30 secondes d'attente : évite d'épuiser les essais en touchant plusieurs fois
function attendre(form) { const l = [...form.querySelectorAll('.bascule')].slice(0, 2); l.forEach(b => { b.disabled = true; }); setTimeout(() => l.forEach(b => { b.disabled = false; }), 30000); }
function afficherBienvenue(role) {
  racine.replaceChildren(h('div', {class: 'app'}, h('header', {class: 'app-haut'}, h('div', {class: 'contenu'}, h('a', {class: 'logo', href: 'index.html'}, h('img', {src: 'assets/logo.svg', alt: '', width: 32, height: 32}), h('span', {}, 'MAKCISS CAPITAL')), h('div', {class: 'app-droite'}))),
    h('main', {class: 'app-corps', id: 'principal'}, window.MakAccueil({h, iconePro, boutonLire, ESPACES, role, creer: r => { history.replaceState(null, '', '#inscription-' + r); afficherConnexion('inscription', null, r); window.scrollTo(0, 0); }, entrer: () => { history.replaceState(null, '', '#'); afficherConnexion(); window.scrollTo(0, 0); }}))));
  window.scrollTo(0, 0);
}
function afficherConnexion(mode = 'connexion', message, rolePrevu) {
  const msg = h('div');
  if (message) msg.append(message);
  const commerce = mode === 'inscription' && rolePrevu === 'commerce';
  const champs = commerce ? [
    h('input', {type: 'hidden', name: 'role', value: 'vendeur'}),
    h('label', {}, 'Nom de votre commerce', h('input', {name: 'entreprise', required: true, maxlength: 120, autocomplete: 'organization'})),
    h('label', {}, 'Votre nom', h('input', {name: 'nom', required: true, maxlength: 120, autocomplete: 'name'})),
    h('label', {}, 'Email', h('input', {name: 'email', type: 'email', required: true, autocomplete: 'email'})),
    champMotDePasse(true),
    h('label', {}, 'Pays', h('select', {name: 'pays', required: true}, PAYS_INSCRIPTION.map(([n]) => h('option', {value: n}, n))))
  ] : mode === 'inscription' ? [
    h('fieldset', {style: 'border:0;padding:0;margin:0'}, h('legend', {class: 'etape-form'}, h('span', {}, '1'), 'Je suis'),
      h('div', {class: 'choix-roles roles-images roles-cinq'}, [['client', 'catalogue', 'J’achète'], ['vendeur', 'vendre', 'Je vends'], ['fournisseur', 'boite', 'Je fournis en gros'], ['usine', 'usine', 'Je fabrique (usine)'], ['partenaire', 'accord', 'Je collabore'], ['livreur', 'livrer', 'Je livre']].map(([r, ic, l]) =>
        h('label', {}, h('input', {type: 'radio', name: 'role', value: r, checked: r === (rolePrevu || 'client'), onchange: () => {
          const c = form.querySelector('.champ-entreprise'), entreprise = ['fournisseur', 'usine', 'partenaire'].includes(r);
          c.hidden = r === 'client'; c.querySelector('input').required = entreprise;
          c.replaceChild(document.createTextNode(entreprise ? 'Nom de votre entreprise' : 'Nom de votre commerce (facultatif)'), c.firstChild);
          form.querySelector('.aide-entreprise').hidden = !entreprise;
        }}), icone(ic), h('span', {}, l)))),
      h('p', {class: 'aide aide-entreprise', hidden: !['fournisseur', 'usine', 'partenaire'].includes(rolePrevu)}, 'Fournisseurs, usines et collaborateurs : après l’inscription, vous envoyez la preuve de votre entreprise (registre du commerce, licence ou facture à son nom). MAKCISS la vérifie.'),
      h('button', {type: 'button', class: 'bouton-exemple', onclick: () => ouvrirGuide(PARCOURS_ROLE[(form.querySelector('input[name=role]:checked') || {}).value || 'client'])},
        icone('aide'), 'Voir l’exemple en images')),
    h('h3', {class: 'etape-form'}, h('span', {}, '2'), 'Mon compte'),
    h('label', {}, 'Email', h('input', {name: 'email', type: 'email', required: true, autocomplete: 'email'})),
    champMotDePasse(true),
    h('h3', {class: 'etape-form'}, h('span', {}, '3'), 'Mes informations'),
    h('label', {}, 'Prénom', h('input', {name: 'prenom', required: true, maxlength: 60, autocomplete: 'given-name'})),
    h('label', {}, 'Deuxième prénom (si vous en avez un)', h('input', {name: 'deuxieme_prenom', maxlength: 60, autocomplete: 'additional-name'})),
    h('label', {}, 'Nom de famille', h('input', {name: 'nom_famille', required: true, maxlength: 60, autocomplete: 'family-name'})),
    (() => {
      const devine = (navigator.language || '').toLowerCase().startsWith('es') ? 'Espagne' : (navigator.language || '').toLowerCase() === 'fr-fr' ? 'France' : '';
      const autre = h('input', {name: 'pays_autre', placeholder: 'Votre pays', hidden: true, 'aria-label': 'Votre pays'});
      const sel = h('select', {name: 'pays', required: true, autocomplete: 'country-name', onchange: () => {
        autre.hidden = sel.value !== 'autre'; autre.required = sel.value === 'autre';
        const ind = (PAYS_INSCRIPTION.find(p => p[0] === sel.value) || [])[1]; const tel = form.querySelector('input[name=telephone]');
        if (tel) { tel.placeholder = (ind || '+') + ' …'; if (ind && !tel.value.trim()) tel.value = ind + ' '; }
      }}, h('option', {value: ''}, 'Choisissez votre pays'), PAYS_INSCRIPTION.map(([n]) => h('option', {value: n, selected: n === devine}, n)), h('option', {value: 'autre'}, 'Autre pays'));
      if (devine) setTimeout(() => sel.dispatchEvent(new Event('change')), 0);
      return h('label', {}, 'Pays', sel, autre);
    })(),
    h('label', {}, 'Ville', h('input', {name: 'ville', required: true, maxlength: 80, autocomplete: 'address-level2'})),
    h('label', {}, 'Quartier', h('input', {name: 'quartier', maxlength: 80, autocomplete: 'address-level3'})),
    h('label', {}, 'Rue et numéro', h('input', {name: 'rue', required: true, maxlength: 160, autocomplete: 'street-address'})),
    h('label', {}, 'Code postal (s’il y en a un chez vous)', h('input', {name: 'code_postal', maxlength: 16, autocomplete: 'postal-code'})),
    h('label', {}, 'Téléphone', h('input', {name: 'telephone', type: 'tel', required: true, placeholder: '+34 …', autocomplete: 'tel'}), h('span', {class: 'aide'}, 'Avec l’indicatif du pays. Il sert au vendeur ou au livreur pour vous joindre.')),
    h('label', {class: 'champ-entreprise', hidden: !rolePrevu || rolePrevu === 'client'}, ['fournisseur', 'usine', 'partenaire'].includes(rolePrevu) ? 'Nom de votre entreprise' : 'Nom de votre commerce (facultatif)', h('input', {name: 'entreprise', autocomplete: 'organization', required: ['fournisseur', 'usine', 'partenaire'].includes(rolePrevu)}))
  ] : [];
  const form = h('form', {class: 'form', onsubmit: async (ev) => {
    ev.preventDefault();
    const f = new FormData(form), bouton = form.querySelector('button[type=submit]');
    bouton.disabled = true; msg.replaceChildren();
    try {
      if (mode === 'connexion') {
        const {error} = await sb.auth.signInWithPassword({email: f.get('email'), password: f.get('motdepasse')});
        if (error) throw error;
      } else {
        await compte('inscrire', {email: f.get('email'), motdepasse: f.get('motdepasse'),
          data: {role: f.get('role'), nom: f.get('nom') || ['prenom', 'deuxieme_prenom', 'nom_famille'].map(k => String(f.get(k) || '').trim()).filter(Boolean).join(' '), prenom: f.get('prenom'), deuxieme_prenom: f.get('deuxieme_prenom'), nom_famille: f.get('nom_famille'), rue: f.get('rue'), quartier: f.get('quartier'), code_postal: f.get('code_postal'), telephone: f.get('telephone'), pays: f.get('pays') === 'autre' ? String(f.get('pays_autre') || '').trim() : f.get('pays'), ville: f.get('ville'), entreprise: f.get('entreprise'), invite: codeInvite()}});
        afficherConnexion('connexion', alerte('Regardez vos emails : touchez « Confirmer mon compte » dans le message de MAKCISS CAPITAL. Regardez aussi dans les indésirables.', 'ok'));
      }
    } catch (e) {
      msg.replaceChildren(alerte(erreurLisible(e)));
      if (/Email not confirmed/i.test(e.message || '')) msg.append(h('button', {type: 'button', class: 'bascule', onclick: async () => {
        const error = await compte('renvoyer', {email: f.get('email')}).then(() => null, e => e);
        msg.replaceChildren(error ? alerte(erreurLisible(error)) : alerte('Nouvel email de confirmation envoyé. Regardez aussi dans les spams.', 'ok'));
      }}, 'Renvoyer l’email de confirmation'));
    }
    bouton.disabled = false;
  }},
    msg, ...champs,
    mode === 'connexion' ? h('label', {}, 'Email', h('input', {name: 'email', type: 'email', required: true, autocomplete: 'email'})) : null,
    mode === 'connexion' ? champMotDePasse(false) : null,
    h('button', {class: 'bouton bouton-indigo', type: 'submit'}, mode === 'connexion' ? 'Se connecter' : 'Créer mon compte'),
    commerce ? h('p', {class: 'aide'}, 'Le carnet, les reçus et les calculs s’ouvrent tout de suite. Pour vendre ou envoyer un suivi à un client, une pièce d’identité sera demandée. Vos données sont traitées selon notre ', h('a', {href: 'confidentialite.html'}, 'politique de confidentialité'), '.') : mode === 'inscription' ? h('p', {class: 'aide'}, 'Pour acheter, votre date de naissance suffit. Pour vendre, fournir ou livrer, une pièce d’identité est demandée. Vos données sont traitées selon notre ', h('a', {href: 'confidentialite.html'}, 'politique de confidentialité'), '.') : null,
    mode === 'connexion' ? h('p', {}, h('button', {type: 'button', class: 'bascule', onclick: async () => {
      const email = form.querySelector('input[name=email]').value.trim();
      if (!email) return msg.replaceChildren(alerte('Saisissez d’abord votre email, puis touchez « Mot de passe oublié ».', 'info'));
      const error = await compte('oublie', {email}).then(() => null, e => e); attendre(form);
      msg.replaceChildren(error ? alerte(erreurLisible(error)) : alerte('Si un compte existe avec cet email, un lien pour choisir un nouveau mot de passe vient d’être envoyé. Rien reçu après 2 minutes ? Cet email n’a sans doute pas de compte : touchez « Créer un compte ».', 'ok'));
    }}, 'Mot de passe oublié ?')) : null,
    mode === 'connexion' ? h('p', {}, h('button', {type: 'button', class: 'bascule', onclick: async () => {
      const email = form.querySelector('input[name=email]').value.trim();
      if (!email) return msg.replaceChildren(alerte('Écrivez d’abord votre email, puis touchez « Entrer sans mot de passe ».', 'info'));
      const error = await compte('lien', {email}).then(() => null, e => e); attendre(form);
      msg.replaceChildren(error ? alerte(erreurLisible(error)) : alerte('Regardez vos emails : si un compte existe, un lien pour entrer vient de partir. Rien reçu après 2 minutes ? Touchez « Créer un compte ».', 'ok'));
    }}, 'Entrer sans mot de passe (lien par email)')) : null,
    h('p', {}, mode === 'connexion' ? 'Pas encore de compte ? ' : 'Déjà inscrit ? ',
      h('button', {type: 'button', class: 'bascule', onclick: () => afficherConnexion(mode === 'connexion' ? 'inscription' : 'connexion')}, mode === 'connexion' ? 'Créer un compte' : 'Se connecter')));
  const direct = h('span', {}, 'Le marché est ouvert, partout dans le monde');
  racine.replaceChildren(h('div', {class: 'app'},
    h('header', {class: 'app-haut'}, h('div', {class: 'contenu'}, h('a', {class: 'logo', href: 'index.html'}, h('img', {src: 'assets/logo.svg', alt: '', width: 32, height: 32}), h('span', {}, 'MAKCISS CAPITAL')),
      h('div', {class: 'app-droite'}, boutonsAide(PARCOURS_ROLE[rolePrevu === 'vendeur' ? 'vendeur' : rolePrevu === 'livreur' ? 'livreur' : 'client'])))),
    h('main', {class: 'app-corps', id: 'principal'}, h('div', {class: 'contenu accueil-connexion'},
      h('section', {class: 'accueil-vitrine'},
        h('p', {class: 'accueil-direct'}, h('span', {class: 'point-direct'}), direct),
        h('h1', {}, commerce ? 'Votre commerce dans votre téléphone' : 'Une seule application. Chacun son espace.'),
        commerce ? null : h('p', {class: 'entree-phrase'}, 'Connectez-vous : votre compte ouvre directement le bon espace, sur téléphone comme sur ordinateur.'),
        h('ul', {class: 'accueil-garanties'}, h('li', {}, '✓ Vendeurs vérifiés'), h('li', {}, '🔒 Vous payez le vendeur directement'), h('li', {}, '🚚 Livraison confirmée par photo'))),
      h('section', {class: 'accueil-formulaire carte'}, h('h2', {}, mode === 'connexion' ? 'Connexion' : commerce ? 'Ouvrir mon carnet' : 'Créer un compte'), form, h('a', {class: 'bouton', href: 'catalogue.html'}, 'Voir le marché sans compte'),
        mode === 'connexion' ? h('a', {class: 'bouton entree-tv', href: 'tv.html'}, iconePro('ecran'), 'Regarder MAKCISS TV sans compte') : null, mode === 'connexion' && window.MakAccueil ? h('button', {type: 'button', class: 'bouton', onclick: () => { history.replaceState(null, '', '#bienvenue'); afficherBienvenue(); }}, iconePro('boussole'), 'Comment ça marche ?') : null, mode === 'connexion' ? h('div', {class: 'entree-portes'}, h('strong', {}, 'Nouveau ? Choisissez votre espace'), h('div', {}, [['client', 'acheteur', 'J’achète'], ['vendeur', 'vendeur', 'Je vends'], ['fournisseur', 'fournisseur', 'Je fournis'], ['usine', 'usine', 'Je fabrique'], ['partenaire', 'partenaire', 'Je collabore'], ['livreur', 'livreur', 'Je livre']].map(([r, e, t]) => h('button', {type: 'button', 'data-porte': r, onclick: () => { afficherConnexion('inscription', null, r); window.scrollTo(0, 0); }}, iconePro(ESPACES[e].ico), h('span', {}, t))))) : null)))));
  montrerPortes(form, commerce);
  sb.rpc('marche_en_direct').then(({data}) => { if (data && data.total) direct.textContent = Number(data.total).toLocaleString(LOC) + ' achats ouverts dans ' + data.pays + ' pays en ce moment'; }).catch(() => {});
}

// ---------- Mon stock : une liste de travail, pas une vitrine. Quantités, commandes en attente, ventes et clients, d'après les vraies commandes ----------
const STOCK_BAS = 5;
async function vueStock(onglet) {
  const es = espace(), zone = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), deGros = FOURNISSEURS_DE[es];
  coque('stock', [h('div', {class: 'titre-vue'}, h('h1', {}, 'Mon stock'), h('div', {class: 'actions'}, deGros ? h('a', {class: 'bouton bouton-petit', href: '#catalogue/gros'}, iconePro('camion'), es === 'fournisseur' ? 'Acheter aux usines' : 'Acheter en gros') : null,
    moi.role === 'vendeur' ? h('a', {class: 'bouton bouton-petit bouton-plein', href: '#vendre/ajouter'}, iconePro('plus'), 'Ajouter un produit') : null)), zone]);
  const [{data: produits, error: e1}, {data: ventes, error: e2}] = await Promise.all([
    sb.from('produits').select('id, titre, prix, devise, unite, photos, statut, stock_disponible').eq('vendeur_id', moi.id).neq('statut', 'retire').order('titre').limit(500),
    sb.from('commandes').select('id, numero, client_id, vendeur_id, produit_id, quantite, prix_unitaire, devise, statut, cree_le, client:contacts_profils!commandes_client_id_fkey(nom)').eq('vendeur_id', moi.id).in('statut', ['nouvelle', 'acceptee', 'en_livraison', 'livree']).order('cree_le', {ascending: false}).limit(1000)]);
  if (e1 || e2) return zone.replaceChildren(alerte(erreurLisible(e1 || e2)));
  const P = produits || [], V = ventes || [], nb = n => Number(n || 0).toLocaleString(LOC), somme = (l, f) => l.reduce((s, x) => s + f(x), 0), q = (id, ...etats) => somme(V.filter(c => c.produit_id === id && etats.includes(c.statut)), c => c.quantite);
  if (!P.length && !V.length) return zone.replaceChildren(vide('Votre stock est vide', 'Ajoutez un produit et sa quantité. Vous suivrez ici ce qui reste, ce qui est commandé et ce qui est vendu.', moi.role === 'vendeur' ? h('a', {class: 'bouton bouton-plein', href: '#vendre/ajouter'}, 'Ajouter un produit') : null));
  const etat = p => p.stock_disponible == null ? 'libre' : p.stock_disponible <= 0 ? 'fini' : p.stock_disponible <= STOCK_BAS ? 'bas' : 'ok', NOM_ETAT = {libre: 'Non compté', fini: 'Épuisé', bas: 'Bientôt épuisé', ok: 'En stock'};
  const chiffres = h('div', {class: 'stock-chiffres'}), corps = h('div'), nav = h('nav', {class: 'liens-onglets', 'aria-label': 'Mon stock'});
  const majChiffres = () => { const valeur = {}; P.forEach(p => { if (p.stock_disponible > 0) valeur[p.devise] = (valeur[p.devise] || 0) + p.stock_disponible * Number(p.prix); });
    chiffres.replaceChildren(...[[nb(somme(P, p => Math.max(0, p.stock_disponible || 0))), 'pièces en stock'], [nb(somme(V.filter(c => c.statut === 'acceptee'), c => c.quantite)), 'à envoyer'], [nb(P.filter(p => ['bas', 'fini'].includes(etat(p))).length), 'à réapprovisionner'], [Object.entries(valeur).map(([d, m]) => argent(m, d)).join(' + ') || '—', 'valeur au prix de vente']].map(([n, t]) => h('div', {}, h('strong', {}, n), h('span', {}, t)))); };
  // La quantité n'est écrite que si elle n'a pas changé entre-temps : une vente en cours n'est jamais effacée
  const quantite = (p, repeindre) => { const champ = h('input', {type: 'number', min: 0, max: 1000000, inputmode: 'numeric', value: p.stock_disponible ?? '', placeholder: '—', 'aria-label': 'Quantité en stock : ' + p.titre});
    const garder = async v => { if (v !== null && !(Number.isInteger(v) && v >= 0 && v <= 1000000)) { champ.value = p.stock_disponible ?? ''; return toast('Écrivez un nombre entier'); } if (v === (p.stock_disponible ?? null)) return; boite.classList.add('envoi');
      let r = sb.from('produits').update({stock_disponible: v}).eq('id', p.id); r = p.stock_disponible == null ? r.is('stock_disponible', null) : r.eq('stock_disponible', p.stock_disponible);
      const {data, error} = await r.select('id'); boite.classList.remove('envoi'); if (error) { champ.value = p.stock_disponible ?? ''; return toast(erreurLisible(error)); } if (!data || !data.length) { toast('Le stock vient de changer. Vérifiez le nouveau nombre.'); return vueStock(onglet); }
      p.stock_disponible = v; champ.value = v ?? ''; majChiffres(); repeindre(); toast('Stock enregistré'); };
    champ.addEventListener('change', () => garder(champ.value === '' ? null : Number(champ.value)));
    const boite = h('div', {class: 'stock-qte'}, h('button', {type: 'button', 'aria-label': 'Retirer un : ' + p.titre, onclick: () => garder(Math.max(0, (p.stock_disponible || 0) - 1))}, '−'), champ, h('button', {type: 'button', 'aria-label': 'Ajouter un : ' + p.titre, onclick: () => garder((p.stock_disponible || 0) + 1)}, '+')); return boite; };
  const cellule = (t, ...x) => h('td', {'data-t': t}, x), tableau = (noms, lignes) => h('div', {class: 'stock-cadre'}, h('table', {class: 'stock-table'}, h('thead', {}, h('tr', {}, noms.map(n => h('th', {scope: 'col'}, n)))), h('tbody', {}, lignes)));
  const vueProduits = () => {
    if (!P.length) return corps.replaceChildren(vide('Aucun produit en vente', 'Vos anciens clients restent dans l’onglet Clients.'));
    let filtre = 'tout', mot = ''; const liste = h('div'), puces = h('div', {class: 'cc-onglets', role: 'group', 'aria-label': 'Filtrer'});
    const F = [['tout', 'Tout', () => true], ['bas', 'Bientôt épuisé', p => etat(p) === 'bas'], ['fini', 'Épuisé', p => etat(p) === 'fini'], ['libre', 'Non compté', p => etat(p) === 'libre']];
    const ligne = p => { const e = h('span'); const peindre = () => { e.className = 'stock-etat ' + etat(p); e.textContent = NOM_ETAT[etat(p)]; dessinerPuces(); }; const l = h('tr', {}, h('th', {scope: 'row'}, h('a', {href: '#produit/' + p.id, class: 'stock-produit'}, h('span', {class: 'stock-photo', 'aria-hidden': 'true'}, p.photos && p.photos[0] ? h('img', {src: photoPublique(p.photos[0]), alt: '', loading: 'lazy'}) : iconePro('colis')), h('span', {}, h('strong', {}, p.titre), h('small', {}, argent(p.prix, p.devise) + ' / ' + p.unite + (p.statut === 'publie' ? '' : ' · ' + ETATS_PROD[p.statut]))))),
      cellule('En stock', quantite(p, peindre)), cellule('Demandés', nb(q(p.id, 'nouvelle'))), cellule('À envoyer', nb(q(p.id, 'acceptee'))), cellule('Vendus', nb(q(p.id, 'en_livraison', 'livree'))), cellule('État', e)); peindre(); return l; };
    const dessinerPuces = () => puces.replaceChildren(...F.filter(([k, , f]) => k === 'tout' || k === filtre || P.some(f)).map(([k, t, f]) => h('button', {type: 'button', class: 'cc-onglet' + (k === filtre ? ' actif' : ''), 'aria-pressed': String(k === filtre), onclick: () => { filtre = k; dessiner(); }}, t, h('span', {class: 'cc-nb'}, String(P.filter(f).length)))));
    const dessiner = () => { dessinerPuces(); const l = P.filter(F.find(f => f[0] === filtre)[2]).filter(p => !mot || p.titre.toLowerCase().includes(mot)); liste.replaceChildren(l.length ? tableau(['Produit', 'En stock', 'Demandés', 'À envoyer', 'Vendus', 'État'], l.map(ligne)) : h('p', {class: 'meta'}, 'Aucun produit ici.')); };
    const cherche = h('input', {type: 'search', class: 'stock-cherche', placeholder: 'Chercher dans mon stock', 'aria-label': 'Chercher dans mon stock', oninput: () => { mot = cherche.value.trim().toLowerCase(); dessiner(); }});
    dessiner(); corps.replaceChildren(...[P.length > 5 ? cherche : null, puces, liste, h('p', {class: 'meta'}, 'Quand vous acceptez une commande, la quantité baisse toute seule. Case vide : le produit se vend sans limite.')].filter(Boolean));
  };
  const vueClients = () => {
    const C = {}; V.filter(c => c.statut !== 'nouvelle').forEach(c => { const x = C[c.client_id] = C[c.client_id] || {nom: (c.client && c.client.nom) || 'Client', pieces: 0, commandes: 0, total: {}, produits: new Set(), dernier: c.cree_le}; x.pieces += c.quantite; x.commandes++; x.total[c.devise] = (x.total[c.devise] || 0) + c.quantite * Number(c.prix_unitaire); x.produits.add((P.find(p => p.id === c.produit_id) || {}).titre || 'Produit retiré'); });
    const l = Object.values(C); if (!l.length) return corps.replaceChildren(vide('Pas encore de client', 'Dès que vous acceptez une commande, le client apparaît ici avec ce qu’il a acheté.'));
    corps.replaceChildren(tableau(['Client', 'Produits', 'Pièces', 'Commandes', 'Montant', 'Dernier achat'], l.map(x => h('tr', {}, h('th', {scope: 'row'}, h('strong', {}, x.nom)), cellule('Produits', [...x.produits].join(', ')), cellule('Pièces', nb(x.pieces)), cellule('Commandes', nb(x.commandes)), cellule('Montant', Object.entries(x.total).map(([d, m]) => argent(m, d)).join(' + ')), cellule('Dernier achat', new Date(x.dernier).toLocaleDateString(LOC))))), h('p', {class: 'meta'}, 'Montant des commandes acceptées. L’argent reçu est dans ', h('a', {href: '#portefeuille'}, 'Mon argent'), '.'));
  };
  const clients = onglet === 'clients'; nav.append(...[['', 'Produits', !clients], ['/clients', 'Clients', clients]].map(([a, t, ici]) => h('a', {href: '#stock' + a, 'aria-current': ici ? 'page' : null}, t)));
  majChiffres(); zone.replaceChildren(chiffres, nav, corps); clients ? vueClients() : vueProduits();
}

// ---------- Comment va le marché : prix par rayon, nouveautés et, pour ceux qui vendent, qui achète. Seulement des données réelles ----------
async function vueInfosMarche() {
  const zone = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), vend = true;
  coque('accueil', [h('div', {class: 'titre-vue'}, h('h1', {}, 'Prix du marché')), zone]);
  const [a, b, c] = await Promise.all([sb.from('produits').select('id, titre, prix, devise, categorie, photos, cree_le').eq('statut', 'publie').order('cree_le', {ascending: false}).limit(500),
    sb.from('produits_partenaires').select('id, titre, prix, devise, rayon, image, importe_le, partenaire_nom').eq('statut', 'publie').eq('complet', true).order('importe_le', {ascending: false}).limit(500),
    vend ? sb.from('tv_actus').select('id, titre, texte, lien, source, cree_le').eq('type', 'achat').order('cree_le', {ascending: false}).limit(6) : {data: []}]);
  if (a.error || b.error) return zone.replaceChildren(alerte(erreurLisible(a.error || b.error)));
  const P = [...a.data.map(p => ({...p, rayon: p.categorie, le: p.cree_le, photo: p.photos && p.photos[0] ? photoPublique(p.photos[0]) : null, ouvrir: () => { location.hash = 'produit/' + p.id; }})), ...b.data.map(p => ({...p, le: p.importe_le, photo: p.image, pub: true, ouvrir: () => { location.hash = 'offre/' + p.id; }}))].filter(p => p.prix != null);
  if (!P.length) return zone.replaceChildren(vide('Pas encore de produit', 'Les prix et les nouveautés apparaîtront ici dès le premier produit.'));
  const R = {}; P.forEach(p => { const k = (p.rayon || 'Autre') + '|' + p.devise; (R[k] = R[k] || []).push(Number(p.prix)); });
  const semaine = P.filter(p => p.le && new Date(p.le) > Date.now() - 7 * 864e5).length, rayons = new Set(P.map(p => p.rayon || 'Autre')).size, cel = (t, x) => h('td', {'data-t': t}, x);
  const lignes = Object.entries(R).sort((x, y) => y[1].length - x[1].length).map(([k, l]) => { const [nom, d] = k.split('|'); return h('tr', {}, h('th', {scope: 'row'}, h('strong', {}, nom.charAt(0).toUpperCase() + nom.slice(1))), cel('Produits', String(l.length)), cel('Moins cher', argent(Math.min(...l), d)), cel('Plus cher', argent(Math.max(...l), d))); });
  zone.replaceChildren(...[
    h('div', {class: 'stock-chiffres trois'}, [[P.length, 'produits en vente'], [rayons, 'rayons'], [semaine, 'nouveaux cette semaine']].map(([n, t]) => h('div', {}, h('strong', {}, String(n)), h('span', {}, t)))),
    h('section', {}, h('h2', {class: 'marche-titre'}, 'Les prix par rayon'), h('div', {class: 'stock-cadre'}, h('table', {class: 'stock-table prix-rayons'}, h('thead', {}, h('tr', {}, ['Rayon', 'Produits', 'Moins cher', 'Plus cher'].map(t => h('th', {scope: 'col'}, t)))), h('tbody', {}, lignes)))),
    h('section', {}, h('h2', {class: 'marche-titre'}, 'Derniers arrivés'), h('div', {class: 'liste-prive'}, P.sort((x, y) => String(y.le).localeCompare(String(x.le))).slice(0, 5).map(p => h('button', {type: 'button', class: 'marche-nouveau', onclick: p.ouvrir}, h('span', {class: 'stock-photo', 'aria-hidden': 'true'}, p.photo ? h('img', {src: p.photo, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer'}) : iconePro('colis')), h('span', {}, h('strong', {}, p.titre), h('small', {}, argent(p.prix, p.devise) + (p.pub ? ' · Publicité · ' + (p.partenaire_nom || 'partenaire') : ''))))))),
    (c.data || []).length ? h('section', {}, h('h2', {class: 'marche-titre'}, 'Ils cherchent à acheter'), h('div', {class: 'liste-prive'}, c.data.map(x => h('a', {class: 'marche-achat', href: x.lien, target: '_blank', rel: 'noopener'}, h('strong', {}, x.titre), h('small', {}, [(/réponse avant le [\d/]+/.exec(x.texte || '') || [''])[0], x.source].filter(Boolean).join(' · '))))), h('p', {}, h('a', {class: 'bouton bouton-petit', href: '#outils/opportunites'}, 'Voir toutes les opportunités'))) : null,
    h('p', {}, h('a', {class: 'bouton bouton-petit', href: '#tv/actus'}, iconePro('ecran'), 'Voir le journal en vidéo'))].filter(Boolean));
}

// ---------- Fiches du marché : qui vend, quoi, où, et comment on paie ----------
const vendeurOffre = x => (/^Vendu par (.+?) sur TikTok Shop/.exec(x.description || '') || [])[1] || x.partenaire_nom || 'Partenaire';
const enMaLangue = x => { const t = x['titre_' + ((window.MakLangue && window.MakLangue.langue) || 'fr')]; if (t) { x.titre_source = x.titre; x.titre = t; } return x; };
const imageOffre = x => RAYONS.esim(x.titre, x.image) || photoVendeur(x);
const photoVendeur = x => x.image ? h('img', {src: x.image, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', onerror: ev => ev.target.replaceWith(sansPhoto(x))}) : sansPhoto(x);
const carteOffre = x => h('a', {class: 'produit produit-partenaire', href: '#offre/' + x.id}, h('div', {class: 'produit-image'}, imageOffre(x)),
  h('div', {class: 'produit-corps'}, h('h3', {}, x.titre), x.prix != null ? h('span', {class: 'prix'}, argent(x.prix, x.devise || 'EUR')) : null, h('span', {class: 'meta'}, 'Publicité · ' + vendeurOffre(x))));
const infosFiche = l => h('dl', {class: 'fiche-infos'}, l.filter(x => x && x[1]).map(([t, v]) => h('div', {}, h('dt', {}, t), h('dd', {}, v))));
const carteBoutique = ({nom, photo, logo, sous, note, chiffres, lien}) => h(lien ? 'a' : 'div', {class: 'fiche-boutique', href: lien || null}, h('span', {class: 'fiche-boutique-photo', 'aria-hidden': 'true'}, logo ? h('img', {src: 'assets/logo.svg', alt: ''}) : photo ? h('img', {src: photoProfil(photo), alt: ''}) : String(nom).trim().charAt(0).toUpperCase()),
  h('span', {class: 'fiche-boutique-texte'}, h('strong', {}, nom), h('small', {}, sous), note || null, chiffres ? h('small', {}, chiffres) : null), lien ? h('b', {}, 'Voir la boutique') : null);
async function vueOffre(id) {
  window.scrollTo(0, 0);
  coque('catalogue', h('p', {class: 'meta'}, 'Chargement…'));
  const champs = 'id, titre, titre_fr, titre_en, titre_es, description, prix, devise, image, categorie, rayon, partenaire_nom, pays, maj_le';
  const {data: x, error} = await sb.from('produits_partenaires').select(champs).eq('id', id).eq('statut', 'publie').maybeSingle();
  if (error || !x) return coque('catalogue', vide('Ce produit n’est plus en vente', 'Le marché a d’autres produits.', h('a', {class: 'bouton bouton-plein', href: '#catalogue'}, 'Voir le marché')));
  const place = RAYONS.ranger(x), leRayon = RAYONS.parCle[place.rayon]; enMaLangue(x);
  const boutique = vendeurOffre(x), tiktok = /TikTok/.test((x.description || '') + (x.partenaire_nom || '')), ou = tiktok ? 'TikTok Shop' : (x.partenaire_nom || 'le partenaire'), autres = h('div');
  const vu = (/Prix vu le ([\d/]+)/.exec(x.description || '') || [])[1] || (x.maj_le ? new Date(x.maj_le).toLocaleDateString(LOC) : null);
  const acheter = () => h('button', {type: 'button', class: 'bouton bouton-plein', onclick: () => ouvrirPartenaire(x)}, 'Acheter');
  coque('catalogue', [h('nav', {class: 'marche-fil', 'aria-label': 'Chemin'}, h('a', {href: '#catalogue'}, 'Marché'), h('span', {'aria-hidden': 'true'}, '›'), h('a', {href: lienRayon(leRayon)}, leRayon.court)), h('div', {class: 'fiche-v2'}, h('div', {class: 'galerie-v2 galerie-offre'}, imageOffre(x)),
    h('div', {class: 'fiche-corps'}, h('p', {class: 'fiche-cat'}, h('span', {}, 'Publicité'), ' · ', h('span', {}, place.sous || leRayon.nom)), h('h1', {class: 'fiche-titre'}, x.titre), x.prix != null ? h('div', {class: 'fiche-prix'}, h('strong', {}, argent(x.prix, x.devise || 'EUR'))) : null,
      carteBoutique({nom: boutique, sous: tiktok ? 'Boutique sur TikTok Shop' : 'Marque partenaire'}),
      !tiktok && x.description ? h('p', {class: 'fiche-desc'}, x.description) : null,
      infosFiche([['Livré en', (x.pays || []).join(', ')], ['Paiement et livraison', 'Par ' + ou], ['Prix vu le', vu ? vu + '. Le prix final est celui de ' + ou + '.' : null], ['Retour ou problème', 'Avec la boutique, sur ' + ou], ['Publicité', 'MAKCISS CAPITAL peut recevoir une commission sur cet achat.']]))),
    autres, h('div', {class: 'barre-achat seule'}, acheter())]);
  let r = sb.from('produits_partenaires').select(champs).eq('statut', 'publie').eq('complet', true).neq('id', x.id).limit(300); if (moi.pays) r = r.or('pays.is.null,pays.cs.{"' + moi.pays.replace(/["\\{},()]/g, '') + '"}');
  const l = (await r).data || [], pl = new Map(l.map(y => [y, RAYONS.ranger(y)])), proche = l.filter(y => pl.get(y).rayon === place.rayon).sort((a, b) => (pl.get(b).sous === place.sous) - (pl.get(a).sous === place.sous)), meme = l.filter(y => vendeurOffre(y) === boutique && pl.get(y).rayon !== place.rayon).slice(0, 6), rayon = proche.slice(0, 12); l.forEach(enMaLangue); const bloc = (t, k) => k.length ? h('section', {}, h('h2', {class: 'marche-titre'}, t), h('div', {class: 'grille-produits'}, k.map(carteOffre))) : null;
  autres.replaceChildren(...[bloc('Dans le même rayon', rayon), bloc('Dans la même boutique', meme)].filter(Boolean));
}

// ---------- Catalogue ----------
// Une seule lecture du marché, gardée une minute : passer d'un rayon à l'autre est immédiat
let marcheLu = null;
async function lireMarche(frais) {
  if (!frais && marcheLu && marcheLu.qui === moi.id && Date.now() - marcheLu.le < 6e4) return marcheLu;
  let P = sb.from('produits_partenaires').select('id,titre,titre_fr,titre_en,titre_es,description,prix,devise,image,categorie,rayon,partenaire_nom,pays').eq('statut', 'publie').eq('complet', true).order('maj_le', {ascending: false}).limit(1000);
  // Les marques qui vendent dans le pays du membre
  if (moi.pays) P = P.or('pays.is.null,pays.cs.{"' + moi.pays.replace(/["\\{},()]/g, '') + '"}');
  const [a, b, c] = await Promise.all([sb.from('produits').select('id,titre,prix,prix_barre,devise,unite,photos,categorie,rayon,pays_livraison,vendeur_id,vendeur_type,quantite_min').eq('statut', 'publie').order('cree_le', {ascending: false}).limit(1000), P,
    sb.from('produits_partenaires').select('id,titre,partenaire_nom').eq('statut', 'publie').eq('complet', false).order('maj_le', {ascending: false}).limit(6)]);
  if (a.error || b.error) return {erreur: a.error || b.error};
  const ranger = x => Object.assign(x, {place: RAYONS.ranger(x)});
  // Chaque marque passe à son tour : une seule ne remplit jamais la page
  const parMarque = new Map(); for (const x of b.data || []) { ranger(x); enMaLangue(x); const k = vendeurOffre(x); parMarque.set(k, [...(parMarque.get(k) || []), x]); }
  const offres = [], piles = [...parMarque.values()]; for (let i = 0; piles.some(p => p[i]); i++) piles.forEach(p => { if (p[i]) offres.push(p[i]); });
  const membres = (a.data || []).map(x => Object.assign(ranger(x), {membre: true, photos: x.photos || [], pays_livraison: x.pays_livraison || []}));
  return marcheLu = {qui: moi.id, le: Date.now(), membres, offres, boutiques: c.data || [], tout: [...membres.filter(p => p.photos[0]), ...offres, ...membres.filter(p => !p.photos[0])]};
}
const carteMembre = p => h('a', {class: 'produit', href: '#produit/' + p.id},
  h('div', {class: 'produit-image'}, p.photos[0] ? h('img', {src: photoPublique(p.photos[0]), alt: '', loading: 'lazy', decoding: 'async'}) : h('span', {class: 'pas-photo'}, iconePro('colis'), 'Photo à venir'), p.photos[0] && /\/ia-/.test(p.photos[0]) ? h('span', {class: 'marque-ia'}, 'Illustration IA') : null, remise(p) ? h('span', {class: 'badge-promo'}, '-' + remise(p) + ' %') : null,
    p.vendeur_id !== moi.id && peutAcheter(p) ? boutonPanierRapide(() => ajouterAuPanier(p.id)) : null),
  h('div', {class: 'produit-corps'}, h('h3', {}, p.titre), h('span', {class: 'prix'}, argent(p.prix, p.devise), h('span', {class: 'meta'}, ' / ' + p.unite)), (p.quantite_min || 1) > 1 ? h('span', {class: 'badge-gros'}, 'En gros · min. ' + p.quantite_min + ' ' + p.unite) : null, remise(p) ? h('s', {class: 'prix-barre'}, argent(p.prix_barre, p.devise)) : null,
    h('span', {class: 'meta'}, h('span', {}, RAYONS.parCle[p.place.rayon].court), p.pays_livraison.length ? ' · livre : ' + p.pays_livraison.join(', ') : '')));
const carteMarche = x => x.membre ? carteMembre(x) : carteOffre(x);
const iconeRayon = (cle, t) => { const s = h('span', {class: 'rayon-ico', 'aria-hidden': 'true'}); s.innerHTML = RAYONS.svg(cle, t || 24); return s; };
const lienRayon = (r, i) => '#catalogue/r-' + r.cle + (i == null ? '' : '--' + i);
const enLangue = t => (window.MakLangue && window.MakLangue.t(t)) || t;
const attenteMarche = () => Array.from({length: 6}, () => h('div', {class: 'produit squelette'}, h('div', {class: 'produit-image'}), h('div', {class: 'produit-corps'}, h('span'), h('span'))));
// Le choix du rayon dans un formulaire : tous les rayons, rangés par univers
function choixRayon() {
  let prevu = null; try { prevu = sessionStorage.getItem('mk-rayon'); sessionStorage.removeItem('mk-rayon'); } catch (e) {}
  return h('select', {name: 'rayon', required: true}, h('option', {value: ''}, 'Choisissez une catégorie'), RAYONS.univers.map(u => h('optgroup', {label: enLangue(u.nom)}, RAYONS.liste.filter(r => r.univers === u.cle).map(r => h('option', {value: r.nom, selected: r.cle === prevu}, r.nom)))));
}
// Le secteur large, lu par les agents qui rapprochent acheteurs et vendeurs
const secteurDe = nom => (RAYONS.parNom[nom] || RAYONS.parCle.autre).base;
// Un rayon sans produit le dit, et propose à chacun ce qu'il peut faire
function rayonVide(r, sous) {
  const E = espace(), retenir = () => { try { sessionStorage.setItem('mk-rayon', r.cle); } catch (e) {} };
  const action = E === 'acheteur' ? h('a', {class: 'bouton bouton-plein', href: '#demandes', onclick: retenir}, iconePro('loupe'), 'Demander un produit') : ['vendeur', 'fournisseur', 'usine'].includes(E) ? h('a', {class: 'bouton bouton-plein', href: '#vendre/ajouter', onclick: retenir}, iconePro('plus'), 'Vendre dans ce rayon')
    : E === 'proprietaire' ? h('a', {class: 'bouton bouton-plein', href: '#prive/connexions'}, iconePro('lien'), 'Relier une boutique') : h('a', {class: 'bouton bouton-plein', href: '#catalogue/rayons'}, 'Voir les autres rayons');
  return h('div', {class: 'rayon-vide carte'}, iconeRayon(r.cle, 34), h('strong', {}, 'Pas encore de produit ici'), h('p', {}, E === 'acheteur' ? 'Dites-nous ce que vous cherchez : nous prévenons les vendeurs.' : E === 'proprietaire' ? 'Le rayon est prêt. Reliez une boutique ou invitez un vendeur pour le remplir.' : 'Ce rayon est ouvert. Les produits arrivent dès qu’un vendeur les publie.'),
    h('div', {class: 'actions'}, action, sous ? h('a', {class: 'bouton', href: lienRayon(r)}, 'Voir tout le rayon') : null));
}
const TRIS = {defaut: ['Les plus récents', null], moins: ['Prix : du moins cher au plus cher', (a, b) => a.prix - b.prix], plus: ['Prix : du plus cher au moins cher', (a, b) => b.prix - a.prix], nom: ['Nom, de A à Z', (a, b) => a.titre.localeCompare(b.titre)]};
const combien = n => n + (n > 1 ? ' produits' : ' produit');
// Une grille avec son tri ; elle s'allonge sur demande
function grilleMarche(l) {
  let n = 60, tri = 'defaut';
  const grille = h('div', {class: 'grille-produits'}), pied = h('p', {class: 'marche-plus'}, h('button', {type: 'button', class: 'bouton', onclick: () => { n += 60; montrer(); }}, 'Voir plus de produits'));
  // Deux monnaies ne se comparent pas : le tri par prix les range l'une après l'autre
  const montrer = () => { const f = TRIS[tri][1], m = f ? [...l].sort((a, b) => /moins|plus/.test(tri) && a.devise !== b.devise ? String(a.devise).localeCompare(String(b.devise)) : f(a, b)) : l; grille.replaceChildren(...m.slice(0, n).map(carteMarche)); pied.hidden = l.length <= n; };
  const s = h('select', {'aria-label': 'Trier les produits', onchange: () => { tri = s.value; montrer(); }}, Object.entries(TRIS).map(([k, x]) => h('option', {value: k}, x[0])));
  montrer(); return [h('div', {class: 'marche-outils'}, h('span', {class: 'meta', role: 'status'}, combien(l.length)), l.length > 1 ? s : null), grille, pied];
}
const compterRayons = l => { const C = {rayons: {}, sous: {}}; l.forEach(x => { const p = x.place; C.rayons[p.rayon] = (C.rayons[p.rayon] || 0) + 1; if (p.sous) C.sous[p.rayon + '/' + p.sous] = (C.sous[p.rayon + '/' + p.sous] || 0) + 1; }); return C; };
// Toutes les catégories, même celles qui attendent leurs premiers produits
function vueRayons(C) {
  const zone = h('div', {class: 'rayons-univers'}), q = h('input', {type: 'search', id: 'chercher-rayon', placeholder: 'Chercher une catégorie', 'aria-label': 'Chercher une catégorie', oninput: () => montrer()});
  const dedans = (r, m) => RAYONS.net([r.nom, r.court, ...r.sous.map(s => s.nom)].flatMap(t => [t, enLangue(t)]).join(' ')).includes(m);
  const carte = r => h('article', {class: 'rayon-carte'}, h('a', {class: 'rayon-tete', href: lienRayon(r)}, iconeRayon(r.cle), h('span', {}, h('strong', {}, r.nom), h('small', {}, C.rayons[r.cle] ? combien(C.rayons[r.cle]) : 'Pas encore de produit'))),
    r.sous.length ? h('ul', {}, r.sous.map((s, i) => h('li', {}, h('a', {href: lienRayon(r, i)}, s.nom)))) : null);
  const montrer = () => { const m = RAYONS.net(q.value.trim()), l = RAYONS.liste.filter(r => !m || dedans(r, m));
    zone.replaceChildren(...(l.length ? RAYONS.univers.map(u => { const k = l.filter(r => r.univers === u.cle); return k.length ? h('section', {}, h('h2', {class: 'marche-titre'}, u.nom), h('div', {class: 'rayons-grille'}, k.map(carte))) : null; }).filter(Boolean) : [vide('Aucune catégorie trouvée', 'Essayez un autre mot.')])); };
  montrer(); return [h('div', {class: 'marche-tete'}, h('h1', {}, 'Catégories'), h('label', {for: 'chercher-rayon'}, icone('chercher')), q), zone];
}
async function vueCatalogue(mode) {
  if (mode === 'infos' && !['acheteur', 'livreur'].includes(espace())) return vueInfosMarche();
  const deGros = FOURNISSEURS_DE[espace()], gros = !!deGros && mode === 'gros', [, cleR, numS] = /^r-([a-z]+)(?:--(\d+))?$/.exec(mode || '') || [], R = RAYONS.parCle[cleR], S = R && numS != null ? R.sous[+numS] : null;
  const corps = h('div', {class: 'marche-corps'}, h('div', {class: 'grille-produits'}, attenteMarche()));
  const large = () => racine.querySelector('.app-corps > .contenu')?.classList.add('large-marche'), fleche = () => h('span', {'aria-hidden': 'true'}, '›'), bout = t => h('b', {'aria-current': 'page'}, t);
  const fil = h('nav', {class: 'marche-fil', 'aria-label': 'Chemin'}, h('a', {href: '#catalogue'}, 'Marché'), fleche(), R ? [h('a', {href: '#catalogue/rayons'}, 'Catégories'), fleche(), ...(S ? [h('a', {href: lienRayon(R)}, R.court), fleche(), bout(S.nom)] : [bout(R.court)])] : bout('Catégories'));
  if (mode === 'rayons') {
    coque('catalogue', [fil, corps]); large(); const M = await lireMarche(); if (!corps.isConnected) return;
    return corps.replaceChildren(...(M.erreur ? [alerte(erreurLisible(M.erreur))] : vueRayons(compterRayons(M.tout))));
  }
  const q = h('input', {type: 'search', placeholder: 'Chercher un produit', 'aria-label': 'Rechercher un produit', id: 'chercher-marche'}), debutant = h('div');
  const raccourcisMarche = h('nav', {class: 'raccourcis-marche', 'aria-label': 'Raccourcis'},
    espace() === 'acheteur' ? h('a', {href: '#demandes'}, iconePro('loupe'), 'Je cherche') : null,
    espace() === 'acheteur' || deGros ? h('a', {href: '#panier'}, iconePro('chariot'), 'Panier') : null,
    h('a', {href: '#profil/favoris'}, iconePro('coeur'), 'Favoris'));
  coque('catalogue', [R ? fil : null, h('div', {class: 'marche-tete'}, h('h1', {}, gros ? 'En gros' : 'Le marché'), h('label', {for: 'chercher-marche'}, icone('chercher')), q), corps, debutant, raccourcisMarche,
    !['acheteur', 'proprietaire'].includes(espace()) && !gros ? h('p', {class: 'meta'}, 'Vous regardez les prix du marché. Pour acheter pour vous, il faut un compte acheteur.') : null].filter(Boolean)); large();
  (async () => {
    if (moi.role === 'fondateur') return;
    const table = moi.role === 'vendeur' ? 'produits' : 'commandes', col = moi.role === 'vendeur' ? 'vendeur_id' : moi.role === 'livreur' ? 'livreur_id' : 'client_id';
    const {count} = await sb.from(table).select('id', {count: 'exact', head: true}).eq(col, moi.id);
    if (count) return;
    const cle = PARCOURS_ROLE[moi.role];
    const texte = {acheter: 'Nouveau ? Regardez comment acheter, en images, en 1 minute.', vendre: 'Nouveau ? Regardez comment vendre votre premier produit.', livrer: 'Nouveau ? Regardez comment se passe une livraison.'}[cle];
    debutant.replaceChildren(h('button', {class: 'bandeau-debutant', type: 'button', onclick: () => ouvrirGuide(cle)}, h('span', {class: 'grand-picto petit'}, icone('aide')), h('span', {}, texte), h('strong', {}, '›')));
  })();
  let tour = 0, note;
  async function charger(frais) {
    const t = ++tour, M = await lireMarche(frais), mot = q.value.trim(); if (t !== tour || !corps.isConnected) return;
    if (M.erreur) return corps.replaceChildren(alerte(erreurLisible(M.erreur)));
    const fonds = gros ? M.membres.filter(p => deGros.includes(p.vendeur_type)) : M.tout, poser = l => corps.replaceChildren(...l.filter(Boolean));
    clearTimeout(note);
    if (mot) {
      const l = RAYONS.chercher(fonds, mot), m = RAYONS.net(mot), cats = gros || m.length < 3 ? [] : RAYONS.liste.filter(r => RAYONS.net([r.nom, r.court, enLangue(r.nom)].join(' ')).includes(m)).slice(0, 4);
      if (mot.length > 2 && moi.role !== 'fondateur') note = setTimeout(() => sb.rpc('noter_recherche', {p_mot: mot, p_trouves: l.length}).then(() => {}), 2500);
      return poser([cats.length ? h('nav', {class: 'sous-rayons', 'aria-label': 'Catégories'}, cats.map(r => h('a', {href: lienRayon(r)}, r.nom))) : null, ...(l.length ? grilleMarche(l) : [vide('Nous ne l’avons pas encore', 'Dites-nous ce que vous cherchez : nos agents cherchent pour vous.', h('a', {class: 'bouton bouton-plein', href: 'je-cherche.html#' + encodeURIComponent(mot)}, iconePro('loupe'), 'Je le cherche'))])]);
    }
    if (gros) return poser(fonds.length ? grilleMarche(fonds) : [vide('Pas encore de produit en gros', 'Les produits des fournisseurs et des usines vérifiés apparaîtront ici.')]);
    const C = compterRayons(M.tout), nb = (r, s) => C.sous[r.cle + '/' + s.nom] || 0;
    if (R) {
      const dedans = M.tout.filter(x => x.place.rayon === R.cle), l = S ? dedans.filter(x => x.place.sous === S.nom) : dedans;
      const puce = (nom, href, n, ici) => h('a', {href, class: n ? null : 'sans', 'aria-current': ici ? 'page' : null}, h('span', {}, nom), n ? h('small', {}, String(n)) : null);
      const ordre = R.sous.map((s, i) => [s, i]).sort((a, b) => !!nb(R, b[0]) - !!nb(R, a[0]));
      poser([h('div', {class: 'rayon-titre'}, iconeRayon(R.cle, 28), h('h2', {}, S ? S.nom : R.nom)), R.sous.length ? h('nav', {class: 'sous-rayons', 'aria-label': 'Sous-catégories'}, puce('Tout', lienRayon(R), dedans.length, !S), ordre.map(([s, i]) => puce(s.nom, lienRayon(R, i), nb(R, s), s === S))) : null, ...(l.length ? grilleMarche(l) : [rayonVide(R, S && dedans.length)])]);
      const choisi = corps.querySelector('.sous-rayons [aria-current]'); if (choisi) choisi.parentNode.scrollLeft = choisi.offsetLeft - choisi.parentNode.offsetLeft - 60;
      if (!l.length && !S && CATEGORIES.includes(R.nom)) exemplesMarche(corps, R.nom, 12);
      return;
    }
    // L'accueil du marché : les rayons, puis les produits rangés par rayon
    const pleins = RAYONS.liste.filter(r => C.rayons[r.cle]).sort((a, b) => C.rayons[b.cle] - C.rayons[a.cle]), autres = RAYONS.liste.filter(r => !C.rayons[r.cle] && r.cle !== 'autre');
    poser([h('nav', {class: 'rayons-barre', 'aria-label': 'Catégories'}, h('a', {class: 'toutes', href: '#catalogue/rayons'}, iconeRayon('autre'), h('span', {}, 'Toutes les catégories')), [...pleins, ...autres].map(r => h('a', {href: lienRayon(r)}, iconeRayon(r.cle), h('span', {}, r.court)))),
      ...pleins.map(r => { const l = M.tout.filter(x => x.place.rayon === r.cle); return h('section', {class: 'rayon-rangee'}, h('div', {class: 'rayon-rangee-tete'}, h('h2', {class: 'marche-titre'}, r.nom), h('a', {href: lienRayon(r)}, h('span', {}, 'Tout voir'), h('small', {}, String(l.length)))), h('div', {class: 'rayon-file'}, l.slice(0, 12).map(carteMarche))); }),
      M.boutiques.length ? h('div', {class: 'boutiques-partenaires'}, h('strong', {}, iconePro('boutique'), 'Boutiques partenaires'), h('span', {class: 'meta'}, 'Publicité'), h('div', {}, M.boutiques.map(x => h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => ouvrirPartenaire(x)}, x.titre, iconePro('fleche'))))) : null]);
    if (M.tout.length < 24) exemplesMarche(corps, '', 24 - M.tout.length);
  }
  let minuterie; q.addEventListener('input', () => { clearTimeout(minuterie); minuterie = setTimeout(charger, 250); });
  charger();
  // Le marché ouvert reste à jour : nouvelle lecture toutes les cinq minutes, sans toucher à une recherche en cours
  const relire = setInterval(() => { if (!corps.isConnected) return clearInterval(relire); if (!document.hidden && !q.value.trim() && scrollY < 200) charger(true); }, 3e5);
}
// Les exemples dessinés, toujours marqués EXEMPLE : seulement là où il manque de vrais produits
async function exemplesMarche(corps, categorie, n) {
  const locaux = window.MakExemples ? window.MakExemples.choisir(0, '', 24).filter(e => !categorie || e.categorie === categorie).slice(0, n) : []; let galerie = [];
  try { const g = await (await fetch(MOTEUR_BASE + '/api/exemples?n=120' + (categorie ? '&categorie=' + encodeURIComponent(categorie) : ''))).json(), deja = new Set(locaux.map(e => e.ia).filter(Boolean)); galerie = (g.items || []).filter(x => !deja.has(x.id)).slice(0, Math.max(0, n - locaux.length)); } catch (e) {}
  if (!corps.isConnected || corps.querySelector('.marche-exemples') || !(locaux.length + galerie.length)) return;
  const dessin = (e, plus) => { const i = h('div', {class: 'produit-image image-exemple'}, h('span', {class: 'ruban-exemple'}, 'EXEMPLE'), plus || null); i.insertAdjacentHTML('afterbegin', window.MakExemples ? window.MakExemples.dessin(e) : ''); return i; };
  const carte = (e, id, image, meta) => h('button', {class: 'produit produit-exemple', type: 'button', 'aria-label': 'Exemple : ' + e.titre, onclick: () => { location.hash = 'exemple/' + id; }}, image, h('div', {class: 'produit-corps'}, h('h3', {}, e.titre), h('span', {class: 'prix'}, argent(e.prix, e.devise), h('span', {class: 'meta'}, ' / ' + e.unite)), h('span', {class: 'meta'}, meta)));
  corps.append(h('section', {class: 'marche-exemples'}, h('h2', {class: 'marche-titre'}, 'Exemples'), h('p', {class: 'meta'}, 'Ils ne sont pas en vente. Touchez-en un pour apprendre à acheter.'), h('div', {class: 'grille-produits'},
    galerie.map(x => { const e = depuisGalerie(x); return carte(e, x.id, dessin(e, boutonPanierRapide(() => ajouterPanierDemo(e))), x.ville + ', ' + x.pays); }),
    locaux.map(e => carte(e, e.id, dessin(e, espace() === 'acheteur' ? boutonPanierRapide(() => ajouterPanierDemo(e)) : null), 'Livre : ' + e.pays.join(', '))))));
}
const SANS_COMPTE = ['Simbye']; // Partenaires dont les règles permettent d'acheter en invité (lu dans leurs conditions le 25/12/2026)
async function partirChez(x) {
  const fen = window.open('', '_blank'); let {data: r, error} = await sb.rpc('achat_partenaire_commencer', {p_id: x.id});
  // Si la mémoire des achats ne répond pas, l'achat reste possible
  if (error) { const s = await sb.rpc('ouvrir_produit_partenaire', {p_id: x.id}); r = s.data ? {lien: s.data} : null; error = s.error; }
  if (error || !r?.lien) { if (fen) fen.close(); toast(error ? erreurLisible(error) : 'Produit indisponible'); return null; }
  if (fen) { fen.opener = null; fen.location.href = r.lien; } else location.href = r.lien;
  return r;
}
function ouvrirPartenaire(x) {
  const ou = x.partenaire_nom || 'le partenaire', libre = SANS_COMPTE.includes(ou), esim = /esim/i.test(x.titre);
  const go = h('button', {type: 'button', class: 'bouton bouton-plein', onclick: async () => {
    go.disabled = true; const r = await partirChez(x); go.disabled = false; if (!r) return; f.close();
    if (r.id) garderRecu({id: r.id, titre: x.titre, partenaire_nom: ou, image: x.image, prix: x.prix, devise: x.devise}, true);
  }}, 'Payer chez ' + ou);
  const f = feuille('Acheter', h('div', {class: 'achat-ligne'}, imageOffre(x), h('div', {}, h('strong', {}, x.titre), h('span', {class: 'prix'}, argent(x.prix, x.devise)))),
    h('ol', {class: 'achat-pas'}, h('li', {}, h('strong', {}, 'Vous payez chez ' + ou), h('span', {}, libre ? 'Pas besoin de créer un compte là-bas. Votre email suffit.' : 'La page du vendeur s’ouvre. Le prix final est affiché là-bas.')),
      h('li', {}, h('strong', {}, 'Vous revenez ici'), h('span', {}, 'Votre reçu reste dans vos achats MAKCISS.')),
      h('li', {}, h('strong', {}, esim ? 'Vous installez votre eSIM' : 'Vous suivez votre achat'), h('span', {}, esim ? 'Elle arrive par email en quelques minutes.' : 'Le vendeur envoie le produit et vous aide.'))),
    go, h('p', {class: 'aide'}, 'Publicité. ' + ou + ' est le vendeur et reçoit votre paiement. MAKCISS peut gagner une commission.'));
}
let voirRecu = false;
// Le reçu : l'acheteur recopie seulement son numéro de commande. Tout reste privé.
function garderRecu(a, retour) {
  const msg = h('div'), esim = /esim/i.test(a.titre), num = h('input', {name: 'numero', required: true, maxlength: 40, autocomplete: 'off', placeholder: 'Exemple : 12345', value: a.numero || ''}), code = h('input', {name: 'code', maxlength: 260, autocomplete: 'off', autocapitalize: 'off', spellcheck: false, placeholder: 'LPA:1$…', value: a.code_esim || ''});
  const f = feuille(retour ? 'Votre achat est fait ?' : 'Mon reçu', h('p', {}, h('strong', {}, a.titre)), msg, h('form', {class: 'form', onsubmit: async ev => {
    ev.preventDefault(); const b = ev.target.querySelector('[type=submit]'); b.disabled = true;
    const {error} = await sb.rpc('achat_partenaire_garder', {p_id: a.id, p_numero: num.value, p_code: code.value || null}); b.disabled = false;
    if (error) return msg.replaceChildren(alerte(erreurLisible(error))); f.close(); toast('Reçu gardé dans vos achats'); voirRecu = true; if (location.hash === '#commandes') vueCommandes(); else location.hash = 'commandes';
  }}, h('label', {}, 'Numéro de commande', num, h('span', {class: 'aide'}, 'Il est dans l’email de ' + a.partenaire_nom + '.')),
    esim ? h('label', {}, 'Code de votre eSIM (facultatif)', code, h('span', {class: 'aide'}, 'Il commence par LPA:1$. Il permet d’installer l’eSIM depuis MAKCISS. Ne le montrez à personne.')) : null,
    h('button', {type: 'submit', class: 'bouton bouton-plein'}, 'Garder mon reçu')),
    h('button', {type: 'button', class: 'bouton', onclick: () => f.close()}, retour ? 'Plus tard' : 'Fermer'));
}
const lienEsim = code => 'https://esimsetup.' + (estIOS() ? 'apple' : 'android') + '.com/esim_qrcode_provisioning?carddata=' + encodeURIComponent(code);
function blocAchatsPartenaires() {
  const z = h('div', {class: 'pile'});
  const lire = async () => {
    const {data, error} = await sb.from('achats_partenaires').select('*').order('ouvert_le', {ascending: false}).limit(100);
    if (error || !data || !data.length) return z.replaceChildren();
    const mobile = estIOS() || /Android/.test(navigator.userAgent);
    z.replaceChildren(h('h2', {class: 'titre-section-prive'}, 'Achats chez nos partenaires'), ...data.map(a => { const fini = a.statut === 'achete', esim = /esim/i.test(a.titre);
      return h('article', {class: 'carte recu-partenaire'}, h('div', {class: 'achat-ligne'}, imageOffre(a), h('div', {}, h('strong', {}, a.titre), h('span', {class: 'meta'}, 'Vendu par ' + a.partenaire_nom + ' · ' + quandCourt(a.achete_le || a.ouvert_le)), a.prix ? h('span', {class: 'meta'}, 'Prix affiché : ' + argent(a.prix, a.devise)) : null), h('span', {class: 'pastille-resume' + (fini ? ' avis-sure' : '')}, fini ? 'Acheté' : 'À confirmer')),
        fini ? h('p', {}, 'Numéro de commande : ', h('strong', {'data-langue-fixe': ''}, a.numero)) : h('p', {}, 'Avez-vous terminé cet achat ?'),
        fini && esim && a.code_esim && !mobile ? h('p', {class: 'aide'}, 'Ouvrez MAKCISS sur votre téléphone pour installer l’eSIM.') : null,
        h('div', {class: 'actions'}, fini && esim && a.code_esim && mobile ? h('a', {class: 'bouton bouton-petit bouton-plein', href: lienEsim(a.code_esim), rel: 'noopener noreferrer'}, 'Installer mon eSIM') : null,
          h('button', {type: 'button', class: 'bouton bouton-petit' + (fini ? '' : ' bouton-plein'), onclick: () => garderRecu(a)}, fini ? 'Modifier le reçu' : 'Oui, garder mon reçu'),
          h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async () => { if (fini && !confirm('Effacer ce reçu ? Votre achat chez ' + a.partenaire_nom + ' ne change pas.')) return; const {error: e} = await sb.from('achats_partenaires').delete().eq('id', a.id); if (e) return toast(erreurLisible(e)); lire(); }}, fini ? 'Effacer' : 'Non, je n’ai pas acheté'))); }));
    if (voirRecu) { voirRecu = false; setTimeout(() => z.scrollIntoView({block: 'center'}), 400); }
  };
  lire(); return z;
}
// Produit d'un partenaire sans photo autorisée : une carte propre, jamais une image inventée
const sansPhoto = x => h('div', {class: 'sans-photo'}, iconePro('boutique'), h('strong', {}, x.partenaire_nom || 'Partenaire'), h('span', {}, 'Voir les photos chez ' + (x.partenaire_nom || 'le partenaire')));
const photoPublique = chemin => sb.storage.from('produits').getPublicUrl(chemin).data.publicUrl;

// ---------- Commentaires : sous un produit ou une vidéo ----------
function blocCommentaires(cible, table = 'commentaires') {
  const liste = h('div', {class: 'pile commentaires-liste'}), msg = h('div');
  const champ = h('textarea', {rows: 2, maxlength: 500, placeholder: 'Écrire un commentaire…', 'aria-label': 'Votre commentaire'});
  async function charger() {
    const {data, error} = await sb.from(table).select('*').eq(cible.produit_id ? 'produit_id' : 'video_id', cible.produit_id || cible.video_id).order('cree_le', {ascending: false}).limit(50);
    if (error) return liste.replaceChildren(alerte(error.message));
    liste.replaceChildren(...((data || []).length ? data.map(c => h('div', {class: 'commentaire'},
      h('span', {class: 'commentaire-avatar', 'aria-hidden': 'true'}, (c.auteur_affiche || 'M').slice(0, 1).toUpperCase()),
      h('div', {}, h('strong', {}, c.auteur_affiche || 'Membre'), h('span', {class: 'meta'}, ' · ' + date(c.cree_le)), h('p', {}, texteRiche(c.texte)),
        c.auteur_id === moi.id || moi.role === 'fondateur' ? h('button', {class: 'lien-discret', type: 'button', onclick: async () => { await sb.from(table).delete().eq('id', c.id); charger(); }}, '🗑️ Effacer') : null)))
      : [h('p', {class: 'meta'}, '💬 Pas encore de commentaire. Soyez le premier.')]));
  }
  charger();
  return h('div', {class: 'carte pile bloc-commentaires'}, h('h2', {class: 'titre-section-prive'}, '💬 Commentaires'),
    h('form', {class: 'form', onsubmit: async ev => {
      ev.preventDefault(); if (!champ.value.trim()) return;
      const {error} = await sb.from(table).insert({auteur_id: moi.id, texte: champ.value.trim(), ...cible});
      if (error) return msg.replaceChildren(alerte(erreurLisible(error)));
      champ.value = ''; msg.replaceChildren(); charger();
    }}, champ, cible.video_id ? aideMention(champ) : null, msg, h('button', {class: 'bouton bouton-petit bouton-indigo', type: 'submit'}, '📨 Publier')), liste);
}
// On regarde librement ; toute opération demande la pièce d'identité (la base applique la même règle)
const identiteOk = () => { if (moi.role === 'fondateur' || moi.statut === 'actif') return true; toast(espace() === 'acheteur' ? 'Donnez d’abord votre date de naissance' : 'Montrez d’abord votre pièce d’identité'); location.hash = 'verification'; return false; };
async function ajouterAuPanier(produitId, quantite = 1) {
  if (!identiteOk()) return;
  const {data: pr} = await sb.from('produits').select('quantite_min').eq('id', produitId).maybeSingle();
  quantite = Math.max(quantite, (pr && pr.quantite_min) || 1);
  const {data: deja} = await sb.from('panier').select('quantite').eq('profil_id', moi.id).eq('produit_id', produitId).maybeSingle();
  const {error} = deja ? await sb.from('panier').update({quantite: deja.quantite + quantite}).eq('profil_id', moi.id).eq('produit_id', produitId)
    : await sb.from('panier').insert({profil_id: moi.id, produit_id: produitId, quantite});
  if (!error) compterPanier();
  return error;
}


// ---------- Mon panier : plusieurs produits commandés en une fois ----------
function etapesAchat(actuelle) {
  const E = [['🛒', 'Panier'], ['📍', 'Adresse'], ['✅', 'Commande'], ['💸', 'Paiement au vendeur'], ['🚚', 'Livraison suivie']];
  return h('ol', {class: 'etapes-icones', 'aria-label': 'Les étapes'}, E.map(([i, t], k) => h('li', {class: k === actuelle ? 'actuelle' : k < actuelle ? 'faite' : ''}, h('span', {class: 'etape-ico', 'aria-hidden': 'true'}, i), h('span', {}, t))));
}
async function vuePanier() {
  const zone = h('div', {class: 'pile'}), msg = h('div');
  coque('catalogue', [h('div', {class: 'titre-vue'}, h('h1', {}, '🛒 Mon panier'), h('a', {class: 'bouton bouton-petit bouton-indigo', href: '#catalogue'}, '← Continuer mes achats')), etapesAchat(0), msg, zone]);
  const {data, error} = await sb.from('panier').select('quantite, produit:produits(id, titre, prix, devise, unite, photos, vendeur_id, statut, vendeur_affiche, quantite_min)').eq('profil_id', moi.id).order('ajoute_le', {ascending: false});
  if (error) return zone.replaceChildren(alerte(erreurLisible(error)));
  const lignes = (data || []).filter(x => x.produit);
  const demo = lirePanierDemo();
  if (!lignes.length && demo.length) return zone.replaceChildren(blocPanierDemo(demo));
  if (!lignes.length) return zone.replaceChildren(vide('🛒 Votre panier est vide', 'Sur la page d’un produit, touchez « 🛒 Panier » pour l’ajouter ici, puis commandez tout en une fois.', h('a', {class: 'bouton bouton-plein', href: '#catalogue'}, 'Voir le catalogue')));
  const totaux = h('p', {class: 'panier-total'});
  const calculer = () => {
    const t = {}; lignes.filter(l => l.produit.statut === 'publie').forEach(l => { t[l.produit.devise] = (t[l.produit.devise] || 0) + l.quantite * Number(l.produit.prix); });
    totaux.replaceChildren('Total : ', h('strong', {}, Object.entries(t).map(([d, v]) => argent(v, d)).join(' + ') || '—'));
  };
  const carte = l => {
    const p = l.produit, qte = h('strong', {class: 'panier-qte'}, String(l.quantite));
    const changer = async d => {
      const n = l.quantite + d; if (n < Math.max(1, p.quantite_min || 1)) return msg.replaceChildren(alerte('Commande minimale : ' + (p.quantite_min || 1) + ' ' + p.unite + ' pour ce produit.', 'info'));
      const {error} = await sb.from('panier').update({quantite: n}).eq('profil_id', moi.id).eq('produit_id', p.id);
      if (error) return msg.replaceChildren(alerte(erreurLisible(error)));
      l.quantite = n; qte.textContent = n; calculer();
    };
    return h('article', {class: 'carte ligne-panier' + (p.statut !== 'publie' ? ' indisponible' : '')},
      h('a', {href: '#produit/' + p.id, class: 'panier-photo'}, p.photos && p.photos[0] ? h('img', {src: photoPublique(p.photos[0]), alt: '', loading: 'lazy'}) : '📦'),
      h('div', {class: 'panier-infos'}, h('a', {href: '#produit/' + p.id}, h('strong', {}, p.titre)),
        h('span', {class: 'meta'}, '✓ ' + (p.vendeur_affiche || 'Vendeur vérifié')),
        p.statut !== 'publie' ? h('span', {class: 'etat etat-construction'}, 'Plus en vente') : h('span', {class: 'prix'}, argent(p.prix, p.devise), h('span', {class: 'meta'}, ' / ' + p.unite)),
        h('div', {class: 'panier-qte-ligne'},
          h('button', {class: 'bouton-rond', type: 'button', 'aria-label': 'Un de moins', onclick: () => changer(-1)}, '−'), qte,
          h('button', {class: 'bouton-rond', type: 'button', 'aria-label': 'Un de plus', onclick: () => changer(1)}, '+'),
          h('button', {class: 'lien-discret', type: 'button', onclick: async () => { await sb.from('panier').delete().eq('profil_id', moi.id).eq('produit_id', p.id); compterPanier(); vuePanier(); }}, '🗑️ Retirer'))));
  };
  calculer();
  const form = h('form', {class: 'form carte', onsubmit: async ev => {
    ev.preventDefault();
    const f = new FormData(form), adr = lireAdresse(f), bouton = form.querySelector('button[type=submit]');
    bouton.disabled = true; bouton.textContent = '⏳ Envoi des commandes…';
    const faites = [], ratees = [];
    for (const l of lignes.filter(x => x.produit.statut === 'publie')) {
      const p = l.produit;
      const {data: c, error} = await sb.from('commandes').insert({produit_id: p.id, quantite: l.quantite, adresse_livraison: adr.texte, telephone_livraison: adr.telephone, gps_lat: adr.lat, gps_lng: adr.lng,
        note: f.get('note'), client_id: moi.id, vendeur_id: p.vendeur_id, prix_unitaire: p.prix, devise: p.devise}).select('numero').single();
      if (error) ratees.push(p.titre + ' : ' + erreurLisible(error));
      else { venteCreateur(p.id, c.numero); faites.push(c.numero + ' · ' + p.titre); await sb.from('panier').delete().eq('profil_id', moi.id).eq('produit_id', p.id); }
    }
    compterPanier();
    bouton.disabled = false; bouton.textContent = '✅ Commander tout';
    if (faites.length) zone.replaceChildren(etapesAchat(3), alerte(h('div', {}, h('strong', {}, '✅ ' + faites.length + ' commande(s) envoyée(s) :'), h('ul', {}, faites.map(x => h('li', {}, x))),
      h('p', {}, '💸 Payez maintenant chaque vendeur : la commande passe quand il a reçu l’argent.'), h('a', {class: 'bouton bouton-plein', href: '#portefeuille'}, '💳 Payer maintenant')), 'ok'),
      ratees.length ? alerte('Non envoyé : ' + ratees.join(' · ')) : null);
    else msg.replaceChildren(alerte(ratees.join(' · ') || 'Aucune commande envoyée.'));
  }},
    h('h2', {style: 'font-size:1.2rem'}, '📍 Où livrer ?'), blocAdresse(),
    h('label', {}, '✍️ Note pour les vendeurs', h('input', {name: 'note'})),
    h('p', {class: 'aide'}, '🔒 Vous payez chaque vendeur directement, après la commande. Rien ne part sans paiement. MAKCISS ne touche jamais votre argent.'),
    totaux, h('button', {class: 'bouton bouton-plein', type: 'submit'}, '✅ Commander tout'));
  zone.replaceChildren(...lignes.map(carte), form, demo.length ? blocPanierDemo(demo) : null);
}
// Les produits EXEMPLE mis au panier : on voit comment marche une commande groupée, sans rien commander pour de vrai.
function blocPanierDemo(demo) {
  const zone = h('div', {class: 'pile'});
  const t = {}; demo.forEach(x => { t[x.devise] = (t[x.devise] || 0) + x.quantite * x.prix; });
  const dessiner = () => zone.replaceChildren(
    h('div', {class: 'ligne'}, h('h2', {class: 'titre-section-prive'}, 'Produits d’exemple'), h('span', {class: 'ruban-exemple statique'}, 'DÉMONSTRATION')),
    h('p', {class: 'meta'}, 'Ces produits servent à montrer comment marche le panier. Rien n’est commandé, aucun argent ne bouge.'),
    ...demo.map(x => h('article', {class: 'carte ligne-panier-demo'}, h('div', {}, h('strong', {}, x.titre), h('p', {class: 'meta'}, x.quantite + ' × ' + argent(x.prix, x.devise) + ' / ' + x.unite)),
      h('button', {class: 'lien-discret', type: 'button', onclick: () => { ecrirePanierDemo(lirePanierDemo().filter(y => y.id !== x.id)); compterPanier(); vuePanier(); }}, ...texteAvecIcones('🗑️ Retirer')))),
    h('p', {class: 'panier-total'}, 'Total : ', h('strong', {}, Object.entries(t).map(([d, v]) => argent(v, d)).join(' + '))),
    h('div', {class: 'actions'},
      h('button', {class: 'bouton bouton-plein', type: 'button', onclick: () => {
        ecrirePanierDemo([]); compterPanier();
        zone.replaceChildren(etapesAchat(3), alerte('Démonstration réussie : ' + demo.length + ' commande(s) seraient parties, une par vendeur. Chaque vendeur vous dirait comment le payer, puis le livreur vous apporterait le colis. Sur le vrai marché, c’est exactement comme ça.', 'ok'),
          h('a', {class: 'bouton bouton-indigo', href: '#catalogue'}, ...texteAvecIcones('🛍️ Retour au marché')));
      }}, ...texteAvecIcones('✅ Essayer la commande groupée')),
      h('button', {class: 'bouton bouton-ligne', type: 'button', onclick: () => { ecrirePanierDemo([]); compterPanier(); vuePanier(); }}, 'Vider')));
  dessiner();
  return zone;
}

// Livraison claire : où, combien, quand
const MODES_LIVRAISON = {domicile: ['camion', 'Livré chez vous'], relais: ['colis', 'À retirer au point relais ou à la poste'], retrait: ['boutique', 'À retirer chez le vendeur']};
function blocLivraison(id) {
  const z = h('div', {class: 'livraison-claire', hidden: true});
  sb.rpc('livraison_produit', {p_id: id}).then(({data: d}) => { if (!d) return; const M = MODES_LIVRAISON[d.mode] || MODES_LIVRAISON.domicile;
    const jour = n => { const t = new Date(); while (n > 0) { t.setDate(t.getDate() + 1); if (t.getDay() % 6) n--; } return t.toLocaleDateString(LOC, {day: 'numeric', month: 'long'}); };
    z.hidden = false; z.replaceChildren(...[h('p', {}, iconePro(M[0]), h('span', {}, M[1])), h('p', {}, iconePro('billet'), h('span', {}, Number(d.prix) > 0 ? 'Livraison : ' + argent(d.prix, d.devise) + ' en plus' : 'Livraison comprise dans le prix')), d.max ? h('p', {}, iconePro('actualiser'), h('span', {}, (d.min && d.min !== d.max ? d.min + ' à ' + d.max : String(d.max)) + ' jours après l’envoi. Payé aujourd’hui : entre le ' + jour((d.min || d.max) + 1) + ' et le ' + jour(d.max + 2) + ' (estimation)')) : null].filter(Boolean)); });
  return z;
}
async function vueProduit(id) {
  const {data: p, error} = await sb.from('produits').select('*').eq('id', id).single();
  if (error || !p) return coque('catalogue', vide('Produit introuvable', 'Ce produit n’est plus en vente.', h('a', {class: 'bouton bouton-plein', href: '#catalogue'}, 'Voir le marché')));
  const zone = h('div');
  const form = h('form', {class: 'form carte', onsubmit: async ev => {
    ev.preventDefault(); const f = new FormData(form); const adr = lireAdresse(f);
    const {data, error} = await sb.from('commandes').insert({produit_id: p.id, quantite: +f.get('quantite'), adresse_livraison: adr.texte, telephone_livraison: adr.telephone, gps_lat: adr.lat, gps_lng: adr.lng, note: f.get('note'),
      client_id: moi.id, vendeur_id: p.vendeur_id, prix_unitaire: p.prix, devise: p.devise}).select('numero, statut').single();
    zone.replaceChildren(error ? alerte(erreurLisible(error)) : alerte(h('div', {}, h('strong', {}, 'Commande ' + data.numero + ' enregistrée, à payer.'), h('p', {}, 'Elle passe quand le vendeur a reçu l’argent. Sans paiement, elle est annulée après 3 jours.'),
      h('a', {class: 'bouton bouton-plein', href: '#portefeuille'}, iconePro('carte'), 'Payer maintenant')), 'ok'));
    if (!error) { venteCreateur(p.id, data.numero); form.reset(); }
  }},
    etapesAchat(1),
    h('h2', {style: 'font-size:1.3rem'}, '📍 Commander'),
    h('label', {}, 'Quantité (' + p.unite + ')', h('input', {name: 'quantite', type: 'number', min: p.quantite_min || 1, value: p.quantite_min || 1, required: true})),
    (p.quantite_min || 1) > 1 ? h('p', {class: 'meta'}, 'Vente en gros : commande minimale ' + p.quantite_min + ' ' + p.unite + '.') : null,
    blocAdresse(),
    h('label', {}, 'Note pour le vendeur', h('input', {name: 'note'})),
    h('p', {class: 'aide'}, '1. Vous commandez. 2. Vous payez le vendeur directement. 3. Il confirme avoir reçu l’argent et envoie le colis. Rien ne part sans paiement. MAKCISS CAPITAL ne détient jamais votre argent.'),
    h('button', {class: 'bouton bouton-plein', type: 'submit'}, 'Envoyer la commande'));
  const proprietaire = p.vendeur_id === moi.id, zoneSignal = h('div'), moyensAcceptes = h('div');
  if (!proprietaire) sb.rpc('produit_vue', {p_id: p.id}).then(() => {}); // sans « then », l'appel ne part jamais
  const lienPublic = location.origin + '/produit.html?id=' + p.id;
  const coeur = h('button', {class: 'bouton bouton-petit bouton-favori', type: 'button', 'aria-pressed': 'false'}, '♡ Favori');
  sb.from('favoris').select('produit_id').eq('produit_id', p.id).eq('profil_id', moi.id).then(({data}) => { if (data && data.length) { coeur.setAttribute('aria-pressed', 'true'); coeur.textContent = '♥ Dans mes favoris'; } });
  coeur.addEventListener('click', async () => {
    const deja = coeur.getAttribute('aria-pressed') === 'true';
    const {error} = deja ? await sb.from('favoris').delete().eq('produit_id', p.id).eq('profil_id', moi.id) : await sb.from('favoris').insert({profil_id: moi.id, produit_id: p.id});
    if (!error) { coeur.setAttribute('aria-pressed', deja ? 'false' : 'true'); coeur.textContent = deja ? '♡ Favori' : '♥ Dans mes favoris'; }
  });
  const nbJaime = h('span', {}, '0');
  const jaime = h('button', {class: 'bouton bouton-petit bouton-jaime', type: 'button', 'aria-pressed': 'false', 'aria-label': 'J’aime'}, '❤️ ', nbJaime);
  Promise.all([sb.rpc('compteurs_produits', {p_ids: [p.id]}), sb.from('produits_jaime').select('produit_id').eq('produit_id', p.id).eq('profil_id', moi.id)]).then(([{data: c}, {data: m}]) => {
    if (c && c[0]) nbJaime.textContent = c[0].jaime; if (m && m.length) jaime.setAttribute('aria-pressed', 'true');
  });
  jaime.addEventListener('click', async () => {
    const deja = jaime.getAttribute('aria-pressed') === 'true';
    const {error} = deja ? await sb.from('produits_jaime').delete().eq('produit_id', p.id).eq('profil_id', moi.id) : await sb.from('produits_jaime').insert({profil_id: moi.id, produit_id: p.id});
    if (!error) { jaime.setAttribute('aria-pressed', deja ? 'false' : 'true'); nbJaime.textContent = Math.max(0, +nbJaime.textContent + (deja ? -1 : 1)); }
  });
  const auPanier = h('button', {class: 'bouton bouton-ligne', type: 'button', 'aria-label': 'Ajouter au panier', onclick: async ev => {
    const error = await ajouterAuPanier(p.id);
    if (error) return zone.replaceChildren(alerte(erreurLisible(error)));
    ev.target.textContent = '🛒 ✓'; zone.replaceChildren(alerte(h('span', {}, '🛒 Ajouté au panier. ', h('a', {href: '#panier'}, 'Voir mon panier')), 'ok'));
  }}, '🛒 +');
  const partager = h('div', {class: 'actions'}, proprietaire ? null : coeur,
    h('a', {class: 'bouton bouton-petit bouton-whatsapp', href: 'https://wa.me/?text=' + encodeURIComponent(p.titre + ' — ' + argent(p.prix, p.devise) + ' sur MAKCISS CAPITAL ' + lienPublic), target: '_blank', rel: 'noopener'}, 'Partager sur WhatsApp'),
    h('button', {class: 'bouton bouton-petit', type: 'button', onclick: async e => { try { if (navigator.share) await navigator.share({title: p.titre, url: lienPublic}); else { await navigator.clipboard.writeText(lienPublic); e.target.textContent = 'Lien copié'; } } catch (x) {} }}, 'Copier le lien'));
  sb.rpc('moyens_vendeur', {p_vendeur: p.vendeur_id}).then(({data}) => data && data.length && moyensAcceptes.replaceChildren(h('p', {class: 'meta', style: 'margin-top:.6rem'}, 'Paiement accepté : ' + data.join(', '))));
  // Galerie à faire glisser, avec points et compteur
  const photos = p.photos.length ? p.photos : [null];
  const piste = h('div', {class: 'galerie-piste'}, photos.map(c => c ? (/\/ia-/.test(c) ? h('div', {class: 'photo-ia'}, h('img', {src: photoPublique(c), alt: p.titre, loading: 'lazy', decoding: 'async'}), h('span', {class: 'marque-ia'}, 'Illustration IA')) : h('img', {src: photoPublique(c), alt: p.titre, loading: 'lazy', decoding: 'async'})) : h('div', {class: 'galerie-vide'}, icone('catalogue'), 'Pas de photo')));
  const points = h('div', {class: 'galerie-points'}, photos.length > 1 ? photos.map((_, i) => h('span', {class: i ? '' : 'actif'})) : null);
  piste.addEventListener('scroll', () => { const i = Math.round(piste.scrollLeft / piste.clientWidth); [...points.children].forEach((x, k) => x.classList.toggle('actif', k === i)); }, {passive: true});
  const ecrire = async () => {
    if (!identiteOk()) return;
    const {data, error} = await sb.rpc('ouvrir_conversation', {p_produit: p.id});
    if (error) return zone.replaceChildren(alerte(error.message));
    location.hash = 'conversation/' + data;
  };
  const tiroir = h('details', {class: 'tiroir-commande', id: 'commander'}, h('summary', {}, 'Commander ce produit'), form);
  const commander = () => { if (!identiteOk()) return; tiroir.open = true; tiroir.scrollIntoView({behavior: 'smooth', block: 'start'}); };
  const r = remise(p), noteV = p.vendeur_nb_avis ? etoiles(p.vendeur_note, p.vendeur_nb_avis) : null;
  const zoneBoutique = h('div', {}, carteBoutique({nom: p.vendeur_affiche || 'Vendeur vérifié', sous: ['Vendeur vérifié', p.vendeur_pays].filter(Boolean).join(' · '), note: noteV, lien: '#vendeur/' + p.vendeur_id}));
  // Seulement ce que la boutique montre déjà à tout le monde
  sb.rpc('boutique_vendeur', {p_vendeur: p.vendeur_id}).then(({data: b}) => { if (b) zoneBoutique.replaceChildren(carteBoutique({nom: b.nom, photo: b.photo, logo: b.logo, note: noteV, lien: '#vendeur/' + b.id, sous: [METIER_PUBLIC(b.type) + ' vérifié', [b.ville, b.pays].filter(Boolean).join(', ')].filter(Boolean).join(' · '),
    chiffres: [b.produits.length + (b.produits.length > 1 ? ' produits' : ' produit'), b.ventes ? b.ventes + (b.ventes > 1 ? ' ventes livrées' : ' vente livrée') : null, 'depuis ' + new Date(b.depuis).toLocaleDateString(LOC, {month: 'long', year: 'numeric'})].filter(Boolean).join(' · ')})); });
  coque('catalogue', [
    h('div', {class: 'fiche-v2'},
      h('div', {class: 'galerie-v2'}, piste, points,

        h('div', {class: 'galerie-actions'}, proprietaire ? null : jaime, proprietaire ? null : coeur, partager.lastChild),
        r ? h('span', {class: 'galerie-promo'}, '-' + r + ' %') : null),
      h('div', {class: 'fiche-corps'},
        h('p', {class: 'fiche-cat'}, p.categorie),
        h('h1', {class: 'fiche-titre'}, p.titre),
        h('div', {class: 'fiche-prix'}, h('strong', {}, argent(p.prix, p.devise)), h('span', {}, ' / ' + p.unite), r ? h('s', {}, argent(p.prix_barre, p.devise)) : null),
        r && p.promo_fin ? h('p', {class: 'fiche-promo-fin'}, 'Promotion jusqu’au ' + new Date(p.promo_fin).toLocaleDateString(LOC)) : null,
        zoneBoutique,
        infosFiche([['Disponible', p.stock_disponible == null ? 'Oui' : p.stock_disponible > 0 ? p.stock_disponible + ' en stock' : 'Rupture de stock'], (p.quantite_min || 1) > 1 ? ['Commande minimale', p.quantite_min + ' ' + p.unite] : null, ['Livré en', p.pays_livraison.join(', ')], ['Paiement', 'Directement au vendeur'], p.cree_le ? ['En vente depuis', new Date(p.cree_le).toLocaleDateString(LOC)] : null]),
        p.description ? h('div', {class: 'ligne-lire'}, h('p', {class: 'fiche-description'}, p.description), boutonLire(p.titre + '. ' + p.description)) : null,
        blocLivraison(p.id),
        moyensAcceptes,
        h('a', {class: 'bouton bouton-petit bouton-whatsapp', href: partager.querySelector('a.bouton-whatsapp').href, target: '_blank', rel: 'noopener'}, 'Partager sur WhatsApp'),
        zone,
        proprietaire ? alerte('C’est votre produit.', 'info') : moi.role !== 'fondateur' && moi.statut !== 'actif' ? h('a', {class: 'carte raccourci', href: '#verification'}, iconePro('bouclier'), h('span', {}, h('strong', {}, espace() === 'acheteur' ? 'Pour commander, donnez votre date de naissance' : 'Pour commander, montrez votre pièce d’identité'), h('span', {class: 'meta'}, 'Une seule fois. Vous pouvez regarder librement.'))) : peutAcheter(p) ? tiroir : h('p', {class: 'meta'}, 'Votre compte ne sert pas à acheter ce produit. Pour acheter pour vous, créez un compte acheteur avec un autre email.'),
        blocAvisProduit(p.id),
        blocCommentaires({produit_id: p.id}),
        proprietaire ? null : h('div', {class: 'fiche-signaler'}, boutonSignaler({cible_produit: p.id}, zoneSignal), zoneSignal))),
    proprietaire ? null : h('div', {class: 'barre-achat'},
      h('button', {class: 'bouton bouton-ligne', type: 'button', 'aria-label': 'Écrire au vendeur', onclick: ecrire}, '💬'), auPanier,
      h('button', {class: 'bouton bouton-plein', type: 'button', onclick: commander}, 'Commander · ' + argent(p.prix, p.devise)))]);
  if (location.hash.endsWith('/acheter')) { history.replaceState(null, '', '#produit/' + p.id); if (!proprietaire && tiroir.isConnected) commander(); }
}


// ---------- Mon portefeuille ----------
// Il fait le travail : le client PAIE (il voit les moyens du vendeur, paie, déclare avec la référence et une photo),
// le vendeur CONFIRME la réception ou la CONTESTE, les soldes se calculent sur les paiements confirmés,
// chaque opération a son reçu. Tout passe par le registre inaltérable. MAKCISS ne touche jamais l'argent.
async function vuePortefeuille() {
  const zone = h('div', {class: 'pile'}), msg = h('div');
  coque('portefeuille', [h('div', {class: 'titre-vue'}, h('h1', {}, moi.role === 'fondateur' ? '💶 Argent de la plateforme' : '💶 Mon argent')), msg, zone]);
  zone.replaceChildren(h('p', {class: 'meta'}, 'Chargement…'));
  const [{data: cmds, error: e1}, {data: facts}, {data: pays, error: e2}] = await Promise.all([
    sb.from('commandes').select('id, numero, client_id, vendeur_id, livreur_id, quantite, prix_unitaire, devise, statut, cree_le, modifie_le, produit:produits(titre, unite), client:contacts_profils!commandes_client_id_fkey(nom), vendeur:contacts_profils!commandes_vendeur_id_fkey(nom, entreprise)').order('cree_le', {ascending: false}).limit(1000),
    sb.from('factures').select('*').order('cree_le', {ascending: false}).limit(1000),
    sb.from('paiements').select('*').order('declare_le', {ascending: false}).limit(1000)]);
  if (e1 || e2) return zone.replaceChildren(alerte(erreurLisible(e1 || e2)));
  const P = pays || [], C = cmds || [];
  const montant = c => Number(c.quantite) * Number(c.prix_unitaire);
  const somme = (liste, f) => { const t = {}; liste.forEach(x => { t[x.devise] = (t[x.devise] || 0) + f(x); }); return t; };
  const lire = t => Object.keys(t).length ? Object.entries(t).map(([d, m]) => argent(m, d)).join(' + ') : '0';
  const mt = x => Number(x.montant);
  const paieDe = id => P.find(p => p.commande_id === id && p.statut !== 'conteste');
  const recus = P.filter(p => p.beneficiaire_id === moi.id), verses = P.filter(p => p.payeur_id === moi.id);
  const fx = ['vendeur', 'fondateur'].includes(moi.role) ? (facts || []) : [];
  const dues = fx.filter(f => !['payee', 'annulee'].includes(f.statut));
  const tuile = (titre, valeur, detail, classe) => h('article', {class: 'carte tuile-portefeuille ' + (classe || '')}, h('p', {class: 'meta'}, titre), h('p', {class: 'prix'}, valeur), detail ? h('p', {class: 'aide'}, detail) : null);

  // 1. Soldes réels (calculés sur les paiements, pas sur des estimations)
  const tuiles = [];
  if (moi.role === 'fondateur') {
    tuiles.push(tuile('Paiements confirmés entre membres', lire(somme(P.filter(p => p.statut === 'confirme'), mt)), P.filter(p => p.statut === 'confirme').length + ' paiement(s)', 'ok'),
      tuile('En attente de confirmation', lire(somme(P.filter(p => p.statut === 'declare'), mt)), P.filter(p => p.statut === 'declare').length + ' paiement(s)'),
      tuile('Litiges', String(P.filter(p => p.statut === 'conteste').length), 'paiement(s) contesté(s)', P.some(p => p.statut === 'conteste') ? 'alerte' : ''),
      tuile('Commissions à recevoir', lire(somme(dues, mt)), dues.length + ' facture(s)'));
  } else {
    if (moi.role === 'vendeur') tuiles.push(tuile('Argent reçu (confirmé par vous)', lire(somme(recus.filter(p => p.statut === 'confirme'), mt)), recus.filter(p => p.statut === 'confirme').length + ' paiement(s)', 'ok'),
      tuile('À confirmer', lire(somme(recus.filter(p => p.statut === 'declare'), mt)), recus.filter(p => p.statut === 'declare').length + ' paiement(s) déclaré(s) par vos clients'),
      tuile('Je dois à MAKCISS', lire(somme(dues, mt)), dues.length ? h('a', {href: '#argent'}, 'Voir comment payer') : 'Rien à payer'));
    if (espace() === 'acheteur' || verses.length) tuiles.push(tuile('J’ai payé (confirmé)', lire(somme(verses.filter(p => p.statut === 'confirme'), mt)), verses.filter(p => p.statut === 'confirme').length + ' paiement(s)', 'ok'),
      tuile('Payé, en attente du vendeur', lire(somme(verses.filter(p => p.statut === 'declare'), mt)), verses.filter(p => p.statut === 'declare').length + ' paiement(s)'));
  }

  // 2. À payer (client) : commandes acceptées sans paiement déclaré
  const aPayer = C.filter(c => c.client_id === moi.id && ['nouvelle', 'acceptee', 'en_livraison', 'livree'].includes(c.statut) && !paieDe(c.id));
  const blocPayer = aPayer.map(c => {
    const corps = h('div');
    const ouvrir = async () => {
      corps.replaceChildren(h('p', {class: 'meta'}, 'Chargement des moyens du vendeur…'));
      const {data: pv} = await sb.from('paiement_vendeur').select('moyens, instructions').eq('vendeur_id', c.vendeur_id).maybeSingle();
      const moyens = pv && pv.moyens && pv.moyens.length ? pv.moyens : moyensDuPays(moi.pays);
      const choix = h('select', {required: true}, h('option', {value: ''}, 'Comment avez-vous payé ?'), moyens.map(m => h('option', {value: m}, m)));
      const ref = h('input', {type: 'text', maxlength: 120, placeholder: 'Référence de la transaction (ex. code Orange Money, Bizum…)'});
      const photo = h('input', {type: 'file', accept: 'image/*'});
      const err = h('div');
      corps.replaceChildren(h('div', {class: 'form'},
        h('p', {}, h('strong', {}, 'Montant à payer au vendeur : ' + argent(montant(c), c.devise))),
        pv && pv.instructions ? h('div', {class: 'carte consignes-paiement'}, h('p', {class: 'meta'}, 'Comment payer ' + (c.vendeur ? (c.vendeur.entreprise || c.vendeur.nom) : 'le vendeur') + ' :'),
          h('p', {style: 'white-space:pre-line'}, pv.instructions),
          h('button', {class: 'bouton bouton-petit', type: 'button', onclick: e => { navigator.clipboard && navigator.clipboard.writeText(pv.instructions); e.target.textContent = 'Copié ✓'; }}, '📋 Copier')) :
          h('p', {class: 'meta'}, 'Le vendeur n’a pas encore écrit ses coordonnées de paiement : demandez-les dans « Discuter » depuis vos commandes.'),
        h('p', {class: 'aide'}, '1. Payez le vendeur directement (MAKCISS ne reçoit jamais votre argent). 2. Revenez ici et déclarez votre paiement. Le vendeur confirme, et c’est inscrit pour toujours.'),
        h('label', {}, 'Moyen utilisé', choix), h('label', {}, 'Référence', ref), h('label', {}, 'Photo du reçu de votre banque', photo), h('p', {class: 'aide'}, 'La référence ou la photo est obligatoire : le vendeur compare avec son compte.'), err,
        h('button', {class: 'bouton bouton-plein', type: 'button', onclick: async e => {
          if (!choix.value) return err.replaceChildren(alerte('Choisissez le moyen de paiement.'));
          if (ref.value.trim().length < 4 && !photo.files[0]) return err.replaceChildren(alerte('Ajoutez la référence du paiement ou la photo du reçu de votre banque.'));
          e.target.disabled = true; err.replaceChildren(h('p', {class: 'meta'}, 'Enregistrement…'));
          let chemin = null;
          if (photo.files[0]) {
            chemin = c.id + '/paiement-' + Date.now() + '-' + photo.files[0].name.replace(/[^\w.-]/g, '_');
            const {error} = await sb.storage.from('preuves').upload(chemin, photo.files[0]);
            if (error) { e.target.disabled = false; return err.replaceChildren(alerte('Photo non envoyée : ' + erreurLisible(error))); }
          }
          const {error} = await sb.rpc('declarer_paiement_commande', {p_commande: c.id, p_moyen: choix.value, p_reference: ref.value.trim() || null, p_preuve: chemin});
          if (error) { e.target.disabled = false; return err.replaceChildren(alerte(erreurLisible(error))); }
          msg.replaceChildren(alerte('Paiement déclaré. Le vendeur est prévenu et doit confirmer la réception.', 'ok'));
          vuePortefeuille();
        }}, '✅ J’ai payé — déclarer mon paiement')));
    };
    return h('article', {class: 'carte ligne-portefeuille'},
      h('div', {class: 'ligne'}, h('div', {}, h('h3', {}, (c.produit ? c.produit.titre : 'Commande')), h('p', {class: 'meta'}, c.numero + ' · ' + (c.vendeur ? (c.vendeur.entreprise || c.vendeur.nom) : ''))), h('strong', {}, argent(montant(c), c.devise))),
      corps, h('div', {class: 'actions'}, h('button', {class: 'bouton bouton-petit bouton-plein', type: 'button', onclick: ouvrir}, '💳 Payer')));
  });

  // 3. À confirmer (vendeur) : paiements déclarés par les clients
  const aConfirmer = recus.filter(p => p.statut === 'declare').map(p => {
    const c = C.find(x => x.id === p.commande_id) || {}, err = h('div');
    const repondre = async (recu, bouton) => {
      let motif = null;
      if (!recu) { motif = prompt('Qu’est-ce qui ne va pas ? (ex. rien reçu, montant incomplet)'); if (motif === null) return; }
      bouton.disabled = true;
      const {error} = await sb.rpc('repondre_paiement', {p_paiement: p.id, p_recu: recu, p_motif: motif});
      if (error) { bouton.disabled = false; return err.replaceChildren(alerte(erreurLisible(error))); }
      msg.replaceChildren(alerte(recu ? 'Réception confirmée. Le client a son reçu.' : 'Paiement contesté. Le client et MAKCISS sont prévenus.', recu ? 'ok' : 'info'));
      vuePortefeuille();
    };
    const voirPreuve = p.preuve ? h('button', {class: 'bouton bouton-petit', type: 'button', onclick: async () => { const {data} = await sb.storage.from('preuves').createSignedUrl(p.preuve, 600); if (data) window.open(data.signedUrl, '_blank', 'noopener'); }}, '🖼️ Voir la preuve') : null;
    return h('article', {class: 'carte ligne-portefeuille a-confirmer'},
      h('div', {class: 'ligne'}, h('div', {}, h('h3', {}, (c.client ? c.client.nom : 'Client') + ' dit vous avoir payé'),
        h('p', {class: 'meta'}, (c.numero || '') + ' · ' + p.moyen + (p.reference ? ' · réf. ' + p.reference : '') + ' · ' + date(p.declare_le))), h('strong', {}, argent(p.montant, p.devise))),
      h('p', {class: 'aide'}, 'Vérifiez sur votre téléphone ou votre compte que l’argent est bien arrivé avant de confirmer.'), err,
      h('div', {class: 'actions'}, voirPreuve,
        h('button', {class: 'bouton bouton-petit bouton-plein', type: 'button', onclick: e => repondre(true, e.target)}, '✅ J’ai bien reçu'),
        h('button', {class: 'bouton bouton-petit bouton-danger', type: 'button', onclick: e => repondre(false, e.target)}, '❌ Rien reçu')));
  });

  // 4. Historique : achats, ventes, livraisons, paiements, factures — chacun avec son reçu
  const etatP = {declare: 'Déclaré, en attente du vendeur', confirme: 'Confirmé', conteste: 'Contesté'};
  const ops = [
    ...C.filter(c => moi.role === 'fondateur' || [c.client_id, c.vendeur_id, c.livreur_id].includes(moi.id)).map(c => ({quand: c.cree_le, type: 'commande', table: 'commandes', x: c,
      titre: (c.client_id === moi.id ? 'Achat · ' : c.vendeur_id === moi.id ? 'Vente · ' : c.livreur_id === moi.id ? 'Livraison · ' : 'Commande · ') + (c.produit ? c.produit.titre : 'Produit'),
      montant: argent(montant(c), c.devise), etat: etatCmd({...c, paiements: P.filter(p => p.commande_id === c.id)}) || c.statut, paye: P.some(p => p.commande_id === c.id && p.statut === 'confirme'), numero: c.numero})),
    ...P.map(p => ({quand: p.declare_le, type: 'paiement', table: 'paiements', x: p, c: C.find(x => x.id === p.commande_id),
      titre: (p.payeur_id === moi.id ? 'Paiement envoyé' : p.beneficiaire_id === moi.id ? 'Paiement reçu' : 'Paiement entre membres') + ' · ' + p.moyen,
      montant: argent(p.montant, p.devise), etat: etatP[p.statut] + (p.motif ? ' — ' + p.motif : ''), paye: p.statut === 'confirme', numero: p.numero})),
    ...fx.map(f => ({quand: f.cree_le, type: 'facture', table: 'factures', x: f, titre: 'Facture MAKCISS · ' + (f.libelle || f.type), montant: argent(f.montant, f.devise),
      etat: f.statut === 'payee' ? 'Payée' : f.statut === 'annulee' ? 'Annulée' : f.statut === 'declaree' ? 'Paiement déclaré, en vérification' : 'À payer', paye: f.statut === 'payee', numero: f.numero}))]
    .sort((a, b) => new Date(b.quand) - new Date(a.quand));
  const filtre = h('select', {'aria-label': 'Filtrer'}, [['', 'Toutes les opérations'], ['paiement', 'Paiements'], ['commande', 'Achats, ventes et livraisons'], ['facture', 'Factures MAKCISS']].map(([v, t]) => h('option', {value: v}, t)));
  const liste = h('div', {class: 'pile'});
  const dessiner = () => {
    const l = ops.filter(o => !filtre.value || o.type === filtre.value);
    liste.replaceChildren(...(l.length ? l.map(o => h('article', {class: 'carte ligne-portefeuille'},
      h('div', {class: 'ligne'}, h('div', {}, h('h3', {}, o.titre), h('p', {class: 'meta'}, (o.numero || '') + ' · ' + date(o.quand) + ' · ' + o.etat)), h('strong', {}, o.montant)),
      h('div', {class: 'actions'}, o.paye ? h('button', {class: 'bouton bouton-petit bouton-indigo', type: 'button', onclick: () => recu(o)}, '🧾 Reçu') : h('p', {class: 'meta'}, ['Refusée', 'Annulée'].includes(o.etat) ? 'Pas de reçu : rien n’a été payé.' : 'Le reçu arrive quand le paiement est confirmé.')))) :
      [vide('Aucune opération pour l’instant', 'Vos achats, ventes, paiements et factures apparaîtront ici, avec un reçu pour chacun.', h('a', {class: 'bouton bouton-indigo', href: '#catalogue'}, 'Voir le catalogue'))]));
  };
  filtre.addEventListener('change', dessiner);
  // Le même filtre en puces avec icônes (plus simple à toucher qu'une liste déroulante)
  const puces = h('div', {class: 'cc-onglets'});
  const dessinerPuces = () => puces.replaceChildren(...[['', '📋 Tout'], ['paiement', '💸 Paiements'], ['commande', '📦 Commandes'], ['facture', '🧾 Factures']].map(([v, t]) =>
    h('button', {type: 'button', class: 'cc-onglet' + (filtre.value === v ? ' actif' : ''), onclick: () => { filtre.value = v; dessiner(); dessinerPuces(); }}, t)));
  dessinerPuces();

  const verif = h('div');
  // Mon compte de réception : le portefeuille est relié au VRAI compte du membre (Orange Money, Wave, Bizum, banque…)
  const blocCompte = await (async () => {
    if (!['vendeur', 'fondateur'].includes(moi.role)) return null;
    const estF = moi.role === 'fondateur';
    const comptes = estF ? ((await sb.from('moyens_makciss').select('*').eq('actif', true).order('cree_le')).data || [])
      : (() => null)();
    const pv = estF ? null : (await sb.from('paiement_vendeur').select('moyens, instructions').eq('vendeur_id', moi.id).maybeSingle()).data;
    const relie = estF ? comptes.length > 0 : !!(pv && pv.instructions);
    const paysChoix = h('select', {'aria-label': 'Pays du compte'}, [['espagne', 'Espagne'], ['europe', 'Europe (autres pays)'], ['uemoa', 'Afrique de l’Ouest (franc CFA)'], ['afrique', 'Afrique (autres pays)'], ['monde', 'Reste du monde']].map(([v, t]) => h('option', {value: v, selected: v === zonePaiement(moi.pays)}, t)));
    const type = h('input', {type: 'hidden', value: ''});
    const tuilesMoyens = h('div', {class: 'tuiles-moyens-pays'});
    const numero = h('input', {type: 'text', maxlength: 200, placeholder: ''});
    const titulaire = h('input', {type: 'text', maxlength: 80, placeholder: 'Au nom de (titulaire du compte)'});
    const libNumero = h('span', {}), aideMoyen = h('span', {class: 'aide'}), zoneChamps = h('div', {class: 'pile', hidden: true});
    const choisirMoyen = m => {
      type.value = m; const c = CHAMPS_MOYEN[m] || {};
      [...tuilesMoyens.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m ? 'true' : 'false'));
      zoneChamps.hidden = false; libNumero.textContent = c.champ || ''; numero.parentElement.hidden = !c.champ;
      numero.placeholder = c.iban ? 'ES00 0000 0000 0000 0000 0000' : c.lien ? 'https://…' : ''; numero.value = ''; aideMoyen.textContent = c.aide || '';
    };
    const dessinerMoyens = () => { tuilesMoyens.replaceChildren(...ZONES_PAIEMENT[paysChoix.value].map(m => h('button', {type: 'button', class: 'tuile-moyen-pays', 'data-m': m, 'aria-pressed': 'false', onclick: () => choisirMoyen(m)}, iconePro((CHAMPS_MOYEN[m] || {}).ico || 'billet'), h('span', {}, m)))); zoneChamps.hidden = true; type.value = ''; };
    paysChoix.addEventListener('change', dessinerMoyens); dessinerMoyens();
    const err = h('div');
    const liste = estF ? comptes.map(c => h('li', {}, h('strong', {}, c.nom), ' — ', c.instructions)) : pv && pv.instructions ? [h('li', {style: 'white-space:pre-line'}, pv.instructions)] : [];
    zoneChamps.replaceChildren(h('label', {}, libNumero, numero), h('label', {}, 'Titulaire', titulaire), aideMoyen);
    return h('section', {class: 'carte compte-reception' + (relie ? ' relie' : ' a-relier')},
      h('h2', {class: 'titre-section-prive'}, relie ? '✅ Mon compte de réception est relié' : '⚠️ Reliez votre compte de réception'),
      h('p', {class: 'meta'}, estF ? 'C’est le compte où les vendeurs paient les commissions et abonnements MAKCISS. L’argent arrive directement chez vous.' : 'C’est le compte où vos clients vous paient. L’argent arrive directement chez vous, MAKCISS n’y touche jamais.'),
      liste.length ? h('ul', {class: 'liste-comptes'}, liste) : null,
      h('details', {open: !relie}, h('summary', {}, relie ? 'Ajouter un autre compte' : 'Relier mon compte maintenant'),
        h('div', {class: 'form'}, h('label', {}, 'Pays de ce compte', paysChoix), h('p', {class: 'meta'}, 'Choisissez comment vous voulez être payé :'), tuilesMoyens,
          zoneChamps, err,
          h('button', {class: 'bouton bouton-plein', type: 'button', onclick: async e => {
            const c = CHAMPS_MOYEN[type.value];
            if (!c) return err.replaceChildren(alerte('Choisissez d’abord un moyen de paiement.'));
            if (c.champ && numero.value.trim().length < 5) return err.replaceChildren(alerte('Indiquez : ' + c.champ.toLowerCase() + '.'));
            if (c.iban && !ibanValide(numero.value)) return err.replaceChildren(alerte('Cet IBAN n’est pas valide : vérifiez les lettres et les chiffres.'));
            if (c.lien && !/^https:\/\/[^\s]+\.[^\s]+/.test(numero.value.trim())) return err.replaceChildren(alerte('Collez un lien qui commence par https://'));
            if (c.champ && titulaire.value.trim().length < 3) return err.replaceChildren(alerte('Indiquez le nom du titulaire du compte.'));
            if (!c.champ) { numero.value = 'paiement à la remise du colis'; titulaire.value = moi.nom || 'le vendeur'; }
            e.target.disabled = true;
            const ligne = type.value + ' : ' + numero.value.trim() + ' (' + titulaire.value.trim() + ')';
            const {error} = estF ? await sb.from('moyens_makciss').insert({nom: type.value, instructions: numero.value.trim() + ' — au nom de ' + titulaire.value.trim()})
              : await sb.from('paiement_vendeur').upsert({vendeur_id: moi.id, moyens: [...new Set([...(pv ? pv.moyens : []), type.value])], instructions: [pv && pv.instructions, ligne].filter(Boolean).join('\n'), modifie_le: new Date().toISOString()});
            if (error) { e.target.disabled = false; return err.replaceChildren(alerte(erreurLisible(error))); }
            msg.replaceChildren(alerte('Compte relié. ' + (estF ? 'Les vendeurs voient maintenant où payer MAKCISS.' : 'Vos clients voient maintenant où vous payer.'), 'ok'));
            vuePortefeuille();
          }}, '🔗 Relier ce compte'))));
  })();
  const blocArgent = h('section', {class: 'carte'}, h('h2', {class: 'titre-section-prive'}, '💶 Mettre ou retirer de l’argent'),
    h('p', {}, h('strong', {}, 'Votre argent est déjà sur votre propre compte'), ' (' + moyensDuPays(moi.pays).filter(m => !/Espèces/.test(m)).slice(0, 4).join(', ') + '…) : c’est là que les paiements arrivent.'),
    h('ul', {class: 'aide'}, h('li', {}, 'Recevoir : vos clients paient directement sur le compte relié ci-dessus, puis vous confirmez ici « J’ai bien reçu ».'),
      h('li', {}, 'Retirer : l’argent est déjà chez vous. Retirez-le comme d’habitude, dans votre application ' + (zonePaiement(moi.pays) === 'uemoa' ? 'Orange Money, Wave' : 'bancaire, PayPal') + ' ou bancaire.'),
      h('li', {}, 'Payer : touchez « 💳 Payer » sur une commande, payez le vendeur, puis déclarez le paiement.')),
    h('p', {class: 'meta'}, 'Pourquoi MAKCISS ne garde pas d’argent dans l’application : garder l’argent des gens exige une licence de monnaie électronique (Banque d’Espagne, BCEAO). Sans cette licence, ce serait illégal et risqué pour vous. Le paiement par carte automatique arrivera avec un prestataire agréé.'));
  const ancre = (id, ico, t, n) => h('a', {class: 'action-argent', href: 'javascript:void 0', onclick: () => document.getElementById(id)?.scrollIntoView({behavior: 'smooth', block: 'start'})},
    h('span', {class: 'action-ico', 'aria-hidden': 'true'}, ico), h('span', {}, t), n ? h('b', {class: 'onglet-nb'}, String(n)) : null);
  const actions = h('nav', {class: 'actions-argent', 'aria-label': 'Raccourcis'},
    blocPayer.length ? ancre('arg-payer', '💳', 'Payer', blocPayer.length) : null,
    aConfirmer.length ? ancre('arg-confirmer', '🔔', 'Confirmer', aConfirmer.length) : null,
    ancre('arg-historique', '🧾', 'Reçus'),
    blocCompte ? ancre('arg-compte', '🔗', 'Mon compte') : null,
    ancre('arg-aide', '❓', 'Comment ça marche'));
  if (blocCompte) blocCompte.id = 'arg-compte';
  zone.replaceChildren(...[
    h('div', {class: 'grille-portefeuille porte-hero'}, tuiles), actions,
    blocPayer.length ? h('h2', {class: 'titre-section-prive', id: 'arg-payer'}, '💳 À payer (' + blocPayer.length + ')') : null, ...blocPayer,
    aConfirmer.length ? h('h2', {class: 'titre-section-prive', id: 'arg-confirmer'}, '🔔 Paiements à confirmer (' + aConfirmer.length + ')') : null, ...aConfirmer,
    blocCompte,
    moi.role === 'fondateur' ? h('details', {class: 'carte'}, h('summary', {}, '🔒 Vérifier que personne n’a rien modifié (avancé)'), h('p', {class: 'meta'}, 'MAKCISS relit toutes les opérations enregistrées et vérifie qu’aucune n’a été changée en cachette.'),
      h('button', {class: 'bouton bouton-petit bouton-plein', type: 'button', onclick: async () => {
        verif.replaceChildren(h('p', {class: 'meta'}, 'Vérification…'));
        const [{data, error}, {count}] = await Promise.all([sb.rpc('verifier_registre'), sb.from('registre').select('numero', {count: 'exact', head: true})]);
        verif.replaceChildren(error ? alerte(erreurLisible(error)) : data && data.length ? alerte('Attention : l’opération n° ' + data[0].numero + ' a été modifiée (' + data[0].probleme + ').') : alerte('Tout est en ordre : ' + (count || 0) + ' opération(s) relue(s), aucune n’a été modifiée.', 'ok'));
      }}, 'Lancer la vérification'), verif) : null,
    h('div', {class: 'titre-vue', id: 'arg-historique'}, h('h2', {}, '🧾 Historique et reçus')), puces, liste,
    h('details', {class: 'carte explication-argent', id: 'arg-aide'}, h('summary', {}, '❓ Comment marche l’argent sur MAKCISS'), blocArgent,
      h('p', {class: 'aide'}, '🔒 Rien ne peut être effacé : chaque commande, paiement et facture est inscrit au registre MAKCISS avec une empreinte numérique. MAKCISS ne garde jamais votre argent.'))].filter(Boolean));
  dessiner();
}
// Reçu imprimable (et enregistrable en PDF depuis le téléphone), avec l'empreinte du registre.
async function recu(o) {
  if (!o.paye) return toast('Le reçu arrive quand le paiement est confirmé.');
  const {data: reg} = await sb.from('registre').select('numero, quand, empreinte').eq('table_nom', o.table || (o.type === 'commande' ? 'commandes' : 'factures')).eq('ligne_id', o.x.id).order('numero', {ascending: false}).limit(1);
  const r = reg && reg[0];
  const x = o.x, lignes = o.type === 'commande'
    ? [['Produit', x.produit ? x.produit.titre : ''], ['Quantité', x.quantite + ' ' + (x.produit ? x.produit.unite || '' : '')], ['Prix unitaire', argent(x.prix_unitaire, x.devise)], ['Total', argent(Number(x.quantite) * Number(x.prix_unitaire), x.devise)],
       ['Acheteur', x.client ? x.client.nom : ''], ['Vendeur', x.vendeur ? (x.vendeur.entreprise || x.vendeur.nom) : ''], ['État', o.etat], ['Paiement', 'Confirmé par le vendeur — MAKCISS ne détient jamais les fonds']]
    : o.type === 'paiement' ? [['Montant', argent(x.montant, x.devise)], ['Moyen', x.moyen], ['Référence', x.reference || ''], ['Pour la commande', o.c ? o.c.numero + (o.c.produit ? ' — ' + o.c.produit.titre : '') : ''],
       ['Payé par', o.c && o.c.client ? o.c.client.nom : ''], ['Reçu par', o.c && o.c.vendeur ? (o.c.vendeur.entreprise || o.c.vendeur.nom) : ''], ['Déclaré le', date(x.declare_le)], ['État', o.etat], ['Réponse du vendeur le', x.repondu_le ? date(x.repondu_le) : '']]
    : [['Objet', x.libelle || x.type], ['Base', x.base != null ? argent(x.base, x.devise) : ''], ['Taux', x.taux != null ? String(x.taux).replace('.', ',') + ' %' : ''], ['Montant', argent(x.montant, x.devise)], ['État', o.etat], ['Référence de paiement', x.reference_paiement || ''], ['Payée le', x.payee_le ? date(x.payee_le) : '']];
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const w = window.open('', '_blank');
  if (!w) return alert('Autorisez l’ouverture de fenêtres pour voir le reçu.');
  w.document.write('<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Reçu ' + esc(o.numero) + '</title>' +
    '<style>body{font-family:system-ui,sans-serif;max-width:640px;margin:24px auto;padding:0 16px;color:#0E1433}h1{font-size:1.3rem;margin:0}.marque{color:#B07A00;font-weight:800;letter-spacing:.04em}table{width:100%;border-collapse:collapse;margin:18px 0}td{padding:8px 4px;border-bottom:1px solid #E3E6F0;vertical-align:top}td:first-child{color:#5A6080;width:42%}.emp{font-family:monospace;font-size:.72rem;word-break:break-all;background:#F4F5FA;padding:10px;border-radius:8px}.n{color:#5A6080;font-size:.8rem}button{font:inherit;padding:10px 16px;border:0;border-radius:999px;background:#0E1433;color:#fff;margin-top:14px}@media print{button{display:none}}</style></head><body>' +
    '<p class="marque">MAKCISS CAPITAL</p><h1>Reçu ' + ({commande: 'de commande', paiement: 'de paiement', facture: 'de facture'}[o.type]) + ' ' + esc(o.numero) + '</h1><p class="n">Émis le ' + esc(date(o.quand)) + '</p>' +
    '<table>' + lignes.filter(l => l[1] !== '').map(l => '<tr><td>' + esc(l[0]) + '</td><td>' + esc(l[1]) + '</td></tr>').join('') + '</table>' +
    (r ? '<p><strong>Inscrit au registre inaltérable</strong> — inscription n° ' + r.numero + ' du ' + esc(date(r.quand)) + '</p><p class="emp">Empreinte : ' + esc(r.empreinte) + '</p><p class="n">Cette empreinte prouve que l’opération n’a pas été modifiée. Toute retouche casserait la chaîne du registre.</p>'
       : '<p class="n">Opération antérieure au registre : elle y sera inscrite à sa prochaine mise à jour. Elle ne peut déjà plus être supprimée.</p>') +
    '<button onclick="print()">Imprimer ou enregistrer en PDF</button></body></html>');
  w.document.close();
}

// ---------- Commandes ----------
// Vendeur : il autorise MAKCISS à faire sa publicité et à prendre des réservations. Il garde ses prix, son argent et sa livraison.
function blocMandat() {
  const z = h('div', {class: 'pile'});
  async function charger() {
    const {data: d, error} = await sb.rpc('mon_mandat'); if (error || !d) return z.replaceChildren();
    const k = d.mandat, m = h('div');
    if (k && k.actif) return z.replaceChildren(h('div', {class: 'carte pile'}, h('div', {class: 'bloc-tete'}, h('strong', {}, iconePro('porte-voix'), ' MAKCISS fait votre publicité'), h('span', {class: 'pastille-resume'}, d.ok ? 'Actif' : 'Compte à relier')),
      h('p', {class: 'meta'}, d.ok ? 'Nos agents publient vos produits et prennent les réservations. Commission : ' + d.pct + ' % par vente livrée.' : 'Ajoutez votre compte de réception : sans lui, un client ne peut pas vous payer.'),
      h('div', {class: 'actions'}, d.ok ? null : h('a', {class: 'bouton bouton-petit bouton-plein', href: '#portefeuille'}, iconePro('billet'), 'Relier mon compte'), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async () => { if (!confirm('Arrêter la publicité et les réservations ?')) return; const {error: e} = await sb.rpc('mandat_retirer'); if (e) return toast(erreurLisible(e)); toast('Autorisation retirée'); charger(); }}, iconePro('croix'), 'Arrêter'))));
    const f = h('form', {class: 'form', onsubmit: async e => { e.preventDefault(); const v = new FormData(f), {error: er} = await sb.rpc('mandat_signer', {p_nom: v.get('nom'), p_adresse: v.get('adresse'), p_nif: v.get('nif'), p_accord: v.get('accord') === 'on'}); if (er) return m.replaceChildren(alerte(erreurLisible(er))); toast('Merci : nos agents commencent'); charger(); }},
      h('label', {}, 'Votre nom ou celui de l’entreprise', h('input', {name: 'nom', required: true, minlength: 3, maxlength: 120, value: (k && k.nom) || moi.entreprise || moi.nom || ''})), h('label', {}, 'Adresse complète', h('input', {name: 'adresse', required: true, minlength: 10, maxlength: 250, value: (k && k.adresse) || ''})), h('label', {}, 'Numéro fiscal, si vous l’avez', h('input', {name: 'nif', maxlength: 40, value: (k && k.nif) || ''})),
      h('label', {class: 'case-accord'}, h('input', {type: 'checkbox', name: 'accord', required: true}), h('span', {}, 'J’autorise MAKCISS CAPITAL à montrer mes produits, à faire leur publicité et à prendre des réservations. Le prix de livraison affiché est le vrai. Je livre moi-même, le client me paie directement, et je paie ' + d.pct + ' % à MAKCISS par vente livrée. Je peux arrêter quand je veux.')), m,
      h('button', {type: 'submit', class: 'bouton bouton-plein'}, iconePro('ok'), 'J’autorise MAKCISS'));
    z.replaceChildren(h('details', {class: 'carte'}, h('summary', {}, iconePro('porte-voix'), ' Laissez MAKCISS trouver vos clients'), h('ol', {class: 'cj-etapes'}, ...['Nos agents font la publicité de vos produits.', 'Un client réserve. MAKCISS vérifie, puis vous confirmez.', 'Le client vous paie. Vous livrez.'].map((t, i) => h('li', {}, h('span', {class: 'chemin-num'}, String(i + 1)), h('span', {}, t)))), f));
  }
  charger(); return z;
}
function blocVentesMakciss() {
  const z = h('div', {class: 'pile'}), E = {nouvelle: 'À confirmer', acceptee: 'Attend le paiement', paiement_declare: 'Dit avoir payé', payee: 'Payée : à envoyer', commandee: 'En route', livree: 'Livrée', refusee: 'Refusée', annulee: 'Annulée'};
  async function charger() {
    const {data: l, error} = await sb.rpc('mes_reservations'); if (error || !l || !l.length) return z.replaceChildren();
    z.replaceChildren(h('h2', {class: 'titre-section-prive'}, iconePro('chariot'), ' Commandes trouvées par MAKCISS'), ...l.map(r => {
      const m = h('div'), suivi = h('input', {maxlength: 80, value: r.suivi || '', placeholder: 'Numéro de suivi (si vous l’avez)', 'aria-label': 'Numéro de suivi'}), tel = (r.telephone || '').replace(/\D/g, '');
      const b = (a, ico, t, plein, q) => h('button', {type: 'button', class: 'bouton bouton-petit' + (plein ? ' bouton-plein' : ''), onclick: async () => { if (q && !confirm(q)) return; const {error: e} = await sb.rpc('decider_vente', {p_id: r.id, p_action: a, p_suivi: suivi.value || null}); if (e) return m.replaceChildren(alerte(erreurLisible(e))); toast('Enregistré'); charger(); }}, iconePro(ico), t);
      return h('article', {class: 'carte pile'}, h('div', {class: 'bloc-tete'}, h('strong', {}, 'n° ' + r.numero + ' · ' + r.titre), h('span', {class: 'pastille-resume'}, E[r.statut])),
        h('p', {class: 'meta'}, r.quantite + ' × · ' + argent(r.total, r.devise) + ' · ' + r.pays + ' · commission ' + argent(r.commission, r.devise)),
        r.adresse ? h('p', {style: 'white-space:pre-line;overflow-wrap:anywhere'}, [r.nom, r.adresse, r.pays, r.telephone].filter(Boolean).join('\n')) : r.statut === 'nouvelle' ? h('p', {class: 'aide'}, 'MAKCISS a vérifié cette commande. L’adresse du client s’affiche quand vous confirmez.') : null, r.note ? h('p', {}, '« ' + r.note + ' »') : null, ['payee', 'commandee'].includes(r.statut) ? suivi : null, m,
        h('div', {class: 'actions'}, tel && !['refusee', 'annulee', 'livree'].includes(r.statut) ? h('a', {class: 'bouton bouton-petit', href: 'https://wa.me/' + tel, target: '_blank', rel: 'noopener'}, iconePro('bulle'), 'Lui écrire') : null,
          ...(r.statut === 'nouvelle' ? [b('accepter', 'ok', 'Je confirme', 1), b('refuser', 'croix', 'Refuser', 0, 'Refuser cette commande ?')] : r.statut === 'acceptee' ? [b('payee', 'billet', 'Argent reçu', 1, 'L’argent est vraiment sur votre compte ?'), b('refuser', 'croix', 'Annuler', 0, 'Annuler ?')] : r.statut === 'paiement_declare' ? [b('payee', 'billet', 'Argent reçu', 1, 'L’argent est vraiment sur votre compte ?'), b('non_recu', 'alerte', 'Rien reçu')] : r.statut === 'payee' ? [b('commandee', 'camion', 'Colis envoyé', 1)] : r.statut === 'commandee' ? [b('commandee', 'camion', 'Enregistrer le suivi'), b('livree', 'ok', 'Client livré', 1, 'Le client a bien reçu son colis ?')] : []))); }));
  }
  charger(); return z;
}
async function vueCommandes() {
  const zone = h('div', {class: 'pile'});
  coque('commandes', [h('div', {class: 'titre-vue'}, h('h1', {}, moi.role === 'livreur' ? '🛵 Mes courses' : moi.role === 'fondateur' ? '📦 Toutes les commandes' : VEND_EN_GROS() ? '🏭 Mes commandes en gros' : moi.role === 'vendeur' ? '📦 Mes ventes' : '📦 Mes achats'),
    moi.role === 'client' ? h('a', {class: 'bouton bouton-petit bouton-indigo', href: '#panier'}, '🛒 Panier') : null), moi.role === 'vendeur' ? blocVentesMakciss() : null, zone, blocAchatsPartenaires()]);
  const {data, error} = await sb.from('commandes').select('*, produit:produits(titre, unite, photos), client:contacts_profils!commandes_client_id_fkey(nom), vendeur:contacts_profils!commandes_vendeur_id_fkey(nom, entreprise), livreur:contacts_profils!commandes_livreur_id_fkey(nom), paiements(statut)').order('cree_le', {ascending: false});
  if (error) return zone.replaceChildren(alerte(error.message));
  if (!data.length) return zone.replaceChildren(videEspace('commandes'));
  let livreurs = [];
  if (moi.role === 'fondateur') livreurs = (await sb.from('profils').select('id, nom, entreprise').eq('role', 'livreur').eq('statut', 'actif')).data || [];
  const aPayer = c => ['nouvelle', 'acceptee'].includes(c.statut) && paieCmd(c) !== 'confirme';
  // L'ordre du travail : payer, préparer, transporter, livrer
  const GROUPES = [['payer', moi.role === 'vendeur' ? 'Attendent le paiement' : 'À payer', aPayer], ['envoyer', {vendeur: 'À envoyer', livreur: 'À récupérer'}[moi.role] || 'En préparation', c => c.statut === 'acceptee' && !aPayer(c)], ['route', 'En route', c => c.statut === 'en_livraison'], ['livree', 'Livrées', c => c.statut === 'livree'], ['fin', 'Annulées', c => ['refusee', 'annulee'].includes(c.statut)], ['tout', 'Toutes', () => true]];
  if (moi.role === 'vendeur') { GROUPES.forEach(g => { const f = g[2]; g[2] = c => c.vendeur_id === moi.id && f(c); }); if (data.some(c => c.client_id === moi.id)) GROUPES.push(['achats', 'Mes achats de stock', c => c.client_id === moi.id]); }
  let choix = (GROUPES.find(g => data.some(g[2])) || GROUPES[0])[0];
  const barre = h('div', {class: 'cc-onglets filtres-commandes'}), liste = h('div', {class: 'pile'});
  const dessiner = () => {
    barre.replaceChildren(...GROUPES.filter(([k, , f]) => k === choix || data.some(f)).map(([k, t, f]) => { const n = data.filter(f).length; return h('button', {type: 'button', class: 'cc-onglet' + (k === choix ? ' actif' : ''), onclick: () => { choix = k; dessiner(); }}, t, h('span', {class: 'cc-nb'}, String(n))); }));
    const l = data.filter(GROUPES.find(g => g[0] === choix)[2]);
    liste.replaceChildren(...(l.length ? l.map(c => carteCommande(c, livreurs)) : [h('p', {class: 'meta'}, 'Rien ici.')]));
  };
  dessiner();
  zone.replaceChildren(barre, liste);
}
// Suivi en étapes, comme sur les grands marchés : le client voit d'un coup d'œil où en est sa commande
function suiviCommande(c) {
  if (['refusee', 'annulee'].includes(c.statut)) return null;
  const etapes = [['🛒', 'Commandée'], ['💳', 'Payée'], ['🚚', 'En route'], ['📦', 'Livrée']];
  const rang = {nouvelle: 0, acceptee: paieCmd(c) === 'confirme' ? 1 : 0, en_livraison: 2, livree: 3}[c.statut] ?? 0;
  return h('ol', {class: 'suivi', 'aria-label': 'Suivi de la commande'}, etapes.map(([, nom], i) =>
    h('li', {class: i < rang ? 'fait' : i === rang ? 'actuel' : ''}, h('span', {class: 'suivi-point'}, i < rang ? '✓' : etapes[i][0]), h('span', {}, nom))));
}
function carteCommande(c, livreurs) {
  const msg = h('div');
  async function changer(maj) {
    const {error} = await sb.from('commandes').update(maj).eq('id', c.id);
    if (error) return msg.replaceChildren(alerte(error.message));
    vueCommandes();
  }
  const actions = [], paie = paieCmd(c);
  if (moi.id === c.client_id && ['nouvelle', 'acceptee'].includes(c.statut) && !paie) actions.push(h('button', {class: 'bouton bouton-petit bouton-danger', onclick: () => confirm('Annuler cette commande ?') && changer({statut: 'annulee'})}, 'Annuler'));
  const attendArgent = ['nouvelle', 'acceptee'].includes(c.statut) && paie !== 'confirme';
  if (moi.id === c.livreur_id && c.statut === 'acceptee') actions.push(h('button', {class: 'bouton bouton-petit bouton-indigo', onclick: () => changer({statut: 'en_livraison'})}, 'Colis récupéré'));
  if (moi.id === c.livreur_id && c.statut === 'en_livraison') {
    const fichier = h('input', {type: 'file', accept: 'image/*', capture: 'environment', hidden: true, onchange: async () => {
      const f = fichier.files[0]; if (!f) return;
      const chemin = c.id + '/' + Date.now() + '-' + f.name.replace(/[^\w.-]/g, '_');
      const {error} = await sb.storage.from('preuves').upload(chemin, f);
      if (error) return msg.replaceChildren(alerte(error.message));
      changer({statut: 'livree', preuve_livraison: chemin});
    }});
    actions.push(fichier, h('button', {class: 'bouton bouton-petit bouton-plein', onclick: () => fichier.click()}, 'Photo de livraison et confirmer'));
  }
  // Rien ne part avant l'argent : la base le refuse aussi
  if (moi.id === c.vendeur_id && attendArgent) actions.push(...(paie === 'declare' ? [h('a', {class: 'bouton bouton-petit bouton-plein', href: '#portefeuille'}, iconePro('billet'), 'Vérifier le paiement')]
    : [h('p', {class: 'meta'}, 'N’envoyez rien : le client n’a pas encore payé.'), c.statut === 'nouvelle' ? h('button', {class: 'bouton bouton-petit bouton-danger', onclick: () => confirm('Refuser cette commande ? Le client sera prévenu de ne pas payer.') && changer({statut: 'refusee'})}, 'Refuser') : null].filter(Boolean)));
  if (moi.id === c.vendeur_id && c.statut === 'acceptee' && paie === 'confirme' && !c.livreur_id) actions.push(h('button', {class: 'bouton bouton-petit bouton-plein', onclick: async () => {
    const suivi = prompt('Numéro de suivi du colis (facultatif)'); if (suivi === null) return;
    const {error} = await sb.from('commandes').update({statut: 'en_livraison'}).eq('id', c.id);
    if (error) return msg.replaceChildren(alerte(erreurLisible(error)));
    if (suivi.trim()) await sb.rpc('ajouter_suivi', {p_commande: c.id, p_etape: 'en_route', p_note: 'Numéro de suivi : ' + suivi.trim()});
    vueCommandes();
  }}, iconePro('camion'), 'J’ai envoyé le colis'));
  if (moi.id === c.client_id && c.statut === 'en_livraison' && !c.livreur_id) actions.push(h('button', {class: 'bouton bouton-petit bouton-plein', onclick: () => confirm('Vous avez bien reçu le colis ?') && changer({statut: 'livree'})}, iconePro('ok'), 'J’ai reçu mon colis'));
  if (moi.role === 'fondateur' && c.statut === 'acceptee' && paie === 'confirme') {
    const sel = h('select', {'aria-label': 'Attribuer un livreur'}, h('option', {value: ''}, 'Attribuer un livreur'), livreurs.map(l => h('option', {value: l.id, selected: l.id === c.livreur_id}, l.entreprise || l.nom)));
    sel.addEventListener('change', () => sel.value && changer({livreur_id: sel.value}));
    actions.push(sel);
  }
  actions.push(h('button', {class: 'bouton bouton-petit', style: 'background:#EEF0F7;color:var(--indigo)', onclick: async () => {
    const {data, error} = await sb.rpc('ouvrir_conversation', {p_commande: c.id});
    if (error) return msg.replaceChildren(alerte(error.message));
    location.hash = 'conversation/' + data;
  }}, 'Discuter'));
  if (moi.id === c.client_id && (attendArgent || paie)) actions.push(h('a', {class: 'bouton bouton-petit' + (paie ? '' : ' bouton-plein'), href: '#portefeuille'}, iconePro(paie === 'confirme' ? 'recu' : 'carte'), paie === 'confirme' ? 'Mon reçu' : paie === 'declare' ? 'Paiement en vérification' : 'Payer maintenant'));
  if (moi.id === c.client_id && attendArgent && !paie) {
    const zonePaie = h('div', {class: 'paiement-client'});
    sb.from('paiement_vendeur').select('moyens, instructions').eq('vendeur_id', c.vendeur_id).maybeSingle().then(({data}) => zonePaie.replaceChildren(data && (data.moyens.length || data.instructions)
      ? h('div', {}, h('strong', {}, 'Comment payer le vendeur'), data.moyens.length ? h('p', {class: 'meta'}, data.moyens.join(' · ')) : null, data.instructions ? h('p', {style: 'white-space:pre-line'}, data.instructions) : null, h('p', {class: 'aide'}, 'Vous payez le vendeur directement. Ne payez jamais quelqu’un d’autre au nom de MAKCISS.'))
      : h('p', {class: 'meta'}, 'Le vendeur n’a pas indiqué de moyen de paiement : demandez-lui dans « Discuter ».')));
    actions.unshift(zonePaie);
  }
  if (moi.id === c.client_id && c.statut === 'livree') {
    const zoneAvis = h('div');
    sb.from('avis').select('note').eq('commande_id', c.id).then(({data}) => zoneAvis.replaceChildren(data && data.length
      ? h('p', {class: 'meta'}, 'Votre note : ' + '★'.repeat(data[0].note)) : formAvis(c, () => zoneAvis.replaceChildren(alerte('Merci pour votre avis.', 'ok')))));
    actions.push(zoneAvis);
  }
  // Le vendeur appelle le client avant d'expédier : numéro confirmé et inscrit au journal
  const enCours = !['refusee', 'annulee', 'livree'].includes(c.statut);
  if (moi.id === c.vendeur_id && enCours && paie === 'confirme' && !c.telephone_confirme_le) actions.push(h('button', {class: 'bouton bouton-petit', style: 'background:#FFF4D6;color:#7A5A00', onclick: async () => {
    if (!confirm('Avez-vous appelé le client au ' + (c.telephone_livraison || 'numéro indiqué') + ' et confirmé l’adresse ?')) return;
    const {error} = await sb.rpc('ajouter_suivi', {p_commande: c.id, p_etape: 'telephone_confirme', p_note: 'Appel du vendeur au client'});
    error ? msg.replaceChildren(alerte(error.message)) : vueCommandes();
  }}, '📞 Client appelé : téléphone confirmé'));
  // Le livreur envoie sa position et les étapes du trajet
  if (moi.id === c.livreur_id && c.statut === 'en_livraison') {
    actions.push(h('button', {class: 'bouton bouton-petit bouton-indigo', onclick: () => {
      if (!navigator.geolocation) return msg.replaceChildren(alerte('Votre téléphone ne donne pas sa position.'));
      msg.replaceChildren(alerte('Recherche de votre position…', 'ok'));
      navigator.geolocation.getCurrentPosition(async pos => {
        const lieu = prompt('Où êtes-vous ? (ville, quartier, route)') || '';
        const {error} = await sb.rpc('ajouter_suivi', {p_commande: c.id, p_etape: 'position', p_lieu: lieu, p_lat: +pos.coords.latitude.toFixed(6), p_lng: +pos.coords.longitude.toFixed(6)});
        error ? msg.replaceChildren(alerte(error.message)) : vueCommandes();
      }, () => msg.replaceChildren(alerte('Position refusée ou introuvable.')), {enableHighAccuracy: true, timeout: 15000});
    }}, '📍 Envoyer ma position'));
    const choix = h('select', {'aria-label': 'Étape du trajet'}, h('option', {value: ''}, 'Ajouter une étape…'),
      h('option', {value: 'en_route'}, 'En route'), h('option', {value: 'arrive_ville'}, 'Arrivé dans la ville du client'),
      h('option', {value: 'tentative'}, 'Tentative : client absent'), h('option', {value: 'incident'}, 'Souci (panne, retard…)'));
    choix.addEventListener('change', async () => {
      if (!choix.value) return;
      const lieu = prompt('Lieu ou précision (facultatif)') || '';
      const {error} = await sb.rpc('ajouter_suivi', {p_commande: c.id, p_etape: choix.value, p_lieu: lieu});
      error ? msg.replaceChildren(alerte(error.message)) : vueCommandes();
    });
    actions.push(choix);
  }
  if (c.gps_lat != null && moi.id !== c.client_id) actions.push(h('a', {class: 'bouton bouton-petit', style: 'background:#E3F1EA;color:var(--baobab)', href: carte(c.gps_lat, c.gps_lng), target: '_blank', rel: 'noopener'}, '🗺️ Adresse du client sur la carte'));
  // Journal détaillé du colis, visible par le client, le vendeur, le livreur et le fondateur
  const journal = h('div', {class: 'journal-colis', hidden: true});
  actions.push(h('button', {class: 'bouton bouton-petit', style: 'background:#EEF0F7;color:var(--indigo)', onclick: async () => {
    journal.hidden = !journal.hidden; if (journal.hidden) return;
    journal.replaceChildren(h('p', {class: 'meta'}, 'Chargement du suivi…'));
    const {data, error} = await sb.from('suivi_colis').select('quand, etape, lieu, note, lat, lng').eq('commande_id', c.id).order('quand');
    if (error) return journal.replaceChildren(alerte(error.message));
    journal.replaceChildren(h('h4', {}, '📦 Suivi du colis ' + c.numero), data.length ? h('ol', {class: 'journal-liste'}, data.slice().reverse().map(e => h('li', {},
      h('span', {class: 'journal-quand'}, new Date(e.quand).toLocaleString('fr-FR', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'})),
      h('span', {}, h('strong', {}, ETAPES_SUIVI[e.etape] || e.etape), e.lieu ? ' · ' + e.lieu : '', e.note ? h('span', {class: 'meta'}, ' — ' + e.note) : null,
        e.lat != null ? h('a', {href: carte(e.lat, e.lng), target: '_blank', rel: 'noopener', class: 'journal-carte'}, ' voir sur la carte') : null)))) : h('p', {class: 'meta'}, 'Pas encore d’étape.'),
      h('p', {class: 'aide'}, 'Ce journal est inaltérable : personne ne peut effacer ni modifier une étape.'));
  }}, '📦 Suivi détaillé'));
  if (c.preuve_livraison) actions.push(h('button', {class: 'bouton bouton-petit', style: 'background:#E3F1EA;color:var(--baobab)', onclick: async () => {
    const {data} = await sb.storage.from('preuves').createSignedUrl(c.preuve_livraison, 600);
    if (data) window.open(data.signedUrl, '_blank', 'noopener');
  }}, 'Voir la preuve'));
  // Une commande se lit de haut en bas : quoi, où elle en est, qui, puis le geste à faire
  const boutons = actions.filter(a => a.matches('.bouton,select')), plein = boutons.filter(a => a.classList.contains('bouton-plein')), autres = boutons.filter(a => !plein.includes(a)), reste = actions.filter(a => !boutons.includes(a));
  const photo = c.produit && c.produit.photos && c.produit.photos[0];
  return h('article', {class: 'carte carte-cmd'},
    h('div', {class: 'cmd-tete'}, h('span', {class: 'stock-photo', 'aria-hidden': 'true'}, photo ? h('img', {src: photoPublique(photo), alt: '', loading: 'lazy'}) : iconePro('colis')), h('div', {}, h('h3', {}, c.produit ? c.produit.titre : 'Produit'), h('p', {class: 'meta'}, c.quantite + ' ' + (c.produit ? c.produit.unite : '') + ' × ' + argent(c.prix_unitaire, c.devise))), h('strong', {class: 'cmd-total'}, argent(c.quantite * c.prix_unitaire, c.devise))),
    h('p', {class: 'cmd-numero'}, h('span', {class: 'meta'}, c.numero + ' · ' + date(c.cree_le)),
      h('span', {class: 'etat ' + (c.statut === 'livree' ? 'etat-service' : ['refusee', 'annulee'].includes(c.statut) ? 'etat-reserve' : 'etat-construction')}, etatCmd(c))),
    suiviCommande(c),
    infosFiche([moi.id !== c.client_id && c.client ? ['Client', c.client.nom] : null, moi.id !== c.vendeur_id && c.vendeur ? ['Vendeur', c.vendeur.entreprise || c.vendeur.nom] : null, c.livreur ? ['Livreur', c.livreur.nom] : null, moi.id !== c.client_id ? ['Livraison', c.adresse_livraison] : null, moi.id !== c.client_id && c.telephone_livraison ? ['Téléphone', c.telephone_livraison] : null, c.note ? ['Note', c.note] : null]),
    c.telephone_confirme_le ? h('p', {class: 'meta', style: 'color:var(--baobab)'}, '✓ Téléphone du client confirmé par le vendeur') : null,
    msg, reste.length ? h('div', {class: 'cmd-reste'}, reste) : null, plein.length ? h('div', {class: 'cmd-geste'}, plein) : null, autres.length ? h('div', {class: 'cmd-autres'}, autres) : null, journal);
}

// ---------- Assistance MAKCISS : un vrai assistant, avec ses conversations et une mémoire que le membre contrôle ----------
const SUGGESTIONS_ASSIST = [
  ['colis', 'Où est mon colis ?'], ['boutique', 'Comment vendre mes produits ?'], ['billet', 'Comment se passe le paiement ?'],
  ['usine', 'Trouver un fournisseur'], ['bouclier', 'Vérifier mon compte'], ['film', 'Publier une vidéo'],
];
async function vueAssistance() {
  let conv = sessionStorage.getItem('mk-assist-conv') || null, envoi = false;
  const choisir = id => { conv = id; id ? sessionStorage.setItem('mk-assist-conv', id) : sessionStorage.removeItem('mk-assist-conv'); };
  const fil = h('div', {class: 'assist-fil', 'aria-live': 'polite'}), etat = h('div', {class: 'assist-etat'}), panneau = h('div', {class: 'assist-panneau', hidden: true});
  const titreConv = h('span', {class: 'assist-sous'}, 'En ligne · répond tout de suite');
  const texte = h('textarea', {rows: 1, maxlength: 2000, placeholder: 'Écrivez votre message…', 'aria-label': 'Votre message', class: 'assist-saisie'});
  const boutonEnvoyer = h('button', {class: 'assist-envoyer', type: 'submit', 'aria-label': 'Envoyer', title: 'Envoyer'}, iconePro('fleche'));
  const ajuster = () => { texte.style.height = 'auto'; texte.style.height = Math.min(texte.scrollHeight, 160) + 'px'; };
  texte.addEventListener('input', ajuster);
  texte.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && matchMedia('(pointer:fine)').matches) { ev.preventDefault(); formulaire.requestSubmit(); } });
  const avatar = () => h('span', {class: 'assist-avatar', 'aria-hidden': 'true'}, iconePro('etincelle'));
  const bulle = m => {
    const auteur = m.de === 'membre' ? null : m.de === 'fondateur' ? 'Équipe MAKCISS' : 'Assistant MAKCISS';
    return h('div', {class: 'assist-ligne de-' + m.de},
      m.de !== 'membre' ? avatar() : null,
      h('div', {class: 'assist-bulle'},
        auteur ? h('span', {class: 'assist-auteur'}, auteur) : null,
        h('p', {}, m.texte),
        h('div', {class: 'assist-pied'}, h('time', {}, heure(m.cree_le)),
          m.escalade ? h('span', {class: 'assist-transmis'}, iconePro('personne'), 'Transmis à l’équipe') : null,
          m.de !== 'membre' ? boutonLire(m.texte) : null)));
  };
  const accueil = () => h('div', {class: 'assist-accueil'},
    h('span', {class: 'assist-avatar grand', 'aria-hidden': 'true'}, iconePro('etincelle')),
    h('h2', {}, 'Comment puis-je vous aider ?'),
    h('p', {class: 'meta'}, 'Je réponds tout de suite à vos questions sur MAKCISS : acheter, vendre, livrer, payer, votre compte. Je me souviens de ce que vous me dites pour mieux vous aider.'),
    h('div', {class: 'assist-suggestions'}, SUGGESTIONS_ASSIST.map(([i, t]) => h('button', {type: 'button', class: 'assist-suggestion', onclick: e => { texte.value = e.currentTarget.textContent.trim() || t; formulaire.requestSubmit(); }}, iconePro(i), h('span', {}, t)))));
  const enTrain = () => h('div', {class: 'assist-ligne de-ia assist-ecrit'}, avatar(), h('div', {class: 'assist-bulle'}, h('span', {class: 'assist-points', 'aria-label': 'L’assistant écrit'}, h('i'), h('i'), h('i'))));
  async function charger(defiler = true) {
    if (!conv) { fil.replaceChildren(accueil()); titreConv.textContent = 'En ligne · répond tout de suite'; return; }
    const [{data, error}, {data: c}] = await Promise.all([
      sb.from('assistance_messages').select('id, de, texte, escalade, cree_le').eq('conversation_id', conv).order('cree_le').order('id').limit(200),
      sb.from('assistance_conversations').select('titre').eq('id', conv).maybeSingle()]);
    if (error) return fil.replaceChildren(alerte(erreurLisible(error)));
    if (!c) { choisir(null); return charger(); }
    titreConv.textContent = c.titre;
    const l = data || [];
    fil.replaceChildren(...(l.length ? l.map(bulle) : [accueil()]));
    if (envoi) fil.append(enTrain());
    if (defiler) requestAnimationFrame(() => fil.scrollTo({top: fil.scrollHeight, behavior: 'smooth'}));
  }
  const envoyer = async ev => {
    ev.preventDefault();
    const t = texte.value.trim(); if (!t || envoi) return;
    envoi = true; boutonEnvoyer.disabled = true; etat.replaceChildren();
    const {data: r, error} = await sb.rpc('assistance_ecrire', {p_texte: t, p_conversation: conv});
    if (error) { envoi = false; boutonEnvoyer.disabled = false; return etat.replaceChildren(alerte(erreurLisible(error))); }
    choisir(r.conversation); texte.value = ''; ajuster(); fermerPanneau();
    await charger();
    try {
      const {data: {session}} = await sb.auth.getSession();
      const rep = await fetch(MOTEUR_IA.replace('/api/ia', '/api/assistant'), {method: 'POST', headers: {Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json'}, body: JSON.stringify({conversation: conv})});
      if (!rep.ok) throw new Error('moteur');
    } catch (e) { await sb.rpc('assistance_secours', {p_conversation: conv}); } // le moteur ne répond pas : l'assistant de secours répond quand même
    envoi = false; boutonEnvoyer.disabled = false; await charger(); texte.focus({preventScroll: true});
  };
  const formulaire = h('form', {class: 'assist-composer', onsubmit: envoyer}, texte, boutonEnvoyer);
  function fermerPanneau() { panneau.hidden = true; panneau.replaceChildren(); }
  const entetePanneau = (titre, ico) => h('div', {class: 'assist-panneau-tete'}, h('strong', {}, iconePro(ico), titre),
    h('button', {type: 'button', class: 'assist-ico', 'aria-label': 'Fermer', onclick: fermerPanneau}, iconePro('croix')));
  async function ouvrirHistorique() {
    panneau.hidden = false; panneau.replaceChildren(entetePanneau('Vos conversations', 'liste'), h('p', {class: 'meta'}, 'Chargement…'));
    const {data, error} = await sb.rpc('assistance_conversations_liste');
    if (error) return panneau.replaceChildren(entetePanneau('Vos conversations', 'liste'), alerte(erreurLisible(error)));
    const l = data || [];
    panneau.replaceChildren(entetePanneau('Vos conversations', 'liste'),
      h('button', {type: 'button', class: 'bouton bouton-plein assist-nouvelle', onclick: () => { choisir(null); fermerPanneau(); charger(); texte.focus(); }}, iconePro('plus'), 'Nouvelle conversation'),
      l.length ? h('ul', {class: 'assist-liste'}, l.map(c => h('li', {class: c.id === conv ? 'actif' : null},
        h('button', {type: 'button', class: 'assist-conv', onclick: () => { choisir(c.id); fermerPanneau(); charger(); }},
          h('strong', {}, c.titre), h('span', {class: 'meta'}, (c.apercu || '') ), h('time', {class: 'meta'}, date(c.maj_le))),
        h('button', {type: 'button', class: 'assist-ico', 'aria-label': 'Supprimer cette conversation', title: 'Supprimer', onclick: async () => {
          if (!confirm('Supprimer définitivement la conversation « ' + c.titre + ' » ? Elle ne pourra pas être récupérée.')) return;
          const {error: e2} = await sb.rpc('assistance_conversation_supprimer', {p_id: c.id});
          if (e2) return etat.replaceChildren(alerte(erreurLisible(e2)));
          if (c.id === conv) { choisir(null); charger(); }
          ouvrirHistorique();
        }}, iconePro('corbeille'))))) : h('p', {class: 'meta'}, 'Aucune conversation pour l’instant.'));
  }
  async function ouvrirMemoire() {
    const tete = entetePanneau('Ce que l’assistant retient', 'livre');
    panneau.hidden = false; panneau.replaceChildren(tete, h('p', {class: 'meta'}, 'Chargement…'));
    const {data, error} = await sb.from('assistance_memoire').select('id, fait, source, maj_le').order('maj_le', {ascending: false});
    if (error) return panneau.replaceChildren(tete, alerte(erreurLisible(error)));
    const champ = h('input', {type: 'text', maxlength: 220, placeholder: 'Ex. : Je vends des tissus wax à Bamako', 'aria-label': 'Ajouter un souvenir'});
    const msg = h('div');
    const ajouter = async ev => {
      ev.preventDefault(); const f = champ.value.trim(); if (!f) return;
      const {error: e2} = await sb.rpc('assistance_memoire_ajouter', {p_fait: f});
      if (e2) return msg.replaceChildren(alerte(erreurLisible(e2)));
      ouvrirMemoire();
    };
    const l = data || [];
    panneau.replaceChildren(tete,
      h('p', {class: 'meta'}, 'L’assistant s’en sert pour mieux vous répondre, dans toutes vos conversations. Il ne retient jamais de mot de passe, de code, de numéro de carte ou de compte. Vous pouvez tout effacer.'),
      l.length ? h('ul', {class: 'assist-memoire'}, l.map(m => h('li', {},
        h('span', {}, m.fait, h('small', {class: 'meta'}, m.source === 'membre' ? ' · ajouté par vous' : ' · appris dans la conversation')),
        h('button', {type: 'button', class: 'assist-ico', 'aria-label': 'Oublier', title: 'Oublier', onclick: async () => {
          const {error: e2} = await sb.rpc('assistance_memoire_oublier', {p_id: m.id});
          if (e2) return msg.replaceChildren(alerte(erreurLisible(e2)));
          ouvrirMemoire();
        }}, iconePro('corbeille'))))) : h('p', {class: 'meta'}, 'Rien pour l’instant. Écrivez par exemple « Retiens que je livre seulement à Dakar », ou ajoutez-le ci-dessous.'),
      h('form', {class: 'assist-ajout', onsubmit: ajouter}, champ, h('button', {class: 'bouton', type: 'submit'}, iconePro('plus'), 'Ajouter')),
      msg,
      l.length ? h('button', {type: 'button', class: 'bouton bouton-discret', onclick: async () => {
        if (!confirm('Effacer définitivement tout ce que l’assistant retient de vous ?')) return;
        const {error: e2} = await sb.rpc('assistance_memoire_tout_oublier');
        if (e2) return msg.replaceChildren(alerte(erreurLisible(e2)));
        ouvrirMemoire();
      }}, iconePro('corbeille'), 'Tout oublier') : null);
  }
  const outil = (ico, libelle, action) => h('button', {type: 'button', class: 'assist-outil', 'aria-label': libelle, title: libelle, onclick: action}, iconePro(ico), h('span', {}, libelle));
  coque('messages', [h('section', {class: 'assist'},
    h('header', {class: 'assist-tete'},
      h('a', {href: '#messages', class: 'assist-ico', 'aria-label': 'Retour aux messages'}, iconePro('retour')),
      avatar(),
      h('div', {class: 'assist-titre'}, h('strong', {}, 'Assistant MAKCISS'), titreConv),
      h('div', {class: 'assist-outils'},
        outil('plus', 'Nouvelle', () => { choisir(null); fermerPanneau(); charger(); texte.focus(); }),
        outil('liste', 'Historique', () => panneau.hidden ? ouvrirHistorique() : fermerPanneau()),
        outil('livre', 'Mémoire', () => panneau.hidden ? ouvrirMemoire() : fermerPanneau()))),
    panneau, fil, etat, formulaire,
    h('p', {class: 'assist-note'}, iconePro('cadenas'), 'MAKCISS ne vous demandera jamais votre mot de passe ni un code reçu par SMS. Pour un compte bloqué, un paiement ou une arnaque, une personne de l’équipe prend le relais.'))]);
  charger();
  const canal = sb.channel('assistance-' + moi.id).on('postgres_changes', {event: 'INSERT', schema: 'public', table: 'assistance_messages', filter: 'profil_id=eq.' + moi.id}, p => { if (p.new && p.new.conversation_id === conv && !envoi) charger(); }).subscribe();
  window.addEventListener('hashchange', () => sb.removeChannel(canal), {once: true});
}
function blocAssistanceFondateur() {
  const zone = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…'));
  async function charger() {
    const {data, error} = await sb.rpc('assistance_fils');
    if (error) return zone.replaceChildren(alerte(erreurLisible(error)));
    const l = data || [];
    if (!l.length) return zone.replaceChildren(h('p', {class: 'meta'}, 'Aucune question des membres ces 30 derniers jours.'));
    zone.replaceChildren(h('p', {class: 'aide'}, 'L’IA répond tout de suite. Les fils marqués « À vous » attendent une personne : compte bloqué, paiement, arnaque, plainte.'),
      ...l.map(f => {
        const t = h('textarea', {rows: 3, maxlength: 3000, placeholder: 'Votre réponse au membre'});
        return h('details', {class: 'carte', open: f.a_traiter},
          h('summary', {class: 'ligne'}, h('strong', {}, f.nom || 'Membre'), h('span', {class: 'meta'}, ' · ' + f.role + (f.pays ? ' · ' + f.pays : '')), f.a_traiter ? h('span', {class: 'badge-confiance confiance-suspect'}, icone('main'), h('span', {}, 'À vous')) : null),
          h('div', {class: 'pile', style: 'margin-top:.6rem'}, ...f.messages.slice(-8).map(m => h('div', {class: 'msg-assist de-' + m.de}, h('span', {class: 'meta'}, m.de === 'membre' ? f.nom : m.de === 'fondateur' ? 'Vous' : 'IA' + (m.escalade ? ' · transmis' : '')), h('p', {}, m.texte)))),
          t, h('button', {class: 'bouton bouton-petit bouton-plein', type: 'button', onclick: async () => {
            const {error} = await sb.rpc('assistance_repondre_fondateur', {p_profil: f.profil_id, p_texte: t.value});
            if (error) return alert(error.message); toast('✅ Réponse envoyée'); charger();
          }}, ...texteAvecIcones('➤ Répondre')));
      }));
  }
  charger();
  return zone;
}

// ---------- Messagerie ----------
// Nombre de messages non lus par personne, comme dans une messagerie : il s'efface quand on ouvre la conversation
async function compterMessages() {
  const {data} = await sb.rpc('mes_non_lus'); if (!data) return new Map();
  nonLus = data.reduce((a, x) => a + Number(x.nombre), 0); majMessages();
  return new Map(data.map(x => [x.conversation_id, x]));
}
function majMessages() {
  document.querySelectorAll('.app-nav a[href="#messages"]').forEach(a => { a.querySelector('.pastille')?.remove(); if (nonLus) a.append(h('span', {class: 'pastille'}, nonLus > 99 ? '99+' : nonLus)); });
  majIcone();
}
// Le nombre rouge sur l'icône de l'application (téléphone et ordinateur)
function majIcone() {
  try { const n = Math.max(nbNotifs, nonLus); if (navigator.setAppBadge) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {}); } catch (e) {}
}
async function vueMessages() {
  const zone = h('div', {class: 'pile conversations'});
  const aide = h('a', {class: 'ligne-conv ligne-assistance', href: '#assistance'},
    h('span', {class: 'avatar-conv avatar-makciss', 'aria-hidden': 'true'}, '🆘'), h('div', {}, h('strong', {}, 'Assistance MAKCISS'), h('p', {class: 'meta'}, 'Réponse tout de suite, 24 h/24')), h('span', {class: 'chevron', 'aria-hidden': 'true'}, '›'));
  coque('messages', [h('div', {class: 'titre-vue'}, h('h1', {}, 'Messages')), ongletsClients('messages'), zone, aide]);
  const {data, error} = await sb.from('conversations').select('id, dernier_message_le, produit:produits(titre), commande:commandes(numero), participants(profil:contacts_profils(id, nom, entreprise, photo))').order('dernier_message_le', {ascending: false});
  if (error) return zone.replaceChildren(alerte(error.message));
  if (!data.length) return zone.replaceChildren(videEspace('messages'));
  const lus = await compterMessages(), TYPE_MSG = {appel: null, photo: '📷 Photo', document: '📄 Document', vocal: '🎤 Vocal', audio: '🎤 Vocal', video: '🎬 Vidéo'};
  const quand = d => { const x = new Date(d), j = new Date(); return x.toDateString() === j.toDateString() ? x.toLocaleTimeString(LOC, {hour: '2-digit', minute: '2-digit'}) : x.toLocaleDateString(LOC, {day: 'numeric', month: 'short'}); };
  zone.replaceChildren(...data.map(c => {
    const gens = c.participants.map(p => p.profil).filter(p => p && p.id !== moi.id);
    const autres = gens.map(p => p.entreprise || p.nom).join(', ') || 'Conversation', ph = gens.find(p => p.photo);
    const x = lus.get(c.id), nb = Number(x?.nombre || 0), apercu = x && (TYPE_MSG[x.dernier_type] || (x.dernier_type === 'appel' ? '📞 ' : '') + (x.dernier || ''));
    return h('a', {class: 'ligne-conv' + (nb ? ' non-lue' : ''), href: '#conversation/' + c.id},
      h('span', {class: 'avatar-conv', 'aria-hidden': 'true'}, ph ? h('img', {src: photoProfil(ph.photo), alt: ''}) : autres.slice(0, 1).toUpperCase()),
      h('div', {}, h('strong', {}, autres), h('p', {class: 'meta'}, c.commande ? '📦 Commande ' + c.commande.numero : c.produit ? '🏷️ ' + c.produit.titre : '💬 Discussion'), apercu ? h('p', {class: 'apercu-conv'}, apercu) : null),
      h('span', {class: 'fin-conv'}, h('span', {class: 'meta heure-conv'}, quand(c.dernier_message_le)), nb ? h('span', {class: 'nb-conv', 'aria-label': nb + ' message(s) non lu(s)'}, nb > 99 ? '99+' : nb) : null));
  }));
}

let canalConversation = null;
// Signaler ou bloquer l'autre personne, depuis la conversation
function barreBlocage(autre) {
  const z = h('div', {class: 'actions'}), msg = h('div'), signal = h('div');
  async function charger() {
    const {data, error} = await sb.from('blocages_membres').select('bloque_id').eq('bloque_id', autre).maybeSingle();
    if (error) return;
    z.replaceChildren(boutonSignaler({cible_profil: autre}, signal), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async e => {
      if (!data && !confirm('Bloquer ce membre ? Vous ne recevrez plus ses messages ni ses appels.')) return;
      e.currentTarget.disabled = true;
      const {error} = data ? await sb.from('blocages_membres').delete().eq('bloque_id', autre) : await sb.rpc('bloquer_membre', {p_profil: autre});
      msg.replaceChildren(error ? alerte(erreurLisible(error)) : ''); charger();
    }}, data ? 'Débloquer ce membre' : 'Bloquer ce membre'), data ? h('span', {class: 'meta'}, 'Vous avez bloqué ce membre.') : '');
  }
  charger(); return h('div', {}, z, signal, msg);
}
async function vueConversation(id) {
  if (canalConversation) { sb.removeChannel(canalConversation); canalConversation = null; }
  const {data: conv, error} = await sb.from('conversations').select('id, demande_id, produit:produits(id, titre), commande:commandes(numero), participants(profil:contacts_profils(id, nom, entreprise))').eq('id', id).single();
  if (error || !conv) return coque('messages', alerte('Conversation introuvable.'));
  const autres = conv.participants.map(p => p.profil).filter(p => p && p.id !== moi.id);
  const nomAutres = autres.map(p => p.entreprise || p.nom).join(', ') || 'Conversation';
  const fil = h('div', {class: 'fil', 'aria-live': 'polite'});
  const info = h('div');
  const texte = h('input', {type: 'text', placeholder: 'Écrire un message', 'aria-label': 'Message', autocomplete: 'off'});
  const photo = h('input', {type: 'file', accept: 'image/*', hidden: true, onchange: () => envoyerFichier(photo.files[0], 'photo')});
  const doc = h('input', {type: 'file', hidden: true, onchange: () => envoyerFichier(doc.files[0], 'document')});
  const micro = h('button', {class: 'icone-bouton', type: 'button', 'aria-label': 'Enregistrer un message vocal', onclick: () => basculerVocal()}, icone('micro'));
  const deja = new Set();
  const JOUR = d => new Date(d).toLocaleDateString(LOC, {weekday: 'long', day: 'numeric', month: 'long'});
  const enBas = () => { fil.scrollTop = fil.scrollHeight; };
  // Chaque message prend sa place selon l'heure d'envoi, même si sa photo ou son vocal arrive plus tard ; un trait marque chaque jour
  function placer(b, quand) {
    b.dataset.quand = quand; const t = +new Date(quand), suivant = [...fil.querySelectorAll('.bulle')].find(x => +new Date(x.dataset.quand) > t);
    fil.insertBefore(b, suivant || null); fil.querySelectorAll('.fil-jour').forEach(x => x.remove()); let avant = '';
    fil.querySelectorAll('.bulle').forEach(x => { const j = JOUR(x.dataset.quand); if (j !== avant) { x.before(h('div', {class: 'fil-jour'}, j)); avant = j; } }); enBas();
  }
  // Lecteur de vocal : bouton, barre et durée (les vocaux enregistrés dans un navigateur n'indiquent pas toujours leur durée)
  function lecteurVocal(url) {
    const a = new Audio(); a.preload = 'metadata'; a.src = url; let duree = 0, mesure = false;
    const mn = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'), temps = h('span', {}, '–:––'), barre = h('input', {type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Avancer dans le vocal'});
    const LIRE = 'M7 5v14l12-7z', PAUSE = 'M8 5v14M16 5v14', dessin = d => { const s = icone('stop'); s.firstChild.setAttribute('d', d); return s; };
    const b = h('button', {type: 'button', 'aria-label': 'Écouter le vocal', onclick: () => { if (a.paused) { document.querySelectorAll('.vocal').forEach(x => x.pause && x.pause()); a.play().catch(() => { temps.textContent = 'Illisible'; }); } else a.pause(); }}, dessin(LIRE));
    a.addEventListener('loadedmetadata', () => { if (isFinite(a.duration)) { duree = a.duration; temps.textContent = mn(duree); } else { mesure = true; a.currentTime = 1e7; } });
    a.addEventListener('durationchange', () => { if (mesure && isFinite(a.duration)) { mesure = false; duree = a.duration; a.currentTime = 0; temps.textContent = mn(duree); } });
    a.addEventListener('timeupdate', () => { if (mesure) return; if (duree) barre.value = a.currentTime / duree * 1000; if (!a.paused) temps.textContent = mn(a.currentTime); });
    a.addEventListener('play', () => { b.replaceChildren(dessin(PAUSE)); b.setAttribute('aria-label', 'Mettre en pause'); });
    a.addEventListener('pause', () => { b.replaceChildren(dessin(LIRE)); b.setAttribute('aria-label', 'Écouter le vocal'); });
    a.addEventListener('ended', () => { barre.value = 0; a.currentTime = 0; if (duree) temps.textContent = mn(duree); });
    a.addEventListener('error', () => { temps.textContent = 'Illisible ici'; });
    barre.addEventListener('input', () => { if (duree) a.currentTime = barre.value / 1000 * duree; });
    const z = h('div', {class: 'vocal'}, b, barre, temps); z.pause = () => a.pause(); return z;
  }

  async function ajouter(m) {
    if (deja.has(m.id)) return; deja.add(m.id);
    if ((m.masque_pour || []).includes(moi.id)) return;
    const b = h('div', {class: 'bulle' + (m.auteur_id === moi.id ? ' moi' : '') + (m.type === 'appel' ? ' bulle-appel' : '') + (m.type === 'assistant' ? ' assistant' : '')});
    // « Supprimer chez moi » : le message disparaît seulement chez moi ; il reste chez l'autre et au registre inaltérable.
    b.addEventListener('contextmenu', e => { e.preventDefault(); masquer(); });
    let appui; b.addEventListener('touchstart', () => { appui = setTimeout(masquer, 650); }, {passive: true});
    ['touchend', 'touchmove'].forEach(t => b.addEventListener(t, () => clearTimeout(appui), {passive: true}));
    async function masquer() {
      if (!confirm('Supprimer ce message chez vous ?\nIl restera chez l’autre personne et dans le registre MAKCISS (rien n’est jamais effacé).')) return;
      const {error} = await sb.rpc('masquer_message', {p_message: m.id});
      if (error) return alert(erreurLisible(error));
      b.remove();
    }
    if (m.type === 'assistant') b.append(h('span', {class: 'etiquette-assistant'}, '🤖 Assistant automatique MAKCISS'));
    if (m.fichier) {
      const {data} = await sb.storage.from('messages').createSignedUrl(m.fichier, 3600);
      const url = data && data.signedUrl;
      if (m.type === 'photo') b.append(h('a', {href: url, target: '_blank', rel: 'noopener'}, h('img', {src: url, alt: 'Photo envoyée', onload: enBas})));
      else if (m.type === 'vocal') b.append(lecteurVocal(url));
      else b.append(h('a', {href: url, target: '_blank', rel: 'noopener'}, icone('fichier'), ' ' + (m.nom_fichier || 'Document')));
    }
    if (m.type === 'appel') {
      const video = /vidéo/.test(m.contenu), manque = /sans réponse/.test(m.contenu), recu = m.auteur_id !== moi.id;
      b.classList.toggle('manque', manque && recu);
      b.append(h('div', {class: 'appel-ligne'}, h('span', {class: 'appel-rond'}, icone(video ? 'video' : 'telephone')), h('strong', {}, manque && recu ? (video ? 'Appel vidéo manqué' : 'Appel manqué') : m.contenu)));
      if (autres.length === 1) b.append(h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => appeler(autres[0], id, video)}, icone(video ? 'video' : 'telephone'), recu ? 'Rappeler' : 'Appeler encore'));
    } else if (m.contenu) b.append(h('div', {}, m.contenu), boutonLire(m.contenu));
    if (m.type === 'assistant' && conv.produit && /Commander/.test(m.contenu)) b.append(h('a', {class: 'bouton bouton-petit bouton-plein', href: '#produit/' + conv.produit.id}, 'Voir le produit et commander'));
    b.append(h('time', {datetime: m.envoye_le}, heure(m.envoye_le), m.auteur_id === moi.id && m.type !== 'appel' ? h('span', {class: 'coches', 'data-le': m.envoye_le}, '✓') : null));
    placer(b, m.envoye_le);
  }
  async function envoyer(champs) {
    const {data, error} = await sb.from('messages').insert({conversation_id: id, auteur_id: moi.id, ...champs}).select().single();
    if (error) return info.replaceChildren(alerte(error.message));
    info.replaceChildren(); ajouter(data);
  }
  async function envoyerFichier(f, type, nom) {
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) return info.replaceChildren(alerte('Fichier trop lourd (25 Mo maximum).'));
    info.replaceChildren(alerte('Envoi en cours…', 'info'));
    const propre = (nom || f.name || 'fichier').replace(/[^\w.-]/g, '_');
    const chemin = id + '/' + moi.id + '-' + Date.now() + '-' + propre;
    const {error} = await sb.storage.from('messages').upload(chemin, f, {contentType: f.type || undefined});
    if (error) return info.replaceChildren(alerte(error.message));
    envoyer({type, fichier: chemin, nom_fichier: nom || f.name});
  }
  let enregistreur = null, morceaux = [];
  async function basculerVocal() {
    if (enregistreur) { enregistreur.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) return info.replaceChildren(alerte('Ce navigateur ne permet pas d’enregistrer un message vocal.'));
    try {
      const flux = await navigator.mediaDevices.getUserMedia({audio: true});
      morceaux = [];
      // Un format lisible aussi sur iPhone, quand le navigateur sait l'enregistrer
      const format = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus'].find(x => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x));
      enregistreur = new MediaRecorder(flux, format ? {mimeType: format} : undefined);
      enregistreur.ondataavailable = e => e.data.size && morceaux.push(e.data);
      enregistreur.onstop = () => {
        flux.getTracks().forEach(t => t.stop());
        const type = enregistreur.mimeType || 'audio/webm';
        const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
        enregistreur = null; micro.classList.remove('enregistre'); micro.replaceChildren(icone('micro'));
        envoyerFichier(new Blob(morceaux, {type}), 'vocal', 'vocal.' + ext);
      };
      enregistreur.start(); micro.classList.add('enregistre'); micro.replaceChildren(icone('stop'));
      info.replaceChildren(alerte('Enregistrement… touchez le bouton rouge pour envoyer.', 'info'));
    } catch (e) { info.replaceChildren(alerte('Micro refusé : autorisez-le dans votre navigateur.')); }
  }

  coque('messages', [h('div', {class: 'chat'},
    h('div', {class: 'chat-haut'}, h('div', {style: 'margin-right:auto'}, h('h2', {}, nomAutres), h('p', {class: 'meta'}, conv.commande ? 'Commande ' + conv.commande.numero : conv.produit ? conv.produit.titre : '')),
      autres.length === 1 ? h('button', {class: 'icone-bouton appel', type: 'button', 'aria-label': 'Appel vidéo avec ' + nomAutres, onclick: () => appeler(autres[0], id, true)}, icone('video')) : null,
      autres.length === 1 ? h('button', {class: 'icone-bouton appel', type: 'button', 'aria-label': 'Appeler ' + nomAutres, onclick: () => appeler(autres[0], id)}, icone('telephone')) : null),
    autres.length === 1 && moi.role !== 'fondateur' ? barreBlocage(autres[0].id) : null,
    fil, info,
    h('form', {class: 'saisie', onsubmit: ev => { ev.preventDefault(); const t = texte.value.trim(); if (t) { envoyer({type: 'texte', contenu: t}); texte.value = ''; } }},
      photo, doc,
      h('button', {class: 'icone-bouton', type: 'button', 'aria-label': 'Envoyer une photo', onclick: () => photo.click()}, icone('photo')),
      h('button', {class: 'icone-bouton', type: 'button', 'aria-label': 'Envoyer un document', onclick: () => doc.click()}, icone('fichier')),
      texte, micro,
      h('button', {class: 'icone-bouton principal', type: 'submit', 'aria-label': 'Envoyer'}, icone('envoyer'))))]);

  const {data: msgs} = await sb.from('messages').select('*').eq('conversation_id', id).order('envoye_le').limit(300);
  await Promise.all((msgs || []).map(ajouter));
  const lire = () => sb.from('participants').update({lu_le: new Date().toISOString()}).eq('conversation_id', id).eq('profil_id', moi.id);
  await lire();
  // ✓ envoyé, ✓✓ lu
  async function cocher() {
    const {data} = await sb.from('participants').select('lu_le').eq('conversation_id', id).neq('profil_id', moi.id); const vu = Math.min(...(data || []).map(x => x.lu_le ? +new Date(x.lu_le) : 0));
    fil.querySelectorAll('.coches').forEach(c => { const lu = isFinite(vu) && +new Date(c.dataset.le) <= vu; c.textContent = lu ? '✓✓' : '✓'; c.classList.toggle('lu', lu); c.setAttribute('aria-label', lu ? 'lu' : 'envoyé'); });
  }
  cocher(); const minuteur = setInterval(() => fil.isConnected ? document.hidden || cocher() : clearInterval(minuteur), 10000);
  await sb.from('notifications').update({lu: true}).eq('lu', false).eq('lien', '#conversation/' + id);
  compterMessages(); compterNotifs();
  canalConversation = sb.channel('conv-' + id).on('postgres_changes', {event: 'INSERT', schema: 'public', table: 'messages', filter: 'conversation_id=eq.' + id}, async p => { await ajouter(p.new); if (p.new.auteur_id !== moi.id && !document.hidden) { await lire(); sb.from('notifications').update({lu: true}).eq('lu', false).eq('lien', '#conversation/' + id).then(compterNotifs); } }).subscribe();
}

let canalMessages = null;
function ecouterMessages() {
  if (canalMessages) return compterMessages();
  canalMessages = sb.channel('mes-messages').on('postgres_changes', {event: 'INSERT', schema: 'public', table: 'messages'}, p => {
    if (p.new.auteur_id === moi.id || location.hash === '#conversation/' + p.new.conversation_id) return;
    if (location.hash === '#messages') return vueMessages();
    compterMessages();
  }).subscribe();
  compterMessages();
}

// ---------- Double protection (code à 6 chiffres) ----------
function ecranSimple(titre, contenu) {
  racine.replaceChildren(h('div', {class: 'app'},
    h('header', {class: 'app-haut'}, h('div', {class: 'contenu'}, h('a', {class: 'logo', href: 'index.html'}, h('img', {src: 'assets/logo.svg', alt: '', width: 32, height: 32}), h('span', {}, 'MAKCISS CAPITAL')))),
    h('main', {class: 'app-corps', id: 'principal'}, h('div', {class: 'contenu'}, h('div', {class: 'titre-vue'}, h('h1', {}, titre)), contenu))));
}
function champCode() { return h('input', {name: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9]{6}', maxlength: 6, required: true, class: 'champ-code', 'aria-label': 'Code à 6 chiffres'}); }
async function afficherCodeConnexion() {
  const msg = h('div'), code = champCode();
  const form = h('form', {class: 'form carte', onsubmit: async ev => {
    ev.preventDefault(); msg.replaceChildren();
    try {
      const {data: f} = await sb.auth.mfa.listFactors();
      const facteur = f && f.totp && f.totp[0];
      if (!facteur) throw new Error('Aucune double protection trouvée.');
      const {error} = await sb.auth.mfa.challengeAndVerify({factorId: facteur.id, code: code.value.trim()});
      if (error) throw error;
      demarrer();
    } catch (e) { msg.replaceChildren(alerte(/invalid|Invalid/.test(e.message) ? 'Code incorrect. Regardez l’application et réessayez.' : erreurLisible(e))); code.value = ''; code.focus(); }
  }}, h('div', {class: 'grand-picto', style: 'margin:0 auto'}, icone('bouclier')),
    h('p', {style: 'text-align:center'}, 'Ouvrez votre application d’authentification et écrivez le code à 6 chiffres de MAKCISS CAPITAL.'),
    msg, code, h('button', {class: 'bouton bouton-indigo', type: 'submit'}, 'Valider'),
    h('button', {type: 'button', class: 'bascule', onclick: seDeconnecter}, 'Se déconnecter'));
  ecranSimple('Code de sécurité', form);
  code.focus();
}
async function blocDoubleProtection() {
  const zone = h('div', {class: 'carte bloc-securite'});
  const {data: f, error} = await sb.auth.mfa.listFactors();
  if (error) { zone.append(h('p', {class: 'meta'}, 'La double protection ne se charge pas. Réessayez dans un instant.')); return zone; }
  const actifs = (f.totp || []).filter(x => x.status === 'verified');
  if (actifs.length) {
    zone.append(h('div', {class: 'ligne'}, h('div', {}, h('strong', {}, '🛡 Double protection active'),
      h('p', {class: 'meta'}, 'Un code à 6 chiffres est demandé à chaque connexion.' + (moi.role === 'fondateur' ? ' Sans ce code, l’espace privé reste fermé.' : ''))),
      h('button', {class: 'bouton bouton-petit bouton-danger', onclick: async () => {
        if (!confirm('Retirer la double protection ? Votre compte sera moins protégé.')) return;
        const {error} = await sb.auth.mfa.unenroll({factorId: actifs[0].id});
        if (error) return alert(erreurLisible(error));
        vueSecurite();
      }}, 'Retirer')));
    return zone;
  }
  const msg = h('div');
  zone.append(h('strong', {}, '🛡 Protéger mon compte avec un code'),
    h('p', {class: 'meta'}, moi.role === 'fondateur'
      ? 'Fortement conseillé pour vous : même si quelqu’un vole votre mot de passe, il ne pourra pas ouvrir l’espace privé sans le code de votre téléphone.'
      : 'Même si quelqu’un vole votre mot de passe, il ne pourra pas entrer sans le code de votre téléphone.'),
    msg,
    h('button', {class: 'bouton bouton-petit bouton-indigo', onclick: async e => {
      e.target.disabled = true; e.target.textContent = 'Préparation…';
      for (const x of (f.all || []).filter(x => x.status !== 'verified')) await sb.auth.mfa.unenroll({factorId: x.id});
      const {data, error} = await sb.auth.mfa.enroll({factorType: 'totp', friendlyName: 'MAKCISS ' + Date.now()});
      if (error) { e.target.disabled = false; e.target.textContent = 'Activer'; return msg.replaceChildren(alerte(erreurLisible(error))); }
      e.target.hidden = true;
      const code = champCode();
      const form = h('form', {class: 'form', onsubmit: async ev => {
        ev.preventDefault();
        const {error} = await sb.auth.mfa.challengeAndVerify({factorId: data.id, code: code.value.trim()});
        if (error) return msg.replaceChildren(alerte('Code incorrect. Réessayez avec le code affiché maintenant.'));
        vueSecurite();
      }},
        h('p', {}, h('strong', {}, '1.'), ' Installez « Google Authenticator » (gratuit, App Store ou Play Store).'),
        h('p', {}, h('strong', {}, '2.'), ' Touchez ce bouton : il ajoute MAKCISS dans l’application.'),
        h('a', {class: 'bouton bouton-plein', href: data.totp.uri}, 'Ajouter dans Google Authenticator'),
        h('details', {class: 'autre-methode'}, h('summary', {}, 'Le bouton ne marche pas ? Autres façons'),
          h('p', {}, 'Dans Google Authenticator : « + », puis « Saisir une clé de configuration ». Nom : MAKCISS. Clé :'),
          h('div', {class: 'ligne'}, h('code', {class: 'cle-mfa'}, data.totp.secret),
            h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async ev => { try { await navigator.clipboard.writeText(data.totp.secret); ev.target.textContent = 'Copiée'; } catch (x) {} }}, 'Copier')),
          h('p', {}, 'Depuis un autre téléphone, vous pouvez aussi scanner ce code :'),
          h('img', {src: data.totp.qr_code, alt: 'Code QR', class: 'qr-mfa'})),
        h('p', {}, h('strong', {}, '3.'), ' Revenez ici et écrivez le code à 6 chiffres affiché pour MAKCISS (il change toutes les 30 secondes) :'), code,
        h('button', {class: 'bouton bouton-plein', type: 'submit'}, 'Activer la double protection'));
      msg.replaceChildren(form);
    }}, 'Activer'));
  return zone;
}

// ---------- Notifications ----------
let nbNotifs = 0;
async function compterNotifs() {
  const {count} = await sb.from('notifications').select('id', {count: 'exact', head: true}).eq('lu', false);
  nbNotifs = count || 0; majCloche();
}
function majCloche() {
  document.querySelectorAll('.cloche-nb:not(.panier-nb):not(.cote-nb)').forEach(e => { e.textContent = nbNotifs > 99 ? '99+' : nbNotifs; e.hidden = !nbNotifs; });
  majIcone();
}
let canalNotifs = null;
function ecouterNotifs() {
  if (canalNotifs) sb.removeChannel(canalNotifs);
  canalNotifs = sb.channel('mes-notifs').on('postgres_changes', {event: 'INSERT', schema: 'public', table: 'notifications', filter: 'profil_id=eq.' + moi.id}, p => {
    nbNotifs++; majCloche();
    if (location.hash === '#notifications') return vueNotifications();
    const n = p.new;
    const t = h('a', {class: 'toast', href: n.lien || '#notifications', role: 'status', onclick: () => t.remove()}, icone('cloche'), h('span', {}, h('strong', {}, n.titre), n.corps ? h('span', {}, n.corps) : null));
    document.querySelector('.toast')?.remove(); document.body.append(t); setTimeout(() => t.remove(), 6000);
  }).subscribe();
  compterNotifs();
}
let nbPanier = 0;
// Panier de démonstration pour les produits EXEMPLE : il se remplit comme un vrai panier, mais rien n'est commandé ni payé.
const PANIER_DEMO = 'mk-panier-demo';
let panierDemoMemoire = [];
function lirePanierDemo() { try { return JSON.parse(localStorage.getItem(PANIER_DEMO) || '[]'); } catch (e) { return panierDemoMemoire; } }
function ecrirePanierDemo(l) { panierDemoMemoire = l; try { localStorage.setItem(PANIER_DEMO, JSON.stringify(l)); } catch (e) {} }
function ajouterPanierDemo(e, quantite = 1) {
  const l = lirePanierDemo(), x = l.find(y => y.id === e.id);
  if (x) x.quantite += quantite; else l.unshift({id: e.id, titre: e.titre, prix: e.prix, devise: e.devise, unite: e.unite, quantite});
  ecrirePanierDemo(l.slice(0, 50)); compterPanier();
}
// Petit bouton panier posé sur une carte du catalogue (il n'ouvre pas la fiche)
function boutonPanierRapide(ajouter) {
  const b = h('span', {class: 'ajout-rapide', role: 'button', tabindex: '0', 'aria-label': 'Ajouter au panier'}, icone('panier'));
  const agir = async ev => {
    ev.preventDefault(); ev.stopPropagation();
    const err = await ajouter();
    if (err) return toast(erreurLisible(err));
    b.classList.add('ajoute'); b.replaceChildren(iconePro('ok')); toast('Ajouté au panier');
    setTimeout(() => { b.classList.remove('ajoute'); b.replaceChildren(icone('panier')); }, 1400);
  };
  b.addEventListener('click', agir); b.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') agir(ev); });
  return b;
}
function toast(texte) {
  document.querySelector('.toast')?.remove();
  const t = h('div', {class: 'toast', role: 'status'}, h('span', {}, texte)); document.body.append(t); setTimeout(() => t.remove(), 2200);
}
async function compterPanier() {
  if (!moi) return;
  const {count} = await sb.from('panier').select('produit_id', {count: 'exact', head: true}).eq('profil_id', moi.id);
  nbPanier = (count || 0) + lirePanierDemo().reduce((a, x) => a + 1, 0);
  document.querySelectorAll('.panier-nb').forEach(e => { e.textContent = nbPanier; e.hidden = !nbPanier; });
}
function boutonPanier() {
  if (espace() !== 'acheteur' && !FOURNISSEURS_DE[espace()]) return null;
  setTimeout(compterPanier, 0);
  return h('a', {class: 'aide-rond cloche', href: '#panier', 'aria-label': 'Mon panier'}, icone('panier'), h('span', {class: 'cloche-nb panier-nb', hidden: !nbPanier}, nbPanier));
}
function boutonCloche() {
  return h('a', {class: 'aide-rond cloche', href: '#notifications', 'aria-label': 'Notifications'}, icone('cloche'), h('span', {class: 'cloche-nb', hidden: !nbNotifs}, nbNotifs));
}
const ICONE_NOTIF = {video: 'tv', appel: 'telephone', message: 'messages', commande: 'commandes', livraison: 'livrer', produit: 'vendre', publicite: 'pub', identite: 'verification', validation: 'prive', signalement: 'alerte', alerte: 'alerte', argent: 'argent', invitation: 'profil', opportunite: 'catalogue'};
async function vueNotifications(cote) {
  if (!['tv', 'boutique'].includes(cote)) cote = null;
  const zone = h('div', {class: 'pile'}), filtres = h('div', {class: 'cc-onglets'});
  coque('notifications', [cote ? hautTV(cote === 'tv' ? 'Notifications de la TV' : 'Notifications de la boutique', cote === 'tv' ? '#profil' : '#vendeur/' + moi.id) : h('div', {class: 'titre-vue'}, h('h1', {}, '🔔 Notifications')), cote ? '' : filtres, zone, h('details', {class: 'carte explication'}, h('summary', {}, '🔔 Recevoir les notifications sur le téléphone'), blocPush())]);
  let demande = sb.from('notifications').select('*'); if (cote) demande = notifsCote(demande, cote);
  const {data, error} = await demande.order('cree_le', {ascending: false}).limit(100);
  if (error) return zone.replaceChildren(alerte(erreurLisible(error)));
  // Familles de notifications, chacune avec son icône
  const FAMILLES = [['tout', '📋 Tout', () => true], ['achats', '📦 Commandes', n => ['commande', 'livraison', 'produit'].includes(n.type)], ['messages', '💬 Messages', n => ['message', 'appel'].includes(n.type)],
    ['argent', '💶 Argent', n => n.type === 'argent'], ['autres', '🔔 Autres', n => !['commande', 'livraison', 'produit', 'message', 'appel', 'argent'].includes(n.type)]];
  const nonLues = new Set(data.filter(n => !n.lu).map(n => n.id));
  let choix = 'tout';
  const jour = d => { const x = new Date(d), a = new Date(); const diff = Math.floor((new Date(a.toDateString()) - new Date(x.toDateString())) / 864e5);
    return diff === 0 ? 'Aujourd’hui' : diff === 1 ? 'Hier' : diff < 7 ? 'Cette semaine' : 'Plus ancien'; };
  const dessiner = () => {
    filtres.replaceChildren(...FAMILLES.map(([k, t, f]) => { const n = data.filter(f).length, neuf = data.filter(x => nonLues.has(x.id) && f(x)).length; return n || k === 'tout' ? h('button', {type: 'button', class: 'cc-onglet' + (k === choix ? ' actif' : ''), onclick: () => { choix = k; dessiner(); }}, t, neuf ? h('span', {class: 'nb-conv'}, String(neuf)) : null) : null; }).filter(Boolean));
    const l = data.filter(FAMILLES.find(f => f[0] === choix)[2]);
    if (!l.length && cote) return zone.replaceChildren(vide('Rien de nouveau', cote === 'tv' ? 'Vos nouveaux abonnés, les j’aime et les commentaires arrivent ici.' : 'Vos commandes, vos messages et vos paiements arrivent ici.'));
    if (!l.length) return zone.replaceChildren(videIcones('🔔', 'Rien ici pour le moment', [['📦', 'Vos commandes', '#commandes'], ['💬', 'Vos messages', '#messages'], ['💶', 'Vos paiements', '#portefeuille']]));
    const groupes = []; l.forEach(n => { const g = jour(n.cree_le); let G = groupes.find(x => x[0] === g); if (!G) groupes.push(G = [g, []]); G[1].push(n); });
    zone.replaceChildren(...groupes.flatMap(([g, ns]) => [h('h2', {class: 'titre-groupe'}, g), h('div', {class: 'groupe-menu'}, ns.map(n => h('a', {class: 'ligne-notif' + (nonLues.has(n.id) ? ' non-lue' : ''), href: n.lien || '#notifications'},
      h('span', {class: 'sect-ico'}, icone(ICONE_NOTIF[n.type] || 'cloche')),
      h('span', {class: 'notif-texte'}, h('strong', {}, n.titre), n.corps ? h('span', {class: 'notif-corps'}, n.corps) : null),
      h('span', {class: 'meta heure-conv'}, new Date(n.cree_le).toLocaleTimeString(LOC, {hour: '2-digit', minute: '2-digit'})))))]));
  };
  dessiner();
  if (nonLues.size) { const u = sb.from('notifications').update({lu: true}); await (cote ? u.in('id', [...nonLues]) : u.eq('lu', false)); nbNotifs = cote ? Math.max(0, nbNotifs - nonLues.size) : 0; majCloche(); }
}
// Notifications sur le téléphone (même application fermée)
const pushPossible = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && CFG.vapidPublic;
const estIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const estInstallee = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function cleEnOctets(b64) { const p = '='.repeat((4 - b64.length % 4) % 4); const r = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); }
async function activerPush(msg) {
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', {scope: '/'});
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return msg.replaceChildren(alerte('Notifications refusées. Pour les autoriser : réglages du navigateur, Notifications, makcisscapital.com.', 'info'));
    let abo = await reg.pushManager.getSubscription();
    if (!abo) abo = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: cleEnOctets(CFG.vapidPublic)});
    const j = abo.toJSON();
    const {error} = await sb.rpc('appareil_a_moi', {p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_appareil: navigator.userAgent});
    if (error) throw error;
    msg.replaceChildren(alerte('Notifications activées sur cet appareil.', 'ok'));
  } catch (e) { msg.replaceChildren(alerte('Activation impossible : ' + erreurLisible(e))); }
}
function blocPush() {
  if (!pushPossible()) {
    if (estIOS() && !estInstallee()) return h('div', {class: 'carte bloc-push'}, h('strong', {}, 'Recevoir les notifications sur iPhone'),
      h('p', {}, 'Touchez le bouton Partager de Safari (carré avec une flèche), puis « Sur l’écran d’accueil ». Ouvrez MAKCISS depuis l’icône, puis revenez ici.'));
    return null;
  }
  if (Notification.permission === 'granted') {
    navigator.serviceWorker.getRegistration('/').then(r => r && r.pushManager.getSubscription()).then(a => { if (!a) activerPush(h('div')); });
    return null;
  }
  const msg = h('div');
  return h('div', {class: 'carte bloc-push'}, h('div', {class: 'ligne'}, h('div', {}, h('strong', {}, 'Être prévenu sur ce téléphone'),
    h('p', {class: 'meta'}, 'Messages, commandes, livraisons : même quand l’application est fermée.')),
    h('button', {class: 'bouton bouton-petit bouton-plein', onclick: () => activerPush(msg)}, icone('cloche'), 'Activer')), msg);
}

// ---------- Appels audio et vidéo (WebRTC). La base fait sonner, note la réponse et l'appel manqué ; le son et l'image passent d'un appareil à l'autre ----------
const ICE = {iceServers: [{urls: 'stun:stun.l.google.com:19302'}, {urls: 'stun:stun1.l.google.com:19302'}]};
let appel = null, sonne = null, sonnerie = null;
function ecouterAppels() {
  if (canalPerso) sb.removeChannel(canalPerso);
  canalPerso = sb.channel('appels-' + moi.id)
    .on('postgres_changes', {event: 'INSERT', schema: 'public', table: 'appels_membres', filter: 'pour=eq.' + moi.id}, chercherAppel)
    .on('postgres_changes', {event: 'UPDATE', schema: 'public', table: 'appels_membres'}, ({new: a}) => {
      if (sonne && sonne.id === a.id && a.etat !== 'sonne') { sonne = null; arreterSonnerie(); if (a.etat === 'manque') messageAppel('Appel manqué'); else fermerEcran(); }
      if (appel && appel.id === a.id && appel.appelant && a.etat === 'refuse') terminer('Appel refusé', 'refusé');
    }).subscribe();
  chercherAppel();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && moi) chercherAppel(); });
async function chercherAppel() {
  const {data} = await sb.rpc('appel_en_cours'), a = data && data[0];
  if (!a || appel || (sonne && sonne.id === a.id)) return;
  sonne = a; sonner('arrivee');
  const repondre = video => { if (sonne !== a) return; sonne = null; arreterSonnerie(); rejoindre({id: a.id, nom: a.nom, conversation: a.conversation_id, video}, true); };
  afficherEcranAppel(a.nom, a.video ? 'Appel vidéo…' : 'Appel audio…', [
    boutonAppel('telephone', 'Refuser', () => { sonne = null; arreterSonnerie(); sb.rpc('appel_etat', {p_id: a.id, p_etat: 'refuse'}).then(() => {}); fermerEcran(); }, 'rouge'),
    a.video ? boutonAppel('telephone', 'Sans caméra', () => repondre(false)) : null,
    boutonAppel(a.video ? 'video' : 'telephone', 'Accepter', () => repondre(a.video), 'accepter')]);
  setTimeout(() => { if (sonne === a) { sonne = null; arreterSonnerie(); messageAppel('Appel manqué'); } }, 50000);
}
// Sonnerie du téléphone, et tonalité d'attente chez celui qui appelle
function sonner(genre) {
  arreterSonnerie();
  const s = sonnerie = {ctx: null, t: null};
  try { s.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
  const bip = () => {
    if (genre === 'arrivee' && navigator.vibrate) try { navigator.vibrate([400, 200, 400]); } catch (e) {}
    if (!s.ctx) return; const d = s.ctx.currentTime;
    (genre === 'arrivee' ? [[0, 660], [.22, 880], [.6, 660], [.82, 880]] : [[0, 425]]).forEach(([q, f]) => {
      const o = s.ctx.createOscillator(), g = s.ctx.createGain(), l = genre === 'arrivee' ? .2 : 1; o.frequency.value = f; o.connect(g); g.connect(s.ctx.destination);
      g.gain.setValueAtTime(0, d + q); g.gain.linearRampToValueAtTime(genre === 'arrivee' ? .25 : .08, d + q + .02); g.gain.setValueAtTime(genre === 'arrivee' ? .25 : .08, d + q + l - .03); g.gain.linearRampToValueAtTime(0, d + q + l); o.start(d + q); o.stop(d + q + l);
    });
  };
  bip(); s.t = setInterval(bip, genre === 'arrivee' ? 2200 : 4000);
}
function arreterSonnerie() { if (!sonnerie) return; clearInterval(sonnerie.t); try { sonnerie.ctx && sonnerie.ctx.close(); } catch (e) {} try { navigator.vibrate && navigator.vibrate(0); } catch (e) {} sonnerie = null; }
function boutonAppel(ico, texte, action, genre = '') {
  return h('button', {type: 'button', class: 'rond-appel ' + genre, onclick: action}, h('span', {class: 'rond-ico'}, icone(ico)), h('span', {class: 'rond-texte'}, texte));
}
// L'écran reste le même pendant tout l'appel : seuls les textes et les boutons changent, pour ne jamais couper l'image
function afficherEcranAppel(titre, texte, boutons) {
  let e = document.getElementById('ecran-appel');
  if (!e) {
    e = h('div', {class: 'ecran-appel', id: 'ecran-appel', role: 'dialog', 'aria-modal': 'true'},
      h('div', {class: 'zone-video', id: 'zone-video'}), h('div', {class: 'appel-tete'}, h('span', {class: 'appel-avatar', 'aria-hidden': 'true'}), h('h2', {}), h('p', {id: 'appel-etat', role: 'status'})), h('div', {class: 'boutons'}));
    document.body.append(e);
  }
  e.setAttribute('aria-label', titre);
  e.querySelector('h2').textContent = titre; e.querySelector('.appel-avatar').textContent = titre.slice(0, 1).toUpperCase();
  e.querySelector('#appel-etat').textContent = texte;
  e.querySelector('.boutons').replaceChildren(...boutons.filter(Boolean));
}
function fermerEcran() { document.getElementById('ecran-appel')?.remove(); }
function messageAppel(t) { afficherEcranAppel(t, '', [boutonAppel('stop', 'Fermer', fermerEcran)]); const e = document.getElementById('ecran-appel'); setTimeout(() => { if (!appel && !sonne && e.isConnected) fermerEcran(); }, 2500); }
const HAUT_PARLEUR = 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11', RETOURNER = 'M4 7h11l-3-3M20 17H9l3 3M4 7v4M20 17v-4';
const iconeTrait = d => { const s = icone('stop'); s.firstChild.setAttribute('d', d); return s; };
async function boutonsEnAppel() {
  const a = appel; if (!a) return;
  const bascule = (ico, texte, inactif, coupe, agir) => { const b = boutonAppel(ico, coupe ? inactif : texte, async () => { await agir(); boutonsEnAppel(); }, coupe ? 'coupe' : ''); b.setAttribute('aria-pressed', String(coupe)); return b; };
  // Haut-parleur : seulement si ce téléphone laisse l'application choisir la sortie du son
  let sorties = [];
  if (a.son.setSinkId) try { sorties = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audiooutput'); } catch (e) {}
  if (appel !== a) return;
  const hp = sorties.length > 1 ? boutonAppel('stop', /speaker|haut/i.test(sorties[a.sortie || 0]?.label || '') ? 'Haut-parleur ✓' : 'Haut-parleur', async () => {
    a.sortie = ((a.sortie || 0) + 1) % sorties.length; try { await a.son.setSinkId(sorties[a.sortie].deviceId); toast('Son : ' + (sorties[a.sortie].label || 'sortie ' + (a.sortie + 1))); } catch (e) { toast('Cette sortie ne répond pas'); } boutonsEnAppel(); }) : null;
  if (hp) hp.querySelector('.rond-ico').replaceChildren(iconeTrait(HAUT_PARLEUR));
  const tourner = a.camera ? boutonAppel('stop', 'Retourner', () => ouvrirCamera(a.face === 'user' ? 'environment' : 'user')) : null;
  if (tourner) tourner.querySelector('.rond-ico').replaceChildren(iconeTrait(RETOURNER));
  const b = [bascule('micro', 'Micro', 'Micro coupé', !a.micro.enabled, () => { a.micro.enabled = !a.micro.enabled; }), hp,
    bascule('video', 'Caméra', 'Caméra', !a.camera, () => a.camera ? fermerCamera() : ouvrirCamera(a.face)), tourner, boutonAppel('telephone', 'Raccrocher', () => terminer(), 'rouge')];
  document.querySelector('#ecran-appel .boutons')?.replaceChildren(...b.filter(Boolean));
}
// Passer de l'appel audio à l'appel vidéo, sans raccrocher
async function ouvrirCamera(face) {
  const a = appel; if (!a) return;
  a.camera?.stop();
  let t; try { t = (await navigator.mediaDevices.getUserMedia({video: {facingMode: face, width: {ideal: 1280}, height: {ideal: 720}}})).getVideoTracks()[0]; }
  catch (e) { a.camera = null; toast('Caméra refusée : autorisez-la dans le navigateur'); montrerVideo(); return; }
  if (appel !== a) return t.stop();
  a.camera = t; a.face = face; if (a.envoiVideo) await a.envoiVideo.replaceTrack(t);
  a.canal.send({type: 'broadcast', event: 'camera', payload: {on: true}}); montrerVideo();
}
async function fermerCamera() {
  const a = appel; if (!a) return; a.camera?.stop(); a.camera = null; if (a.envoiVideo) await a.envoiVideo.replaceTrack(null);
  a.canal.send({type: 'broadcast', event: 'camera', payload: {on: false}}); montrerVideo();
}
function montrerVideo() {
  const a = appel, e = document.getElementById('ecran-appel'); if (!a || !e) return;
  const locale = a.camera ? h('video', {autoplay: true, playsinline: true, class: 'video-locale' + (a.cameraDistante ? '' : ' seule') + (a.face === 'user' ? '' : ' dos')}) : null;
  if (locale) { locale.muted = true; locale.srcObject = new MediaStream([a.camera]); }
  e.classList.toggle('en-video', !!(a.camera || a.cameraDistante));
  e.querySelector('#zone-video').replaceChildren(...[a.cameraDistante ? a.image : null, locale].filter(Boolean));
  if (a.cameraDistante) a.image.play().catch(() => {});
}
async function appeler(autre, conversation, video = false) {
  if (appel || sonne) return;
  const nom = autre.entreprise || autre.nom;
  afficherEcranAppel(nom, 'Appel…', [boutonAppel('telephone', 'Raccrocher', () => appel ? terminer() : fermerEcran(), 'rouge')]);
  await rejoindre({id: crypto.randomUUID(), nom, conversation, video}, false);
}
async function rejoindre(info, appele) {
  let flux, camera = null;
  try { flux = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true}}); }
  catch (e) {
    if (appele) sb.rpc('appel_etat', {p_id: info.id, p_etat: 'refuse'}).then(() => {});
    return afficherEcranAppel('Micro indisponible', 'Autorisez le micro pour ce site dans les réglages du navigateur, puis rappelez.', [boutonAppel('stop', 'Fermer', fermerEcran)]);
  }
  if (info.video) try { camera = (await navigator.mediaDevices.getUserMedia({video: {facingMode: 'user', width: {ideal: 1280}, height: {ideal: 720}}})).getVideoTracks()[0]; } catch (e) { toast('Caméra refusée : appel audio'); }
  if (!document.getElementById('ecran-appel')) { flux.getTracks().forEach(t => t.stop()); camera?.stop(); return; } // raccroché pendant l'autorisation
  const pc = new RTCPeerConnection(ICE), micro = flux.getAudioTracks()[0], son = h('audio', {autoplay: true}), image = h('video', {autoplay: true, playsinline: true, class: 'video-distante'}), glaces = [];
  image.muted = true; document.body.append(son); son.srcObject = new MediaStream(); image.srcObject = new MediaStream();
  const canal = sb.channel('appel-' + info.id, {config: {broadcast: {self: false}}});
  const a = appel = {id: info.id, nom: info.nom, pc, flux, micro, camera, face: 'user', son, image, canal, video: !!info.video, cameraDistante: false, debut: null, conversation: info.conversation, appelant: !appele, envoiVideo: null};
  const dire = (event, payload) => canal.send({type: 'broadcast', event, payload});
  if (!appele) { pc.addTransceiver(micro, {direction: 'sendrecv'}); a.envoiVideo = pc.addTransceiver('video', {direction: 'sendrecv'}).sender; if (camera) a.envoiVideo.replaceTrack(camera); }
  pc.ontrack = e => { const el = e.track.kind === 'audio' ? son : image; el.srcObject.addTrack(e.track); el.play().catch(() => {}); };
  pc.onicecandidate = e => e.candidate && dire('ice', e.candidate.toJSON());
  pc.onconnectionstatechange = () => {
    const s = pc.connectionState; if (appel !== a) return; clearTimeout(a.coupure);
    if (s === 'connected') {
      if (!a.debut) { a.debut = Date.now(); clearTimeout(a.delai); arreterSonnerie(); boutonsEnAppel(); dire('camera', {on: !!a.camera}); }
      const mn = () => { const n = Math.floor((Date.now() - a.debut) / 1000), z = document.querySelector('#appel-etat'); if (z) z.textContent = Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };
      clearInterval(a.horloge); a.horloge = setInterval(mn, 1000); mn(); montrerVideo();
    }
    if (s === 'disconnected') { clearInterval(a.horloge); const z = document.querySelector('#appel-etat'); if (z) z.textContent = 'Réseau faible, nouvelle tentative…'; a.coupure = setTimeout(() => terminer('Connexion perdue'), 12000); }
    if (s === 'failed') terminer(a.debut ? 'Connexion perdue' : 'Le réseau bloque l’appel. Essayez en Wi-Fi.');
  };
  const poser = async d => { await pc.setRemoteDescription(d); for (const g of glaces.splice(0)) await pc.addIceCandidate(g).catch(() => {}); };
  canal.on('broadcast', {event: 'offre'}, async ({payload}) => {
    if (!appele) return; await poser(payload);
    for (const t of pc.getTransceivers()) { t.direction = 'sendrecv'; if (t.receiver.track.kind === 'audio') await t.sender.replaceTrack(micro); else { a.envoiVideo = t.sender; if (a.camera) await t.sender.replaceTrack(a.camera); } }
    await pc.setLocalDescription(await pc.createAnswer()); dire('reponse', pc.localDescription.toJSON());
  }).on('broadcast', {event: 'reponse'}, ({payload}) => { if (!appele) poser(payload); })
    .on('broadcast', {event: 'ice'}, ({payload}) => { if (pc.remoteDescription) pc.addIceCandidate(payload).catch(() => {}); else glaces.push(payload); })
    .on('broadcast', {event: 'camera'}, ({payload}) => { a.cameraDistante = !!payload.on; if (payload.on) a.video = true; montrerVideo(); })
    .on('broadcast', {event: 'pret'}, async () => {
      if (appele || a.offre) return; a.offre = true; arreterSonnerie(); const z = document.querySelector('#appel-etat'); if (z) z.textContent = 'Connexion…';
      await pc.setLocalDescription(await pc.createOffer()); dire('offre', pc.localDescription.toJSON());
    })
    .on('broadcast', {event: 'fin'}, () => { if (appel === a) terminer('Appel terminé'); });
  await new Promise(r => canal.subscribe(s => s === 'SUBSCRIBED' && r()));
  if (appel !== a) return;
  if (appele) {
    const {data: e} = await sb.rpc('appel_etat', {p_id: info.id, p_etat: 'accepte'});
    if (e !== 'accepte') return terminer('Appel manqué');
    afficherEcranAppel(info.nom, 'Connexion…', [boutonAppel('telephone', 'Raccrocher', () => terminer(), 'rouge')]); montrerVideo(); dire('pret', {});
    a.delai = setTimeout(() => appel === a && !a.debut && terminer('Le réseau bloque l’appel. Essayez en Wi-Fi.'), 25000);
  } else {
    const {error} = await sb.rpc('appel_lancer', {p_id: info.id, p_conversation: info.conversation, p_video: a.video});
    if (error) { a.sansTrace = true; return terminer(erreurLisible(error)); }
    if (appel !== a) return sb.rpc('appel_etat', {p_id: info.id, p_etat: 'fini'}).then(() => {});
    const z = document.querySelector('#appel-etat'); if (z) z.textContent = 'Ça sonne…'; montrerVideo(); sonner('attente');
    a.delai = setTimeout(() => appel === a && !a.debut && terminer(a.offre ? 'Le réseau bloque l’appel. Essayez en Wi-Fi.' : 'Pas de réponse'), 45000);
  }
}
async function terminer(message, motif) {
  if (!appel) { fermerEcran(); return; }
  const a = appel; appel = null; arreterSonnerie();
  clearTimeout(a.delai); clearTimeout(a.coupure); clearInterval(a.horloge);
  try { await Promise.race([a.canal.send({type: 'broadcast', event: 'fin', payload: {}}), new Promise(r => setTimeout(r, 600))]); } catch (e) {}
  a.pc.close(); a.flux.getTracks().forEach(t => t.stop()); a.camera?.stop(); a.son.srcObject = null; a.son.remove(); sb.removeChannel(a.canal);
  if (message) messageAppel(message); else fermerEcran();
  if (a.sansTrace) return;
  await sb.rpc('appel_etat', {p_id: a.id, p_etat: 'fini'});
  if (a.appelant) {
    const duree = a.debut ? Math.max(1, Math.round((Date.now() - a.debut) / 1000)) : 0, genre = a.video ? 'Appel vidéo' : 'Appel audio';
    await sb.from('messages').insert({conversation_id: a.conversation, auteur_id: moi.id, type: 'appel',
      contenu: duree ? genre + ', ' + (duree >= 60 ? Math.floor(duree / 60) + ' min ' : '') + (duree % 60) + ' s' : genre + (motif === 'refusé' ? ' refusé' : a.offre ? ' : réseau bloqué' : ' sans réponse')});
  }
}

// ---------- Espace vendeur ----------
async function vueVendre(onglet) {
  if (moi.role !== 'vendeur') return vueCatalogue();
  const zone = h('div', {class: 'pile'}), msg = h('div'), gros = VEND_EN_GROS();
  if (moi.statut !== 'actif') return coque('vendre', [h('div', {class: 'titre-vue'}, h('h1', {}, 'Mes produits')), alerte('Votre compte vendeur est en vérification. Vous pourrez publier dès qu’il sera activé.', 'info')]);
  const photos = h('input', {type: 'file', name: 'photos', accept: 'image/*', multiple: true});
  const imagesIA = [], zoneIA = h('div', {class: 'aide-ia-produit'}), apercusIA = h('div', {class: 'apercus-ia'});
  const form = h('form', {class: 'form carte', onsubmit: async ev => {
    ev.preventDefault(); const f = new FormData(form), bouton = form.querySelector('button[type=submit]');
    bouton.disabled = true; msg.replaceChildren(alerte('Envoi en cours…', 'info'));
    const chemins = [];
    for (const fichier of [...photos.files].slice(0, 6)) {
      const chemin = moi.id + '/' + Date.now() + '-' + chemins.length + '.jpg';
      let corps; try { corps = await compresser(fichier, PHOTO_MINI); } catch (e) { bouton.disabled = false; return msg.replaceChildren(alerte(/trop petite/.test(e.message) ? fichier.name + ' : ' + e.message : 'Photo illisible : ' + fichier.name)); }
      const {error} = await sb.storage.from('produits').upload(chemin, corps, {contentType: 'image/jpeg'});
      if (error) { bouton.disabled = false; return msg.replaceChildren(alerte(error.message)); }
      chemins.push(chemin);
    }
    chemins.push(...imagesIA.slice(0, Math.max(0, 6 - chemins.length)));
    const {error} = await sb.from('produits').insert({vendeur_id: moi.id, titre: f.get('titre'), description: f.get('description'), rayon: f.get('rayon'), categorie: secteurDe(f.get('rayon')),
      prix: +f.get('prix'), devise: f.get('devise'), unite: f.get('unite'), stock_disponible: f.get('stock') ? +f.get('stock') : null, quantite_min: Math.max(1, +f.get('quantite_min') || 1),
      pays_livraison: String(f.get('pays')).split(',').map(s => s.trim()).filter(Boolean), photos: chemins,
      livraison_mode: f.get('livraison_mode'), livraison_prix: Math.max(0, Number(String(f.get('livraison_prix') || '0').replace(',', '.')) || 0), delai_min: f.get('delai_min') ? +f.get('delai_min') : null, delai_max: f.get('delai_max') ? +f.get('delai_max') : null});
    bouton.disabled = false;
    if (error) return msg.replaceChildren(alerte(error.message));
    form.reset(); imagesIA.length = 0; apercusIA.replaceChildren(); msg.replaceChildren(); info.replaceChildren(alerte('Produit envoyé. MAKCISS le vérifie, puis il apparaît au marché et dans votre boutique. Vous serez prévenu.', 'ok')); await charger(); ouvrir('produits');
  }},
    h('h2', {style: 'font-size:1.3rem'}, gros ? 'Ajouter au catalogue en gros' : 'Ajouter un produit'),
    h('label', {}, 'Titre', h('input', {name: 'titre', required: true, minlength: 3, maxlength: 140})),
    h('label', {}, 'Description', h('textarea', {name: 'description', rows: 4})),
    h('label', {}, 'Catégorie', choixRayon()),
    h('div', {style: 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:.6rem'},
      h('label', {}, 'Prix', h('input', {name: 'prix', type: 'number', min: 0, step: '0.01', required: true})),
      h('label', {}, 'Devise', h('select', {name: 'devise'}, DEVISES.map(d => h('option', {}, d)))),
      h('label', {}, 'Unité', h('input', {name: 'unite', value: 'pièce', required: true}))),
    h('label', {}, 'Quantité disponible', h('input', {name: 'stock', type: 'number', min: 0})),
    gros ? h('label', {}, 'Commande minimale (en unités ci-dessus)', h('input', {name: 'quantite_min', type: 'number', min: 1, value: 10, required: true})) : null,
    h('label', {}, 'Pays de livraison', h('input', {name: 'pays', placeholder: 'Espagne, France, Mali'}), h('span', {class: 'aide'}, 'Séparés par des virgules.')),
    h('label', {}, 'Comment le client reçoit', h('select', {name: 'livraison_mode'}, Object.entries(MODES_LIVRAISON).map(([k, x]) => h('option', {value: k}, x[1])))),
    h('label', {}, 'Prix de la livraison', h('input', {name: 'livraison_prix', inputmode: 'decimal', placeholder: '0'}), h('span', {class: 'aide'}, '0 si elle est comprise dans le prix.')),
    h('div', {class: 'duo-champs'}, h('label', {}, 'Délai, de (jours)', h('input', {name: 'delai_min', type: 'number', min: 0, max: 90, placeholder: '2'})), h('label', {}, 'à (jours)', h('input', {name: 'delai_max', type: 'number', min: 0, max: 120, placeholder: '5'}))),
    h('label', {}, 'Photos (6 maximum)', photos),
    zoneIA, apercusIA, msg,
    h('button', {class: 'bouton bouton-plein', type: 'submit'}, iconePro('boutique'), 'Publier mon produit'), h('p', {class: 'aide'}, 'MAKCISS vérifie chaque produit avant de le montrer aux clients.'));
  // L'IA aide à écrire la fiche et peut créer une illustration (toujours marquée « Illustration IA » pour les acheteurs)
  iaStatut().then(st => {
    if (!st.texte && !st.image) return;
    const retour = h('div');
    zoneIA.replaceChildren(h('div', {class: 'carte-ia'}, h('strong', {}, ...texteAvecIcones('✨ L’IA vous aide')),
      h('p', {class: 'meta'}, 'Écrivez le nom et quelques mots : l’IA propose un titre et une description. Elle n’invente rien : ce qui manque est écrit entre crochets, à compléter.'),
      h('div', {class: 'boutons'},
        st.texte ? h('button', {class: 'bouton bouton-petit bouton-ligne', type: 'button', onclick: async e => {
          if (form.titre.value.trim().length < 3) return retour.replaceChildren(alerte('Écrivez d’abord le nom du produit.'));
          e.target.disabled = true; retour.replaceChildren(alerte('L’IA écrit votre fiche…', 'info'));
          try {
            const r = await ia('fiche_produit', {titre: form.titre.value, categorie: form.rayon.value, notes: form.description.value, langue: window.MakLangue?.langue || 'fr'});
            if (r.titre) form.titre.value = r.titre; if (r.description) form.description.value = r.description;
            retour.replaceChildren(alerte('Proposition de l’IA : relisez-la et complétez ce qui est entre crochets.', 'ok'));
          } catch (err) { retour.replaceChildren(alerte(err.message)); }
          e.target.disabled = false;
        }}, ...texteAvecIcones('✨ Écrire la fiche')) : null,
        st.image ? h('button', {class: 'bouton bouton-petit bouton-ligne', type: 'button', onclick: async e => {
          if (form.titre.value.trim().length < 3) return retour.replaceChildren(alerte('Écrivez d’abord le nom du produit.'));
          if (imagesIA.length >= 3) return retour.replaceChildren(alerte('3 illustrations au plus par produit.'));
          e.target.disabled = true; retour.replaceChildren(alerte('L’IA crée l’image (environ 20 secondes)…', 'info'));
          try {
            const r = await ia('image_produit', {titre: form.titre.value, description: form.description.value});
            imagesIA.push(r.chemin);
            apercusIA.append(h('figure', {class: 'apercu-ia'}, h('img', {src: r.url, alt: 'Illustration créée par l’IA'}), h('figcaption', {}, 'Illustration IA'),
              h('button', {type: 'button', class: 'bouton bouton-petit bouton-ligne', onclick: ev => { imagesIA.splice(imagesIA.indexOf(r.chemin), 1); ev.target.closest('figure').remove(); }}, 'Retirer')));
            retour.replaceChildren(alerte('Image ajoutée. Les acheteurs verront qu’il s’agit d’une illustration IA : ajoutez aussi une vraie photo si vous pouvez.', 'ok'));
          } catch (err) { retour.replaceChildren(alerte(err.message)); }
          e.target.disabled = false;
        }}, ...texteAvecIcones('🎨 Créer une image IA')) : null),
      retour));
  });
  const pubs = h('div', {class: 'pile'}), acheteurs = h('div', {class: 'pile'}), opportunites = h('div', {class: 'pile'}), tableauBord = h('div');
  sb.rpc('stats_vendeur').then(({data}) => {
    const st = data && data[0]; if (!st) return;
    const lienBoutique = location.origin + '/boutique.html?v=' + moi.id;
    const case_ = (chiffre, libelle) => h('div', {class: 'stat'}, h('strong', {}, chiffre), h('span', {}, libelle));
    tableauBord.replaceChildren(h('div', {class: 'carte tableau-bord'},
      h('div', {class: 'stats'}, case_(st.vues_7j, 'vues (7 jours)'), case_(st.vues_30j, 'vues (30 jours)'), case_(st.en_cours, 'commandes en cours'), case_(st.livrees, 'ventes livrées'), case_(st.favoris, 'favoris'), case_(st.produits_publies, 'produits en ligne')),
      h('p', {class: 'meta'}, 'Ventes livrées : ' + (st.ventes || 'aucune pour l’instant') + (st.nb_avis ? ' · ★ ' + Number(st.note).toFixed(1) + ' (' + st.nb_avis + ' avis)' : '')),
      h('div', {class: 'actions'},
        h('a', {class: 'bouton bouton-petit bouton-indigo', href: lienBoutique, target: '_blank', rel: 'noopener'}, 'Voir ma boutique publique'),
        h('a', {class: 'bouton bouton-petit bouton-whatsapp', href: 'https://wa.me/?text=' + encodeURIComponent('Découvrez ma boutique sur MAKCISS CAPITAL : ' + lienBoutique), target: '_blank', rel: 'noopener'}, 'Partager ma boutique'))));
  });
  const info = h('div'), barre = h('div', {class: 'cc-onglets', style: 'margin:.8rem 0'}), compteManquant = h('div'); let nbProduits = null;
  const PARTIES = {produits: zone, ajouter: form,
    boutique: h('div', {class: 'pile'}, tableauBord, h('a', {class: 'carte raccourci', href: '#argent'}, h('span', {class: 'grand-picto petit'}, icone('argent')), h('span', {}, h('strong', {}, 'Mon argent'), h('span', {class: 'meta'}, 'Factures, formule, comment mes clients me paient')))),
    acheteurs: h('div', {class: 'pile'}, h('h2', {class: 'titre-section-prive'}, icone('chercher'), 'Des acheteurs cherchent'), acheteurs, h('h2', {class: 'titre-section-prive'}, icone('catalogue'), 'Opportunités : grands acheteurs dans le monde'), opportunites),
    pub: h('div', {class: 'pile'}, h('div', {class: 'raccourcis-vendeur'}, h('a', {class: 'carte raccourci raccourci-studio', href: '#studio'}, h('span', {class: 'grand-picto petit'}, icone('pub')), h('span', {}, h('strong', {}, 'Studio IA'), h('span', {class: 'meta'}, 'Textes, hashtags, prompts et images de pub'))),
      h('a', {class: 'carte raccourci', href: '#tv'}, h('span', {class: 'grand-picto petit'}, icone('tv')), h('span', {}, h('strong', {}, 'Pub vidéo'), h('span', {class: 'meta'}, 'Créer une vidéo de mon produit pour MAKCISS TV')))), h('h2', {class: 'titre-section-prive'}, icone('pub'), 'Mes publicités'), pubs)};
  let choix = PARTIES[onglet] ? onglet : 'produits';
  const ouvrir = k => { choix = k; Object.entries(PARTIES).forEach(([n, z]) => { z.hidden = n !== k; });
    barre.replaceChildren(...[['produits', 'etiquette', 'Mes produits'], ['ajouter', 'plus', 'Ajouter'], ['boutique', 'boutique', 'Ma boutique'], ['acheteurs', 'loupe', 'Acheteurs'], ['pub', 'porte-voix', 'Publicité']].map(([n, i, t]) =>
      h('button', {type: 'button', class: 'cc-onglet' + (n === k ? ' actif' : ''), onclick: () => { info.replaceChildren(); ouvrir(n); }}, iconePro(i), t, n === 'produits' && nbProduits ? h('span', {class: 'cc-nb'}, String(nbProduits)) : null)));
  };
  ouvrir(choix);
  coque('vendre', [h('div', {class: 'titre-vue'}, h('h1', {}, espace() === 'usine' ? 'Ma production' : gros ? 'Mon catalogue en gros' : 'Mes produits')),
    compteManquant, moi.role === 'vendeur' ? blocMandat() : null, barre, info, ...Object.values(PARTIES)]);
  sb.from('paiement_vendeur').select('instructions').eq('vendeur_id', moi.id).maybeSingle().then(({data}) => { if (!data || String(data.instructions || '').trim().length < 5) compteManquant.replaceChildren(h('a', {class: 'carte raccourci', href: '#portefeuille'}, iconePro('alerte'),
    h('span', {}, h('strong', {}, 'Reliez votre compte de réception'), h('span', {class: 'meta'}, 'Sans lui, les clients ne peuvent pas commander.')))); });
  vosPublicites(pubs); blocAcheteurs(acheteurs);
  sb.rpc('opportunites_pour_moi').then(({data, error}) => opportunites.replaceChildren(error ? alerte(error.message) : data && data.length
    ? h('div', {class: 'pile'}, h('p', {class: 'aide'}, 'Des administrations et des projets achètent ce que vous vendez. Ouvrez l’annonce officielle pour voir les conditions et y répondre. MAKCISS vous aide : écrivez-nous dans Messages.'),
        ...data.slice(0, 15).map(r => h('article', {class: 'carte opportunite'},
          h('div', {class: 'ligne'}, h('span', {class: 'etat etat-construction'}, r.secteur), h('span', {class: 'meta'}, r.date_limite ? 'Avant le ' + new Date(r.date_limite).toLocaleDateString(LOC) : '')),
          h('strong', {}, r.titre), h('p', {class: 'meta'}, [r.acheteur, r.pays].filter(Boolean).join(' · ')),
          h('a', {class: 'bouton bouton-petit bouton-indigo', href: r.lien, target: '_blank', rel: 'noopener'}, 'Voir l’annonce officielle'))))
    : h('p', {class: 'meta'}, 'Quand un grand acheteur (administration, projet international) cherchera ce que vous vendez, il apparaîtra ici et vous serez prévenu. Publiez vos produits dans la bonne catégorie.')));
  async function charger() {
    const {data, error} = await sb.from('produits').select('*').eq('vendeur_id', moi.id).order('cree_le', {ascending: false});
    if (error) return zone.replaceChildren(alerte(error.message));
    nbProduits = data.length; ouvrir(!onglet && !data.length ? 'ajouter' : choix);
    if (!data.length) return zone.replaceChildren(vide('Aucun produit', 'Ajoutez votre premier produit.', h('button', {type: 'button', class: 'bouton bouton-plein', onclick: () => ouvrir('ajouter')}, iconePro('plus'), 'Ajouter un produit')));
    zone.replaceChildren(...data.map(p => h('article', {class: 'carte'},
      h('div', {class: 'ligne'}, h('h3', {}, p.titre), h('span', {class: 'etat ' + (p.statut === 'publie' ? 'etat-service' : 'etat-construction')}, ETATS_PROD[p.statut])),
      h('p', {class: 'meta'}, argent(p.prix, p.devise) + ' / ' + p.unite + ' · ' + p.categorie),
      p.statut !== 'retire' ? h('div', {class: 'reglages-produit'},
        h('label', {class: 'stock-rapide'}, 'Stock', h('input', {type: 'number', min: 0, value: p.stock_disponible ?? '', placeholder: '—', onchange: async e => {
          const v = e.target.value === '' ? null : Math.max(0, parseInt(e.target.value, 10));
          const {error} = await sb.from('produits').update({stock_disponible: v}).eq('id', p.id);
          if (error) info.replaceChildren(alerte(error.message));
        }}))) : null,
      h('div', {class: 'actions'},
        p.statut !== 'retire' ? h('button', {class: 'bouton bouton-petit bouton-danger', onclick: async () => { await sb.from('produits').update({statut: 'retire'}).eq('id', p.id); charger(); }}, 'Retirer') : null,
        p.statut === 'publie' && !p.prix_barre ? h('button', {class: 'bouton bouton-petit bouton-plein', onclick: async () => {
          const nouveau = prompt('Prix en promotion (' + p.devise + ') — prix actuel : ' + argent(p.prix, p.devise) + '. Baisse de 5 à 70 %.');
          if (!nouveau) return;
          const jours = prompt('Pendant combien de jours ? (1 à 30)', '7');
          if (!jours) return;
          const {error} = await sb.rpc('lancer_promo', {p_produit: p.id, p_nouveau_prix: Number(String(nouveau).replace(/\s/g, '').replace(',', '.')), p_jours: parseInt(jours, 10)});
          if (error) return info.replaceChildren(alerte(erreurLisible(error)));
          info.replaceChildren(alerte('Promotion lancée : le prix barré s’affiche partout. L’ancien prix reviendra tout seul.', 'ok')); charger();
        }}, 'Mettre en promotion') : null,
        p.prix_barre ? h('button', {class: 'bouton bouton-petit', onclick: async () => { const {error} = await sb.rpc('arreter_promo', {p_produit: p.id}); if (error) return info.replaceChildren(alerte(erreurLisible(error))); charger(); }}, 'Arrêter la promo (-' + remise(p) + ' %)') : null,
        p.statut === 'publie' ? h('a', {class: 'bouton bouton-petit bouton-indigo', href: '#produit/' + p.id}, 'Voir') : null))));
  }
  charger();
}

// ---------- Démonstration : acheter un produit d'exemple de bout en bout ----------
function cadreDemo(contenu) {
  if (moi) return coque('catalogue', contenu);
  racine.replaceChildren(h('div', {class: 'app'},
    h('header', {class: 'app-haut'}, h('div', {class: 'contenu'}, h('a', {class: 'logo', href: 'index.html'}, h('img', {src: 'assets/logo.svg', alt: '', width: 32, height: 32}), h('span', {}, 'MAKCISS CAPITAL')),
      h('a', {class: 'bouton bouton-petit bouton-plein', href: '#inscription'}, 'Créer un compte'))),
    h('main', {class: 'app-corps', id: 'principal'}, h('div', {class: 'contenu'}, contenu))));
}
const MOTEUR_BASE = 'https://makcisscapital-site.makancissoko999.workers.dev';
// Produit de la galerie mondiale (dessiné par l'IA, marqué EXEMPLE) mis au format des exemples de l'application
const depuisGalerie = x => ({id: x.id, titre: x.titre, prix: x.prix, devise: x.devise, unite: x.unite, categorie: x.categorie, vendeur: 'Exemple du marché mondial',
  pays: [x.ville + ', ' + x.pays].concat((x.livraison || []).map(l => l === 'Monde' ? 'monde entier' : l === 'Local' ? x.pays + ' seulement' : l)),
  photo: MOTEUR_BASE + x.image, livrable: x.livrable, prix_visiteur: x.prix_visiteur, devise_visiteur: x.devise_visiteur});
function vueExemple(id, donne) {
  const e = donne || (window.MakExemples ? window.MakExemples.liste : []).find(x => x.id === id);
  if (!e && /^[a-z]{2}-\d{4}$/.test(id || '')) {
    fetch(MOTEUR_BASE + '/api/exemples?n=1&id=' + id).then(r => r.json()).then(d => {
      if (d.items && d.items[0]) vueExemple(id, depuisGalerie(d.items[0])); else { location.hash = moi ? 'catalogue' : ''; moi ? afficher() : afficherConnexion(); }
    }).catch(() => { location.hash = moi ? 'catalogue' : ''; moi ? afficher() : afficherConnexion(); });
    return;
  }
  if (!e) { location.hash = moi ? 'catalogue' : ''; return moi ? afficher() : afficherConnexion(); }
  const image = h('div', {class: 'image-demo'}, h('span', {class: 'ruban-exemple'}, 'EXEMPLE'));
  image.insertAdjacentHTML('afterbegin', window.MakExemples.dessin(e));
  const zone = h('div', {class: 'pile'});
  const qte = h('input', {name: 'quantite', type: 'number', min: 1, value: 2, required: true});
  const adresse = moi ? blocAdresse() : h('textarea', {name: 'adresse', rows: 2, required: true, placeholder: 'Votre adresse de livraison'}, '');
  const total = h('strong', {});
  const majTotal = () => { total.textContent = argent((+qte.value || 0) * e.prix, e.devise); };
  qte.addEventListener('input', majTotal); majTotal();
  const form = h('form', {class: 'form carte', onsubmit: ev => { ev.preventDefault(); form.hidden = true; jouerCommande(); }},
    etapesAchat(1),
    h('h2', {style: 'font-size:1.3rem'}, '📍 Commander'),
    h('label', {}, 'Quantité (' + e.unite + ')', qte),
    moi ? adresse : h('label', {}, 'Adresse de livraison', adresse),
    h('p', {}, 'Total : ', total),
    h('p', {class: 'aide'}, 'Démonstration : rien n’est vraiment commandé et aucun argent ne bouge. Touchez le bouton pour voir ce qui se passe.'),
    h('div', {class: 'actions'}, h('button', {class: 'bouton bouton-plein', type: 'submit'}, 'Envoyer la commande'),
      moi ? h('button', {class: 'bouton bouton-ligne', type: 'button', onclick: ev => { ajouterPanierDemo(e, Math.max(1, +qte.value || 1)); ev.currentTarget.replaceChildren(...texteAvecIcones('✅ Dans le panier')); toast('Ajouté au panier'); }}, ...texteAvecIcones('🛒 Ajouter au panier')) : null));
  const discussion = h('div', {class: 'carte demo-discussion'},
    h('strong', {}, 'Écrire au vendeur'),
    h('div', {class: 'fil-demo'}, h('div', {class: 'bulle'}, 'Bonjour, c’est combien ?'),
      h('div', {class: 'bulle assistant'}, h('span', {class: 'etiquette-assistant'}, '🤖 Assistant automatique MAKCISS'),
        'Le prix est de ' + argent(e.prix, e.devise) + ' / ' + e.unite + '. Livraison possible : ' + e.pays.join(', ') + '. Pour acheter, touchez « Commander ».')),
    h('p', {class: 'meta'}, 'Dans le vrai marché, l’assistant répond tout de suite, puis le vendeur aussi : texte, photos, messages vocaux et appels.'));
  const ETAPES = [['commandes', 'Commande envoyée', 'Le vendeur la reçoit immédiatement.'], ['vendre', 'Acceptée par le vendeur', 'Le stock est réservé pour vous.'],
    ['livrer', 'Livreur vérifié désigné', 'Il récupère le colis chez le vendeur.'], ['livrer', 'En route', 'Vous suivez la livraison et pouvez lui écrire.'],
    ['photo', 'Livrée', 'Le livreur prend une photo comme preuve.'], ['verification', 'Vous notez le vendeur', '★★★★★ Les étoiles aident les autres acheteurs.']];
  function jouerCommande() {
    const liste = h('ol', {class: 'suivi-demo'});
    const fin = h('div');
    zone.replaceChildren(h('div', {class: 'carte'}, h('div', {class: 'ligne'}, h('h2', {style: 'font-size:1.2rem'}, 'Commande MK-EXEMPLE'), h('span', {class: 'ruban-exemple statique'}, 'DÉMONSTRATION')),
      h('p', {class: 'meta'}, qte.value + ' × ' + e.titre + ' · ' + total.textContent), liste, fin));
    ETAPES.forEach(([ic, titre, texte], i) => setTimeout(() => {
      liste.querySelectorAll('li').forEach(li => li.classList.remove('en-cours'));
      liste.append(h('li', {class: 'en-cours'}, h('span', {class: 'pastille-etape'}, icone(ic)), h('span', {}, h('strong', {}, titre), h('span', {class: 'meta'}, texte))));
      if (i === ETAPES.length - 1) setTimeout(() => {
        liste.querySelectorAll('li').forEach(li => li.classList.remove('en-cours'));
        fin.replaceChildren(alerte('C’était une démonstration : aucune vraie commande, aucun argent. Sur le vrai marché, tout se passe exactement comme ça, avec des vendeurs et des livreurs vérifiés.', 'ok'),
          h('div', {class: 'actions'}, moi ? h('a', {class: 'bouton bouton-indigo', href: '#catalogue'}, 'Voir les vrais produits') : h('a', {class: 'bouton bouton-plein', href: '#inscription'}, 'Créer mon compte'),
            h('button', {class: 'bouton', type: 'button', onclick: () => { form.hidden = false; zone.replaceChildren(); }}, 'Recommencer')));
      }, 1200);
    }, i * 1500));
  }
  cadreDemo([
    h('p', {}, h('a', {href: moi ? '#catalogue' : 'index.html'}, 'Retour au marché')),
    h('div', {class: 'bandeau-demo'}, '👀 Produit d’exemple : essayez de l’acheter pour voir comment ça marche. Rien n’est vraiment commandé.'),
    h('div', {class: 'fiche'},
      h('div', {class: 'pile'}, image,
        h('div', {class: 'carte'}, h('h1', {style: 'font-size:1.8rem'}, e.titre), h('p', {class: 'prix', style: 'margin:.5rem 0'}, argent(e.prix, e.devise) + ' / ' + e.unite),
          h('p', {class: 'meta'}, e.categorie + ' · Livraison : ' + e.pays.join(', ')),
          h('p', {style: 'margin-top:.8rem'}, 'Voici à quoi ressemble une fiche produit : photos, prix, pays de livraison, et les étoiles laissées par les acheteurs.'),
          h('p', {class: 'meta', style: 'margin-top:.8rem'}, 'Vendeur vérifié : ' + e.vendeur), h('p', {}, etoiles(4.6, 18)))),
      h('div', {class: 'pile'}, zone, form, discussion))]);
}

// ---------- Je cherche (demandes d'achat) ----------
async function vueDemandes() {
  const msg = h('div'), liste = h('div', {class: 'pile'});
  const form = h('form', {class: 'form carte', onsubmit: async ev => {
    ev.preventDefault(); const f = new FormData(form), b = form.querySelector('button[type=submit]'); b.disabled = true;
    const {error} = await sb.from('demandes').insert({client_id: moi.id, titre: f.get('titre'), details: f.get('details') || '', categorie: secteurDe(f.get('rayon')),
      quantite: f.get('quantite') || '', budget: f.get('budget') ? +f.get('budget') : null, devise: f.get('devise'), pays: f.get('pays') || ''});
    b.disabled = false;
    if (error) return msg.replaceChildren(alerte(erreurLisible(error)));
    form.reset(); msg.replaceChildren(alerte('C’est noté. Le Courtier MAKCISS cherche pour vous et prévient les vendeurs. Vous recevrez une notification.', 'ok')); charger();
  }}, h('div', {class: 'ligne'}, h('h2', {style: 'font-size:1.3rem'}, 'Dites ce que vous cherchez'), h('span', {class: 'grand-picto petit'}, icone('chercher'))), msg,
    h('label', {}, 'Je cherche', h('input', {name: 'titre', required: true, minlength: 3, maxlength: 120, placeholder: 'Ex. riz parfumé, moto Jakarta, ciment…'})),
    h('label', {}, 'Catégorie', choixRayon()),
    h('div', {style: 'display:grid;grid-template-columns:1fr 1fr;gap:.6rem'},
      h('label', {}, 'Quantité', h('input', {name: 'quantite', placeholder: 'Ex. 10 sacs'})),
      h('label', {}, 'Pays de livraison', h('input', {name: 'pays', value: moi.pays || ''}))),
    h('div', {style: 'display:grid;grid-template-columns:2fr 1fr;gap:.6rem'},
      h('label', {}, 'Budget maximum (facultatif)', h('input', {name: 'budget', type: 'number', min: 0, step: '0.01'})),
      h('label', {}, 'Devise', h('select', {name: 'devise'}, DEVISES.map(d => h('option', {}, d))))),
    h('label', {}, 'Précisions', h('textarea', {name: 'details', rows: 2, maxlength: 1000, placeholder: 'Qualité, couleur, taille, délai…'})),
    h('p', {class: 'aide'}, 'Votre nom et votre téléphone ne sont jamais montrés aux vendeurs : ils vous répondent dans la messagerie MAKCISS.'),
    h('button', {class: 'bouton bouton-plein', type: 'submit'}, 'Lancer la recherche'));
  coque('demandes', [h('div', {class: 'titre-vue'}, h('h1', {}, 'Je cherche')), form, h('h2', {class: 'titre-section-prive'}, icone('chercher'), 'Mes recherches'), liste]);
  async function charger() {
    const {data, error} = await sb.from('demandes').select('*, correspondances(score, produit:produits(id, titre, prix, devise, unite, photos, vendeur_affiche, statut))').order('cree_le', {ascending: false});
    if (error) return liste.replaceChildren(alerte(error.message));
    liste.replaceChildren(...(data.length ? data.map(d => {
      const trouves = (d.correspondances || []).filter(c => c.produit && c.produit.statut === 'publie').sort((a, b) => b.score - a.score);
      return h('article', {class: 'carte'},
        h('div', {class: 'ligne'}, h('h3', {}, d.titre), h('span', {class: 'etat ' + (d.statut === 'ouverte' ? 'etat-construction' : 'etat-service')}, d.statut === 'ouverte' ? 'Recherche en cours' : d.statut === 'trouvee' ? 'Trouvé' : 'Fermée')),
        h('p', {class: 'meta'}, [d.categorie, d.quantite, d.pays, d.budget != null ? 'budget ' + argent(d.budget, d.devise) : null].filter(Boolean).join(' · ')),
        trouves.length ? h('div', {class: 'grille-produits', style: 'margin-top:.7rem'}, trouves.map(c => h('a', {class: 'produit', href: '#produit/' + c.produit.id},
          h('div', {class: 'produit-image', style: c.produit.photos[0] ? `background-image:url("${photoPublique(c.produit.photos[0])}")` : null}, c.produit.photos[0] ? null : 'Pas de photo'),
          h('div', {class: 'produit-corps'}, h('h3', {}, c.produit.titre), h('span', {class: 'prix'}, argent(c.produit.prix, c.produit.devise), h('span', {class: 'meta'}, ' / ' + c.produit.unite)))))) :
          h('p', {class: 'meta'}, d.statut === 'ouverte' ? 'Pas encore de produit trouvé. Les vendeurs voient votre recherche et peuvent vous écrire.' : ''),
        d.statut === 'ouverte' ? h('div', {class: 'actions'},
          h('button', {class: 'bouton bouton-petit bouton-indigo', onclick: async () => { await sb.from('demandes').update({statut: 'trouvee'}).eq('id', d.id); charger(); }}, 'J’ai trouvé'),
          h('button', {class: 'bouton bouton-petit', onclick: async () => { await sb.from('demandes').update({statut: 'fermee'}).eq('id', d.id); charger(); }}, 'Arrêter la recherche')) : null);
    }) : [vide('Aucune recherche', 'Écrivez ce que vous cherchez : le Courtier MAKCISS vous prévient dès qu’un vendeur l’a.')]));
  }
  charger();
}
async function blocAcheteurs(bloc) {
  const {data, error} = await sb.rpc('demandes_ouvertes');
  if (error) return bloc.replaceChildren(alerte(error.message));
  bloc.replaceChildren(...((data || []).length ? data.slice(0, 30).map(d => {
    const zone = h('div');
    return h('article', {class: 'carte'},
      h('div', {class: 'ligne'}, h('h3', {}, d.titre), h('span', {class: 'meta'}, date(d.cree_le))),
      h('p', {class: 'meta'}, [d.categorie, d.quantite, d.pays ? 'livrer : ' + d.pays : null, d.budget != null ? 'budget ' + argent(d.budget, d.devise) : null].filter(Boolean).join(' · ')),
      d.details ? h('p', {}, d.details) : null, zone,
      h('button', {class: 'bouton bouton-petit bouton-plein', onclick: async () => {
        const {data: c, error} = await sb.rpc('proposer_a_demande', {p_demande: d.id});
        if (error) return zone.replaceChildren(alerte(error.message));
        location.hash = 'conversation/' + c;
      }}, 'Proposer mon produit'));
  }) : [vide('Aucune recherche ouverte', 'Quand un acheteur cherche quelque chose, sa recherche apparaît ici (sans son identité).')]));
}

// ---------- Publicités du vendeur ----------
const pubPublique = chemin => sb.storage.from('publicites').getPublicUrl(chemin).data.publicUrl;
async function vosPublicites(bloc) {
  const msg = h('div'), liste = h('div', {class: 'pile'});
  const {data: mesProduits} = await sb.from('produits').select('id, titre').eq('vendeur_id', moi.id).eq('statut', 'publie');
  const image = champPhoto('image', 'Image de la publicité', 'Une belle photo, au format paysage de préférence.', 'photo', 'environment', true);
  const form = h('form', {class: 'form', onsubmit: async ev => {
    ev.preventDefault(); const f = new FormData(form), bouton = form.querySelector('button[type=submit]');
    bouton.disabled = true; msg.replaceChildren(alerte('Envoi en cours…', 'info'));
    try {
      const chemin = moi.id + '/' + Date.now() + '.jpg';
      const {error: e1} = await sb.storage.from('publicites').upload(chemin, await compresser(f.get('image')), {contentType: 'image/jpeg'});
      if (e1) throw e1;
      const {error} = await sb.from('annonces').insert({vendeur_id: moi.id, titre: f.get('titre'), texte: f.get('texte') || '', image: chemin, produit_id: f.get('produit') || null});
      if (error) throw error;
      form.reset(); msg.replaceChildren(alerte('Publicité envoyée. Elle s’affichera 30 jours sur l’accueil après vérification.', 'ok')); charger();
    } catch (e) { msg.replaceChildren(alerte(erreurLisible(e))); }
    bouton.disabled = false;
  }}, msg,
    h('label', {}, 'Titre (court et fort)', h('input', {name: 'titre', required: true, minlength: 3, maxlength: 80, placeholder: 'Ex. Riz parfumé : livraison en 48 h'})),
    h('label', {}, 'Texte', h('textarea', {name: 'texte', rows: 2, maxlength: 200})),
    h('label', {}, 'Produit mis en avant', h('select', {name: 'produit'}, h('option', {value: ''}, 'Aucun'), (mesProduits || []).map(p => h('option', {value: p.id}, p.titre)))),
    image,
    h('button', {class: 'bouton bouton-plein', type: 'submit'}, 'Envoyer la publicité'));
  async function charger() {
    const {data, error} = await sb.from('annonces').select('*').eq('vendeur_id', moi.id).order('cree_le', {ascending: false});
    if (error) return liste.replaceChildren(alerte(error.message));
    liste.replaceChildren(...(data.length ? data.map(a => h('article', {class: 'carte carte-pub'},
      h('img', {src: pubPublique(a.image), alt: ''}),
      h('div', {}, h('div', {class: 'ligne'}, h('h3', {}, a.titre), h('span', {class: 'etat ' + (a.statut === 'publie' ? 'etat-service' : 'etat-construction')},
        a.statut === 'publie' ? (new Date(a.fin_le) > new Date() ? 'En ligne jusqu’au ' + new Date(a.fin_le).toLocaleDateString(LOC) : 'Terminée') : ETATS_PROD[a.statut])),
        a.texte ? h('p', {class: 'meta'}, a.texte) : null,
        h('button', {class: 'bouton bouton-petit bouton-danger', onclick: async () => { if (!confirm('Supprimer cette publicité ?')) return; await sb.from('annonces').delete().eq('id', a.id); charger(); }}, 'Supprimer')))) :
      [vide('Aucune publicité', 'Faites connaître vos produits sur la page d’accueil du marché.')]));
  }
  bloc.replaceChildren(h('details', {class: 'carte lecon'}, h('summary', {}, h('strong', {}, '+ Créer une publicité')), form), liste);
  charger();
}

// ---------- Avis et signalements ----------
// ---------- Un compte, deux côtés : la TV (vidéos, abonnés) et la boutique (produits, avis). Photo et nom sont communs, le reste ne se mélange pas ----------
const A_BOUTIQUE = () => moi.role === 'fondateur' || (moi.role === 'vendeur' && moi.type_compte !== 'partenaire' && moi.statut === 'actif');
const cotesProfil = (id, ici) => h('nav', {class: 'profil-cotes', 'aria-label': 'Les deux côtés du profil'}, [['tv', 'ecran', 'TV', id === moi.id ? '#profil' : '#tv/' + id], ['boutique', 'boutique', 'Boutique', '#vendeur/' + id]].map(([k, ico, t, href]) => h('a', {href, 'aria-current': ici === k ? 'page' : null}, iconePro(ico), t)));
const lienBoutique = id => location.origin + '/boutique.html?v=' + id;
async function partagerBoutique(v) { const t = v.nom + ' — sa boutique sur MAKCISS CAPITAL', url = lienBoutique(v.id); try { if (navigator.share) await navigator.share({title: v.nom, text: t, url}); else { await navigator.clipboard.writeText(url); toast('Lien copié'); } } catch (e) {} }
async function vueVendeur(id) {
  const aMoi = id === moi.id, vue = aMoi && moi.role === 'vendeur' ? 'vendre' : 'catalogue', zone = h('div', {class: 'boutique-zone'}, h('p', {class: 'meta'}, 'Chargement…')), tete = h('section', {class: 'profil-tv'}), signal = h('div');
  coque(vue, [barreProfil(aMoi ? 'Ma boutique' : 'Boutique', aMoi, 'boutique'), tete, signal, zone]);
  const {data: v, error} = await sb.rpc('boutique_vendeur', {p_vendeur: id});
  if (!aMoi) await lireSuivis();
  if (error || !v) return zone.replaceChildren(vide('Cette boutique n’est pas disponible', 'Retournez au marché ou cherchez un autre vendeur.', h('a', {class: 'bouton bouton-plein', href: '#catalogue'}, 'Aller au marché')));
  const depuis = new Date(v.depuis).toLocaleDateString(LOC, {month: 'long', year: 'numeric'}), repartition = [5, 4, 3, 2, 1].map(n => [n, v.avis.filter(a => a.note === n).length]), stat = (n, t) => h('span', {}, h('strong', {}, n), t);
  const badges = h('div', {class: 'profil-badges'}, h('span', {class: 'badge-statut ok'}, 'Vendeur vérifié'), h('span', {class: 'badge-role'}, 'Depuis ' + depuis));
  sb.rpc('confiance_compte', {p_profil: v.id}).then(({data}) => { const c = badgeConfiance(data && {niveau: data.niveau}); if (c) badges.append(c); });
  sb.rpc('statut_entreprise', {p_profil: v.id}).then(({data}) => { if (data && TYPE_COMPTE[data.type]) badges.append(h('span', {class: 'badge-confiance'}, icone(TYPE_COMPTE[data.type][0]), h('span', {}, TYPE_COMPTE[data.type][1] + (data.verifiee ? ' vérifié' : '')))); });
  tete.replaceChildren(...[avecPlus(v.id, h('span', {class: 'tv-portrait', 'aria-hidden': 'true'}, v.logo ? h('img', {src: 'assets/icone-192.png', alt: ''}) : v.photo ? h('img', {src: photoProfil(v.photo), alt: ''}) : String(v.nom).trim().charAt(0).toUpperCase())),
    h('h1', {}, v.nom), v.ville || v.pays ? h('p', {class: 'meta'}, [v.ville, v.pays].filter(Boolean).join(', ')) : null, cotesProfil(v.id, 'boutique'),
    h('div', {class: 'profil-chiffres'}, stat(String(v.produits.length), 'Produits'), stat(v.note ? String(v.note).replace('.', ',') : '—', 'Note'), stat(String(v.ventes), 'Ventes livrées')),
    h('div', {class: 'profil-actions'}, aMoi ? h('a', {class: 'bouton', href: '#profil/boutique'}, 'Modifier la boutique') : boutonSuivre(v.id), h('button', {type: 'button', class: 'bouton', onclick: () => partagerBoutique(v)}, 'Partager'), aMoi ? h('a', {class: 'bouton bouton-plein', href: moi.role === 'fondateur' ? '#prive/cj' : '#vendre/ajouter'}, 'Ajouter un produit') : boutonSignaler({cible_profil: v.id}, signal)),
    v.bio ? h('p', {class: 'tv-bio'}, v.bio) : aMoi ? h('a', {class: 'profil-ajout', href: '#profil/boutique'}, '+ Présenter ma boutique') : null, badges].filter(Boolean));
  const produits = h('div', {}, rayons(v.produits),
    v.produits.length ? h('div', {class: 'grille-produits'}, v.produits.map(p => h('a', {class: 'produit', href: '#produit/' + p.id, 'data-rayon': p.categorie || 'Autre'},
      h('div', {class: 'produit-image'}, p.photos && p.photos[0] ? h('img', {src: photoPublique(p.photos[0]), alt: '', loading: 'lazy'}) : 'Pas de photo',
        !aMoi && peutAcheter({vendeur_type: v.type}) ? boutonPanierRapide(() => ajouterAuPanier(p.id)) : null),
      h('div', {class: 'produit-corps'}, h('h3', {}, p.titre), h('span', {class: 'prix'}, argent(p.prix, p.devise), h('span', {class: 'meta'}, ' / ' + p.unite))))))
      : vide('Pas encore de produit', aMoi ? 'Ajoutez votre premier produit : il apparaît ici.' : 'Cette boutique prépare ses premiers produits.'));
  const avis = h('div', {hidden: true}, v.nb_avis ? h('div', {class: 'carte pile'},
      h('div', {class: 'resume-avis'}, h('div', {class: 'note-grande'}, h('strong', {}, String(v.note).replace('.', ',')), etoiles(v.note, v.nb_avis)),
        h('div', {class: 'barres-avis'}, repartition.map(([n, k]) => h('div', {class: 'barre-avis'}, h('span', {}, n + ' ★'), h('span', {class: 'barre'}, h('span', {style: 'width:' + Math.round(100 * k / v.nb_avis) + '%'})), h('span', {class: 'meta'}, String(k)))))),
      ...v.avis.map(a => h('div', {class: 'avis-client'}, h('div', {class: 'ligne'}, h('strong', {}, a.client), h('span', {class: 'meta'}, new Date(a.cree_le).toLocaleDateString(LOC))),
        h('span', {class: 'etoiles'}, '★'.repeat(a.note) + '☆'.repeat(5 - a.note)), a.commentaire ? h('p', {}, a.commentaire) : null)))
    : vide('Pas encore d’avis', 'Seuls les clients qui ont reçu leur commande peuvent noter : les avis sont donc vrais.'));
  const parties = [['boutique', 'Produits', produits], ['trophee', 'Avis' + (v.nb_avis ? ' (' + v.nb_avis + ')' : ''), avis]], onglets = h('div', {class: 'profil-onglets', role: 'group', 'aria-label': 'Contenus de la boutique'});
  onglets.append(...parties.map(([ico, t, z], i) => h('button', {type: 'button', 'aria-pressed': String(!i), onclick: e => { parties.forEach(p => { p[2].hidden = p[2] !== z; }); [...onglets.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); }}, iconePro(ico), t)));
  zone.replaceChildren(...[aMoi ? blocMaBoutique(v) : null, onglets, produits, avis].filter(Boolean));
}
// Ce qui n'appartient qu'à la boutique. Le nom et la photo se changent à un seul endroit, pour les deux côtés
function vueReglBoutique() {
  if (!A_BOUTIQUE()) { location.replace('#profil/parametres'); return; }
  const msg = h('div'), f = h('form', {class: 'form', onsubmit: async e => { e.preventDefault(); const bio_boutique = new FormData(f).get('bio_boutique').trim() || null, {error} = await sb.from('profils').update({bio_boutique}).eq('id', moi.id); if (error) return msg.replaceChildren(alerte(erreurLisible(error))); moi.bio_boutique = bio_boutique; msg.replaceChildren(alerte(h('span', {}, 'Enregistré. ', h('a', {href: '#vendeur/' + moi.id}, 'Voir ma boutique')), 'ok')); }},
    h('label', {}, 'Présentation de la boutique', h('textarea', {name: 'bio_boutique', rows: 4, maxlength: 300, placeholder: 'Exemple : sacs en cuir faits main. Envoi sous 48 heures.'}, moi.bio_boutique || ''), h('small', {}, 'Elle reste dans la boutique. Celle de la TV est à part.')), msg, h('button', {type: 'submit', class: 'bouton bouton-plein'}, 'Enregistrer'));
  pageRegl('Modifier la boutique', groupeRegl('Commun à la boutique et à la TV', h('a', {class: 'tv-reglage param', href: '#profil/infos'}, photoMoi('petit'), h('strong', {}, moi.role === 'fondateur' ? 'MAKCISS CAPITAL' : moi.entreprise || moi.nom), h('small', {}, 'Photo et nom'), h('span', {'aria-hidden': 'true'}, '›'))),
    h('section', {}, h('h2', {}, 'Seulement dans la boutique'), h('div', {class: 'carte pile'}, f, h('p', {class: 'meta'}, moi.role === 'fondateur' ? 'Le vendeur ou la marque envoie le colis. Son lieu de départ est sur chaque fiche.' : 'Votre ville et votre pays y sont affichés : le client doit savoir d’où part le colis.'))));
}
// Rayons : une touche ne montre que cette catégorie (utile à partir de deux catégories)
function rayons(produits) {
  const c = [...new Set(produits.map(p => p.categorie || 'Autre'))]; if (c.length < 2) return null;
  const z = h('div', {class: 'rayons', role: 'group', 'aria-label': 'Rayons'});
  const montrer = (x, b) => { z.querySelectorAll('button').forEach(k => k.setAttribute('aria-pressed', String(k === b))); document.querySelectorAll('.produit[data-rayon]').forEach(e => { e.hidden = !!x && e.dataset.rayon !== x; }); };
  z.append(...[null, ...c].map(x => { const b = h('button', {type: 'button', class: 'bouton bouton-petit', 'aria-pressed': String(!x), onclick: () => montrer(x, b)}, x || 'Tout'); return b; })); return z;
}
// Le propriétaire voit ce qui manque pour vendre, dans l'ordre
function blocMaBoutique(v) {
  const z = h('div', {class: 'carte pile'}, h('p', {class: 'meta'}, 'Chargement…')), lienPub = location.origin + '/boutique.html?v=' + v.id;
  Promise.all([sb.from('paiement_vendeur').select('moyens').eq('vendeur_id', v.id).maybeSingle(), sb.from('commandes').select('id', {count: 'exact', head: true}).eq('vendeur_id', v.id).eq('statut', 'nouvelle')]).then(([{data: pv}, {count}]) => {
    const paie = pv && pv.moyens && pv.moyens.length, n = v.produits.length, fond = moi.role === 'fondateur';
    const partager = async () => { const t = 'Ma boutique ' + v.nom + ' : ' + lienPub; try { if (navigator.share) await navigator.share({text: t}); else { await navigator.clipboard.writeText(t); toast('Lien copié'); } } catch (e) {} };
    const E = [[!!paie, 'billet', 'Dire comment on vous paie', paie ? pv.moyens.join(', ') : 'Sans cela, le client ne peut pas payer', paie ? 'Voir' : 'Ajouter', () => { location.hash = '#portefeuille'; }],
      [n > 0, 'colis', 'Mettre des produits en vente', n + ' en vente', 'Ajouter', () => { location.hash = fond ? '#prive/cj' : '#vendre'; }],
      [false, 'partage', 'Partager la boutique', n ? 'WhatsApp, Facebook, Instagram' : 'Après le premier produit', 'Partager', n ? partager : null]], suivante = E.findIndex(e => !e[0]);
    z.replaceChildren(h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('boutique'), 'Gérer ma boutique'), h('span', {class: 'pastille-resume'}, 'Vous seul voyez ce cadre')),
      h('button', {type: 'button', class: 'ligne-a-faire', onclick: () => { location.hash = '#commandes'; }}, h('span', {class: 'ico-a-faire'}, iconePro('chariot')), h('strong', {}, String(count || 0)), h('span', {}, 'colis payé(s) à envoyer'), h('span', {class: 'fleche-a-faire'}, '›')),
      ...E.map(([ok, i, t, d, b, f], k) => h('div', {class: 'chemin-etape' + (ok ? ' fait' : k === suivante ? ' suivante' : '')}, h('span', {class: 'chemin-num'}, iconePro(ok ? 'ok' : i)), h('div', {}, h('strong', {}, t), h('p', {class: 'meta'}, d)), f ? h('button', {type: 'button', class: 'bouton bouton-petit' + (ok ? '' : ' bouton-plein'), onclick: f}, b) : null)));
  });
  return z;
}
function etoiles(note, nb) {
  if (!nb) return h('span', {class: 'meta'}, 'Pas encore d’avis');
  return h('span', {class: 'etoiles', 'aria-label': note + ' sur 5, ' + nb + ' avis'}, '★'.repeat(Math.round(note)) + '☆'.repeat(5 - Math.round(note)), h('span', {class: 'meta'}, ' ' + Number(note).toLocaleString(LOC) + ' · ' + nb + ' avis'));
}
function formAvis(c, apres) {
  const msg = h('div');
  let note = 0;
  const boutons = [1, 2, 3, 4, 5].map(n => h('button', {type: 'button', class: 'etoile', 'aria-label': n + ' étoile' + (n > 1 ? 's' : ''), onclick: () => {
    note = n; boutons.forEach((b, i) => b.classList.toggle('active', i < n));
  }}, '★'));
  const form = h('form', {class: 'form form-avis', onsubmit: async ev => {
    ev.preventDefault();
    if (!note) return msg.replaceChildren(alerte('Touchez une étoile pour donner votre note.', 'info'));
    const {error} = await sb.from('avis').insert({commande_id: c.id, client_id: moi.id, vendeur_id: c.vendeur_id, note, commentaire: new FormData(form).get('commentaire') || ''});
    if (error) return msg.replaceChildren(alerte(/duplicate/.test(error.message) ? 'Vous avez déjà noté cette commande.' : error.message));
    apres();
  }}, h('strong', {}, 'Notez le vendeur'), h('div', {class: 'etoiles-choix'}, boutons),
    h('input', {name: 'commentaire', maxlength: 500, placeholder: 'Un mot sur le produit et le vendeur (facultatif)'}), msg,
    h('button', {class: 'bouton bouton-petit bouton-indigo', type: 'submit'}, 'Envoyer mon avis'));
  return form;
}
const MOTIFS = {arnaque: 'Arnaque ou tentative d’escroquerie', faux_produit: 'Faux produit ou photo trompeuse', comportement: 'Comportement insultant ou menaçant', autre: 'Autre problème'};
function boutonSignaler(cible, zone) {
  return h('button', {class: 'bouton bouton-petit bouton-signaler', type: 'button', onclick: () => {
    const msg = h('div');
    const form = h('form', {class: 'form carte', onsubmit: async ev => {
      ev.preventDefault(); const f = new FormData(form);
      const {error} = await sb.from('signalements').insert({auteur_id: moi.id, ...cible, motif: f.get('motif'), details: f.get('details') || ''});
      if (error) return msg.replaceChildren(alerte(error.message));
      zone.replaceChildren(alerte('Merci. Votre signalement est arrivé chez MAKCISS CAPITAL et sera examiné.', 'ok'));
    }}, h('strong', {}, 'Signaler un problème'), msg,
      h('fieldset', {class: 'motifs'}, Object.entries(MOTIFS).map(([k, l], i) => h('label', {}, h('input', {type: 'radio', name: 'motif', value: k, required: true, checked: i === 0}), l))),
      h('label', {}, 'Ce qui s’est passé', h('textarea', {name: 'details', rows: 3, maxlength: 1000})),
      h('div', {class: 'actions'}, h('button', {class: 'bouton bouton-petit bouton-danger', type: 'submit'}, 'Envoyer le signalement'),
        h('button', {class: 'bouton bouton-petit', type: 'button', onclick: () => zone.replaceChildren()}, 'Annuler')));
    zone.replaceChildren(form);
  }}, '⚠ Signaler');
}

// ---------- Argent : MAKCISS ne garde jamais l'argent de personne ----------
// Le client paie le vendeur directement. MAKCISS facture seulement sa part au vendeur :
// une commission sur chaque vente livrée, et un abonnement s'il en choisit un. Le fondateur confirme chaque paiement reçu.
const MOYENS = ['Orange Money', 'Wave', 'Moov Money', 'MTN Mobile Money', 'Virement bancaire', 'Carte bancaire', 'Apple Pay', 'Google Pay', 'Bizum', 'PayPal'];
// Chaque pays a ses moyens de paiement : l'Espagne n'affiche pas Orange Money, le Mali n'affiche pas Bizum.
const ZONES_PAIEMENT = {
  espagne: ['Virement bancaire', 'Bizum', 'Carte bancaire', 'Apple Pay', 'Google Pay', 'PayPal'],
  europe: ['Virement bancaire', 'Carte bancaire', 'Apple Pay', 'Google Pay', 'PayPal'],
  uemoa: ['Orange Money', 'Wave', 'Moov Money', 'MTN Mobile Money', 'Virement bancaire', 'Carte bancaire'],
  afrique: ['Orange Money', 'MTN Mobile Money', 'Virement bancaire', 'Carte bancaire', 'PayPal'],
  monde: ['Virement bancaire', 'Carte bancaire', 'Apple Pay', 'Google Pay', 'PayPal'],
};
function zonePaiement(pays) {
  const p = String(pays || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/espagne|espana|spain/.test(p)) return 'espagne';
  if (/mali|senegal|cote d.?ivoire|burkina|niger|togo|benin|guinee.?bissau/.test(p)) return 'uemoa';
  if (/guinee|cameroun|gabon|congo|maroc|nigeria|ghana|tchad|mauritanie|afrique/.test(p)) return 'afrique';
  if (/france|belgique|luxembourg|allemagne|italie|portugal|pays.?bas|suisse|irlande|autriche|royaume|europe/.test(p)) return 'europe';
  return 'monde';
}
const moyensDuPays = pays => ZONES_PAIEMENT[zonePaiement(pays)];
// Ce qu'il faut écrire pour chaque moyen (le membre l'écrit lui-même ; MAKCISS l'affiche seulement à ses clients)
const CHAMPS_MOYEN = {
  'Virement bancaire': {ico: 'batiment', champ: 'IBAN', aide: 'Votre IBAN (ex. ES.., FR..) et le nom du titulaire.', iban: true},
  'Bizum': {ico: 'mobile', champ: 'Téléphone Bizum', aide: 'Le numéro relié à Bizum (+34…).'},
  'PayPal': {ico: 'lien', champ: 'Email PayPal ou lien paypal.me', aide: 'Vos clients paient par PayPal, carte ou compte PayPal.'},
  'Carte bancaire': {ico: 'carte', champ: 'Lien de paiement', lien: true, aide: 'Votre lien de paiement (PayPal, Stripe, Revolut, SumUp…). Vos clients y paient par carte, Apple Pay ou Google Pay ; l’argent va directement chez vous.'},
  'Apple Pay': {ico: 'mobile', champ: 'Lien de paiement', lien: true, aide: 'Apple Pay passe par votre lien de paiement (Stripe, PayPal, Revolut, SumUp…) : collez-le ici.'},
  'Google Pay': {ico: 'mobile', champ: 'Lien de paiement', lien: true, aide: 'Google Pay passe par votre lien de paiement (Stripe, PayPal, Revolut, SumUp…) : collez-le ici.'},
  'Orange Money': {ico: 'mobile', champ: 'Numéro Orange Money', aide: 'Le numéro et le nom affichés dans Orange Money.'},
  'Wave': {ico: 'mobile', champ: 'Numéro Wave', aide: 'Le numéro Wave et le nom du compte.'},
  'Moov Money': {ico: 'mobile', champ: 'Numéro Moov Money', aide: 'Le numéro et le nom du compte.'},
  'MTN Mobile Money': {ico: 'mobile', champ: 'Numéro MTN MoMo', aide: 'Le numéro et le nom du compte.'},
  'Espèces à la livraison': {ico: 'billet', champ: null, aide: 'Le client paie le livreur ou vous-même à la remise du colis.'},
};
function ibanValide(v) {
  const x = String(v || '').replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(x)) return false;
  const r = (x.slice(4) + x.slice(0, 4)).replace(/[A-Z]/g, c => String(c.charCodeAt(0) - 55));
  let m = 0; for (const ch of r) m = (m * 10 + Number(ch)) % 97;
  return m === 1;
}
const ETATS_FACT = {a_payer: 'À payer', declaree: 'Paiement en vérification', payee: 'Payée', annulee: 'Annulée'};
const totaux = lignes => Object.entries(lignes.reduce((t, f) => (t[f.devise] = (t[f.devise] || 0) + Number(f.montant), t), {})).map(([d, m]) => argent(m, d)).join(' + ');

async function vueArgent() {
  if (moi.role === 'fondateur') { location.hash = 'prive'; return; }
  if (moi.role !== 'vendeur') return vueCatalogue();
  const msg = h('div'), moyensBloc = h('div'), formulesBloc = h('div', {class: 'formules'}), facturesBloc = h('div', {class: 'pile'}), payerBloc = h('div', {class: 'pile'});
  coque('vendre', [h('div', {class: 'titre-vue'}, h('h1', {}, 'Mon argent'), h('a', {class: 'bouton bouton-petit', href: '#vendre'}, 'Mes produits')),
    h('div', {class: 'carte regle-argent'}, h('span', {class: 'grand-picto petit'}, icone('bouclier')),
      h('p', {}, h('strong', {}, 'Vos clients vous paient directement. '), 'MAKCISS CAPITAL ne garde jamais leur argent. Vous ne réglez à MAKCISS que sa part : une petite commission sur les ventes livrées, et l’abonnement si vous en choisissez un.')),
    msg,
    h('h2', {class: 'titre-section-prive'}, icone('argent'), 'Ce que je dois à MAKCISS'), facturesBloc,
    h('h2', {class: 'titre-section-prive'}, icone('bouclier'), 'Comment payer MAKCISS'), payerBloc,
    h('h2', {class: 'titre-section-prive'}, icone('commandes'), 'Comment mes clients me paient'), moyensBloc,
    h('h2', {class: 'titre-section-prive'}, icone('vendre'), 'Ma formule'), formulesBloc]);

  const [{data: pv}, {data: formules}, {data: abo}, {data: factures, error: ef}, {data: mm}] = await Promise.all([
    sb.from('paiement_vendeur').select('*').eq('vendeur_id', moi.id).maybeSingle(),
    sb.from('formules').select('*').eq('actif', true).order('ordre'),
    sb.from('abonnements').select('formule').eq('vendeur_id', moi.id).maybeSingle(),
    sb.from('factures').select('*').order('cree_le', {ascending: false}).limit(200),
    sb.from('moyens_makciss').select('*').eq('actif', true).order('cree_le')]);

  // Moyens de paiement du vendeur
  const choisis = new Set(pv ? pv.moyens : []);
  const consignes = h('textarea', {rows: 3, maxlength: 500, placeholder: zonePaiement(moi.pays) === 'uemoa' ? 'Exemple : Orange Money au +223 … au nom de Boutique Fatou. Ou : paiement en espèces au livreur.' : 'Exemple : Bizum au +34 … ou virement sur l’IBAN ES… au nom de Mi Tienda. Ou : lien de paiement https://…'}, pv ? pv.instructions : '');
  moyensBloc.replaceChildren(h('div', {class: 'carte form'},
    h('div', {class: 'tuiles-moyens'}, [...new Set([...moyensDuPays(moi.pays), ...choisis])].map(m => h('label', {class: 'tuile-moyen'}, h('input', {type: 'checkbox', checked: choisis.has(m), onchange: e => e.target.checked ? choisis.add(m) : choisis.delete(m)}), h('span', {}, m)))),
    h('label', {}, 'Instructions de paiement', consignes,
      h('span', {class: 'aide'}, 'Montrées seulement aux clients qui ont une commande chez vous. Sans instructions, personne ne peut commander. Les visiteurs voient uniquement les moyens cochés.')),
    h('button', {class: 'bouton bouton-indigo', onclick: async e => {
      e.target.disabled = true;
      const {error} = await sb.from('paiement_vendeur').upsert({vendeur_id: moi.id, moyens: [...choisis], instructions: consignes.value.trim(), modifie_le: new Date().toISOString()});
      e.target.disabled = false;
      msg.replaceChildren(error ? alerte(erreurLisible(error)) : alerte('Moyens de paiement enregistrés.', 'ok'));
    }}, 'Enregistrer')));

  // Formules
  const actuelle = abo ? abo.formule : 'gratuit';
  formulesBloc.replaceChildren(...(formules || []).map(f => h('article', {class: 'carte formule' + (f.code === actuelle ? ' formule-active' : '')},
    h('h3', {}, f.nom), h('p', {class: 'prix'}, Number(f.prix_eur) ? argent(f.prix_eur, 'EUR') + ' ou ' + argent(f.prix_xof, 'XOF') + ' / mois' : 'Gratuit'),
    h('p', {class: 'meta'}, 'Commission : ' + String(f.commission_pct).replace('.', ',') + ' % sur les ventes livrées'),
    h('ul', {}, f.avantages.map(a => h('li', {}, a))),
    f.code === actuelle ? h('span', {class: 'etat etat-service'}, 'Votre formule') :
      h('button', {class: 'bouton bouton-petit bouton-plein', onclick: async () => {
        if (!confirm('Passer à la formule ' + f.nom + (Number(f.prix_eur) ? ' ? Elle s’ouvre dès que MAKCISS a reçu votre paiement.' : ' ?'))) return;
        const {error} = await sb.rpc('choisir_formule', {p_code: f.code});
        if (error) return msg.replaceChildren(alerte(erreurLisible(error)));
        vueArgent();
      }}, 'Choisir'))));

  // Factures
  if (ef) facturesBloc.replaceChildren(alerte(ef.message));
  else {
    const aPayer = factures.filter(f => f.statut === 'a_payer');
    const errFact = h('div'), coches = new Set(aPayer.map(f => f.id)), ref = h('input', {placeholder: 'Référence du paiement (n° de transaction, reçu…)', maxlength: 120});
    facturesBloc.replaceChildren(
      h('div', {class: 'carte bilan-vendeur'}, h('p', {}, 'À payer : ', h('strong', {}, aPayer.length ? totaux(aPayer) : 'rien')),
        factures.some(f => f.statut === 'declaree') ? h('p', {class: 'meta'}, 'En vérification par MAKCISS : ' + totaux(factures.filter(f => f.statut === 'declaree'))) : null),
      ...(factures.length ? factures.slice(0, 50).map(f => h('article', {class: 'carte facture'},
        f.statut === 'a_payer' ? h('input', {type: 'checkbox', checked: true, 'aria-label': 'Inclure ' + f.numero, onchange: e => e.target.checked ? coches.add(f.id) : coches.delete(f.id)}) : h('span'),
        h('div', {}, h('strong', {}, f.libelle), h('p', {class: 'meta'}, f.numero + ' · ' + date(f.cree_le) + (f.taux ? ' · ' + String(f.taux).replace('.', ',') + ' % de ' + argent(f.base, f.devise) : '') + (f.reference_paiement ? ' · réf. ' + f.reference_paiement : ''))),
        h('div', {class: 'facture-droite'}, h('strong', {}, argent(f.montant, f.devise)), h('span', {class: 'etat ' + (f.statut === 'payee' ? 'etat-service' : f.statut === 'annulee' ? 'etat-reserve' : 'etat-construction')}, ETATS_FACT[f.statut]))))
        : [vide('Aucune facture', 'Quand une de vos ventes est livrée, la commission MAKCISS apparaît ici.')]),
      aPayer.length ? h('div', {class: 'carte form'}, h('p', {}, 'Après avoir payé avec un des moyens ci-dessous, indiquez la référence de votre paiement :'), ref, errFact,
        h('button', {class: 'bouton bouton-plein', onclick: async e => {
          if (!coches.size) return errFact.replaceChildren(alerte('Cochez au moins une facture.'));
          if (ref.value.trim().length < 4) return errFact.replaceChildren(alerte('Écrivez d’abord la référence du paiement, donnée par votre banque ou Bizum.'));
          e.target.disabled = true;
          const {error} = await sb.rpc('declarer_paiement', {p_ids: [...coches], p_reference: ref.value});
          e.target.disabled = false;
          if (error) return errFact.replaceChildren(alerte(erreurLisible(error)));
          vueArgent();
        }}, 'J’ai payé : envoyer pour vérification')) : null);
  }
  payerBloc.replaceChildren(...(mm && mm.length ? mm.map(m => h('div', {class: 'carte'}, h('strong', {}, m.nom), h('p', {style: 'white-space:pre-line;margin-top:.3rem'}, m.instructions)))
    : [alerte('Les moyens pour régler MAKCISS seront affichés ici. En attendant, rien n’est exigé : vos factures restent simplement en attente.', 'info')]));
}

// Fondateur : bilan, paiements à vérifier, moyens d'encaissement, tarifs
async function blocArgentFondateur(bloc) {
  const msg = h('div');
  const [{data: bilan}, {data: declarees}, {data: retards}, {data: mm}, {data: formules}] = await Promise.all([
    sb.rpc('bilan_argent'),
    sb.from('factures').select('*, vendeur:profils!factures_vendeur_id_fkey(nom, entreprise, telephone)').eq('statut', 'declaree').order('declaree_le'),
    sb.from('factures').select('id, montant, devise, vendeur_id').eq('statut', 'a_payer').lt('cree_le', new Date(Date.now() - 30 * 864e5).toISOString()),
    sb.from('moyens_makciss').select('*').order('cree_le'),
    sb.from('formules').select('*').order('ordre')]);
  const recharger = () => blocArgentFondateur(bloc);
  const nomV = v => v ? (v.entreprise || v.nom) : 'Vendeur';
  const nouveauNom = h('input', {placeholder: 'Nom (ex. Orange Money)', maxlength: 60}), nouvellesConsignes = h('textarea', {rows: 2, maxlength: 400, placeholder: 'Ce que le vendeur doit faire : numéro, nom du bénéficiaire, référence à indiquer…'});
  bloc.replaceChildren(msg,
    h('div', {class: 'carte'}, h('h3', {}, 'Bilan'), bilan && bilan.length ? h('div', {class: 'defile'}, h('table', {class: 'tableau'},
      h('thead', {}, h('tr', {}, ['Devise', 'Dû', 'À vérifier', 'Encaissé ce mois', 'Encaissé total'].map(t => h('th', {}, t)))),
      h('tbody', {}, bilan.map(b => h('tr', {}, h('td', {}, b.devise), ...[b.du, b.declare, b.encaisse_mois, b.encaisse_total].map(x => h('td', {}, x ? Number(x).toLocaleString(LOC) : '—')))))))
      : h('p', {class: 'meta'}, 'Aucune facture pour l’instant : elles naissent à chaque vente livrée et à chaque abonnement.'),
      retards && retards.length ? h('p', {class: 'meta', style: 'margin-top:.5rem'}, new Set(retards.map(r => r.vendeur_id)).size + ' vendeur(s) en retard de plus de 30 jours : ' + totaux(retards)) : null),
    h('h3', {style: 'margin-top:1rem'}, 'Paiements déclarés à vérifier'),
    ...(declarees && declarees.length ? declarees.map(f => h('article', {class: 'carte'},
      h('div', {class: 'ligne'}, h('strong', {}, nomV(f.vendeur) + ' : ' + argent(f.montant, f.devise)), h('span', {class: 'meta'}, f.numero)),
      h('p', {class: 'meta'}, f.libelle + ' · référence : ' + (f.reference_paiement || '—') + (f.declaree_le ? ' · déclaré ' + date(f.declaree_le) : '')),
      h('p', {class: 'aide'}, 'Vérifiez sur votre compte que l’argent est bien arrivé avant de confirmer.'),
      h('div', {class: 'actions'},
        h('button', {class: 'bouton bouton-petit bouton-indigo', onclick: async () => { const {error} = await sb.rpc('confirmer_paiement', {p_ids: [f.id], p_recu: true}); error ? msg.replaceChildren(alerte(erreurLisible(error))) : recharger(); }}, 'Argent reçu'),
        h('button', {class: 'bouton bouton-petit bouton-danger', onclick: async () => { const {error} = await sb.rpc('confirmer_paiement', {p_ids: [f.id], p_recu: false}); error ? msg.replaceChildren(alerte(erreurLisible(error))) : recharger(); }}, 'Rien reçu'))))
      : [h('p', {class: 'meta'}, 'Aucun paiement à vérifier.')]),
    h('h3', {style: 'margin-top:1rem'}, 'Comment les vendeurs vous paient'),
    h('p', {class: 'aide'}, 'Vous seul écrivez ici vos numéros ou comptes de réception. Les vendeurs vérifiés les voient dans « Mon argent ».'),
    ...(mm || []).map(m => h('div', {class: 'carte'}, h('div', {class: 'ligne'}, h('strong', {}, m.nom + (m.actif ? '' : ' (masqué)')),
      h('div', {class: 'actions'},
        h('button', {class: 'bouton bouton-petit', onclick: async () => { await sb.from('moyens_makciss').update({actif: !m.actif}).eq('id', m.id); recharger(); }}, m.actif ? 'Masquer' : 'Afficher'),
        h('button', {class: 'bouton bouton-petit bouton-danger', onclick: async () => { if (confirm('Supprimer « ' + m.nom + ' » ?')) { await sb.from('moyens_makciss').delete().eq('id', m.id); recharger(); } }}, 'Supprimer'))),
      h('p', {class: 'meta', style: 'white-space:pre-line'}, m.instructions))),
    h('div', {class: 'carte form'}, nouveauNom, nouvellesConsignes,
      h('button', {class: 'bouton bouton-petit bouton-indigo', onclick: async () => {
        const {error} = await sb.from('moyens_makciss').insert({nom: nouveauNom.value.trim(), instructions: nouvellesConsignes.value.trim()});
        error ? msg.replaceChildren(alerte(erreurLisible(error))) : recharger();
      }}, 'Ajouter ce moyen')),
    h('h3', {style: 'margin-top:1rem'}, 'Tarifs'),
    ...(formules || []).map(f => {
      const pct = h('input', {type: 'number', min: 0, max: 50, step: '0.1', value: f.commission_pct, 'aria-label': 'Commission ' + f.nom});
      const eur = h('input', {type: 'number', min: 0, step: '0.5', value: f.prix_eur, 'aria-label': 'Prix en euros ' + f.nom});
      const xof = h('input', {type: 'number', min: 0, step: '100', value: f.prix_xof, 'aria-label': 'Prix en francs CFA ' + f.nom});
      return h('div', {class: 'carte tarif'}, h('strong', {}, f.nom),
        h('label', {}, 'Commission %', pct), h('label', {}, '€ / mois', eur), h('label', {}, 'XOF / mois', xof),
        h('button', {class: 'bouton bouton-petit bouton-indigo', onclick: async () => {
          const {error} = await sb.from('formules').update({commission_pct: +pct.value, prix_eur: +eur.value, prix_xof: +xof.value}).eq('code', f.code);
          msg.replaceChildren(error ? alerte(erreurLisible(error)) : alerte('Tarif ' + f.nom + ' enregistré. Il s’applique aux prochaines factures.', 'ok'));
        }}, 'Enregistrer'));
    }));
}

// ---------- MAKCISS TV : les vidéos du marché ----------
const videoPublique = chemin => sb.storage.from('videos').getPublicUrl(chemin).data.publicUrl;
const sonPublique = chemin => chemin ? sb.storage.from('sons').getPublicUrl(chemin).data.publicUrl : null;
let SON_PRESELECTION = null; // un son choisi sur sa page, à appliquer à la prochaine vidéo publiée
let sonTV = false; try { sonTV = !!JSON.parse(localStorage.getItem('mk-tv') || '{}').son; } catch (e) {}

// Ouvert à tous les métiers : chacun publie, chacun a sa page, chacun gagne des abonnés.
let SUIVIS_TV = new Set();
function boutonSuivre(id, apres) {
  if (!id || id === moi.id) return null;
  const b = h('button', {type: 'button', class: 'tv-suivre', onclick: async () => {
    const oui = !SUIVIS_TV.has(id); b.disabled = true;
    const {data, error} = await sb.rpc('tv_suivre', {p_id: id, p_oui: oui}); b.disabled = false; if (error) return toast(erreurLisible(error));
    oui ? SUIVIS_TV.add(id) : SUIVIS_TV.delete(id); document.querySelectorAll('.tv-suivre,.tv-petit-plus').forEach(x => x.peindre && x.peindre()); if (apres) apres(data);
  }});
  b.peindre = () => { const oui = SUIVIS_TV.has(id); b.textContent = oui ? 'Abonné' : 'S’abonner'; b.classList.toggle('abonne', oui); b.setAttribute('aria-pressed', String(oui)); }; b.peindre(); return b;
}
// Le petit plus sur la photo : un toucher et on est abonné. Ensuite il devient une coche
function avecPlus(id, rond, apres) {
  if (!id || id === moi.id) return rond;
  const b = h('button', {type: 'button', class: 'tv-petit-plus', onclick: async e => {
    e.preventDefault(); e.stopPropagation(); if (SUIVIS_TV.has(id)) { location.hash = '#tv/' + id; return; } b.disabled = true;
    const {data, error} = await sb.rpc('tv_suivre', {p_id: id, p_oui: true}); b.disabled = false; if (error) return toast(erreurLisible(error));
    SUIVIS_TV.add(id); document.querySelectorAll('.tv-suivre,.tv-petit-plus').forEach(x => x.peindre && x.peindre()); toast('Vous êtes abonné'); if (apres) apres(data);
  }});
  b.peindre = () => { const oui = SUIVIS_TV.has(id); b.replaceChildren(iconePro(oui ? 'valide' : 'plus')); b.classList.toggle('abonne', oui); b.setAttribute('aria-label', oui ? 'Abonné' : 'S’abonner'); }; b.peindre();
  return h('span', {class: 'tv-avatar'}, rond, b);
}
const lireSuivis = async () => { const {data} = await sb.from('tv_abonnements').select('auteur_id').eq('abonne_id', moi.id); SUIVIS_TV = new Set((data || []).map(s => s.auteur_id)); };
// La photo d'un membre se lit une seule fois
const MEMBRES_VUS = new Map(), membreVu = id => { if (!MEMBRES_VUS.has(id)) MEMBRES_VUS.set(id, sb.rpc('tv_createur', {p_id: id}).then(r => r.data, () => null)); return MEMBRES_VUS.get(id); };
let MAISON_TV = null; const maisonTV = () => MAISON_TV || (MAISON_TV = sb.rpc('tv_pseudo_id', {p_pseudo: 'makcisscapital'}).then(r => r.data, () => null));
const MIN_MDP = 8;
const COMMENTAIRES_TV = [['tous', 'Tout le monde'], ['abonnes', 'Mes abonnés seulement'], ['personne', 'Personne']];
const hautTV = (titre, retour) => h('div', {class: 'tv-haut'}, h('a', {class: 'aide-rond', href: retour, 'aria-label': 'Retour', onclick: e => { if (PILE.length > 1) revenir(e); }}, '‹'), h('h1', {}, titre));
function vueAideTV() {
  const E = [['Touchez le bouton +', 'Il est en haut de MAKCISS TV. Sur votre profil, touchez Publier.'], ['Choisissez votre vidéo', 'Prenez-la dans la galerie, ou filmez jusqu’à 60 secondes.'], ['Arrangez-la', 'Coupe, texte, filtre, vitesse et son.'], ['Écrivez un titre court', 'Ajoutez deux ou trois #mots pour être trouvé, par exemple #couture #sac.'], ['Ajoutez un produit si vous vendez', 'Le prix s’affiche sous la vidéo et les gens peuvent acheter.'], ['Envoyez', 'La vidéo est vérifiée, puis visible par tous. Vos abonnés sont prévenus.']];
  pageRegl('Comment publier une vidéo', h('ol', {class: 'liste-suivi tv-etapes'}, E.map(([t, s]) => h('li', {}, h('strong', {}, t), h('span', {}, s)))),
    h('section', {}, h('h2', {}, 'Bon à savoir'), h('div', {class: 'liste-suivi'}, ['Filmez debout, téléphone à la verticale.', 'Laissez le bas et le bord droit sans texte : les boutons s’affichent là.', 'Dix vidéos par jour au maximum.', 'Publiez seulement des images et des musiques que vous avez le droit d’utiliser.'].map(t => h('p', {class: 'tv-reglage'}, t)))),
    h('a', {class: 'bouton bouton-plein', href: '#tv/publier'}, 'Publier une vidéo'));
}
const LOGO_ROND = 'assets/icone-192.png';
const photoMoi = c => h('span', {class: 'tv-portrait ' + (c || ''), 'aria-hidden': 'true'}, moi.photo || moi.role === 'fondateur' ? h('img', {src: moi.photo ? photoProfil(moi.photo) : LOGO_ROND, alt: ''}) : String(moi.entreprise || moi.nom || 'M').trim().charAt(0).toUpperCase());
// Mon compte : ce que tout le monde voit, puis ce que moi seul vois
function vueCompteTV() {
  const msg = h('div'), choix = h('input', {type: 'file', accept: 'image/*', hidden: true, onchange: async () => { if (!choix.files[0]) return; photo.classList.add('envoi'); try { await changerPhoto(choix.files[0]); toast('Photo de profil changée'); vueCompteTV(); } catch (x) { photo.classList.remove('envoi'); toast(erreurLisible(x)); } }});
  const photo = h('button', {type: 'button', class: 'tv-photo', onclick: () => choix.click()}, photoMoi(), h('span', {}, 'Changer ma photo'));
  const champ = (k, t, aide, plus) => h('label', {}, t, h('input', {name: k, value: moi[k] || '', maxlength: 80, ...plus}), aide ? h('small', {}, aide) : null), courriel = h('strong', {}, '…');
  sb.auth.getSession().then(({data}) => { courriel.textContent = (data && data.session && data.session.user.email) || ''; });
  let ancienPseudo = ''; const pseudo = h('input', {name: 'pseudo', maxlength: 25, autocapitalize: 'none', autocomplete: 'off', spellcheck: 'false', placeholder: 'exemple : atelier.lune'}), champPseudo = h('label', {}, 'Mon @nom', pseudo, h('small', {}, 'Les autres peuvent vous trouver et vous mentionner avec ce nom.'));
  sb.rpc('tv_createur', {p_id: moi.id}).then(({data}) => { ancienPseudo = (data && data.pseudo) || ''; if (!pseudo.value) pseudo.value = ancienPseudo; });
  const lieu = h('select', {}, [['rien', 'Ne rien afficher'], ['pays', 'Mon pays seulement'], ['ville', 'Ma ville et mon pays']].map(([v, t]) => h('option', {value: v}, t))), metier = h('input', {type: 'checkbox', checked: moi.role !== 'client'}); let regl = null;
  reglagesCompte().then(R => { regl = R; lieu.value = R.lieu; if (R.montrer_metier != null) metier.checked = R.montrer_metier; });
  const form = h('form', {class: 'form tv-compte-form', onsubmit: async e => {
    e.preventDefault(); const voulu = pseudo.value.trim().toLowerCase().replace(/^@/, ''); if (voulu && voulu !== ancienPseudo) { const {data: p, error: ep} = await sb.rpc('tv_pseudo_choisir', {p_pseudo: voulu}); if (ep) return msg.replaceChildren(alerte(erreurLisible(ep))); ancienPseudo = pseudo.value = p; }
    const f = Object.fromEntries([...new FormData(form)].filter(([k]) => k !== 'pseudo')), net = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()])); net.bio = net.bio || null;
    const {error} = await sb.from('profils').update(net).eq('id', moi.id); if (error) return msg.replaceChildren(alerte(erreurLisible(error)));
    if (regl && !await regl.garder({lieu: lieu.value, montrer_metier: metier.checked}, null, true)) return;
    Object.assign(moi, net); msg.replaceChildren(alerte(h('span', {}, 'Enregistré. ', h('a', {href: '#profil'}, 'Voir mon profil')), 'ok')); }},
    h('section', {}, h('h2', {}, A_BOUTIQUE() ? 'Commun à la boutique et à la TV' : 'Visible par tout le monde'), h('div', {class: 'carte pile'}, photo, choix, champ('entreprise', 'Nom affiché', 'Vide : votre nom sera affiché.', {placeholder: moi.nom || ''}))),
    h('section', {}, h('h2', {}, 'Seulement sur MAKCISS TV'), h('div', {class: 'carte pile'}, champPseudo, h('label', {}, 'Ma présentation', h('textarea', {name: 'bio', rows: 3, maxlength: 300, placeholder: 'Exemple : je couds des sacs à Séville.'}, moi.bio || '')), h('label', {}, 'Mon lieu sur mon profil', lieu), h('label', {class: 'coche-metier'}, metier, 'Afficher mon métier (vendeur, livreur…)'), h('small', {}, 'Vous choisissez. Rien n’est obligatoire.'))),
    A_BOUTIQUE() ? groupeRegl('Seulement dans la boutique', h('a', {class: 'tv-reglage param', href: '#profil/boutique'}, iconePro('boutique'), h('strong', {}, 'Modifier la boutique'), h('span', {'aria-hidden': 'true'}, '›'))) : null,
    h('section', {}, h('h2', {}, 'Mes informations privées'), h('div', {class: 'carte pile'}, h('p', {class: 'meta'}, 'Ces informations ne sont pas sur votre profil.'), champ('nom', 'Nom complet', null, {required: true, autocomplete: 'name'}), champ('telephone', 'Téléphone', null, {type: 'tel', autocomplete: 'tel'}), champ('ville', 'Ville'), champ('pays', 'Pays'), h('p', {}, 'Email : ', courriel), h('a', {href: '#profil/securite'}, 'Mot de passe et sécurité'))),
    msg, h('button', {type: 'submit', class: 'bouton bouton-plein'}, 'Enregistrer'));
  pageRegl('Mes informations', form);
}
// Mes vidéos : voir, modifier, cacher, supprimer
async function vueGererTV() {
  const zone = pageRegl('Gérer mes vidéos', h('p', {class: 'meta'}, 'Chargement…'));
  const [{data, error}, {data: prods}] = await Promise.all([sb.from('videos').select('*').eq('auteur_id', moi.id).order('cree_le', {ascending: false}).limit(200), sb.from('produits').select('id, titre').eq('vendeur_id', moi.id).eq('statut', 'publie').limit(200)]);
  if (error) return zone.replaceChildren(alerte(erreurLisible(error)));
  const l = (data || []).filter(v => !/\/ia-/.test(v.chemin)), ajouter = h('a', {class: 'bouton bouton-plein', href: '#tv/publier'}, 'Ajouter une vidéo');
  if (!l.length) return zone.replaceChildren(vide('Aucune vidéo', 'Vos vidéos seront ici. Vous pourrez les modifier ou les cacher.', ajouter));
  const maj = async (v, c) => { const {error} = await sb.from('videos').update(c).eq('id', v.id); if (error) { toast(erreurLisible(error)); return false; } vueGererTV(); return true; };
  const modifier = v => { const f = h('form', {class: 'form', onsubmit: async e => { e.preventDefault(); const x = new FormData(f), c = {titre: x.get('titre').trim(), legende: x.get('legende').trim()}; if (x.has('produit')) c.produit_id = x.get('produit') || null; if (await maj(v, c)) { d.close(); toast(moi.role === 'fondateur' ? 'Vidéo modifiée' : 'Vidéo modifiée. Elle est vérifiée de nouveau.'); } }},
      h('h2', {}, 'Modifier la vidéo'), h('label', {}, 'Titre', h('input', {name: 'titre', required: true, maxlength: 120, value: v.titre})), h('label', {}, 'Texte, #mots et @noms', h('textarea', {name: 'legende', rows: 4, maxlength: 500}, v.legende || '')),
      (prods || []).length || v.produit_id ? h('label', {}, 'Produit à acheter', h('select', {name: 'produit'}, h('option', {value: ''}, 'Aucun'), v.produit_id && !(prods || []).some(p => p.id === v.produit_id) ? h('option', {value: v.produit_id, selected: true}, 'Produit actuel') : null, (prods || []).map(p => h('option', {value: p.id, selected: p.id === v.produit_id}, p.titre)))) : null,
      moi.role === 'fondateur' ? null : h('p', {class: 'aide'}, 'Après un changement, la vidéo est vérifiée avant de revenir en ligne.'), h('div', {class: 'actions'}, h('button', {type: 'submit', class: 'bouton bouton-plein'}, 'Enregistrer'), h('button', {type: 'button', class: 'bouton', onclick: () => d.close()}, 'Annuler')));
    f.legende.closest('label').after(aideMention(f.legende));
    const d = h('dialog', {class: 'carte feuille-achat', 'aria-label': 'Modifier la vidéo', onclose: () => d.remove()}, f); document.body.append(d); d.showModal(); };
  zone.replaceChildren(ajouter, h('div', {class: 'liste-suivi'}, l.map(v => h('div', {class: 'tv-gerer'}, h('a', {href: '#tv/' + moi.id + '/' + v.id, 'aria-label': 'Voir : ' + v.titre}, h('video', {src: videoPublique(v.chemin) + '#t=0.5', muted: true, playsinline: true, preload: 'metadata', tabindex: '-1'})),
    h('div', {}, h('strong', {}, v.titre), h('span', {class: 'meta'}, v.statut === 'publie' ? 'En ligne' : v.statut === 'retire' ? 'Cachée' : 'En vérification'), h('span', {class: 'meta'}, compteTV(v.nb_vues) + ' vues · ' + compteTV(v.nb_jaime) + ' j’aime')),
    h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => modifier(v)}, 'Modifier'), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => gererCollab(v)}, 'Collaborer'),
      h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => maj(v, {statut: v.statut !== 'retire' ? 'retire' : moi.role === 'fondateur' ? 'publie' : 'en_verification'})}, v.statut === 'retire' ? 'Remettre en ligne' : 'Cacher'),
      h('button', {type: 'button', class: 'bouton bouton-petit tv-danger', onclick: async () => { if (!confirm('Supprimer cette vidéo ?')) return; const {error} = await sb.from('videos').delete().eq('id', v.id); if (error) return toast(erreurLisible(error)); await sb.storage.from('videos').remove([v.chemin]); vueGererTV(); }}, 'Supprimer'))))));
}
// ---------- Page d'un son : toutes les vidéos qui l'utilisent, et « Utiliser ce son » ----------
async function vueSon(id) {
  window.scrollTo(0, 0);
  if (!id) { location.replace('#tv'); return; }
  const flux = h('div', {class: 'tv-flux'}, h('p', {class: 'meta'}, 'Chargement…'));
  coque('tv', [hautTV('Son', '#tv'), flux]);
  const {data, error} = await sb.rpc('son_page', {p_id: id});
  const son = data && data.son;
  if (error || !son) return flux.replaceChildren(vide('Son introuvable', 'Ce son n’existe plus ou n’est pas encore publié.', h('a', {class: 'bouton', href: '#tv'}, 'Voir MAKCISS TV')));
  const vids = data.videos || [], nb = son.nb_videos || vids.length;
  const utiliser = () => { SON_PRESELECTION = {id: son.id, titre: son.titre, artiste: son.artiste || '', url: son.genre === 'original' ? null : sonPublique(son.chemin), debut: 0}; location.hash = '#tv/publier'; };
  flux.replaceChildren(
    h('div', {class: 'son-entete'}, h('div', {class: 'son-pochette'}, icone('son')),
      h('div', {class: 'son-entete-info'}, h('h1', {class: 'son-titre'}, son.titre),
        h('p', {class: 'meta'}, (son.artiste || (son.genre === 'original' ? 'Son original' : 'Musique libre')) + ' · ' + nb + ' vidéo' + (nb > 1 ? 's' : '')),
        son.licence ? h('p', {class: 'meta son-licence'}, son.licence) : null,
        son.genre === 'original' ? h('p', {class: 'meta'}, 'Son d’une vidéo de la communauté.') : h('button', {type: 'button', class: 'bouton bouton-plein', onclick: utiliser}, ...texteAvecIcones('🎵 Utiliser ce son')))),
    vids.length ? h('div', {class: 'son-grille'}, vids.map(v => h('a', {class: 'son-vignette', href: '#tv/' + v.auteur_id}, h('video', {src: videoPublique(v.chemin) + '#t=0.1', muted: true, playsinline: true, preload: 'metadata'}), h('span', {class: 'son-vignette-jaime'}, dessinTV('coeur'), ' ' + compteTV(v.nb_jaime || 0)))))
      : h('p', {class: 'meta'}, 'Pas encore de vidéo avec ce son. Soyez le premier !'));
}
// Les vidéos des robots (journal, publicités), dans la même forme que celles des membres, avec leurs vrais compteurs
let SONS_LIBRES = null; const sonsLibres = () => SONS_LIBRES || (SONS_LIBRES = sb.from('sons').select('id,titre,artiste').eq('genre', 'bibliotheque').eq('statut', 'publie').limit(200).then(r => r.data || [], () => []));
async function videosRobots(onglet) {
  const l = (await window.MakTV.liste(sb)).filter(e => onglet === 'pour-vous' ? e.type !== 'produit' : (e.type === 'journal') === (onglet === 'actus'));
  if (!l.length) return [];
  const [auteur, sons, {data: c}] = await Promise.all([maisonTV(), sonsLibres(), sb.rpc('tv_ia_infos', {p_ids: l.map(e => e.id)}).then(r => r, () => ({data: null}))]);
  return l.map(e => {
    const [titreSon, artiste] = String(e.musique || '').split(', '), son = sons.find(s => s.titre === titreSon) || {titre: titreSon, artiste};
    const k = (c || {})[e.id] || {}, propre = String(e.legende || '').replace(/\s*:?\s*https?:\/\/\S+/g, '').trim();
    return {id: e.id, robot: true, source: e.video, affiche: e.image, titre: e.titre, legende: [propre.startsWith(e.titre) ? propre.slice(e.titre.length).replace(/^[\s.—–-]+/, '') : propre, e.hashtags].filter(Boolean).join(' '), auteur_id: auteur || '@makcisscapital', auteur_affiche: 'MAKCISS CAPITAL', statut: 'publie', cree_le: e.cree,
      nb_vues: k.vues || 0, nb_jaime: k.jaime || 0, nb_commentaires: k.commentaires || 0, aimee: !!k.moi, son: e.musique ? son : {titre: 'Son original', artiste: 'MAKCISS CAPITAL'},
      bouton: e.lien ? {texte: e.appel || 'Voir', pub: e.type === 'affilie', href: e.produit_id ? '#produit/' + e.produit_id : /^app\.html/.test(e.lien) ? (e.lien.split('#')[1] ? '#' + e.lien.split('#')[1] : '#catalogue') : e.lien} : null};
  });
}
async function vueTV(cible) {
  window.scrollTo(0, 0); if (cible === 'publier') return vuePublierTV();
  if (['pubs', 'tendances', 'metiers'].includes(cible)) { history.replaceState(null, '', '#tv'); cible = ''; }
  if (/^@/.test(cible || '')) { const {data} = await sb.rpc('tv_pseudo_id', {p_pseudo: decodeURIComponent(cible.slice(1))}); if (!data) { coque('tv', [hautTV('Profil', '#tv'), vide('Membre introuvable', 'Ce @nom n’existe pas ou a changé.')]); return; } if (data === moi.id) { location.replace('#profil'); return; } return vuePageMembre(data); }
  const mot = /^mot-/.test(cible || '') ? decodeURIComponent(cible.slice(4)).toLowerCase() : null, suite = location.hash.split('/')[2];
  const onglet = !cible ? 'pour-vous' : cible === moi.id ? 'moi' : cible, page = !mot && !['pour-vous', 'tendances', 'actus', 'pubs', 'metiers', 'abonnements', 'aimees'].includes(onglet), auteur = onglet === 'moi' ? moi.id : onglet;
  if (page && (!suite || suite === 'republiees')) { if (auteur !== moi.id) return vuePageMembre(auteur, suite); history.replaceState(null, '', '#profil'); return vuePageMembre(moi.id); }
  const flux = h('div', {class: 'tv-flux'}, h('p', {class: 'meta'}, 'Chargement…')), peutPublier = moi.role === 'fondateur' || moi.statut === 'actif', versPublier = peutPublier ? '#tv/publier' : '#verification', bouton = t => h('a', {class: 'bouton bouton-plein', href: versPublier}, t);
  const retour = page ? [auteur === moi.id ? '#profil' : '#tv/' + auteur, 'Vidéos du profil'] : onglet === 'aimees' ? ['#profil/aimees', 'Vidéos que j’aime'] : mot ? ['#tv', '#' + mot] : null;
  coque('tv', [h('h1', {class: 'tv-invisible'}, 'MAKCISS TV'), h('div', {class: 'tv-barre'}, retour ? h('a', {class: 'tv-retour', href: retour[0]}, '‹ ', retour[1])
    : h('nav', {class: 'tv-onglets', 'aria-label': 'MAKCISS TV'}, [['', 'Marché', 'pour-vous'], ['/actus', 'Actualités', 'actus'], ['/abonnements', 'Abonnements', 'abonnements']].map(([a, t, k]) => h('a', {href: '#tv' + a, 'aria-current': onglet === k ? 'page' : null}, t))),
    moi.role === 'fondateur' && !retour ? h('a', {class: 'tv-plus', href: '#profil/controle'}, iconePro('ecran'), h('span', {}, 'Contrôle')) : null,
    h('a', {class: 'tv-plus', href: versPublier}, iconePro('plus'), h('span', {}, 'Publier'))), flux]);
  const actuel = document.querySelector('.tv-onglets [aria-current]'); if (actuel) actuel.parentNode.scrollLeft = actuel.offsetLeft - 60;
  if (page && !/^[0-9a-z-]{2,40}$/i.test(auteur)) return flux.replaceChildren(vide('Page introuvable', 'Ce membre n’est plus là.'));
  const {data: suivis} = await sb.from('tv_abonnements').select('auteur_id').eq('abonne_id', moi.id); SUIVIS_TV = new Set((suivis || []).map(s => s.auteur_id));
  let q = sb.from('videos').select('*, son:sons!son_id(id,titre,artiste,genre)').eq('statut', 'publie').order('cree_le', {ascending: false}).limit(60);
  if (page) q = q.eq('auteur_id', auteur); else if (onglet === 'abonnements') { const S = [...SUIVIS_TV], {data: r} = S.length ? await sb.from('tv_republications').select('video_id').in('profil_id', S).order('le', {ascending: false}).limit(60) : {data: []}, R = [...new Set((r || []).map(x => x.video_id))]; q = R.length ? q.or('auteur_id.in.(' + S.join(',') + '),id.in.(' + R.join(',') + ')') : q.in('auteur_id', S); } else if (onglet === 'aimees') { const {data: a} = await sb.from('videos_jaime').select('video_id').eq('profil_id', moi.id); q = q.in('id', (a || []).map(x => x.video_id)); }
  const chezMoi = onglet === 'moi';
  const [{data: pub, error}, {data: miennes}, {data: aimes}, robots] = await Promise.all([q,
    chezMoi ? sb.from('videos').select('*, son:sons!son_id(id,titre,artiste,genre)').eq('auteur_id', moi.id).neq('statut', 'publie').order('cree_le', {ascending: false}) : {data: []},
    sb.from('videos_jaime').select('video_id').eq('profil_id', moi.id),
    ['pour-vous', 'actus', 'pubs'].includes(onglet) && window.MakTV ? videosRobots(onglet).catch(() => []) : []]);
  if (error) return flux.replaceChildren(alerte(erreurLisible(error)));
  const {data: bloques} = await sb.from('blocages_membres').select('bloque_id').eq('bloqueur_id', moi.id), caches = new Set((bloques || []).map(b => b.bloque_id));
  const toutes = [...(miennes || []), ...(pub || [])].filter(v => !/\/ia-/.test(v.chemin) && !caches.has(v.auteur_id) && (!mot || (v.titre + ' ' + (v.legende || '')).toLowerCase().split(/[^#\p{L}\p{N}_]+/u).includes('#' + mot)) && onglet !== 'actus' && (onglet !== 'pubs' || v.produit_id || v.partenaire_produit_id)), nbComm = {};
  if (toutes.length) { const {data: k} = await sb.from('commentaires').select('video_id').in('video_id', toutes.map(v => v.id)).limit(5000); (k || []).forEach(x => { nbComm[x.video_id] = (nbComm[x.video_id] || 0) + 1; }); }
  const force = v => ((v.nb_jaime || 0) * 5 + (v.nb_vues || 0) + 1) / Math.pow((Date.now() - new Date(v.cree_le)) / 864e5 + 2, 1.2); // ce qui plaît en ce moment
  if (onglet === 'tendances') toutes.sort((a, b) => force(b) - force(a));
  if (!toutes.length && !robots.length) return flux.replaceChildren(onglet === 'aimees' ? vide('Pas encore de vidéo aimée', 'Touchez le cœur sur une vidéo pour la retrouver ici.') : onglet === 'tendances' ? vide('Bientôt ici', 'Les vidéos les plus aimées par les membres seront ici.', bouton('Publier une vidéo')) : onglet === 'actus' ? vide('Pas d’actualité pour l’instant', 'Le prochain journal arrive bientôt.') : onglet === 'pubs' ? vide('Pas de publicité pour l’instant', 'Les produits présentés en vidéo seront ici.') : onglet === 'abonnements' ? vide(SUIVIS_TV.size ? 'Pas encore de vidéo' : 'Vous ne suivez personne', 'Suivez un membre : ses vidéos arrivent ici.', h('a', {class: 'bouton', href: '#tv'}, 'Découvrir des vidéos'))
    : vide('Vidéo introuvable', 'Elle a peut-être été retirée.', h('a', {class: 'bouton', href: '#tv'}, 'Voir MAKCISS TV')));
  const jaime = new Set([...(aimes || []).map(a => a.video_id), ...robots.filter(v => v.aimee).map(v => v.id)]), vues = new Set();
  const obs = new IntersectionObserver(entrees => entrees.forEach(e => {
    const v = e.target;
    if (e.isIntersecting && e.intersectionRatio > .6) { if (regTV().auto) lireVideo(v); if (!vues.has(v.dataset.id) && v.dataset.publie) { vues.add(v.dataset.id); sb.rpc(v.dataset.robot ? 'tv_ia_vue' : 'video_vue', {p_id: v.dataset.id}).then(() => {}); } }
    else v.pause();
  }), {threshold: [0, .6, 1]});
  if (suite) toutes.sort((a, b) => (b.id === suite) - (a.id === suite)); // la vidéo touchée d'abord
  const [articles, {data: ens}] = await Promise.all([articlesTV(toutes), toutes.length ? sb.rpc('tv_infos', {p_ids: toutes.map(v => v.id)}) : {data: {}}]);
  const cartesV = toutes.map(v => carteVideo(v, jaime, obs, nbComm[v.id], articles[v.produit_id] || articles[v.partenaire_produit_id], (ens || {})[v.id]));
  // Les vidéos des robots ont exactement la même carte que celles des membres
  const cartesR = robots.map(v => carteVideo(v, jaime, obs, v.nb_commentaires, null));
  flux.replaceChildren(...(cartesR.length ? window.MakTV.melanger(cartesV, cartesR) : cartesV));
}

// ---------- IA générative (textes, images) : visible seulement quand elle est branchée ----------
let IA_STATUT = null;
// Moteur IA gratuit dans le compte Cloudflare du fondateur (sans clé) ; la fonction Supabase « ia » reste en secours.
const MOTEUR_IA = 'https://makcisscapital-site.makancissoko999.workers.dev/api/ia';
async function appelMoteur(corps) {
  const {data: {session}} = await sb.auth.getSession();
  if (!session) throw new Error('Connexion requise');
  const r = await fetch(MOTEUR_IA, {method: 'POST', headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token}, body: JSON.stringify(corps)});
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.erreur) throw Object.assign(new Error(j.erreur || ('Erreur ' + r.status)), {statut: r.status});
  return j;
}
async function iaStatut() {
  if (IA_STATUT) return IA_STATUT;
  try { const j = await appelMoteur({action: 'statut'}); IA_STATUT = Object.assign({moteur: true}, j); return IA_STATUT; } catch (e) {}
  try { const {data} = await sb.functions.invoke('ia', {body: {action: 'statut'}}); IA_STATUT = data && typeof data === 'object' ? data : {texte: false, image: false}; }
  catch (e) { IA_STATUT = {texte: false, image: false}; }
  return IA_STATUT;
}
async function ia(action, corps) {
  const st = await iaStatut();
  if (st.moteur) return (await appelMoteur(Object.assign({action}, corps))).resultat;
  const {data, error} = await sb.functions.invoke('ia', {body: Object.assign({action}, corps)});
  if (error) {
    let m = error.message; try { const j = await error.context.json(); if (j && j.erreur) m = j.erreur; } catch (e) {}
    throw new Error(m);
  }
  if (data && data.erreur) throw new Error(data.erreur);
  return data.resultat;
}

// ---------- Fournisseurs et partenaires : la preuve d'entreprise ----------
const TYPE_COMPTE = {fournisseur: ['boite', 'Fournisseur'], usine: ['usine', 'Usine'], partenaire: ['accord', 'Collaborateur']};
function blocPreuveEntreprise() {
  if (!moi || !TYPE_COMPTE[moi.type_compte]) return null;
  const zone = h('section', {class: 'carte pile preuve-entreprise'}, h('p', {class: 'meta'}, 'Chargement…'));
  async function charger() {
    const {data} = await sb.from('verifications_entreprise').select('*').eq('profil_id', moi.id).order('cree_le', {ascending: false}).limit(1);
    const v = data && data[0], [ic, nom] = TYPE_COMPTE[moi.type_compte];
    const titre = h('div', {class: 'ligne'}, h('span', {class: 'mission-ico'}, icone(ic)), h('h2', {style: 'font-size:1.05rem;margin:0'}, 'Votre entreprise (' + nom.toLowerCase() + ')'));
    if (v && v.statut === 'validee') return zone.replaceChildren(titre, h('p', {}, ...texteAvecIcones('✅ Entreprise vérifiée : ' + v.raison_sociale)));
    if (v && v.statut === 'en_attente') return zone.replaceChildren(titre, h('p', {}, ...texteAvecIcones('⏳ Preuve envoyée le ' + date(v.cree_le) + ' : MAKCISS la vérifie.')));
    const msg = h('div'), photo = h('input', {type: 'file', accept: 'image/*', required: true});
    const form = h('form', {class: 'form', onsubmit: async ev => {
      ev.preventDefault(); const f = new FormData(form), b = form.querySelector('button[type=submit]'); b.disabled = true;
      try {
        const chemin = moi.id + '/entreprise-' + Date.now() + '.jpg';
        const {error: e1} = await sb.storage.from('identites').upload(chemin, await compresser(photo.files[0]), {contentType: 'image/jpeg'});
        if (e1) throw e1;
        const {error: e2} = await sb.from('verifications_entreprise').insert({profil_id: moi.id, type_compte: moi.type_compte, raison_sociale: f.get('raison'), numero_registre: f.get('registre') || null,
          site: f.get('site') || null, activite: f.get('activite') || null, preuve: chemin});
        if (e2) throw e2;
        toast('✅ Preuve envoyée'); charger();
      } catch (e) { msg.replaceChildren(alerte(erreurLisible(e))); b.disabled = false; }
    }}, msg,
      h('label', {}, 'Nom officiel de l’entreprise', h('input', {name: 'raison', required: true, minlength: 2, maxlength: 160, value: moi.entreprise || ''})),
      h('label', {}, 'Numéro du registre du commerce (si vous en avez un)', h('input', {name: 'registre', maxlength: 80})),
      h('label', {}, 'Site ou page de l’entreprise', h('input', {name: 'site', maxlength: 200, placeholder: 'https://'})),
      h('label', {}, moi.type_compte !== 'partenaire' ? 'Ce que vous fabriquez ou vendez en gros' : 'Ce que vous proposez (plateforme, transport, marque, paiement…)', h('textarea', {name: 'activite', rows: 3, maxlength: 600})),
      h('label', {}, 'Photo de la preuve (registre, licence, facture ou attestation au nom de l’entreprise)', photo),
      h('button', {class: 'bouton bouton-plein', type: 'submit'}, ...texteAvecIcones('📤 Envoyer la preuve')));
    zone.replaceChildren(titre, v && v.statut === 'refusee' ? alerte('Preuve refusée : ' + (v.motif || '') + '. Envoyez-en une nouvelle.') : h('p', {class: 'meta'}, 'Envoyez la preuve de votre entreprise. Une fois vérifiée, vos clients voient « ' + TYPE_COMPTE[moi.type_compte][1] + ' vérifié ».'), form);
  }
  charger();
  return zone;
}
function blocEntreprisesFondateur() {
  const zone = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…'));
  async function charger() {
    const {data, error} = await sb.from('verifications_entreprise').select('*, profil:profils!verifications_entreprise_profil_id_fkey(nom, pays, telephone)').eq('statut', 'en_attente').order('cree_le');
    if (error) return zone.replaceChildren(alerte(erreurLisible(error)));
    if (!data.length) return zone.replaceChildren(h('p', {class: 'meta'}, 'Aucune entreprise à vérifier.'));
    zone.replaceChildren(...await Promise.all(data.map(async v => {
      const {data: u} = v.preuve ? await sb.storage.from('identites').createSignedUrl(v.preuve, 600) : {data: null};
      const motif = h('input', {placeholder: 'Raison du refus', maxlength: 200});
      const decider = async ok => { const {error} = await sb.rpc('decider_entreprise', {p_id: v.id, p_valide: ok, p_motif: motif.value}); if (error) return alert(error.message); toast(ok ? '✅ Entreprise vérifiée' : 'Refusée'); charger(); };
      return h('article', {class: 'carte pile'},
        h('div', {class: 'ligne'}, h('strong', {}, v.raison_sociale), h('span', {class: 'badge-confiance'}, icone(TYPE_COMPTE[v.type_compte][0]), h('span', {}, TYPE_COMPTE[v.type_compte][1]))),
        h('p', {class: 'meta'}, (v.profil?.nom || '') + (v.profil?.pays ? ' · ' + v.profil.pays : '') + (v.numero_registre ? ' · registre ' + v.numero_registre : '')),
        v.site ? h('a', {href: /^https?:/.test(v.site) ? v.site : 'https://' + v.site, target: '_blank', rel: 'noopener'}, v.site) : null,
        v.activite ? h('p', {}, v.activite) : null,
        u?.signedUrl ? h('a', {href: u.signedUrl, target: '_blank', rel: 'noopener'}, h('img', {src: u.signedUrl, alt: 'Preuve', class: 'preuve-image'})) : null,
        h('div', {class: 'boutons'}, h('button', {class: 'bouton bouton-petit bouton-plein', type: 'button', onclick: () => decider(true)}, ...texteAvecIcones('✅ Vérifiée')), motif,
          h('button', {class: 'bouton bouton-petit bouton-danger', type: 'button', onclick: () => decider(false)}, 'Refuser')));
    })));
  }
  charger();
  return zone;
}

// ---------- Confiance des comptes : vrai, à confirmer ou suspect, d'après des faits vérifiables ----------
const NIVEAU_CONFIANCE = {fiable: ['bouclier', 'Fiable'], a_confirmer: ['sablier', 'À confirmer'], suspect: ['alerte', 'Suspect']};
function badgeConfiance(c) {
  if (!c) return null;
  const [ic, t] = NIVEAU_CONFIANCE[c.niveau] || NIVEAU_CONFIANCE.a_confirmer;
  return h('span', {class: 'badge-confiance confiance-' + c.niveau}, icone(ic), h('span', {}, t + (c.score != null ? ' · ' + c.score + '/100' : '')));
}
function blocConfiance() {
  const zone = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…'));
  sb.rpc('comptes_a_surveiller').then(({data, error}) => {
    if (error) return zone.replaceChildren(alerte(error.message));
    const l = data || [];
    if (!l.length) return zone.replaceChildren(h('p', {class: 'meta'}, 'Aucun membre pour le moment.'));
    const n = k => l.filter(x => x.confiance?.niveau === k).length;
    zone.replaceChildren(
      h('p', {class: 'aide'}, 'Chaque compte reçoit un score d’après des faits vérifiables : email confirmé, pièce d’identité vérifiée, téléphone unique, ancienneté, commandes menées au bout, notes des clients, signalements. Les plus faibles sont en haut.'),
      h('div', {class: 'stats'}, h('div', {class: 'stat'}, h('strong', {}, String(n('fiable'))), h('span', {}, 'fiables')),
        h('div', {class: 'stat'}, h('strong', {}, String(n('a_confirmer'))), h('span', {}, 'à confirmer')), h('div', {class: 'stat' + (n('suspect') ? ' stat-alerte' : '')}, h('strong', {}, String(n('suspect'))), h('span', {}, 'suspects'))),
      ...l.map(x => h('details', {class: 'carte ligne-confiance'},
        h('summary', {}, h('span', {}, h('strong', {}, x.nom || 'Sans nom'), h('span', {class: 'meta'}, ' · ' + x.role + (x.pays ? ' · ' + x.pays : '') + (x.statut !== 'actif' ? ' · ' + x.statut : ''))), badgeConfiance(x.confiance)),
        h('ul', {class: 'raisons-confiance'}, ...(x.confiance?.pour || []).map(t => h('li', {class: 'pour'}, icone('ok'), t)), ...(x.confiance?.contre || []).map(t => h('li', {class: 'contre'}, icone('alerte'), t))))));
  });
  return zone;
}

// ---------- Studio IA de publication : textes, hashtags, prompts, images de pub ----------
// Rédaction automatique à partir des vraies données du produit (titre, prix, pays, catégorie), en 3 langues.
const STUDIO = {
  emoji: {'Agroalimentaire': '🍚', 'Agriculture et matières premières': '🌾', 'Textile et mode': '👗', 'Électronique': '📱', 'Matériaux de construction': '🧱',
    'Machines et équipements': '⚙️', 'Cosmétiques et beauté': '✨', 'Automobile et pièces': '🚗', 'Maison et mobilier': '🛋️', 'Autre': '🛍️'},
  tags: {'Agroalimentaire': ['alimentation', 'grossiste', 'food', 'marchealimentaire'], 'Agriculture et matières premières': ['agriculture', 'agribusiness', 'recolte', 'matierespremieres'],
    'Textile et mode': ['mode', 'fashion', 'tissu', 'style'], 'Électronique': ['electronique', 'tech', 'smartphone', 'gadget'], 'Matériaux de construction': ['construction', 'btp', 'chantier', 'batiment'],
    'Machines et équipements': ['machines', 'equipement', 'industrie', 'outils'], 'Cosmétiques et beauté': ['beaute', 'cosmetique', 'soin', 'beauty'],
    'Automobile et pièces': ['auto', 'piecesauto', 'voiture', 'garage'], 'Maison et mobilier': ['maison', 'deco', 'mobilier', 'interieur'], 'Autre': ['bonplan', 'achat', 'shopping', 'qualite']},
  t: {
    fr: {acc: ['Nouveau !', 'Disponible maintenant', 'Arrivage', 'Bon plan', 'À ne pas rater'], prix: 'Prix', livr: 'Livraison', cmd: 'Commandez sur MAKCISS CAPITAL', verif: 'Vendeur vérifié · paiement directement au vendeur · livraison confirmée par photo',
      wa: 'Bonjour 👋 Je vous propose', lien: 'Voir et commander', img: 'Photo produit professionnelle de « {t} », lumière douce de studio, fond uni clair, produit centré et net, couleurs naturelles, haute définition, sans texte ni logo',
      vid: 'Vidéo verticale 9:16 de 10 secondes présentant « {t} » : plan d’ensemble, gros plans sur les détails, rotation lente, lumière naturelle, ambiance moderne et dynamique, fin sur le produit', promo: 'PROMO'},
    es: {acc: ['¡Nuevo!', 'Disponible ya', 'Recién llegado', 'Oferta', 'No te lo pierdas'], prix: 'Precio', livr: 'Entrega', cmd: 'Pide en MAKCISS CAPITAL', verif: 'Vendedor verificado · pago directo al vendedor · entrega confirmada con foto',
      wa: 'Hola 👋 Te ofrezco', lien: 'Ver y pedir', img: 'Foto profesional de producto de «{t}», luz suave de estudio, fondo liso claro, producto centrado y nítido, colores naturales, alta definición, sin texto ni logo',
      vid: 'Vídeo vertical 9:16 de 10 segundos mostrando «{t}»: plano general, primeros planos de los detalles, rotación lenta, luz natural, ambiente moderno y dinámico, final sobre el producto', promo: 'OFERTA'},
    en: {acc: ['New!', 'Available now', 'Just arrived', 'Great deal', 'Don’t miss it'], prix: 'Price', livr: 'Delivery', cmd: 'Order on MAKCISS CAPITAL', verif: 'Verified seller · pay the seller directly · delivery confirmed by photo',
      wa: 'Hello 👋 I’m offering', lien: 'See and order', img: 'Professional product photo of "{t}", soft studio lighting, plain light background, product centred and sharp, natural colours, high definition, no text or logo',
      vid: '10-second vertical 9:16 video showing "{t}": wide shot, close-ups of the details, slow rotation, natural light, modern dynamic mood, ending on the product', promo: 'SALE'}
  }
};
function rediger(p, langue, tour) {
  const T = STUDIO.t[langue], e = STUDIO.emoji[p.categorie] || '🛍️', choix = l => l[(tour + l.length) % l.length];
  const prix = argent(p.prix, p.devise) + ' / ' + p.unite, pays = (p.pays_livraison || []).join(', ');
  const lien = location.origin + '/produit.html?id=' + p.id;
  const promo = p.prix_barre && Number(p.prix_barre) > Number(p.prix) ? ' 🔥 ' + T.promo + ' -' + Math.round((1 - p.prix / p.prix_barre) * 100) + ' %' : '';
  const tags = ['MAKCISS', 'MAKCISSCAPITAL', ...(STUDIO.tags[p.categorie] || STUDIO.tags.Autre),
    ...(p.pays_livraison || []).slice(0, 3).map(x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z]/g, '')),
    ...p.titre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^A-Za-z]+/).filter(w => w.length > 3).slice(0, 3).map(w => w.toLowerCase())]
    .filter((v, i, a) => v && a.findIndex(x => x.toLowerCase() === v.toLowerCase()) === i).slice(0, 12).map(x => '#' + x);
  return {
    tiktok: e + ' ' + choix(T.acc) + ' ' + p.titre + promo + '\n💰 ' + T.prix + ' : ' + prix + (pays ? '\n🚚 ' + T.livr + ' : ' + pays : '') + '\n✅ ' + T.verif + '\n👉 ' + T.cmd + '\n\n' + tags.slice(0, 8).join(' '),
    facebook: choix(T.acc) + ' ' + e + '\n\n' + p.titre + promo + (p.description ? '\n' + p.description.slice(0, 280) : '') + '\n\n💰 ' + T.prix + ' : ' + prix + (pays ? '\n🚚 ' + T.livr + ' : ' + pays : '') + '\n✅ ' + T.verif + '\n\n' + T.lien + ' : ' + lien + '\n\n' + tags.slice(0, 5).join(' '),
    whatsapp: T.wa + ' : *' + p.titre + '*' + promo + '\n' + T.prix + ' : *' + prix + '*' + (pays ? '\n' + T.livr + ' : ' + pays : '') + '\n' + T.lien + ' 👉 ' + lien,
    hashtags: tags.join(' '),
    promptImage: T.img.replace('{t}', p.titre) + (p.description ? '. ' + p.description.slice(0, 160) : ''),
    promptVideo: T.vid.replace('{t}', p.titre)
  };
}
async function imagePub(p, format, langue) {
  const L = format === 'story' ? [1080, 1920] : [1080, 1080], [W, H] = L, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), T = STUDIO.t[langue];
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#1B2150'); g.addColorStop(1, '#3B4BD8'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (p.photos && p.photos[0]) {
    try {
      const img = await chargerImage(photoPublique(p.photos[0]));
      const zone = format === 'story' ? [0, 0, W, H * 0.66] : [0, 0, W, H * 0.56];
      const r = Math.max(zone[2] / img.width, zone[3] / img.height), w = img.width * r, h2 = img.height * r;
      x.save(); x.beginPath(); x.rect(...zone); x.clip(); x.drawImage(img, (zone[2] - w) / 2, (zone[3] - h2) / 2, w, h2); x.restore();
      const d = x.createLinearGradient(0, zone[3] - 260, 0, zone[3]); d.addColorStop(0, 'rgba(27,33,80,0)'); d.addColorStop(1, 'rgba(27,33,80,1)'); x.fillStyle = d; x.fillRect(0, zone[3] - 260, W, 262);
    } catch (e) {}
  }
  const bas = format === 'story' ? H * 0.66 : H * 0.56, m = 70;
  const lignes = (texte, taille, maxW) => { x.font = '800 ' + taille + 'px system-ui, sans-serif'; const mots = texte.split(' '), l = []; let cur = '';
    for (const w of mots) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > maxW && cur) { l.push(cur); cur = w; } else cur = t; } if (cur) l.push(cur); return l.slice(0, 3); };
  x.fillStyle = '#fff'; const tt = format === 'story' ? 78 : 64; let y = bas + (format === 'story' ? 110 : 70);
  lignes(p.titre, tt, W - 2 * m).forEach(l => { x.font = '800 ' + tt + 'px system-ui, sans-serif'; x.fillText(l, m, y); y += tt * 1.15; });
  const prix = argent(p.prix, p.devise) + ' / ' + p.unite; x.font = '800 ' + (tt * 0.95) + 'px system-ui, sans-serif';
  const pw = x.measureText(prix).width + 60; y += 10; x.fillStyle = '#FFC93C'; x.beginPath(); x.roundRect(m, y, pw, tt * 1.4, 40); x.fill();
  x.fillStyle = '#111827'; x.fillText(prix, m + 30, y + tt * 1.02);
  if (p.prix_barre && Number(p.prix_barre) > Number(p.prix)) { x.fillStyle = '#FF4D4D'; x.beginPath(); x.roundRect(W - m - 260, 60, 260, 110, 30); x.fill(); x.fillStyle = '#fff'; x.font = '800 56px system-ui, sans-serif';
    x.fillText('-' + Math.round((1 - p.prix / p.prix_barre) * 100) + ' %', W - m - 230, 135); }
  x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '600 ' + (format === 'story' ? 38 : 32) + 'px system-ui, sans-serif';
  x.fillText('✓ ' + T.verif.split(' · ')[0] + ((p.pays_livraison || []).length ? '  ·  🚚 ' + p.pays_livraison.slice(0, 3).join(', ') : ''), m, H - (format === 'story' ? 230 : 100));
  x.fillStyle = '#FFC93C'; x.font = '800 ' + (format === 'story' ? 46 : 38) + 'px system-ui, sans-serif'; x.fillText('MAKCISS CAPITAL', m, H - (format === 'story' ? 150 : 40));
  x.fillStyle = '#fff'; x.font = '600 ' + (format === 'story' ? 36 : 30) + 'px system-ui, sans-serif'; x.fillText('makcisscapital.com', W - m - x.measureText('makcisscapital.com').width, H - (format === 'story' ? 150 : 40));
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
async function vueStudio() {
  const choixP = h('select', {'aria-label': 'Produit'}), langue = h('select', {'aria-label': 'Langue'}, ['fr', 'es', 'en'].map(l => h('option', {value: l, selected: l === (window.MakLangue?.langue || 'fr')}, {fr: 'Français', es: 'Español', en: 'English'}[l])));
  const zone = h('div', {class: 'pile'}); let tour = 0, produits = [];
  coque('vendre', [h('div', {class: 'titre-vue'}, h('h1', {}, 'Studio IA'), h('a', {class: 'bouton bouton-petit bouton-indigo', href: '#vendre'}, 'Mes produits')),
    h('p', {class: 'aide'}, 'L’assistant de publication rédige vos textes de pub, vos hashtags et les prompts pour les outils d’images et de vidéos, et fabrique vos images de pub avec la photo de votre produit. Tout est fait à partir de vos vraies informations.'),
    h('div', {class: 'carte cc-outils'}, choixP, langue), zone]);
  const req = sb.from('produits').select('*').eq('statut', 'publie').order('cree_le', {ascending: false}).limit(100);
  const {data, error} = await (moi.role === 'fondateur' ? req : req.eq('vendeur_id', moi.id));
  if (error) return zone.replaceChildren(alerte(error.message));
  produits = data || [];
  if (!produits.length) return zone.replaceChildren(vide('Aucun produit publié', 'Publiez d’abord un produit : le Studio IA écrira ensuite vos publicités.', h('a', {class: 'bouton bouton-plein', href: '#vendre'}, 'Ajouter un produit')));
  choixP.replaceChildren(...produits.map(p => h('option', {value: p.id}, p.titre)));
  const copier = (texte, b) => navigator.clipboard?.writeText(texte).then(() => { b.textContent = '✓ Copié'; setTimeout(() => b.textContent = 'Copier', 1500); });
  const bloc = (titre, texte, extra) => { const b = h('button', {class: 'bouton bouton-petit bouton-ligne', onclick: () => copier(texte, b)}, 'Copier');
    return h('div', {class: 'carte studio-bloc'}, h('div', {class: 'ligne'}, h('strong', {}, titre), h('div', {class: 'boutons'}, b, extra || null)), h('pre', {class: 'studio-texte'}, texte)); };
  const iaBoutons = h('span', {class: 'boutons'}), iaZone = h('div', {class: 'pile'});
  iaStatut().then(st => {
    const prod = () => produits.find(x => x.id === choixP.value) || produits[0];
    if (st.texte) iaBoutons.append(h('button', {class: 'bouton bouton-plein', onclick: async e => {
      e.target.disabled = true; iaZone.replaceChildren(alerte('L’IA écrit vos textes…', 'info'));
      try {
        const r = await ia('texte_pub', {produit_id: prod().id, langue: langue.value});
        iaZone.replaceChildren(h('h2', {class: 'titre-section-prive'}, '✨ Écrit par l’IA'), bloc('TikTok / Instagram', r.tiktok), bloc('Facebook', r.facebook), bloc('WhatsApp', r.whatsapp), bloc('Hashtags', r.hashtags),
          bloc('Prompt pour un outil d’images IA', r.promptImage), bloc('Prompt pour un outil de vidéo IA', r.promptVideo));
      } catch (err) { iaZone.replaceChildren(alerte(err.message)); }
      e.target.disabled = false;
    }}, '✨ Écrire avec l’IA'));
    if (st.image) iaBoutons.append(h('button', {class: 'bouton bouton-indigo', onclick: async e => {
      e.target.disabled = true; iaZone.replaceChildren(alerte('L’IA crée votre image (environ 30 secondes)…', 'info'));
      try {
        const r = await ia('image_pub', {produit_id: prod().id});
        iaZone.replaceChildren(h('figure', {class: 'studio-image'}, h('img', {src: r.url, alt: 'Image créée par l’IA'}), h('figcaption', {class: 'meta'}, 'Image créée par l’IA pour votre produit'),
          h('a', {class: 'bouton bouton-petit bouton-plein', href: r.url, target: '_blank', rel: 'noopener', download: ''}, 'Télécharger')));
      } catch (err) { iaZone.replaceChildren(alerte(err.message)); }
      e.target.disabled = false;
    }}, '🎨 Image IA'));
  });
  async function dessiner() {
    const p = produits.find(x => x.id === choixP.value) || produits[0], L = langue.value, r = rediger(p, L, tour);
    const lienWa = 'https://wa.me/?text=' + encodeURIComponent(r.whatsapp);
    const images = h('div', {class: 'studio-images'}, h('p', {class: 'meta'}, 'Fabrication des images…'));
    zone.replaceChildren(
      h('div', {class: 'boutons'}, iaBoutons, h('button', {class: 'bouton bouton-indigo', onclick: () => { tour++; dessiner(); }}, '🔄 Autre proposition'), h('a', {class: 'bouton bouton-ligne', href: '#tv'}, '🎬 Créer la vidéo pub')),
      iaZone,
      bloc('TikTok / Instagram', r.tiktok), bloc('Facebook', r.facebook), bloc('WhatsApp', r.whatsapp, h('a', {class: 'bouton bouton-petit bouton-whatsapp', href: lienWa, target: '_blank', rel: 'noopener'}, 'Envoyer')),
      bloc('Hashtags', r.hashtags),
      bloc('Prompt pour un outil d’images IA', r.promptImage), bloc('Prompt pour un outil de vidéo IA', r.promptVideo),
      h('h2', {class: 'titre-section-prive'}, icone('pub'), 'Images de pub prêtes à poster'), images);
    const faites = [];
    for (const [f, nom] of [['carre', 'Carré (Instagram, Facebook)'], ['story', 'Story (TikTok, WhatsApp, Instagram)']]) {
      const blob = await imagePub(p, f, L); if (!blob) continue;
      const url = URL.createObjectURL(blob), fichier = 'pub-' + f + '-' + p.titre.normalize('NFD').replace(/[^A-Za-z0-9]+/g, '-').slice(0, 30) + '.png';
      faites.push(h('figure', {class: 'studio-image'}, h('img', {src: url, alt: nom}), h('figcaption', {class: 'meta'}, nom),
        h('div', {class: 'boutons'}, h('a', {class: 'bouton bouton-petit bouton-plein', href: url, download: fichier}, 'Télécharger'),
          navigator.canShare && navigator.canShare({files: [new File([blob], fichier, {type: 'image/png'})]}) ? h('button', {class: 'bouton bouton-petit bouton-ligne', onclick: () => navigator.share({files: [new File([blob], fichier, {type: 'image/png'})], text: r.whatsapp}).catch(() => {})}, 'Partager') : null)));
    }
    images.replaceChildren(...faites);
  }
  choixP.addEventListener('change', () => { tour = 0; dessiner(); }); langue.addEventListener('change', dessiner);
  dessiner();
}

// ---------- Créateurs : filmer un produit, publier, toucher sa commission sur les ventes payées et livrées ----------
const ETAT_VIDEO = {inscrit: 'À filmer', envoyee: 'Le vendeur regarde', acceptee: 'Acceptée', a_corriger: 'À corriger', refusee: 'Refusée'};
const ETAT_COM = {en_attente: 'Commande en cours', livree: 'Livrée, délai de 14 jours', a_payer: 'À payer par le vendeur', payee: 'Le vendeur dit avoir payé', recue: 'Reçue', annulee: 'Annulée'};
const ETAT_OFFRE = {brouillon: 'Calculé, pas ouvert', a_controler: 'MAKCISS regarde', a_corriger: 'À corriger', ouverte: 'Ouvert aux créateurs', en_pause: 'En pause', terminee: 'Terminé', refusee: 'Non retenu'};
const photoOffre = x => !x ? null : /^https?:/.test(x) ? x : photoPublique(x);
const lienCreateur = v => location.origin + '/produit.html?id=' + v.produit_id + '&c=' + v.code;
const caseRegle = texte => { const c = h('input', {type: 'checkbox', required: true}); return h('label', {class: 'case-regle'}, c, h('span', {}, texte)); };
async function vueCreateurs(onglet) {
  const PARTS = [['', 'À filmer', 'etiquette'], ['videos', 'Mes vidéos', 'film'], ['gains', 'Mes gains', 'billet'], ['miennes', 'Mes produits', 'colis']];
  const zone = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), ici = PARTS.some(p => p[0] === onglet) ? onglet : '';
  coque('createurs', [h('div', {class: 'titre-vue'}, h('h1', {}, 'Créateurs')),
    h('nav', {class: 'onglets-createurs', 'aria-label': 'Parties des créateurs'}, PARTS.map(([k, nom, ic]) => h('a', {href: '#createurs' + (k ? '/' + k : ''), 'aria-current': k === ici ? 'page' : null}, iconePro(ic), h('span', {}, nom)))), zone]);
  const agir = async (nom, args, dit) => { const {error} = await sb.rpc(nom, args); if (error) { toast(erreurLisible(error)); return false; } toast(dit); vueCreateurs(ici); return true; };
  const {data: d, error} = await sb.rpc('createurs_mien'); if (error || !d) return zone.replaceChildren(alerte(error ? erreurLisible(error) : 'Cette page ne se charge pas. Réessayez dans un instant.'));
  const identite = d.identifie ? null : h('a', {class: 'carte raccourci', href: '#piece'}, iconePro('bouclier'), h('span', {}, h('strong', {}, 'Vérifiez votre identité'), h('span', {class: 'meta'}, 'Obligatoire pour toucher une commission.')));

  if (ici === '') {
    const {data: l, error: e2} = await sb.rpc('createurs_catalogue'); if (e2) return zone.replaceChildren(alerte(erreurLisible(e2)));
    const etapes = h('ol', {class: 'etapes-createur'}, [['etiquette', 'Choisissez'], ['film', 'Filmez'], ['porte-voix', 'Publiez'], ['billet', 'Gagnez']].map(([ic, t]) => h('li', {}, iconePro(ic), h('span', {}, t))));
    return zone.replaceChildren(identite || '', etapes, ...(l.length ? l.map(o => {
      const regle = caseRegle('J’accepte la commission et les conditions du vendeur.'), src = photoOffre(o.photo);
      const form = h('form', {class: 'pile', onsubmit: ev => { ev.preventDefault(); agir('createurs_participer', {p_offre: o.id, p_accord: regle.querySelector('input').checked}, 'C’est noté. Votre lien est prêt.').then(ok => { if (ok) location.hash = '#createurs/videos'; }); }}, regle, h('button', {class: 'bouton bouton-plein', type: 'submit'}, iconePro('film'), 'Je filme ce produit'));
      return h('article', {class: 'carte offre-createur'}, h('div', {class: 'offre-tete'}, src ? h('img', {src, alt: '', loading: 'lazy'}) : null,
        h('div', {}, h('strong', {}, o.titre), h('p', {class: 'meta'}, argent(o.prix, o.devise) + ' · ' + (o.fondateur ? 'MAKCISS CAPITAL' : o.vendeur)), h('p', {class: 'offre-gain'}, argent(o.gain, o.devise) + ' par vente', h('span', {class: 'meta'}, ' (' + Number(o.pct) + ' %)')))),
        h('details', {}, h('summary', {}, 'Conditions du vendeur'), h('p', {}, o.conditions), o.hashtags ? h('p', {class: 'meta'}, o.hashtags) : null, h('p', {class: 'meta'}, (o.pays || []).length ? 'Livré : ' + o.pays.join(', ') : ''), o.exemplaire ? h('p', {}, 'Le vendeur peut prêter ou offrir un exemplaire : écrivez-lui.') : null),
        o.mien ? h('p', {class: 'meta'}, 'C’est votre produit.') : o.inscrit ? h('a', {class: 'bouton', href: '#createurs/videos'}, 'Voir ma vidéo') : form);
    }) : [vide('Aucun produit ouvert pour l’instant', 'Dès qu’un vendeur ouvre un produit aux créateurs, il apparaît ici.')]));
  }
  if (ici === 'videos') return zone.replaceChildren(identite || '', ...(d.videos.length ? d.videos.map(v => {
    const lien = lienCreateur(v), champ = h('input', {type: 'url', required: true, placeholder: 'https://www.tiktok.com/…', value: v.statut === 'a_corriger' ? v.video || '' : ''}), regle = caseRegle('Je montre le vrai produit et son vrai prix, j’ai écrit « Publicité », et j’ai le droit d’utiliser les images et la musique.');
    const src = photoOffre(v.photo);
    return h('article', {class: 'carte offre-createur'}, h('div', {class: 'offre-tete'}, src ? h('img', {src, alt: '', loading: 'lazy'}) : null, h('div', {}, h('strong', {}, v.titre), h('p', {}, h('span', {class: 'etat ' + (v.statut === 'acceptee' ? 'etat-service' : 'etat-construction')}, ETAT_VIDEO[v.statut])), h('p', {class: 'meta'}, v.clics + ' visite(s) · ' + v.ventes + ' commande(s) · ' + Number(v.pct) + ' %'))),
      v.motif ? alerte(v.motif, 'info') : null,
      h('label', {}, 'Votre lien, à mettre dans votre profil ou sous la vidéo', h('input', {value: lien, readonly: true, onclick: e => e.target.select()})),
      h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => navigator.clipboard?.writeText(lien).then(() => toast('Lien copié'))}, iconePro('lien'), 'Copier le lien')),
      h('details', {}, h('summary', {}, 'Conditions acceptées'), h('p', {}, v.conditions), v.hashtags ? h('p', {class: 'meta'}, v.hashtags) : null),
      ['inscrit', 'a_corriger'].includes(v.statut) ? h('form', {class: 'pile', onsubmit: ev => { ev.preventDefault(); agir('createurs_envoyer_video', {p_id: v.id, p_video: champ.value.trim(), p_accord: regle.querySelector('input').checked}, 'Vidéo envoyée au vendeur'); }},
        h('label', {}, 'Lien de votre vidéo publiée', champ), regle, h('button', {class: 'bouton bouton-plein', type: 'submit'}, iconePro('film'), 'Envoyer ma vidéo'))
        : v.video ? h('a', {class: 'bouton bouton-petit bouton-ligne', href: v.video, target: '_blank', rel: 'noopener'}, 'Voir la vidéo') : null);
  }) : [vide('Aucune vidéo', 'Choisissez d’abord un produit à filmer.', h('a', {class: 'bouton bouton-plein', href: '#createurs'}, 'Choisir un produit'))]));
  if (ici === 'gains') return zone.replaceChildren(h('p', {class: 'aide'}, 'Une commission est due quand le client a payé, reçu son colis, et que les 14 jours de retour sont passés. Le vendeur vous paie directement. MAKCISS ne garde jamais cet argent. Vos gains sont à déclarer.'),
    ...(d.gains.length ? d.gains.map(g => h('article', {class: 'carte'}, h('div', {class: 'ligne'}, h('strong', {}, argent(g.montant, g.devise)), h('span', {class: 'etat ' + (g.statut === 'recue' ? 'etat-service' : 'etat-construction')}, ETAT_COM[g.statut])), h('p', {class: 'meta'}, g.titre + ' · ' + date(g.le)), g.reference ? h('p', {class: 'meta'}, 'Paiement : ' + g.reference) : null,
      g.statut === 'payee' ? h('div', {class: 'actions'}, h('button', {class: 'bouton bouton-petit bouton-plein', onclick: () => agir('createurs_paiement', {p_id: g.id, p_action: 'recue'}, 'Confirmé')}, 'J’ai reçu l’argent'), h('button', {class: 'bouton bouton-petit bouton-danger', onclick: () => agir('createurs_paiement', {p_id: g.id, p_action: 'pas_recue'}, 'Signalé')}, 'Pas reçu')) : null)) : [vide('Aucun gain pour l’instant', 'Vos commissions apparaîtront ici, vente par vente.')]));

  // Mes produits confiés aux créateurs, et les vitrines envoyées à MAKCISS
  const {data: prods} = await sb.from('produits').select('id, titre, prix, devise').eq('vendeur_id', moi.id).eq('statut', 'publie').order('titre').limit(200);
  const genre = h('select', {name: 'genre'}, prods && prods.length ? h('option', {value: 'produit'}, 'Un de mes produits en ligne') : null, h('option', {value: 'vitrine'}, 'Une vitrine ou un produit ailleurs (lien)'));
  const choix = h('label', {}, 'Produit', h('select', {name: 'produit_id'}, (prods || []).map(p => h('option', {value: p.id}, p.titre + ' · ' + argent(p.prix, p.devise)))));
  const ailleurs = h('div', {class: 'pile'}, h('label', {}, 'Nom', h('input', {name: 'titre', maxlength: 160})), h('label', {}, 'Lien', h('input', {name: 'lien', type: 'url', placeholder: 'https://…'})), h('label', {}, 'Prix en euros', h('input', {name: 'prix', inputmode: 'decimal'})));
  const pct = h('input', {name: 'commission_pct', inputmode: 'decimal', required: true, value: '10'}), calcul = h('p', {class: 'offre-gain'}), regle = caseRegle('Je paierai cette commission au créateur pour chaque vente payée et livrée venue de son lien.'), num = x => Number(String(x || '').replace(',', '.')) || 0;
  const form = h('form', {class: 'form carte', onsubmit: ev => { ev.preventDefault(); const f = new FormData(form);
    agir('createurs_proposer', {p: {genre: f.get('genre'), produit_id: f.get('produit_id'), titre: f.get('titre'), lien: f.get('lien'), prix: num(f.get('prix')) ? String(num(f.get('prix'))) : '', commission_pct: String(num(f.get('commission_pct'))), conditions: f.get('conditions'), hashtags: f.get('hashtags'), exemplaire: !!f.get('exemplaire'), fin: f.get('fin') || '', accord: regle.querySelector('input').checked}}, 'Envoyé'); }},
    h('h2', {}, 'Proposer aux créateurs'), h('label', {}, 'Quoi ?', genre), choix, ailleurs, h('label', {}, 'Commission du créateur (%)', pct), calcul,
    h('label', {}, 'Vos conditions pour la vidéo', h('textarea', {name: 'conditions', rows: 4, required: true, minlength: 10, maxlength: 1500}, 'Montrez le vrai produit et dites son vrai prix. Écrivez « Publicité ». Pas de fausse promesse.')),
    h('label', {}, 'Mots-clés (facultatif)', h('input', {name: 'hashtags', maxlength: 200, placeholder: '#maison #cuisine'})), h('label', {}, 'Date de fin (facultatif)', h('input', {name: 'fin', type: 'date'})),
    h('label', {class: 'case-regle'}, h('input', {type: 'checkbox', name: 'exemplaire'}), h('span', {}, 'Je peux donner ou prêter un exemplaire')), regle, h('button', {class: 'bouton bouton-plein', type: 'submit'}, iconePro('porte-voix'), 'Envoyer'));
  const maj = () => { const v = genre.value === 'vitrine', p = (prods || []).find(x => x.id === form.produit_id.value); choix.hidden = v; ailleurs.hidden = !v; ailleurs.querySelectorAll('input').forEach(i => { i.required = v; i.disabled = !v; });
    const prix = v ? num(form.prix.value) : p ? Number(p.prix) : 0; calcul.textContent = prix ? 'Le créateur gagne ' + argent(prix * num(pct.value) / 100, v ? 'EUR' : p.devise) + ' par vente. Il vous reste ' + argent(prix * (1 - num(pct.value) / 100), v ? 'EUR' : p.devise) + ' avant vos frais.' : ''; };
  form.addEventListener('input', maj); maj();
  const juger = (id, dec, dit, demande) => { const m = demande ? prompt('Pourquoi ? Le créateur lira votre réponse.') : null; if (demande && !m) return; agir('createurs_juger_video', {p_id: id, p_decision: dec, p_motif: m}, dit); };
  zone.replaceChildren(identite || form,
    ...d.a_payer.filter(x => x.statut !== 'annulee').map(x => h('article', {class: 'carte'}, h('div', {class: 'ligne'}, h('strong', {}, argent(x.montant, x.devise) + ' pour ' + x.createur), h('span', {class: 'etat etat-construction'}, ETAT_COM[x.statut])), h('p', {class: 'meta'}, x.titre + ' · ' + date(x.le)),
      x.statut === 'a_payer' ? h('button', {class: 'bouton bouton-petit bouton-plein', onclick: () => { const r = prompt('Comment avez-vous payé ? (virement, numéro, date)'); if (r) agir('createurs_paiement', {p_id: x.id, p_action: 'payee', p_reference: r}, 'Noté. Le créateur confirme.'); }}, 'J’ai payé') : null)),
    ...d.offres.map(o => h('article', {class: 'carte'}, h('div', {class: 'ligne'}, h('strong', {}, o.titre), h('span', {class: 'etat ' + (o.statut === 'ouverte' ? 'etat-service' : 'etat-construction')}, o.genre === 'vitrine' && o.statut === 'ouverte' ? 'Acceptée par MAKCISS' : ETAT_OFFRE[o.statut])),
      h('p', {class: 'meta'}, Number(o.pct) + ' % · ' + argent(o.controle.gain || 0, 'EUR') + ' par vente'), (o.controle.problemes || []).length ? alerte(o.controle.problemes.join(' · '), 'info') : null,
      h('div', {class: 'actions'}, o.genre === 'produit' && ['en_pause', 'a_corriger'].includes(o.statut) ? h('button', {class: 'bouton bouton-petit bouton-plein', onclick: () => agir('createurs_offre_action', {p_id: o.id, p_action: 'ouvrir'}, 'Remis en ligne')}, 'Remettre') : null,
        o.statut === 'ouverte' && o.genre === 'produit' ? h('button', {class: 'bouton bouton-petit', onclick: () => agir('createurs_offre_action', {p_id: o.id, p_action: 'pause'}, 'En pause')}, 'Pause') : null,
        ['ouverte', 'en_pause', 'a_corriger', 'a_controler'].includes(o.statut) ? h('button', {class: 'bouton bouton-petit bouton-danger', onclick: () => confirm('Arrêter cette proposition ? Les ventes déjà faites restent dues.') && agir('createurs_offre_action', {p_id: o.id, p_action: 'terminer'}, 'Terminé')}, 'Arrêter') : null),
      ...o.videos.map(v => h('div', {class: 'ligne-video'}, h('span', {}, v.createur + ' · ' + ETAT_VIDEO[v.statut] + ' · ' + v.clics + ' visite(s)'), v.video ? h('a', {class: 'bouton bouton-petit bouton-ligne', href: v.video, target: '_blank', rel: 'noopener'}, 'Regarder') : null,
        v.statut === 'envoyee' ? [h('button', {class: 'bouton bouton-petit bouton-plein', onclick: () => juger(v.id, 'acceptee', 'Acceptée')}, 'Accepter'), h('button', {class: 'bouton bouton-petit', onclick: () => juger(v.id, 'a_corriger', 'Envoyé', true)}, 'À corriger'), h('button', {class: 'bouton bouton-petit bouton-danger', onclick: () => juger(v.id, 'refusee', 'Refusée', true)}, 'Refuser')] : null)))));
}

// Espace privé : le fondateur voit chaque produit calculé et décide. Ouvrir = promettre la commission.
// ---------- Comité des agents : il analyse et décide, le fondateur garde le dernier mot ----------
function blocComite() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), GENRE = {produit: ['colis', 'Produit'], publicite: ['porte-voix', 'Publicité'], collaboration: ['accord', 'Collaboration'], createur: ['film', 'Créateur']}, DEC = {accepte: 'Accepté', refuse: 'Refusé', a_completer: 'Attend un complément', a_voir: 'À vous de décider'};
  const agir = async (f, a, dit) => { const {error} = await sb.rpc(f, a); if (error) return toast(erreurLisible(error)); toast(dit); lire(); };
  const carte = d => { const g = GENRE[d.genre], attend = d.decision === 'a_voir'; return h('article', {class: 'carte pile'}, h('div', {class: 'bloc-tete'}, h('strong', {}, iconePro(g[0]), ' ' + d.titre), h('span', {class: 'etat ' + (d.decision === 'accepte' ? 'etat-service' : 'etat-construction')}, DEC[d.decision])),
    h('p', {class: 'meta'}, g[1] + ' · note ' + d.note + '/100 · ' + date(d.le) + (d.annulee_le ? ' · décidé par vous' : '')), (d.raisons || []).length ? h('p', {}, d.raisons.join(' · ')) : null,
    h('div', {class: 'actions'}, d.decision !== 'accepte' ? h('button', {class: 'bouton bouton-petit' + (attend ? ' bouton-plein' : ''), onclick: () => agir('comite_changer', {p_id: d.id, p_accepter: true}, 'Accepté')}, iconePro('ok'), 'Accepter') : null, d.decision !== 'refuse' ? h('button', {class: 'bouton bouton-petit bouton-danger', onclick: () => agir('comite_changer', {p_id: d.id, p_accepter: false}, 'Refusé')}, iconePro('croix'), attend ? 'Refuser' : 'Annuler') : null)); };
  async function lire() {
    const {data: d, error} = await sb.rpc('comite_tableau'); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return z.replaceChildren();
    const c = d.createurs_prets || {}, l = d.decisions, nb = (n, t) => h('div', {class: 'accueil-chiffre'}, h('strong', {}, String(n)), h('span', {}, t)), k = x => l.filter(y => y.decision === x).length;
    z.replaceChildren(h('div', {class: 'accueil-chiffres'}, nb(k('accepte'), 'accepté(s)'), nb(k('refuse'), 'refusé(s)'), nb(k('a_voir'), 'pour vous')), h('p', {class: 'meta'}, d.agent || 'Premier passage dans quelques minutes'),
      h('div', {class: 'carte pile'}, h('div', {class: 'bloc-tete'}, h('strong', {}, iconePro('robot'), ' Décider à ma place'), h('span', {class: 'pastille-resume'}, d.auto ? 'Oui' : 'Non')), h('p', {class: 'aide'}, 'Il accepte ou refuse les produits, les publicités et les collaborations reçus sur le site. Il ne signe rien, ne dépense rien et ne valide pas les pièces d’identité.'),
        h('div', {class: 'actions'}, h('button', {class: 'bouton bouton-petit', onclick: () => agir('comite_regler', {p_cle: 'auto', p_oui: !d.auto}, d.auto ? 'En pause' : 'Relancé')}, d.auto ? 'Mettre en pause' : 'Relancer'))),
      h('div', {class: 'carte pile'}, h('div', {class: 'bloc-tete'}, h('strong', {}, iconePro('film'), ' Ouvrir mes produits aux créateurs'), h('span', {class: 'pastille-resume'}, d.createurs ? 'Automatique' : 'Attend votre oui')), h('p', {class: 'aide'}, 'Des gens filment vos produits et touchent une part de votre marge, seulement après une vente payée et livrée.' + (c.n ? ' ' + c.n + ' produit(s) prêt(s), de ' + argent(c.min, 'EUR') + ' à ' + argent(c.max, 'EUR') + ' par vente.' : '')),
        h('div', {class: 'actions'}, h('button', {class: 'bouton bouton-petit' + (d.createurs ? '' : ' bouton-plein'), onclick: () => (d.createurs || confirm('Chaque produit ouvert promet cette commission au créateur pour une vente livrée. Les agents ouvriront aussi les prochains produits. D’accord ?')) && agir('comite_regler', {p_cle: 'createurs', p_oui: !d.createurs}, d.createurs ? 'Arrêté pour les prochains' : 'Automatique')}, d.createurs ? 'Arrêter' : 'Oui, toujours'))),
      ...(l.length ? [h('h3', {}, 'Dernières décisions'), ...l.map(carte)] : [vide('Aucune décision pour le moment', 'Elles apparaîtront ici dès qu’un vendeur ou une entreprise envoie quelque chose.')]));
  }
  lire(); return z;
}

// ---------- Vitrine TikTok : chaque produit du site mène au même produit dans la vitrine ----------
function blocVitrineTikTok() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), num = x => Number(String(x || '').replace(/[^\d.,]/g, '').replace(',', '.')) || 0; let ouvert = false, gen = false;
  const agir = async (f, a, dit) => { const {error} = await sb.rpc(f, a); if (error) { toast(erreurLisible(error)); return false; } toast(dit); lire(); return true; };
  const etape = (n, t) => h('li', {}, h('span', {class: 'chemin-num'}, String(n)), h('span', {}, t));
  const nb = (n, t) => h('div', {class: 'accueil-chiffre'}, h('strong', {}, String(n)), h('span', {}, t));
  function carte(x) {
    const lien = h('input', {type: 'text', required: true, maxlength: 1500, placeholder: 'Collez le lien du produit', 'aria-label': 'Lien TikTok de ' + x.titre});
    const prix = h('input', {inputmode: 'decimal', required: true, value: String(x.prix || '').replace('.', ','), 'aria-label': 'Prix'}), com = h('input', {inputmode: 'decimal', value: x.commission == null ? '' : String(x.commission).replace('.', ','), 'aria-label': 'Commission'}), stock = h('input', {inputmode: 'numeric', required: true, value: x.stock ?? '', 'aria-label': 'Stock'});
    return h('article', {class: 'carte offre-createur'}, h('div', {class: 'offre-tete'}, x.image ? h('img', {src: x.image, alt: '', loading: 'lazy'}) : null, h('div', {}, h('strong', {}, x.titre), h('p', {class: 'meta'}, argent(x.prix, x.devise) + (x.commission != null ? ' · commission annoncée ' + argent(x.commission, 'EUR') : '') + (x.clics ? ' · ' + x.clics + ' clic(s)' : '')), h('p', {}, h('span', {class: 'etat ' + (x.statut === 'publie' && x.direct ? 'etat-service' : 'etat-construction')}, x.statut !== 'publie' ? 'Retiré du site' : x.direct ? 'Lien direct' : (gen ? 'Passe par votre vitrine' : 'Passe par votre profil'))))),
      x.statut === 'publie' ? h('form', {class: 'form', onsubmit: ev => { ev.preventDefault(); agir('vitrine_tiktok_lien', {p_id: x.id, p_lien: lien.value}, 'Lien direct en place'); }}, h('div', {class: 'actions'}, lien, h('button', {class: 'bouton bouton-petit bouton-plein', type: 'submit'}, iconePro('ok'), x.direct ? 'Changer' : 'Relier'))) : null,
      h('details', {}, h('summary', {}, 'Revoir le prix ou retirer'), h('form', {class: 'form', onsubmit: ev => { ev.preventDefault(); agir('vitrine_tiktok_revoir', {p_id: x.id, p_prix: num(prix.value), p_commission: com.value.trim() ? num(com.value) : null, p_stock: Math.round(num(stock.value))}, 'Prix revu'); }}, h('label', {}, 'Prix vu sur TikTok', prix), h('label', {}, 'Commission', com), h('label', {}, 'Stock', stock),
        h('div', {class: 'actions'}, h('button', {class: 'bouton bouton-petit bouton-plein', type: 'submit'}, 'C’est vérifié'), x.statut === 'publie' ? h('button', {class: 'bouton bouton-petit bouton-danger', type: 'button', onclick: () => confirm('Retirer ce produit du site ?') && agir('vitrine_tiktok_retirer', {p_id: x.id}, 'Retiré')}, 'Retirer') : null))));
  }
  const formGeneral = deja => { const c = h('input', {type: 'text', required: true, maxlength: 1500, placeholder: 'Collez le lien de la vitrine', 'aria-label': 'Lien de la vitrine'});
    return h('form', {class: 'form', onsubmit: ev => { ev.preventDefault(); agir('vitrine_tiktok_general', {p_lien: c.value}, 'Vitrine reliée à tous les produits'); }}, c, h('button', {class: 'bouton bouton-petit bouton-plein', type: 'submit'}, iconePro('ok'), deja ? 'Changer' : 'Relier toute la vitrine')); };
  const formLot = () => { const t = h('textarea', {rows: 4, required: true, placeholder: 'Collez vos liens TikTok ici', 'aria-label': 'Liens TikTok'}), m = h('div'), b = h('button', {class: 'bouton bouton-petit bouton-plein', type: 'submit'}, iconePro('ok'), 'Relier ces produits');
    return h('form', {class: 'form', onsubmit: async ev => { ev.preventDefault(); const liens = [...new Set(t.value.match(/https:\/\/[^\s"'<>]+/g) || [])]; if (!liens.length) return m.replaceChildren(alerte('Aucun lien dans ce texte.')); b.disabled = true; m.replaceChildren(h('p', {class: 'meta'}, 'Recherche des produits…'));
      try { const {data, error} = await sb.functions.invoke('liens-tiktok', {body: {liens}}); if (error) throw error; const bons = (data.liens || []).filter(x => x.produit), {data: r, error: e2} = bons.length ? await sb.rpc('vitrine_tiktok_lot', {p: bons}) : {data: {relies: 0, inconnus: []}}; if (e2) throw e2;
        const autres = liens.length - r.relies; toast(r.relies + ' produit(s) relié(s)'); if (!autres) return lire(); b.disabled = false; m.replaceChildren(alerte(r.relies + ' relié(s). ' + autres + ' lien(s) non reconnu(s) : collez-les sous leur produit, plus bas.', 'info'));
      } catch (e) { b.disabled = false; m.replaceChildren(alerte(erreurLisible(e))); } }}, t, m, b); };
  function ajouter() {
    const c = (n, t, a = {}) => h('label', {}, t, h('input', {name: n, required: true, ...a})), m = h('div'), b = h('button', {class: 'bouton bouton-plein', type: 'submit'}, iconePro('plus'), 'Vérifier et publier');
    return h('form', {class: 'form', onsubmit: async ev => { ev.preventDefault(); const f = new FormData(ev.target), photo = f.get('photo'); b.disabled = true; m.replaceChildren();
      try {
        if (!photo || !photo.size) throw new Error('Ajoutez la photo du produit');
        const chemin = moi.id + '/partenaire-tiktok-' + Date.now() + '.jpg', {error: e1} = await sb.storage.from('produits').upload(chemin, await compresser(photo, PHOTO_MINI), {contentType: 'image/jpeg'}); if (e1) throw e1;
        const {error} = await sb.rpc('vitrine_tiktok_ajouter', {p: {lien: f.get('lien'), titre: f.get('titre'), vendeur: f.get('vendeur'), prix: String(num(f.get('prix'))), commission: String(num(f.get('commission'))), stock: String(Math.round(num(f.get('stock')))), image: photoPublique(chemin)}}); if (error) { sb.storage.from('produits').remove([chemin]); throw error; }
        toast('Publié sur le site'); ouvert = true; lire();
      } catch (e) { b.disabled = false; m.replaceChildren(alerte(erreurLisible(e))); } }},
      c('lien', 'Lien du produit', {maxlength: 1500, placeholder: 'https://…tiktok.com/…'}), c('titre', 'Nom du produit', {maxlength: 120}), c('vendeur', 'Vendeur', {maxlength: 60}), c('prix', 'Prix en euros', {inputmode: 'decimal'}), c('commission', 'Commission en euros', {inputmode: 'decimal'}), c('stock', 'Stock', {inputmode: 'numeric'}), c('photo', 'Photo du produit', {type: 'file', accept: 'image/*'}), m, b);
  }
  async function lire() {
    const {data: d, error} = await sb.rpc('vitrine_tiktok_tableau'); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return z.replaceChildren();
    gen = d.general; const l = d.produits, en = l.filter(x => x.statut === 'publie'), sans = en.filter(x => !x.direct), avec = en.filter(x => x.direct), hors = l.filter(x => x.statut !== 'publie'), groupe = (t, g) => g.length ? [h('h3', {}, t + ' (' + g.length + ')'), ...g.map(carte)] : [];
    z.replaceChildren(h('div', {class: 'accueil-chiffres'}, nb(en.length, 'sur le site'), nb(avec.length, 'lien direct'), nb(sans.length, 'à relier')), d.agent ? h('p', {class: 'meta'}, d.agent) : '',
      h('div', {class: 'carte pile'}, h('div', {class: 'bloc-tete'}, h('strong', {}, iconePro('boutique'), ' Lien de toute la vitrine'), h('span', {class: 'pastille-resume'}, d.general ? 'En place' : 'À coller')), h('p', {class: 'aide'}, 'Un seul lien pour tous les produits : le client arrive dans votre vitrine, plus sur votre profil. À refaire tous les 90 jours.'),
        h('ol', {class: 'cj-etapes'}, etape(1, 'Dans TikTok, ouvrez votre vitrine.'), etape(2, 'Touchez Partager, puis Copier le lien.'), etape(3, 'Collez-le ici.')), formGeneral(d.general)),
      h('div', {class: 'carte pile'}, h('strong', {}, iconePro('partage'), ' Liens des produits, d’un seul coup'), h('p', {class: 'aide'}, 'Le client arrive directement sur le produit. Dans TikTok : produit, Partager, Copier le lien. Collez tous vos liens ici, dans n’importe quel ordre : chacun retrouve son produit.'), formLot()),
      h('div', {class: 'carte pile'}, h('strong', {}, iconePro('portefeuille'), ' Comment vous êtes payé'), h('p', {}, 'Produits TikTok : le client paie chez TikTok, le vendeur livre, et TikTok verse votre commission sur votre compte TikTok.'), h('p', {}, 'Vos produits : le client paie sur votre site. L’argent arrive chez vous, puis vous payez le fournisseur.'), h('a', {class: 'bouton bouton-petit bouton-ligne', href: '#prive/carte'}, 'Ouvrir le paiement par carte')),
      h('details', {open: ouvert || null}, h('summary', {}, 'Ajouter un nouveau produit de ma vitrine'), ajouter()), ...groupe('À relier', sans), ...groupe('Lien direct en place', avec), ...groupe('Retirés du site, à enlever aussi de TikTok', hors));
  }
  lire(); return z;
}

async function blocCreateursFondateur(bloc) {
  const {data: d, error} = await sb.rpc('createurs_tableau'); if (!error && !d) return; if (error) return bloc.replaceChildren(alerte(erreurLisible(error)));
  const agir = async (id, a, pct) => { const {error: e} = await sb.rpc('createurs_offre_action', {p_id: id, p_action: a, p_pct: pct ?? null}); if (e) toast(erreurLisible(e)); return !e; };
  const nb = (n, t) => h('div', {class: 'accueil-chiffre'}, h('strong', {}, String(n)), h('span', {}, t)), l = d.offres, prets = l.filter(o => o.statut === 'brouillon' && o.controle.ok);
  const carte = o => { const c = o.controle || {}, src = photoOffre(o.photo), pct = h('input', {type: 'number', min: 1, max: 80, step: '0.5', value: Number(o.pct), 'aria-label': 'Commission en pourcentage'}), gain = h('span', {class: 'offre-gain'}), marge = c.reste == null ? null : Number(c.reste) + Number(c.gain);
    const maj = () => { const g = Number(o.prix) * Number(pct.value) / 100; gain.textContent = 'Créateur : ' + argent(g, o.devise) + (marge == null ? '' : ' · Vous : ' + argent(marge - g, o.devise)); }; pct.addEventListener('input', maj); maj();
    return h('article', {class: 'carte offre-createur'}, h('div', {class: 'offre-tete'}, src ? h('img', {src, alt: '', loading: 'lazy'}) : null, h('div', {}, h('strong', {}, o.titre), h('p', {class: 'meta'}, argent(o.prix || 0, o.devise) + (o.mien ? '' : ' · ' + o.auteur) + ' · note ' + (c.note || 0) + '/100'), h('p', {}, h('span', {class: 'etat ' + (o.statut === 'ouverte' ? 'etat-service' : 'etat-construction')}, ETAT_OFFRE[o.statut]), o.createurs ? ' ' + o.createurs + ' créateur(s), ' + o.videos + ' vidéo(s)' : ''))),
      (c.problemes || []).length ? alerte(c.problemes.join(' · '), 'info') : null, h('p', {}, gain),
      o.genre === 'vitrine' ? h('p', {}, h('a', {class: 'bouton bouton-petit bouton-ligne', href: o.lien, target: '_blank', rel: 'noopener'}, iconePro('globe'), 'Voir la vitrine')) : null, o.mien ? null : h('p', {class: 'meta'}, o.conditions),
      h('div', {class: 'actions'}, o.mien && ['brouillon', 'en_pause', 'a_corriger'].includes(o.statut) && !o.createurs ? h('label', {class: 'pct-rapide'}, pct, ' %') : null,
        ['brouillon', 'a_controler', 'en_pause', 'a_corriger'].includes(o.statut) ? h('button', {class: 'bouton bouton-petit bouton-plein', onclick: async () => { if (await agir(o.id, 'ouvrir', o.mien && !o.createurs ? Number(pct.value) : null)) { toast(o.genre === 'vitrine' ? 'Acceptée' : 'Ouvert aux créateurs'); blocCreateursFondateur(bloc); } }}, o.genre === 'vitrine' ? 'Accepter' : 'Ouvrir') : null,
        o.statut === 'ouverte' ? h('button', {class: 'bouton bouton-petit', onclick: async () => { if (await agir(o.id, 'pause')) blocCreateursFondateur(bloc); }}, 'Pause') : null,
        o.mien ? null : h('button', {class: 'bouton bouton-petit bouton-danger', onclick: async () => { if (await agir(o.id, 'refuser')) blocCreateursFondateur(bloc); }}, 'Refuser'))); };
  const groupe = (t, f) => { const x = l.filter(f); return x.length ? [h('h3', {}, t + ' (' + x.length + ')'), ...x.map(carte)] : []; };
  bloc.replaceChildren(h('div', {class: 'accueil-chiffres'}, nb(d.createurs, 'créateur(s)'), nb(d.videos, 'vidéo(s)'), nb(d.clics, 'visite(s)'), nb(d.livrees, 'vente(s) livrée(s)')), h('p', {class: 'meta'}, d.agent || ''),
    h('p', {class: 'aide'}, 'L’agent calcule la commission à partir de votre marge. Quand vous ouvrez un produit, vous promettez cette commission sur chaque vente livrée. L’agent ne promet rien et ne paie rien à votre place.'),
    prets.length > 1 ? h('button', {class: 'bouton bouton-plein', onclick: async e => { if (!confirm('Ouvrir ' + prets.length + ' produits aux créateurs, avec la commission calculée (' + argent(Math.min(...prets.map(o => o.controle.gain)), 'EUR') + ' à ' + argent(Math.max(...prets.map(o => o.controle.gain)), 'EUR') + ' par vente) ?')) return; e.target.disabled = true; for (const o of prets) await agir(o.id, 'ouvrir'); toast('Ouvert aux créateurs'); blocCreateursFondateur(bloc); }}, iconePro('porte-voix'), 'Ouvrir les ' + prets.length + ' produits') : null,
    h('a', {class: 'bouton bouton-ligne', href: '#createurs/miennes'}, 'Vidéos à regarder et commissions à payer'),
    ...groupe('Reçus des vendeurs', o => !o.mien && ['a_controler', 'a_corriger'].includes(o.statut)), ...groupe('Ouverts', o => o.statut === 'ouverte'), ...groupe('Calculés, à ouvrir', o => o.statut === 'brouillon'), ...groupe('En pause ou à corriger', o => o.statut === 'en_pause' || (o.mien && o.statut === 'a_corriger')));
}

// ---------- Affaires : MAKCISS fait le premier pas entre acheteurs et vendeurs ----------
const ETAPES = {brouillon_acheteur: 'Message à l’acheteur à valider', attente_acheteur: 'On attend l’acheteur', brouillon_vendeur: 'Proposition au vendeur à valider',
  attente_vendeur: 'On attend le vendeur', brouillon_relation: 'Mise en relation à valider', conclue: 'En relation', gagnee: 'Marché gagné',
  brouillon_fournisseur: 'Invitation fournisseur à valider', invitation_envoyee: 'Invitation envoyée', refusee: 'Refusée', declinee: 'Le vendeur a refusé', expiree: 'Sans réponse',
  brouillon_relance: 'Relance à valider', relance_prete: 'Relance validée, part bientôt', relance_envoyee: 'Relance envoyée', reponse_recue: 'Réponse reçue : à vous', discussion: 'En discussion'};
const ETAPES_MEMBRE = {attente_acheteur: 'MAKCISS attend votre réponse', attente_vendeur: 'MAKCISS attend votre réponse', brouillon_relation: 'Mise en relation en préparation',
  conclue: 'En relation', gagnee: 'Marché gagné', declinee: 'Refusée', expiree: 'Terminée', brouillon_vendeur: 'Votre réponse est transmise'};

async function vueAffaires() {
  const liste = h('div', {class: 'pile'});
  coque(espace() === 'partenaire' ? 'affaires' : 'profil', [h('div', {class: 'titre-vue'}, h('h1', {}, 'Mes affaires')),
    h('p', {class: 'aide'}, 'MAKCISS CAPITAL vous présente des acheteurs ou des vendeurs qui vous correspondent. Chaque message est vérifié par MAKCISS avant de vous arriver.'), liste]);
  const {data, error} = await sb.rpc('mes_affaires');
  if (error) return liste.replaceChildren(alerte(error.message));
  if (!data || !data.length) return liste.replaceChildren(vide('Aucune affaire pour l’instant', moi.role === 'vendeur'
    ? 'Dès qu’un acheteur cherche ce que vous vendez, MAKCISS vous le présente ici. Publiez vos produits pour en recevoir.'
    : 'Dites ce que vous cherchez dans « Je cherche » : MAKCISS trouve le vendeur et vous écrit ici.'));
  liste.replaceChildren(...data.map(a => {
    const zone = h('div'), msg = h('div');
    const attendMoi = (a.role === 'acheteur' && a.etape === 'attente_acheteur') || (a.role === 'vendeur' && a.etape === 'attente_vendeur');
    if (attendMoi) {
      const texte = h('textarea', {rows: 3, maxlength: 2000, placeholder: a.role === 'acheteur' ? 'Quantité, date, lieu de livraison, budget…' : 'Une question, une précision (facultatif)'});
      zone.append(h('form', {class: 'form', onsubmit: async ev => {
        ev.preventDefault();
        if (texte.value.trim().length < 2) return;
        const {error} = await sb.rpc('repondre_affaire', {p_affaire: a.id, p_texte: texte.value});
        if (error) return msg.replaceChildren(alerte(error.message));
        vueAffaires();
      }}, texte, h('button', {class: 'bouton bouton-petit bouton-indigo', type: 'submit'}, 'Envoyer ma réponse')));
      if (a.role === 'vendeur' && a.genre === 'radar') {
        const pct = h('input', {type: 'number', min: 0.5, max: 30, step: 0.5, placeholder: '%', style: 'max-width:6rem'});
        zone.append(a.commission_proposee ? h('p', {class: 'meta'}, 'Votre proposition de ' + a.commission_proposee + ' % est chez MAKCISS : réponse bientôt.')
          : h('details', {}, h('summary', {}, 'Proposer mon pourcentage (MAKCISS propose ' + a.commission_pct + ' %)'),
            h('form', {class: 'form', onsubmit: async ev => {
              ev.preventDefault();
              const {data: r, error} = await sb.rpc('contre_proposer_commission', {p_affaire: a.id, p_pct: Number(pct.value), p_texte: texte.value});
              if (error) return msg.replaceChildren(alerte(error.message));
              msg.replaceChildren(alerte(r === 'acceptee' ? 'Proposition acceptée ! MAKCISS prépare la suite.' : 'Proposition envoyée à MAKCISS.', 'ok'));
              setTimeout(vueAffaires, 1800);
            }}, h('div', {class: 'ligne'}, pct, h('button', {class: 'bouton bouton-petit bouton-indigo', type: 'submit'}, 'Envoyer ma proposition')))));
      }
      if (a.role === 'vendeur') zone.append(h('div', {class: 'boutons'},
        h('button', {class: 'bouton bouton-plein', onclick: async () => { const {error} = await sb.rpc('decision_vendeur', {p_affaire: a.id, p_accepte: true}); if (error) return msg.replaceChildren(alerte(error.message)); vueAffaires(); }}, 'J’accepte'),
        h('button', {class: 'bouton bouton-danger', onclick: async () => { if (!confirm('Refuser cette affaire ?')) return; const {error} = await sb.rpc('decision_vendeur', {p_affaire: a.id, p_accepte: false}); if (error) return msg.replaceChildren(alerte(error.message)); vueAffaires(); }}, 'Je refuse')));
    }
    if (a.etape === 'conclue' && a.conversation_id) zone.append(h('a', {class: 'bouton bouton-plein', href: '#conversation/' + a.conversation_id}, 'Ouvrir la conversation'));
    if (a.etape === 'conclue' && a.genre === 'radar' && a.role === 'vendeur') {
      const montant = h('input', {type: 'number', min: 1, step: 'any', required: true, placeholder: 'Montant du contrat'}), devise = h('input', {required: true, maxlength: 3, value: 'EUR', style: 'max-width:6rem'});
      zone.append(h('details', {}, h('summary', {}, '🏆 J’ai gagné ce marché'),
        h('form', {class: 'form', onsubmit: async ev => {
          ev.preventDefault();
          const {data: f, error} = await sb.rpc('declarer_marche_gagne', {p_affaire: a.id, p_montant: Number(montant.value), p_devise: devise.value.toUpperCase()});
          if (error) return msg.replaceChildren(alerte(error.message));
          msg.replaceChildren(alerte('Bravo ! Facture ' + f + ' créée : commission d’apport de ' + a.commission_pct + ' %. Réglez-la depuis « Mon argent ».', 'ok'));
          setTimeout(vueAffaires, 2500);
        }}, h('p', {class: 'meta'}, 'Commission d’apport acceptée : ' + a.commission_pct + ' % du montant du contrat.'), h('div', {class: 'ligne'}, montant, devise),
          h('button', {class: 'bouton bouton-petit bouton-plein', type: 'submit'}, 'Déclarer'))));
    }
    return h('article', {class: 'carte affaire'},
      h('div', {class: 'ligne'}, h('strong', {}, a.titre), h('span', {class: 'etat etat-' + (attendMoi ? 'attente' : ['conclue', 'gagnee'].includes(a.etape) ? 'ok' : '')}, ETAPES_MEMBRE[a.etape] || a.etape)),
      h('div', {class: 'fil-affaire'}, (a.messages || []).map(m => h('div', {class: 'bulle-affaire ' + (m.de === 'makciss' ? 'de-makciss' : 'de-moi')},
        h('span', {class: 'meta'}, (m.de === 'makciss' ? 'MAKCISS CAPITAL' : 'Vous') + ' · ' + (m.quand ? new Date(m.quand).toLocaleString(LOC, {dateStyle: 'short', timeStyle: 'short'}) : '')),
        h('p', {}, m.texte), boutonLire(m.texte)))),
      msg, zone);
  }));
}

function blocAffairesFondateur() {
  let filtre = 'a_valider';
  const barre = h('div', {class: 'cc-onglets'}), liste = h('div', {class: 'pile'}), etat = h('p', {class: 'meta'});
  const FILTRES = [['a_valider', 'À valider'], ['en_cours', 'En cours'], ['terminees', 'Terminées']];
  const dessinerBarre = () => barre.replaceChildren(...FILTRES.map(([k, t]) => h('button', {class: 'cc-onglet' + (k === filtre ? ' actif' : ''), onclick: () => { filtre = k; dessinerBarre(); charger(); }}, t)));
  async function charger() {
    etat.textContent = 'Chargement…';
    await iaStatut();
    const {data, error} = await sb.rpc('affaires_fondateur', {p_filtre: filtre});
    if (error) { etat.textContent = ''; return liste.replaceChildren(alerte(error.message)); }
    const RANG = {reponse_recue: 0, brouillon_relance: 1};
    const bloquee = a => (a.analyse_ia || {}).decision === 'bloquee';
    const l = (data || []).slice().sort((x, y) => (bloquee(x) - bloquee(y)) || ((RANG[x.etape] ?? 2) - (RANG[y.etape] ?? 2)));
    const joignable = a => a.contact && a.contact.statut === 'trouve' && a.contact.sur !== 'douteux', actives = l.filter(a => !bloquee(a) || joignable(a)).sort((x, y) => ((joignable(y) && y.contact.telephone ? 1 : 0) + (y.fiche && y.fiche.verdict === 'oui' ? 2 : 0)) - ((joignable(x) && x.contact.telephone ? 1 : 0) + (x.fiche && x.fiche.verdict === 'oui' ? 2 : 0))), sansEmail = l.filter(a => bloquee(a) && !joignable(a));
    etat.textContent = l.length ? actives.length + ' affaire(s) à décider' + (sansEmail.length ? ' · ' + sansEmail.length + ' sans email (à la main, si vous voulez)' : '') : '';
    const aRevoir = actives.filter(a => a.etape === 'brouillon_fournisseur');
    liste.replaceChildren(
      filtre === 'a_valider' && aRevoir.length > 1 ? h('button', {type: 'button', class: 'bouton bouton-plein revue-lancer', onclick: () => revueRapide(aRevoir)}, iconePro('fleche'), 'Revue rapide : ' + aRevoir.length + ' invitation(s), une par une') : null,
      ...(l.length ? [...actives.map(carteAffaire), sansEmail.length ? h('details', {class: 'carte sans-email'}, h('summary', {}, 'Entreprises sans email public (' + sansEmail.length + ')'), h('div', {class: 'pile'}, sansEmail.map(carteAffaire))) : null]
        : [h('p', {class: 'meta'}, filtre === 'a_valider' ? 'Aucun message à valider : le Négociateur passe toutes les heures.' : 'Rien ici pour l’instant.')]));
  }
  // Revue rapide : une invitation à la fois, trois gestes — envoyer depuis mon email, plus tard, refuser
  function revueRapide(file) {
    let i = 0;
    const boite = h('div', {class: 'revue-fond', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Revue rapide des invitations'});
    const fermer = () => { boite.remove(); document.removeEventListener('keydown', clavier); charger(); };
    const clavier = e => { if (e.key === 'Escape') fermer(); };
    document.addEventListener('keydown', clavier);
    function montrer() {
      if (i >= file.length) return boite.replaceChildren(h('div', {class: 'revue-carte'}, h('h2', {}, 'Revue terminée'), h('p', {class: 'meta'}, 'Toutes les invitations ont été vues.'), h('button', {class: 'bouton bouton-plein', type: 'button', onclick: fermer}, 'Fermer')));
      const a = file[i], m = (a.messages || []).find(x => x.statut === 'brouillon'), an = a.analyse_ia || {};
      const texte = h('textarea', {rows: 8, maxlength: 2000}, m ? m.texte : '');
      const msg = h('div');
      const lignes = () => texte.value.split('\n');
      const mailto = () => 'mailto:' + encodeURIComponent(a.fournisseur_email || '') + '?subject=' + encodeURIComponent((lignes()[0] || '').replace(/^Objet\s*:\s*/, '')) + '&body=' + encodeURIComponent(lignes().slice(1).join('\n').trim());
      boite.replaceChildren(h('div', {class: 'revue-carte'},
        h('div', {class: 'revue-tete'}, h('span', {class: 'meta'}, (i + 1) + ' sur ' + file.length), h('button', {type: 'button', class: 'assist-ico', 'aria-label': 'Fermer', onclick: fermer}, iconePro('croix'))),
        h('div', {class: 'revue-barre'}, h('span', {style: 'width:' + Math.round(i / file.length * 100) + '%'})),
        h('h2', {}, a.titre),
        h('p', {class: 'meta'}, 'Fournisseur : ' + (a.fournisseur_nom || '—') + (a.fournisseur_email ? ' · ' + a.fournisseur_email : '') + (a.acheteur_public ? ' · Acheteur : ' + a.acheteur_public : '')),
        a.lien ? h('a', {class: 'meta', href: a.lien, target: '_blank', rel: 'noopener'}, 'Voir l’avis officiel') : null,
        h('ul', {class: 'revue-analyse'}, (an.pour || []).map(t => h('li', {class: 'pour'}, '+ ' + t)), (an.contre || []).map(t => h('li', {class: 'contre'}, '− ' + t))),
        texte, msg,
        h('div', {class: 'revue-actions'},
          a.fournisseur_email && m ? h('a', {class: 'bouton bouton-plein', href: '#', onclick: async e => {
            e.currentTarget.href = mailto();
            setTimeout(async () => {
              if (!confirm('L’email est-il parti depuis votre boîte ? (OK = je l’ai envoyé)')) return;
              const {error} = await sb.rpc('valider_message_affaire', {p_message: m.id, p_texte: texte.value});
              if (error) return msg.replaceChildren(alerte(error.message));
              i++; montrer();
            }, 400);
          }}, iconePro('courrier'), 'Envoyer depuis mon email') : null,
          h('button', {class: 'bouton', type: 'button', onclick: () => { i++; montrer(); }}, iconePro('sablier'), 'Plus tard'),
          h('button', {class: 'bouton bouton-danger', type: 'button', onclick: async () => {
            const {error} = await sb.rpc('refuser_affaire', {p_affaire: a.id});
            if (error) return msg.replaceChildren(alerte(error.message));
            i++; montrer();
          }}, iconePro('croix'), 'Refuser'))));
    }
    document.body.append(boite); montrer();
  }
  // Contact public trouvé par l'agent : on appelle, avec les mots déjà prêts
  // Ce que l'Analyste a compris de l'entreprise, avec la preuve prise sur son site
  function blocFiche(a) {
    const f = a.fiche; if (!f || f.verdict === 'illisible') return null;
    return h('div', {class: 'bloc-appel bloc-fiche'}, h('strong', {}, iconePro(f.verdict === 'oui' ? 'ok' : 'question'), f.verdict === 'oui' ? 'Convient à cet acheteur' : f.verdict === 'non' ? 'Ne convient pas' : 'À vérifier au téléphone'),
      f.vend ? h('p', {}, f.vend) : null, f.raison ? h('p', {class: 'meta'}, f.raison) : null,
      h('details', {}, h('summary', {}, 'Ce que l’Analyste a lu'), (f.produits || []).length ? h('ul', {}, f.produits.map(x => h('li', {}, x))) : null,
        f.preuve ? h('p', {class: 'meta'}, 'Preuve sur son site : « ' + f.preuve + ' »') : h('p', {class: 'meta'}, 'Pas de preuve exacte retrouvée : posez la question.'), /^https?:/.test(f.page || '') ? h('a', {href: f.page, target: '_blank', rel: 'noopener'}, 'Voir la page lue') : null));
  }
  function blocAccord(a) {
    const k = a.accord, z = h('div', {class: 'bloc-appel'});
    if (a.genre !== 'radar' || !a.fournisseur_nom) return null;
    const lienDe = j => 'https://makcisscapital.com/accord.html#' + j;
    const envoyer = (j, l) => {
      const T = {fr: 'Bonjour, comme convenu, voici l’accord à lire et à signer. Vous recevez l’avis officiel juste après : ', en: 'Hello, as agreed, here is the agreement to read and sign. You receive the official notice right after: ', es: 'Hola, como acordamos, aquí está el acuerdo para leer y firmar. Recibirá el anuncio oficial justo después: '}[l] + lienDe(j);
      return h('div', {class: 'boutons'}, h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: async () => { try { if (navigator.share) await navigator.share({text: T}); else { await navigator.clipboard.writeText(T); toast('Message copié'); } } catch (e) {} }}, iconePro('partage'), 'Envoyer le lien'),
        h('a', {class: 'bouton bouton-petit', href: 'https://wa.me/?text=' + encodeURIComponent(T), target: '_blank', rel: 'noopener'}, iconePro('bulle'), 'WhatsApp'), h('a', {class: 'bouton bouton-petit', href: lienDe(j).replace('#', '?apercu=1#'), target: '_blank', rel: 'noopener'}, iconePro('oeil'), 'Voir'));
    };
    if (k && k.statut === 'signe') {
      z.append(h('strong', {}, 'Accord n° ' + k.numero + ' signé · ' + String(k.pct).replace('.', ',') + ' %'), h('p', {class: 'meta'}, k.signataire + ', ' + k.fonction + ' · ' + k.email + ' · ' + new Date(k.signe_le).toLocaleDateString(LOC)),
        k.resultat === 'gagne' ? h('p', {}, h('strong', {}, 'Commission annoncée : ' + argent(k.montant * k.pct / 100, k.devise))) : k.resultat === 'perdu' ? h('p', {class: 'meta'}, 'Marché non gagné : rien n’est dû.') : null,
        h('a', {class: 'bouton bouton-petit', href: lienDe(k.jeton).replace('#', '?apercu=1#'), target: '_blank', rel: 'noopener'}, iconePro('oeil'), 'Voir l’accord'));
      return z;
    }
    if (['refusee', 'declinee', 'expiree', 'gagnee', 'conclue'].includes(a.etape)) return null;
    if (k && k.statut === 'propose') {
      z.append(h('strong', {}, k.vu_le ? iconePro('oeil') : null, k.vu_le ? 'Page ouverte le ' + new Date(k.vu_le).toLocaleDateString(LOC) + ' : appelez maintenant' : a.envoye_auto_le ? 'Lien envoyé par email, pas encore ouvert' : 'Accord n° ' + k.numero + ' prêt à envoyer'),
        k.vu_le || !a.envoye_auto_le ? null : h('p', {class: 'meta'}, 'Vous serez prévenu dès que quelqu’un ouvre la page.'), envoyer(k.jeton, k.langue));
      if (!k.auto) return z;
    }
    const pct = h('input', {type: 'number', min: 0.5, max: 15, step: 0.5, value: a.commission_pct, 'aria-label': 'Commission en pourcentage', style: 'max-width:5.5rem'}), langue = h('select', {'aria-label': 'Langue de l’accord'}, h('option', {value: 'fr'}, 'Français'), h('option', {value: 'es'}, 'Espagnol'), h('option', {value: 'en'}, 'Anglais')), er = h('div');
    z.append(h('details', {}, h('summary', {}, k ? 'Changer la commission ou la langue' : 'Elle a dit oui : faire signer l’accord'), h('div', {class: 'ligne'}, pct, h('span', {}, '%'), langue),
      h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: async e => {
        e.currentTarget.disabled = true; const b = e.currentTarget;
        const {data, error} = await sb.rpc('creer_accord', {p_affaire: a.id, p_pct: Number(pct.value), p_langue: langue.value});
        b.disabled = false; if (error) return er.replaceChildren(alerte(erreurLisible(error)));
        z.replaceChildren(h('strong', {}, 'Accord prêt. Envoyez-le :'), envoyer(data.jeton, data.langue));
      }}, iconePro('stylo'), 'Préparer l’accord'), er));
    return z;
  }
  function blocAppel(a) {
    const c = a.contact;
    if (!c || c.statut !== 'trouve' || !['brouillon_fournisseur', 'invitation_envoyee', 'discussion', 'reponse_recue'].includes(a.etape)) return null;
    if (c.sur === 'douteux') return h('div', {class: 'bloc-appel'}, h('strong', {}, iconePro('alerte'), 'N’appelez pas : mauvaise entreprise ?'), h('p', {class: 'meta'}, 'Le site trouvé semble être celui d’une autre entreprise du même nom. Vérifiez d’abord avec l’avis officiel.'),
      /^https?:/.test(c.site || '') ? h('a', {href: c.site, target: '_blank', rel: 'noopener'}, 'Voir le site trouvé') : null);
    const produit = (a.titre || '').split(' – ')[1] || a.titre, fin = ((a.analyse_ia || {}).pour || []).find(x => /jours/.test(x));
    const mots = 'Bonjour, je suis Mak, de MAKCISS CAPITAL. Je vous appelle car vous vendez : ' + produit.toLowerCase() + '. Un acheteur public en cherche en ce moment' + (a.titre.includes(' – ') ? ' (' + a.titre.split(' – ')[0] + ')' : '') + '. Je peux vous aider à répondre. Vous ne payez rien maintenant ; ' + String(a.commission_pct).replace('.', ',') + ' % seulement si vous gagnez. Si cela vous intéresse, je vous envoie un accord court à signer, et vous recevez l’avis officiel juste après. À quel numéro ou email puis-je l’envoyer ?';
    return h('div', {class: 'bloc-appel'},
      h('p', {class: 'meta'}, [a.fournisseur_nom, c.ville].filter(Boolean).join(' · ') + ' — ' + (c.sur === 'sûr' ? 'contact vérifié sur son site' : 'contact probable : demandez d’abord si c’est la bonne entreprise')),
      h('div', {class: 'boutons'},
        c.telephone ? h('a', {class: 'bouton bouton-petit bouton-plein', href: 'tel:' + c.telephone}, iconePro('appel'), 'Appeler ' + c.telephone) : null,
        c.site && /^https?:/.test(c.site) ? h('a', {class: 'bouton bouton-petit', href: c.site, target: '_blank', rel: 'noopener'}, iconePro('boutique'), 'Son site') : null),
      h('details', {}, h('summary', {}, 'Quoi dire au téléphone'), a.fiche && a.fiche.accroche ? h('p', {}, h('strong', {}, 'Pour commencer : '), a.fiche.accroche) : null, h('p', {}, mots), a.fiche && (a.fiche.questions || []).length ? h('div', {}, h('strong', {}, 'Questions à poser'), h('ul', {}, a.fiche.questions.map(q => h('li', {}, q)))) : null, fin ? h('p', {class: 'meta'}, fin) : null),
      c.telephone ? resultatAppel(a) : null);
  }
  // Après l'appel : un seul toucher, et les agents apprennent
  function resultatAppel(a) {
    const z = h('div', {class: 'apres-appel'});
    const note = h('input', {type: 'text', maxlength: 300, placeholder: 'Note (facultatif)', 'aria-label': 'Note sur l’appel'});
    const dire = async (r, b) => {
      const tous = z.querySelectorAll('button'); tous.forEach(x => { x.disabled = true; });
      const {error} = await sb.rpc('noter_appel', {p_affaire: a.id, p_resultat: r, p_note: note.value || null});
      if (error) { tous.forEach(x => { x.disabled = false; }); return toast(erreurLisible(error)); }
      z.replaceChildren(h('p', {role: 'status'}, iconePro('ok'), {oui: 'Noté : intéressé. Rouvrez cette page pour lui envoyer le lien d’accord à signer.', rappeler: 'Noté. On vous le rappellera demain.', non: 'Noté. On ne le dérange plus.', mauvais: 'Noté. Ce numéro ne sera plus proposé.'}[r]));
    };
    z.append(h('strong', {}, 'Après l’appel'), note, h('div', {class: 'boutons'}, ...[['oui', 'pouce', 'Intéressé'], ['rappeler', 'sablier', 'À rappeler'], ['non', 'croix', 'Non'], ['mauvais', 'alerte', 'Mauvais numéro']].map(([r, i, t]) => h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => dire(r)}, iconePro(i), t))));
    return z;
  }
  function carteAffaire(a) {
    const msg = h('div');
    const qui = a.genre === 'demande' ? 'Acheteur : ' + (a.acheteur || '—') + ' · Vendeur : ' + (a.vendeur || '—')
      : 'Acheteur public : ' + (a.acheteur_public || '—') + ' · ' + (a.vendeur ? 'Vendeur MAKCISS : ' + a.vendeur : 'Fournisseur à inviter : ' + a.fournisseur_nom);
    const fil = (a.messages || []).map(m => {
      if (m.statut !== 'brouillon') return h('div', {class: 'bulle-affaire ' + (m.de === 'makciss' ? 'de-makciss' : 'de-moi')},
        h('span', {class: 'meta'}, (m.de === 'makciss' ? (m.statut === 'valide' ? 'Relance validée, part avec l’Envoyeur' : 'MAKCISS → ' + m.pour) : m.de === 'fournisseur' ? '💬 Réponse de l’entreprise' : m.de) + ' · ' + (m.statut === 'refuse' ? 'annulé' : new Date(m.quand).toLocaleString(LOC, {dateStyle: 'short', timeStyle: 'short'}))), h('p', {}, m.texte), boutonLire(m.texte));
      const texte = h('textarea', {rows: 7, maxlength: 2000}, m.texte);
      const fournisseur = a.etape === 'brouillon_fournisseur', relance = a.etape === 'brouillon_relance';
      return h('div', {class: 'brouillon-affaire'},
        h('span', {class: 'meta'}, relance ? 'Relance préparée par l’agent (une seule par entreprise). Après votre accord, l’Envoyeur l’envoie à ' + (a.email_envoye || 'l’entreprise') + ' avec le lien de désinscription. Vous pouvez la corriger :' : fournisseur ? 'Invitation à envoyer vous-même (email ou LinkedIn de l’entreprise) — vous pouvez la corriger :' : 'Brouillon pour ' + (m.pour === 'les_deux' ? 'l’acheteur et le vendeur' : 'le ' + m.pour) + ' — vous pouvez le corriger :'),
        texte,
        ['brouillon_vendeur', 'brouillon_fournisseur'].includes(a.etape) && a.genre === 'radar' ? (() => {
          const val = h('input', {type: 'number', min: 1, step: 'any', value: a.valeur_estimee || '', placeholder: 'Valeur estimée du marché', style: 'max-width:11rem'});
          const dev = h('input', {maxlength: 3, value: a.valeur_devise || 'EUR', style: 'max-width:5rem'});
          return h('div', {class: 'ligne meta'}, val, dev, h('button', {class: 'bouton bouton-petit bouton-ligne', onclick: async () => {
            const {error} = await sb.rpc('regler_valeur_affaire', {p_affaire: a.id, p_montant: Number(val.value), p_devise: dev.value.toUpperCase()});
            if (error) return msg.replaceChildren(alerte(error.message)); charger();
          }}, 'Mettre la valeur'));
        })() : null,
        ['brouillon_vendeur', 'brouillon_fournisseur'].includes(a.etape) && a.genre === 'radar' ? h('label', {class: 'ligne meta'}, 'Commission d’apport (%)',
          h('input', {type: 'number', min: 0.5, max: 15, step: 0.5, value: a.commission_pct, style: 'max-width:6rem', onchange: async e => {
            const {error} = await sb.rpc('regler_commission_affaire', {p_affaire: a.id, p_pct: Number(e.target.value)});
            if (error) return msg.replaceChildren(alerte(error.message)); charger();
          }})) : null,
        h('div', {class: 'boutons'},
          IA_STATUT && IA_STATUT.texte ? h('button', {class: 'bouton bouton-petit bouton-ligne', onclick: async e => {
            e.target.disabled = true;
            try { texte.value = await ia('message', {texte: texte.value}); msg.replaceChildren(alerte('Message amélioré par l’IA : relisez-le avant d’envoyer.', 'ok')); }
            catch (err) { msg.replaceChildren(alerte(err.message)); }
            e.target.disabled = false;
          }}, '✨ Améliorer avec l’IA') : null,
          fournisseur && a.fournisseur_email ? h('a', {class: 'bouton bouton-petit bouton-indigo', href: (() => {
            const lignes = texte.value.split('\n'), objet = (lignes[0] || '').replace(/^Objet\s*:\s*/, '');
            return 'mailto:' + encodeURIComponent(a.fournisseur_email) + '?subject=' + encodeURIComponent(objet) + '&body=' + encodeURIComponent(lignes.slice(1).join('\n').trim());
          })(), onclick: e => { e.currentTarget.href = 'mailto:' + encodeURIComponent(a.fournisseur_email) + '?subject=' + encodeURIComponent((texte.value.split('\n')[0] || '').replace(/^Objet\s*:\s*/, '')) + '&body=' + encodeURIComponent(texte.value.split('\n').slice(1).join('\n').trim()); }}, '✉️ Envoyer par email') : null,
          fournisseur ? h('button', {class: 'bouton bouton-petit bouton-ligne', onclick: async () => { try { await navigator.clipboard.writeText(texte.value); msg.replaceChildren(alerte('Texte copié.', 'ok')); } catch (e) {} }}, 'Copier le texte') : null,
          h('button', {class: 'bouton bouton-petit bouton-plein', onclick: async () => {
            if (!fournisseur && !confirm(relance ? 'Valider cette relance ? Elle partira avec l’Envoyeur (10 emails au plus par 24 heures).' : 'Envoyer ce message maintenant ?')) return;
            const {error} = relance ? await sb.rpc('valider_relance', {p_message: m.id, p_texte: texte.value}) : await sb.rpc('valider_message_affaire', {p_message: m.id, p_texte: texte.value});
            if (error) return msg.replaceChildren(alerte(error.message)); toast(relance ? '✅ Relance validée' : '✅ Fait'); charger();
          }}, ...texteAvecIcones(relance ? '✅ Valider la relance' : fournisseur ? 'Je l’ai envoyée' : 'Valider et envoyer')),
          h('button', {class: 'bouton bouton-petit bouton-danger', onclick: async () => {
            if (!confirm('Refuser et classer cette affaire ?')) return;
            const {error} = await sb.rpc('refuser_affaire', {p_affaire: a.id}); if (error) return msg.replaceChildren(alerte(error.message)); charger();
          }}, 'Refuser l’affaire')));
    });
    return h('article', {class: 'carte affaire'},
      h('div', {class: 'ligne'}, h('strong', {}, a.titre), h('span', {class: 'etat etat-' + (a.etape.startsWith('brouillon') ? 'attente' : ['conclue', 'gagnee'].includes(a.etape) ? 'ok' : '')}, ETAPES[a.etape] || a.etape)),
      h('p', {class: 'meta'}, qui), a.lien ? h('a', {class: 'meta', href: a.lien, target: '_blank', rel: 'noopener'}, 'Voir l’avis officiel') : null,
      a.analyse_ia ? h('div', {class: 'analyse-ia analyse-' + a.analyse_ia.decision},
        h('strong', {}, {envoyer: '✅ Analyse IA : sûre et bénéfique', a_verifier: '⚠️ Analyse IA : à vérifier par vous', bloquee: '⛔ Analyse IA : bloquée'}[a.analyse_ia.decision] + ' · bénéfice ' + a.analyse_ia.benefice + ' · risque ' + a.analyse_ia.risque),
        h('ul', {}, (a.analyse_ia.pour || []).map(t => h('li', {class: 'pour'}, '+ ' + t)), (a.analyse_ia.contre || []).map(t => h('li', {class: 'contre'}, '− ' + t)))) : null,
      a.email_envoye ? h('p', {class: 'meta'}, '📨 Envoyée automatiquement à ' + a.email_envoye + ' le ' + new Date(a.envoye_auto_le).toLocaleString(LOC, {dateStyle: 'short', timeStyle: 'short'})) : null,
      blocFiche(a), blocAppel(a), blocAccord(a),
      a.fournisseur_nom && !(a.contact && a.contact.statut === 'trouve' && !a.fournisseur_email) ? h('p', {class: 'meta'}, a.fournisseur_email ? '✉️ ' + a.fournisseur_email : 'Pas d’email public : cherchez l’entreprise sur LinkedIn ou son site.',
        a.fournisseur_site ? h('span', {}, ' · ', h('a', {href: /^https?:/.test(a.fournisseur_site) ? a.fournisseur_site : 'https://' + a.fournisseur_site, target: '_blank', rel: 'noopener'}, 'site de l’entreprise')) : null) : null,
      a.commission_proposee ? h('div', {class: 'brouillon-affaire'}, h('strong', {}, 'Le vendeur propose ' + a.commission_proposee + ' % (vous : ' + a.commission_pct + ' %)'),
        h('div', {class: 'boutons'},
          h('button', {class: 'bouton bouton-petit bouton-plein', onclick: async () => { const {error} = await sb.rpc('decider_commission', {p_affaire: a.id, p_accepte: true}); if (error) return msg.replaceChildren(alerte(error.message)); charger(); }}, 'J’accepte ' + a.commission_proposee + ' %'),
          h('button', {class: 'bouton bouton-petit bouton-danger', onclick: async () => { const {error} = await sb.rpc('decider_commission', {p_affaire: a.id, p_accepte: false}); if (error) return msg.replaceChildren(alerte(error.message)); charger(); }}, 'Je maintiens ' + a.commission_pct + ' %'))) : null,
      a.gagne_montant ? h('p', {class: 'meta'}, '🏆 Marché gagné : ' + Number(a.gagne_montant).toLocaleString(LOC) + ' ' + a.gagne_devise + ' · commission ' + a.commission_pct + ' %') : null,
      h('div', {class: 'fil-affaire'}, fil), blocReponse(a, msg), msg);
  }
  // Les réponses : l'agent s'arrête, vous prévient, et vous rédigez ensemble
  function blocReponse(a, msg) {
    const email = a.email_envoye || a.fournisseur_email;
    if (['invitation_envoyee', 'brouillon_relance', 'relance_prete', 'relance_envoyee', 'discussion'].includes(a.etape)) {
      const zone = h('div');
      return h('div', {class: 'reponse-affaire'}, h('button', {class: 'bouton bouton-petit bouton-ligne', type: 'button', onclick: () => {
        const t = h('textarea', {rows: 5, maxlength: 2000, placeholder: 'Collez ici la réponse reçue dans votre boîte email'});
        zone.replaceChildren(h('div', {class: 'brouillon-affaire'}, h('span', {class: 'meta'}, 'L’entreprise a répondu ? Collez sa réponse : l’agent arrête la relance et l’affaire passe en tête de « À valider ».'), t,
          h('button', {class: 'bouton bouton-petit bouton-plein', type: 'button', onclick: async () => {
            const {error} = await sb.rpc('reponse_fournisseur', {p_affaire: a.id, p_texte: t.value});
            if (error) return msg.replaceChildren(alerte(error.message)); toast('💬 Réponse enregistrée'); charger();
          }}, ...texteAvecIcones('💾 Enregistrer la réponse'))));
      }}, ...texteAvecIcones('💬 L’entreprise a répondu')), zone);
    }
    if (a.etape !== 'reponse_recue') return null;
    const derniere = (a.messages || []).filter(m => m.de === 'fournisseur').pop();
    const t = h('textarea', {rows: 7, maxlength: 2000, placeholder: 'Votre réponse'});
    const objet = 'Re: ' + ((a.messages || []).find(m => m.de === 'makciss')?.texte.split('\n')[0] || '').replace(/^Objet\s*:\s*/, '').replace(/^Relance — /, '');
    return h('div', {class: 'brouillon-affaire reponse-a-vous'},
      h('strong', {}, ...texteAvecIcones('🔔 À vous de décider : prix, accord ou contrat')),
      h('p', {class: 'meta'}, 'L’agent ne répond pas seul quand il faut décider. Écrivez votre réponse, l’IA peut la proposer ou l’améliorer, puis envoyez-la depuis votre email.'), t,
      h('div', {class: 'boutons'},
        IA_STATUT && IA_STATUT.texte ? h('button', {class: 'bouton bouton-petit bouton-ligne', type: 'button', onclick: async e => {
          e.target.disabled = true;
          try {
            t.value = await ia('message', {texte: t.value.trim() || ('Réponds poliment et brièvement, au nom de MAKCISS CAPITAL (mise en relation, commission d’apport ' + a.commission_pct + ' % seulement si le marché est gagné), à ce message reçu au sujet de l’achat public « ' + a.titre + ' » : ' + (derniere?.texte || ''))});
            msg.replaceChildren(alerte('Proposition de l’IA : relisez-la et corrigez-la avant d’envoyer.', 'ok'));
          } catch (err) { msg.replaceChildren(alerte(err.message)); }
          e.target.disabled = false;
        }}, ...texteAvecIcones('✨ Proposer une réponse avec l’IA')) : null,
        email ? h('a', {class: 'bouton bouton-petit bouton-indigo', href: '#', onclick: e => { e.currentTarget.href = 'mailto:' + encodeURIComponent(email) + '?subject=' + encodeURIComponent(objet) + '&body=' + encodeURIComponent(t.value); }}, ...texteAvecIcones('✉ Ouvrir dans mon email')) : null,
        h('button', {class: 'bouton bouton-petit bouton-plein', type: 'button', onclick: async () => {
          const {error} = await sb.rpc('affaire_repondue', {p_affaire: a.id, p_texte: t.value});
          if (error) return msg.replaceChildren(alerte(error.message)); toast('✅ Affaire en discussion'); charger();
        }}, ...texteAvecIcones('✅ J’ai répondu')),
        h('button', {class: 'bouton bouton-petit bouton-danger', type: 'button', onclick: async () => {
          if (!confirm('Classer cette affaire (l’entreprise n’est pas intéressée) ?')) return;
          const {error} = await sb.rpc('refuser_affaire', {p_affaire: a.id}); if (error) return msg.replaceChildren(alerte(error.message)); charger();
        }}, 'Pas intéressée')));
  }
  // Règle : accepter automatiquement une contre-proposition à partir de X %
  const regle = h('input', {type: 'number', min: 0.5, max: 30, step: 0.5, placeholder: 'aucune', style: 'max-width:6rem'}), regleMsg = h('span', {class: 'meta'});
  sb.rpc('lire_commission_auto').then(({data}) => { if (data != null) regle.value = data; });
  const blocRegle = h('div', {class: 'carte ligne'}, h('span', {}, 'J’accepte automatiquement une proposition de commission à partir de'), regle, h('span', {}, '%'),
    h('button', {class: 'bouton bouton-petit bouton-ligne', onclick: async () => {
      const {error} = await sb.rpc('regler_commission_auto', {p_min: regle.value === '' ? null : Number(regle.value)});
      regleMsg.textContent = error ? error.message : regle.value === '' ? 'Règle retirée : vous décidez à chaque fois.' : 'Règle enregistrée.';
    }}, 'Enregistrer'), regleMsg);
  const envoi = h('div', {class: 'carte pile'}, h('p', {class: 'meta'}, 'Chargement de l’envoi automatique…'));
  const dessinerEnvoi = async () => {
    const {data: e, error} = await sb.rpc('lire_envoi_auto');
    if (error || !e) return envoi.replaceChildren(alerte(error ? error.message : 'Réglage de l’envoi indisponible pour le moment.'));
    const quota = h('input', {type: 'number', min: 1, max: 50, value: e.quota, style: 'max-width:5rem'});
    envoi.replaceChildren(h('strong', {}, '📨 Envoi automatique des invitations aux fournisseurs'),
      h('p', {class: 'meta'}, 'Seules les invitations jugées « sûres et bénéfiques » par l’analyse partent. Une entreprise n’est contactée qu’une fois par mois, chaque email contient un lien pour ne plus être contacté, et cette demande est respectée pour toujours.'),
      e.service_email ? null : alerte('Le service d’email n’est pas encore branché : rien ne peut partir automatiquement. En attendant, utilisez le bouton « Envoyer par email » sur chaque invitation.', 'info'),
      h('div', {class: 'carte ligne'}, h('span', {}, 'Au plus'), quota, h('span', {}, 'emails par jour · ' + e.envoyes_24h + ' envoyé(s) ces dernières 24 h')),
      h('button', {class: 'bouton ' + (e.actif ? 'bouton-danger' : 'bouton-plein'), onclick: async () => {
        if (!e.actif && !confirm('Activer l’envoi automatique ? Les invitations sûres partiront par email sans vous demander, dans la limite de ' + quota.value + ' par jour.')) return;
        const {error} = await sb.rpc('regler_envoi_auto', {p_actif: !e.actif, p_quota: Number(quota.value)});
        if (error) return envoi.append(alerte(error.message)); dessinerEnvoi();
      }}, e.actif ? 'Arrêter l’envoi automatique' : 'Activer l’envoi automatique'),
      h('p', {class: 'meta'}, e.actif ? '🟢 Activé' : '⚪ Désactivé : rien ne part sans vous'));
  };
  dessinerEnvoi();
  dessinerBarre(); charger();
  // La chaîne des opportunités : chaque agent passe le relais au suivant, vous voyez tout d'un coup d'œil
  const chaine = h('div', {class: 'chaine-opp'}), toutValider = h('div');
  sb.rpc('chaine_opportunites').then(({data: c}) => {
    if (!c) return;
    const E = [['🏛', c.achats, 'Achats publics ouverts', 'Radar'], ['📁', c.dossiers, 'Dossiers préparés', 'Chercheur'], ['🏭', c.fournisseurs, 'Fournisseurs connus', 'Chercheur'],
      ['✉', c.pretes_sures + c.pretes_a_verifier, 'Invitations prêtes', 'Négociateur'], ['📤', c.envoyees, 'Envoyées', 'Envoyeur'], ['🔁', c.relances || 0, 'Relances à valider', 'Relanceur'], ['💬', c.reponses, 'Réponses', 'Vous'], ['🔔', c.attente_vous || 0, 'Attendent votre décision', 'Vous'], ['🏆', c.gagnees, 'Affaires gagnées', 'Vous']];
    chaine.replaceChildren(...E.map(([i, n, t, qui], k) => h('div', {class: 'maillon'}, h('span', {class: 'sect-ico'}, ...texteAvecIcones(i)), h('div', {}, h('strong', {}, String(n)), h('span', {}, t), h('span', {class: 'meta'}, qui)), k < E.length - 1 ? h('span', {class: 'fleche-maillon', 'aria-hidden': 'true'}, '↓') : null)));
    if (c.pretes_sures || c.pretes_a_verifier) toutValider.replaceChildren(h('div', {class: 'carte valider-tout'},
      h('strong', {}, ...texteAvecIcones('📤 ' + c.pretes_sures + ' invitation(s) jugée(s) sûres partent seules')),
      h('p', {class: 'meta'}, 'L’Envoyeur les envoie lui-même, 10 au plus par 24 heures, avec le lien de désinscription. ' + (c.pretes_a_verifier ? c.pretes_a_verifier + ' autre(s) sont « à vérifier » : elles ne partent pas sans vous, lisez-les plus bas.' : ''))));
  });
  return h('div', {class: 'pile'}, h('h3', {class: 'titre-groupe'}, 'La chaîne des opportunités'), chaine, toutValider,
    h('p', {class: 'aide'}, 'Le Négociateur écrit et analyse chaque affaire trois fois ; vous décidez ce qui part.'), envoi, blocRegle, barre, etat, liste);
}

// Centre de contrôle du fondateur : tout le marché au même endroit, avec recherche.
const STATUT_CMD = {nouvelle: 'À payer', acceptee: 'Payée, à envoyer', refusee: 'Refusée', en_livraison: 'En livraison', livree: 'Livrée', annulee: 'Annulée'};
const STATUT_CPT = {actif: 'Actif', a_verifier: 'À vérifier', suspendu: 'Suspendu'};
function centreControle() {
  const ONGLETS = [
    ['membres', 'Membres', [['', 'Tous'], ['client', 'Clients'], ['vendeur', 'Vendeurs'], ['livreur', 'Livreurs'], ['a_verifier', 'À vérifier'], ['suspendu', 'Suspendus']]],
    ['demandes', 'Demandes', [['', 'Toutes'], ['ouverte', 'Ouvertes'], ['trouvee', 'Trouvées'], ['fermee', 'Fermées']]],
    ['commandes', 'Commandes', [['', 'Toutes'], ...Object.entries(STATUT_CMD)]],
    ['opportunites', 'Acheteurs (Radar)', [['', 'Tous les secteurs'], ...CATEGORIES.filter(c => c !== 'Autre').map(c => [c, c])]],
    ['fournisseurs', 'Fournisseurs', [['', 'Tous les secteurs'], ...CATEGORIES.filter(c => c !== 'Autre').map(c => [c, c])]]];
  let onglet = 'membres', minuterie, compteurs = {};
  const barre = h('div', {class: 'cc-onglets', role: 'tablist'}), filtre = h('select', {'aria-label': 'Filtre'});
  const recherche = h('input', {type: 'search', placeholder: 'Rechercher un nom, un email, un pays, un produit…', 'aria-label': 'Rechercher', maxlength: 80});
  const liste = h('div', {class: 'pile cc-liste'}), etat = h('p', {class: 'meta'});
  const NB = {membres: 'membres', demandes: 'demandes', commandes: 'commandes', opportunites: 'opportunites', fournisseurs: 'fournisseurs'};
  const date = d => d ? new Date(d).toLocaleDateString(LOC) : '—';
  const wa = tel => tel ? h('a', {class: 'bouton bouton-petit bouton-ligne', href: 'https://wa.me/' + String(tel).replace(/\D/g, ''), target: '_blank', rel: 'noopener'}, 'WhatsApp') : null;
  function dessinerOnglets() {
    barre.replaceChildren(...ONGLETS.map(([k, t]) => h('button', {class: 'cc-onglet' + (k === onglet ? ' actif' : ''), role: 'tab', 'aria-selected': String(k === onglet), onclick: () => { onglet = k; filtre.value = ''; dessinerOnglets(); charger(); }},
      t, compteurs[NB[k]] != null ? h('span', {class: 'cc-nb'}, compteurs[NB[k]]) : null)));
    filtre.replaceChildren(...ONGLETS.find(o => o[0] === onglet)[2].map(([v, t]) => h('option', {value: v}, t)));
  }
  const carteMembre = m => h('article', {class: 'carte cc-carte'},
    h('div', {class: 'ligne'}, h('strong', {}, m.entreprise || m.nom || '—'), h('span', {class: 'etat etat-' + (m.statut === 'actif' ? 'ok' : m.statut === 'suspendu' ? 'refus' : 'attente')}, STATUT_CPT[m.statut] || m.statut)),
    h('p', {class: 'meta'}, [libelleRole(m), m.entreprise ? m.nom : null, m.ville, m.pays].filter(Boolean).join(' · ')),
    h('p', {class: 'meta'}, [m.email, m.telephone].filter(Boolean).join(' · ')),
    h('p', {class: 'meta'}, 'Inscrit le ' + date(m.cree_le) + ' · dernière connexion ' + date(m.derniere_connexion) + ' · ' + m.produits + ' produit(s) · ' + m.ventes + ' vente(s) · ' + m.achats + ' achat(s) · ' + m.invites + ' invité(s)'),
    m.role === 'fondateur' ? null : h('div', {class: 'boutons'}, wa(m.telephone), m.email ? h('a', {class: 'bouton bouton-petit bouton-ligne', href: 'mailto:' + m.email}, 'Email') : null,
      m.email ? h('button', {type: 'button', class: 'bouton bouton-petit bouton-ligne', onclick: async e => {
        if (!confirm('Envoyer à ce membre un lien pour choisir un nouveau mot de passe ?')) return;
        const b = e.currentTarget; b.disabled = true;
        const erreur = await compte('oublie', {email: m.email}).then(() => null, x => x);
        if (erreur) { b.disabled = false; return toast(erreurLisible(erreur)); }
        toast('Lien demandé. Le membre choisit lui-même son nouveau mot de passe.');
      }}, 'Mot de passe oublié') : null,
      h('button', {class: 'bouton bouton-petit ' + (m.statut === 'suspendu' ? 'bouton-plein' : 'bouton-danger'), onclick: async () => {
        const nouveau = m.statut === 'suspendu' ? 'actif' : 'suspendu';
        if (!confirm(nouveau === 'suspendu' ? 'Suspendre ' + (m.entreprise || m.nom) + ' ? Ses produits seront retirés du marché.' : 'Réactiver ' + (m.entreprise || m.nom) + ' ?')) return;
        const {error} = await sb.rpc('changer_statut_membre', {p_id: m.id, p_statut: nouveau});
        if (error) return alert(error.message);
        charger(true);
      }}, m.statut === 'suspendu' ? 'Réactiver' : 'Suspendre'),
      h('button', {class: 'bouton bouton-petit bouton-ligne', onclick: async () => {
        if (!confirm('Le membre vous a demandé par email de supprimer son compte ?\nLa demande sera notée. Rien n’est effacé maintenant.')) return;
        const {data, error} = await sb.rpc('enregistrer_suppression', {p_profil: m.id});
        if (error) return alert(error.message);
        toast('Demande notée : à effacer avant le ' + data.split('-').reverse().join('/'));
      }}, 'Suppression demandée')));
  const carteDemande = d => h('article', {class: 'carte cc-carte'},
    h('div', {class: 'ligne'}, h('strong', {}, d.titre), h('span', {class: 'etat etat-' + (d.statut === 'ouverte' ? 'attente' : 'ok')}, d.statut)),
    h('p', {class: 'meta'}, [d.categorie, d.quantite ? 'Quantité : ' + d.quantite : null, d.budget ? 'Budget : ' + d.budget + ' ' + (d.devise || '') : null, d.pays].filter(Boolean).join(' · ')),
    d.details ? h('p', {}, d.details) : null,
    h('p', {class: 'meta'}, 'Client : ' + (d.client || '—') + ' · ' + date(d.cree_le) + ' · ' + d.correspondances + ' produit(s) trouvé(s) par le Courtier'),
    h('div', {class: 'boutons'}, wa(d.telephone)));
  const carteCommande = c => h('article', {class: 'carte cc-carte'},
    h('div', {class: 'ligne'}, h('strong', {}, 'N° ' + c.numero + ' · ' + (c.produit || 'Produit')), h('span', {class: 'etat'}, STATUT_CMD[c.statut] || c.statut)),
    h('p', {class: 'meta'}, c.quantite + ' × ' + Number(c.prix_unitaire).toLocaleString(LOC) + ' ' + c.devise + ' = ' + Number(c.montant).toLocaleString(LOC) + ' ' + c.devise),
    h('p', {class: 'meta'}, 'Client : ' + (c.client || '—') + ' · Vendeur : ' + (c.vendeur || '—') + ' · Livreur : ' + (c.livreur || 'pas encore') + ' · ' + date(c.cree_le)));
  const carteOpp = o => h('article', {class: 'carte cc-carte'},
    h('div', {class: 'ligne'}, h('span', {class: 'etat etat-construction'}, o.secteur), h('span', {class: 'meta'}, o.date_limite ? 'Date limite : ' + date(o.date_limite) : 'Sans date limite')),
    h('a', {href: o.lien, target: '_blank', rel: 'noopener'}, h('strong', {}, o.titre)),
    h('p', {class: 'meta'}, 'Acheteur : ' + [o.acheteur, o.pays].filter(Boolean).join(' · ') + ' · ' + o.fournisseurs + ' fournisseur(s) connu(s) · ' + o.vendeurs + ' vendeur(s) MAKCISS'),
    boutonDossier(o));
  const carteFourn = f => h('article', {class: 'carte cc-carte'},
    h('div', {class: 'ligne'}, h('strong', {}, f.nom), h('span', {class: 'meta'}, f.contrats + ' contrat(s) gagné(s)')),
    h('p', {class: 'meta'}, [f.pays, (f.secteurs || []).join(', '), 'dernier : ' + date(f.dernier)].filter(Boolean).join(' · ')),
    f.contrat ? h('p', {}, f.contrat) : null,
    f.lien ? h('a', {class: 'meta', href: f.lien, target: '_blank', rel: 'noopener'}, 'Voir le contrat officiel') : null);
  const DESSIN = {membres: carteMembre, demandes: carteDemande, commandes: carteCommande, opportunites: carteOpp, fournisseurs: carteFourn};
  let jeton = 0;
  async function charger(aussiCompteurs) {
    const moiJeton = ++jeton;
    etat.textContent = 'Chargement…';
    if (aussiCompteurs) { const {data} = await sb.rpc('centre_controle', {p_onglet: 'compteurs'}); if (data) { compteurs = data; dessinerOnglets(); } }
    const {data, error} = await sb.rpc('centre_controle', {p_onglet: onglet, p_q: recherche.value.trim(), p_filtre: filtre.value});
    if (moiJeton !== jeton) return;
    if (error) { etat.textContent = ''; return liste.replaceChildren(alerte(error.message)); }
    const l = data || [];
    etat.textContent = l.length ? l.length + (l.length >= 200 ? '+ résultats (affinez la recherche)' : ' résultat(s)') : '';
    liste.replaceChildren(...(l.length ? l.map(DESSIN[onglet]) : [h('p', {class: 'meta'}, 'Rien à afficher pour l’instant.')]));
  }
  recherche.addEventListener('input', () => { clearTimeout(minuterie); minuterie = setTimeout(() => charger(), 300); });
  filtre.addEventListener('change', () => charger());
  dessinerOnglets(); charger(true);
  return h('div', {class: 'pile centre-controle'}, barre, h('div', {class: 'cc-outils'}, recherche, filtre), etat, liste);
}

// Dossier du Chercheur : qui peut fournir cet acheteur (entreprises qui ont déjà gagné ce genre de contrat + vendeurs MAKCISS)
function boutonDossier(r) {
  const zone = h('div');
  const b = h('button', {class: 'bouton bouton-petit bouton-ligne', onclick: async () => {
    if (zone.firstChild) return zone.replaceChildren();
    b.disabled = true;
    const {data: d, error} = await sb.rpc('dossier_opportunite', {p_radar: r.id});
    b.disabled = false;
    if (error || !d) return zone.replaceChildren(alerte(error ? error.message : 'Dossier introuvable.'));
    const f = d.fournisseurs || [], v = d.vendeurs || [];
    zone.replaceChildren(h('div', {class: 'dossier'},
      h('h4', {}, 'Fournisseurs qui vendent déjà ce produit (' + f.length + ')'),
      f.length ? h('ul', {class: 'dossier-liste'}, f.map(x => h('li', {},
        h('strong', {}, x.nom), ' ', h('span', {class: 'meta'}, [x.pays, x.contrats + ' contrat(s) gagné(s)', x.meme_pays ? 'déjà vendu dans ce pays' : null].filter(Boolean).join(' · ')),
        x.lien ? h('a', {href: x.lien, target: '_blank', rel: 'noopener', class: 'meta'}, ' voir le contrat') : null))) : h('p', {class: 'meta'}, 'Pas encore de fournisseur connu dans ce secteur : le Radar Fournisseurs continue de chercher.'),
      h('h4', {}, 'Vendeurs MAKCISS du secteur (' + v.length + ')'),
      v.length ? h('ul', {class: 'dossier-liste'}, v.map(x => h('li', {}, h('strong', {}, x.nom), ' ', h('span', {class: 'meta'}, [x.pays, x.produits + ' produit(s)'].filter(Boolean).join(' · '))))) : h('p', {class: 'meta'}, 'Aucun pour l’instant : invitez ces fournisseurs à vendre sur MAKCISS.'),
      h('p', {class: 'aide'}, 'C’est vous qui décidez de contacter qui que ce soit. Les agents ne contactent personne.')));
  }}, '📁 Dossier du Chercheur');
  return h('div', {}, b, zone);
}

const TRAITS_TV = {points: '<g fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></g>', coeur: '<path d="M12 20.5 4.3 13a5.1 5.1 0 0 1 7.2-7.2l.5.5.5-.5a5.1 5.1 0 0 1 7.2 7.2z" fill="currentColor"/>', bulle: '<path d="M12 4c5 0 9 3.2 9 7.3s-4 7.3-9 7.3c-.8 0-1.6-.1-2.4-.3L5 21l.8-3.9C4.1 15.8 3 13.7 3 11.3 3 7.2 7 4 12 4z" fill="currentColor"/>', partager: '<path d="M13 5v4C6.5 9.6 4 13.5 3 19c2.5-3.5 5.5-5 10-5v4l8-6.500z" fill="currentColor"/>', drapeau: '<path d="M6 21V4h11l-2 4 2 4H6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>', son: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', muet: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'};
const dessinTV = n => { const s = h('span', {class: 'tv-dessin', 'aria-hidden': 'true'}); s.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26">' + TRAITS_TV[n] + '</svg>'; return s; };
const compteTV = n => n >= 1e6 ? (n / 1e6).toLocaleString(LOC, {maximumFractionDigits: 1}) + ' M' : n >= 1e3 ? (n / 1e3).toLocaleString(LOC, {maximumFractionDigits: 1}) + ' k' : String(n || 0);
// Signaler une vidéo ou ne plus voir un membre : la demande arrive chez le fondateur
function signalerVideo(v) {
  const m = h('div', {'aria-live': 'polite'}), d = h('dialog', {class: 'carte verrou', 'aria-label': 'Signaler cette vidéo', onclose: () => d.remove()}, h('form', {class: 'pile', onsubmit: async e => {
    e.preventDefault(); const f = new FormData(e.target), b = e.submitter; if (b) b.disabled = true;
    const {error} = await sb.from('signalements').insert({auteur_id: moi.id, cible_profil: v.auteur_id, motif: f.get('motif'), details: ('Vidéo « ' + v.titre + ' » (' + v.id + '). ' + (f.get('details') || '')).slice(0, 1000)});
    if (b) b.disabled = false; if (error) return m.replaceChildren(alerte(erreurLisible(error))); d.close(); toast('Signalement envoyé. Une personne va regarder.');
  }}, h('h2', {}, 'Signaler cette vidéo'), ...[['arnaque', 'Arnaque ou mensonge'], ['faux_produit', 'Faux produit ou contrefaçon'], ['comportement', 'Violence, haine, nudité ou insulte'], ['autre', 'Autre raison']].map(([k, t]) => h('label', {class: 'regles-case'}, h('input', {type: 'radio', name: 'motif', value: k, required: true}), h('span', {}, t))),
    h('label', {}, 'Expliquer (facultatif)', h('textarea', {name: 'details', rows: 2, maxlength: 600})), m, h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton', onclick: () => d.close()}, 'Annuler'), h('button', {type: 'submit', class: 'bouton bouton-danger'}, 'Signaler')),
    h('button', {type: 'button', class: 'lien-bouton', onclick: async () => { if (!confirm('Bloquer ce membre ? Vous ne verrez plus ses vidéos ni ses messages.')) return; const {error} = await sb.rpc('bloquer_membre', {p_profil: v.auteur_id}); if (error) return m.replaceChildren(alerte(erreurLisible(error))); d.close(); toast('Membre bloqué'); vueTV(location.hash.split('/')[1]); }}, 'Bloquer ce membre')));
  document.body.append(d); d.showModal();
}
// Acheter depuis une vidéo : le produit, son prix et ses avis, puis la commande. Un seul chemin.
async function articlesTV(videos) {
  const P = [...new Set(videos.map(v => v.produit_id).filter(Boolean))], X = [...new Set(videos.map(v => v.partenaire_produit_id).filter(Boolean))], A = {};
  const [a, b] = await Promise.all([P.length ? sb.from('produits').select('*').eq('statut', 'publie').in('id', P) : {data: []}, X.length ? sb.from('produits_partenaires').select('id,titre,prix,devise,image,partenaire_nom').eq('statut', 'publie').in('id', X) : {data: []}]);
  (a.data || []).forEach(p => { A[p.id] = {genre: 'produit', p}; }); (b.data || []).forEach(p => { A[p.id] = {genre: 'partenaire', p}; }); return A;
}
const imageArticle = a => { const src = a.genre === 'partenaire' ? a.p.image : a.p.photos && a.p.photos[0] ? photoPublique(a.p.photos[0]) : null; return src ? h('img', {src, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: e => e.target.replaceWith(h('span', {class: 'tv-article-vide'}, iconePro('colis')))}) : h('span', {class: 'tv-article-vide'}, iconePro('colis')); };
const epuise = p => p.stock_disponible != null && p.stock_disponible <= 0;
// Réglages de MAKCISS TV gardés sur cet appareil
const regTV = () => { try { return {son: false, auto: true, ...JSON.parse(localStorage.getItem('mk-tv') || '{}')}; } catch (e) { return {son: false, auto: true}; } };
// La lecture ; si le navigateur refuse le son avant un premier toucher, elle démarre muette
const lireVideo = v => { v.muted = !sonTV; v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); };
// Le texte tient sur une ligne sous la vidéo ; « plus » l'ouvre, les #mots mènent aux vidéos du même sujet
function legendeTV(v) {
  const brut = [v.titre, v.legende].filter(Boolean).join(' '), p = h('p', {class: 'tv-legende'}, h('strong', {}, v.titre), ' ', texteRiche(v.legende));
  const plus = h('button', {type: 'button', class: 'tv-lire', 'aria-expanded': 'false', onclick: () => { const o = p.classList.toggle('ouverte'); plus.textContent = o ? 'moins' : 'plus'; plus.setAttribute('aria-expanded', String(o)); }}, 'plus');
  return h('div', {class: 'tv-ligne'}, p, brut.length > 34 ? plus : null);
}
// Le bouton d'une vidéo des robots : même forme que l'article d'un membre, « Publicité » toujours dit
const boutonRobot = v => v.bouton ? h('a', {class: 'tv-article', href: v.bouton.href, ...(/^https?:/.test(v.bouton.href) ? {target: '_blank', rel: 'noopener'} : {})}, iconePro('sac'), v.bouton.pub ? h('span', {class: 'tv-verifie'}, 'Publicité') : null, h('span', {class: 'tv-article-nom'}, v.bouton.texte), h('span', {'aria-hidden': 'true'}, '›')) : null;
function carteArticle(v, a) {
  if (!a) return null; const p = a.p, boutique = a.genre === 'produit', recu = boutique && p.vendeur_id !== v.auteur_id;
  return h('button', {type: 'button', class: 'tv-article', 'aria-label': 'Voir et acheter : ' + p.titre, onclick: () => ouvrirArticle(v, a)}, iconePro('sac'), a.genre === 'partenaire' ? h('span', {class: 'tv-verifie'}, 'Publicité') : recu ? h('span', {class: 'tv-verifie'}, 'Acheteur vérifié') : null,
    h('span', {class: 'tv-article-nom'}, p.titre), p.prix != null ? h('span', {class: 'tv-article-prix'}, argent(p.prix, p.devise || 'EUR')) : null, h('span', {'aria-hidden': 'true'}, '›'));
}
// Tout ce qui est rare est rangé derrière « … »
function optionsVideo(v) {
  const aMoi = v.auteur_id === moi.id || v.robot && moi.role === 'fondateur', fermer = () => d.close(), ligne = (ico, t, f, c) => h('button', {type: 'button', class: 'tv-option ' + (c || ''), onclick: () => { fermer(); f(); }}, iconePro(ico), t);
  const d = h('dialog', {class: 'carte feuille-achat', 'aria-label': 'Options de la vidéo', onclose: () => d.remove(), onclick: e => { if (e.target === d) fermer(); }}, h('div', {class: 'tv-options'},
    h('p', {class: 'meta'}, v.titre), v.statut === 'publie' ? h('p', {class: 'meta'}, compteTV(v.nb_vues) + ' vues · ' + new Date(v.cree_le).toLocaleDateString(LOC)) : null,
    aMoi ? null : ligne('alerte', 'Signaler ou bloquer', () => signalerVideo(v)), ligne('oeil', document.querySelector('.tv-flux.degage') ? 'Remettre les textes et les boutons' : 'Voir la vidéo entière, sans textes', () => document.querySelector('.tv-flux')?.classList.toggle('degage')), aMoi && !v.robot ? ligne('stylo', 'Modifier mes vidéos', () => { location.hash = '#profil/videos'; }) : null, ligne('engrenage', 'Lecture et son', () => { location.hash = '#profil/lecture'; }),
    moi.role === 'fondateur' ? ligne('muet', 'Cacher cette vidéo', async () => { const {error} = v.robot ? await sb.from('tv_ia_cachees').insert({video: v.id}) : await sb.from('videos').update({statut: 'retire'}).eq('id', v.id); if (error) return toast(erreurLisible(error)); toast('Vidéo cachée'); vueTV(location.hash.split('/')[1]); }) : null, moi.role === 'fondateur' && !aMoi ? ligne('alerte', 'Suspendre ce compte', () => suspendreMembre(v.auteur_id, v.auteur_affiche), 'danger') : null, moi.role === 'fondateur' ? ligne('bouclier', 'Contrôle de la TV', () => { location.hash = '#profil/controle'; }) : null,
    !v.robot && (aMoi || moi.role === 'fondateur') ? ligne('corbeille', 'Supprimer cette vidéo', async () => {
      if (!confirm('Supprimer cette vidéo ?')) return;
      const {error} = await sb.from('videos').delete().eq('id', v.id); if (error) return toast(erreurLisible(error)); if (aMoi) await sb.storage.from('videos').remove([v.chemin]); vueTV(location.hash.split('/')[1]);
    }, 'danger') : null, h('button', {type: 'button', class: 'bouton', onclick: fermer}, 'Fermer')));
  document.body.append(d); d.showModal();
}
function ouvrirArticle(v, a) {
  const p = a.p, boutique = a.genre === 'produit', m = h('div', {'aria-live': 'polite'}), avis = h('div'), fermer = () => d.close();
  const aller = suite => { fermer(); location.hash = '#produit/' + p.id + (suite || ''); };
  const achat = boutique && p.vendeur_id !== moi.id && peutAcheter(p) && !epuise(p);
  const d = h('dialog', {class: 'carte feuille-achat', 'aria-label': p.titre, onclose: () => d.remove(), onclick: e => { if (e.target === d) fermer(); }}, h('div', {class: 'pile'},
    h('div', {class: 'feuille-achat-haut'}, imageArticle(a), h('div', {}, h('h2', {}, p.titre), h('p', {class: 'prix'}, p.prix != null ? argent(p.prix, p.devise || 'EUR') : 'Prix chez le partenaire'), boutique ? h('p', {class: 'meta'}, epuise(p) ? 'Rupture de stock' : 'Vendu par ' + (p.vendeur_affiche || 'un vendeur vérifié')) : h('p', {class: 'meta'}, 'Vendu par ' + (p.partenaire_nom || 'un partenaire'))), h('button', {type: 'button', class: 'guide-fermer', 'aria-label': 'Fermer', onclick: fermer}, '✕')), m,
    boutique ? h('p', {class: 'aide'}, 'Vous payez le vendeur directement. MAKCISS CAPITAL ne garde pas votre argent.') : h('p', {class: 'aide'}, 'Publicité. Le paiement et la livraison se font chez ' + (p.partenaire_nom || 'le partenaire') + '. MAKCISS CAPITAL peut gagner une commission.'),
    h('div', {class: 'actions'}, achat ? h('button', {type: 'button', class: 'bouton bouton-plein', onclick: () => aller('/acheter')}, 'Acheter maintenant') : !boutique ? h('button', {type: 'button', class: 'bouton bouton-plein', onclick: () => ouvrirPartenaire(p)}, 'Acheter chez ' + (p.partenaire_nom || 'le partenaire')) : null,
      achat ? h('button', {type: 'button', class: 'bouton', onclick: async e => { const b = e.currentTarget; b.disabled = true; const er = await ajouterAuPanier(p.id); b.disabled = false; m.replaceChildren(er ? alerte(erreurLisible(er)) : alerte(h('span', {}, 'Ajouté. ', h('a', {href: '#panier', onclick: fermer}, 'Voir mon panier')), 'ok')); }}, 'Mettre au panier') : null,
      boutique ? h('button', {type: 'button', class: 'bouton', onclick: () => aller()}, 'Voir la fiche') : null), avis));
  if (boutique) avis.append(blocAvisProduit(p.id, 3));
  document.body.append(d); d.showModal();
}
// Avis d'un produit : seulement des personnes qui ont reçu leur commande
function blocAvisProduit(id, max) {
  const z = h('section', {class: 'avis-produit'}), complet = !max;
  const lire = async () => {
    const [{data: r}, {data: cmd}] = await Promise.all([sb.rpc('produit_avis', {p_id: id}), complet ? sb.from('commandes').select('id, vendeur_id').eq('produit_id', id).eq('client_id', moi.id).eq('statut', 'livree').limit(20) : {data: []}]);
    const l = (r && r.avis) || []; let aNoter = null;
    if (cmd && cmd.length) { const {data: faits} = await sb.from('avis').select('commande_id').in('commande_id', cmd.map(c => c.id)); aNoter = cmd.find(c => !(faits || []).some(f => f.commande_id === c.id)); }
    z.replaceChildren(h('div', {class: 'ligne'}, h('h2', {}, 'Avis des acheteurs'), r && r.nb ? etoiles(r.note, r.nb) : null),
      aNoter ? h('div', {class: 'carte'}, formAvis(aNoter, lire), h('p', {class: 'aide'}, 'Vous pouvez aussi ', h('a', {href: '#tv/publier'}, 'donner votre avis en vidéo'), '.')) : '',
      l.length ? h('div', {class: 'liste-suivi'}, l.slice(0, max || 20).map(x => h('div', {class: 'agent-suivi'}, h('div', {class: 'ligne'}, h('strong', {}, x.client), h('span', {class: 'meta'}, new Date(x.cree_le).toLocaleDateString(LOC))), h('span', {class: 'etoiles', role: 'img', 'aria-label': x.note + ' sur 5'}, '★'.repeat(x.note) + '☆'.repeat(5 - x.note)), x.commentaire ? h('p', {}, x.commentaire) : null))) : h('p', {class: 'meta'}, 'Pas encore d’avis. Seul un acheteur qui a reçu le produit peut en donner un.'));
  };
  lire(); return z;
}
function rondAuteur(v) {
  const a = h('a', {class: 'tv-portrait petit', href: '#tv/' + v.auteur_id, 'aria-label': 'Page de ' + (v.auteur_affiche || 'ce membre')}, String(v.auteur_affiche || 'M').trim().charAt(0).toUpperCase());
  membreVu(v.auteur_id).then(c => { const src = c && (c.photo ? photoProfil(c.photo) : c.metier === 'fondateur' ? LOGO_ROND : null); if (src) a.replaceChildren(h('img', {src, alt: ''})); }); return a;
}
function carteVideo(v, jaime, obs, nbComm, article, info = {}) {
  info = {duos: [], nb: 0, moi: false, par: null, ...info};
  const enLigne = v.statut === 'publie', aMoi = v.auteur_id === moi.id;
  const eclat = h('span', {class: 'tv-eclat', 'aria-hidden': 'true'}, dessinTV('coeur')); let dernier = 0, attente;
  const video = h('video', {src: v.robot ? v.source : videoPublique(v.chemin), poster: v.affiche || null, playsinline: true, loop: true, muted: true, preload: v.robot ? 'none' : 'metadata', 'data-robot': v.robot ? '1' : null, 'data-id': v.id, 'data-publie': enLigne ? '1' : null, onloadedmetadata: e => { const x = e.currentTarget; if (x.videoWidth > x.videoHeight * .8) x.classList.add('couchee'); }, onclick: e => {
    const x = e.currentTarget, t = Date.now(); clearTimeout(attente); // un toucher : pause ; deux touchers : j'aime
    if (t - dernier < 300) { dernier = 0; if (enLigne) { if (!jaime.has(v.id)) aimer(); eclat.classList.remove('vu'); void eclat.offsetWidth; eclat.classList.add('vu'); } return; }
    dernier = t; attente = setTimeout(() => x.paused ? lireVideo(x) : x.pause(), 300); }});
  obs.observe(video);
  let total = Number(v.nb_jaime) || 0, occupe = false; const nb = h('span', {class: 'tv-nb'}, compteTV(total));
  const aimer = async () => { if (occupe) return; occupe = true; const deja = jaime.has(v.id);
    const T = v.robot ? 'tv_ia_jaime' : 'videos_jaime', {error} = deja ? await sb.from(T).delete().eq('video_id', v.id).eq('profil_id', moi.id) : await sb.from(T).insert({video_id: v.id, profil_id: moi.id});
    occupe = false; if (error) return toast(erreurLisible(error)); deja ? jaime.delete(v.id) : jaime.add(v.id); total = Math.max(0, total + (deja ? -1 : 1)); coeur.classList.toggle('aime', !deja); coeur.setAttribute('aria-pressed', String(!deja)); nb.textContent = compteTV(total); };
  const action = (ico, nom, texte, faire, classe) => h('button', {type: 'button', class: 'tv-action ' + (classe || ''), 'aria-label': nom, onclick: faire}, dessinTV(ico), texte);
  const coeur = action('coeur', 'J’aime', nb, aimer, jaime.has(v.id) ? 'aime' : ''); coeur.setAttribute('aria-pressed', String(jaime.has(v.id)));
  const son = h('button', {type: 'button', class: 'tv-action tv-son-bouton', 'aria-label': 'Son'}, dessinTV(sonTV ? 'son' : 'muet'));
  son.onclick = () => { sonTV = !sonTV; document.querySelectorAll('.tv-flux video').forEach(x => { x.muted = !sonTV; }); document.querySelectorAll('.tv-son-bouton').forEach(x => x.firstChild.replaceWith(dessinTV(sonTV ? 'son' : 'muet'))); };
  const nbRep = h('span', {class: 'tv-nb'}), majRep = () => { nbRep.textContent = info.nb ? compteTV(info.nb) : ''; }; majRep(); const partager = () => partagerVideo(v, info, majRep);
  const infos = h('div', {class: 'tv-infos'}, info.par ? h('span', {class: 'tv-republie'}, iconePro('actualiser'), 'Republié par ' + info.par) : null, h('div', {class: 'tv-auteur'}, h('a', {href: '#tv/' + v.auteur_id}, v.auteur_affiche || 'Membre MAKCISS'), info.duos.length ? h('a', {class: 'tv-duo', href: '#tv/' + info.duos[0].id}, '& ' + info.duos[0].nom + (info.duos.length > 1 ? ' +' + (info.duos.length - 1) : '')) : null, boutonSuivre(v.auteur_id), h('span', {class: 'tv-vues'}, compteTV(v.nb_vues) + ' vues')), v.son ? h(v.son.id ? 'a' : 'span', {class: 'tv-son-nom', href: v.son.id ? '#son/' + v.son.id : null}, dessinTV('son'), h('span', {}, v.son.titre + (v.son.artiste ? ' · ' + v.son.artiste : ''))) : null, legendeTV(v), v.robot ? boutonRobot(v) : carteArticle(v, article));
  return h('article', {class: 'tv-carte tv-membre'}, h('div', {class: 'tv-image'}, video, eclat), enLigne ? null : h('span', {class: 'tv-etat'}, v.statut === 'retire' ? 'Non publiée' : 'En vérification : visible par vous seul'), infos,
    h('div', {class: 'tv-actions'}, avecPlus(v.auteur_id, rondAuteur(v)),
      enLigne ? [coeur, action('bulle', 'Commenter', h('span', {class: 'tv-nb'}, compteTV(nbComm || 0)), () => ouvrirCommentairesVideo(v)), action('partager', 'Partager', nbRep, partager)] : null, son,
      action('points', 'Options', null, () => optionsVideo(v))));
}

function ouvrirCommentairesVideo(v) {
  document.getElementById('feuille-comm')?.remove();
  const fermer = () => document.getElementById('feuille-comm')?.remove();
  document.body.append(h('div', {class: 'feuille-comm', id: 'feuille-comm', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Commentaires', onclick: e => { if (e.target.id === 'feuille-comm') fermer(); }},
    h('div', {class: 'feuille-comm-corps'}, h('button', {class: 'guide-fermer', type: 'button', 'aria-label': 'Fermer', onclick: fermer}, '✕'), h('p', {class: 'meta'}, '📺 ' + v.titre), blocCommentaires({video_id: v.id}, v.robot ? 'tv_ia_commentaires' : 'commentaires'))));
}

// ---------- Publier une vidéo, façon TikTok : galerie ou caméra → montage → publication ----------
// Tout se fait dans le téléphone ou l'ordinateur (aucun service payant) : la vidéo finale est fabriquée par le navigateur.
const FILTRES_VIDEO = [
  ['normal', 'Normal', 'none'], ['lumineux', 'Lumineux', 'brightness(1.12) contrast(1.05) saturate(1.1)'],
  ['chaud', 'Chaud', 'sepia(.25) saturate(1.25) brightness(1.04)'], ['froid', 'Froid', 'hue-rotate(-12deg) saturate(.95) brightness(1.03)'],
  ['vif', 'Vif', 'contrast(1.18) saturate(1.45)'], ['doux', 'Doux', 'contrast(.92) brightness(1.06) saturate(.9)'],
  ['nb', 'Noir et blanc', 'grayscale(1) contrast(1.1)'], ['vintage', 'Vintage', 'sepia(.45) contrast(.95) brightness(1.02) saturate(.85)']];
const DUREE_MAX_VIDEO = 60;

function formVideo(msg) {
  const zone = h('div', {class: 'studio-video'});
  const etat = {fichiers: [], genre: null, filtre: 'normal', texte: '', posTexte: 'bas', styleTexte: 'fond', couleurTexte: '#FFFFFF', tx: null, ty: null, effets: [], autocollants: [], transition: 'fondu', cadre: 'remplir', lum: 100, con: 100, sat: 100, debut: 0, fin: null, vitesse: 1, son: true, parPhoto: 3, produit: null, musique: SON_PRESELECTION || null};
  SON_PRESELECTION = null;
  const fermerCamera = () => { if (etat.flux) { etat.flux.getTracks().forEach(t => t.stop()); etat.flux = null; } };
  window.addEventListener('hashchange', fermerCamera, {once: true});

  // 1. Choisir : galerie, caméra ou photos d'un produit
  function choisir() {
    fermerCamera();
    const galerie = h('input', {type: 'file', accept: 'video/*,image/*', multiple: true, class: 'fichier-cache', onchange: () => {
      const l = [...galerie.files];
      if (!l.length) return;
      const videos = l.filter(f => f.type.startsWith('video/')), photos = l.filter(f => f.type.startsWith('image/'));
      if (videos.length) { etat.genre = 'video'; etat.fichiers = [videos[0]]; }
      else { etat.genre = 'photos'; etat.fichiers = photos.slice(0, 12); }
      etat.debut = 0; etat.fin = null; monter();
    }});
    const tuile = (ic, t, s, action) => h('button', {class: 'studio-tuile', type: 'button', onclick: action}, h('span', {class: 'studio-tuile-ico'}, icone(ic)), h('strong', {}, t), h('span', {class: 'meta'}, s));
    zone.replaceChildren(
      h('div', {class: 'ligne-titre-studio'}, h('h2', {}, 'Publier une vidéo'), h('button', {class: 'bouton bouton-petit bouton-ligne', type: 'button', onclick: () => zone.remove()}, 'Fermer')),
      h('div', {class: 'studio-choix'},
        h('label', {class: 'studio-tuile'}, galerie, h('span', {class: 'studio-tuile-ico'}, icone('image')), h('strong', {}, 'Galerie'), h('span', {class: 'meta'}, 'Une vidéo, ou plusieurs photos')),
        tuile('ecran', 'Filmer', 'Avec la caméra, jusqu’à 60 s', camera)),
      h('p', {class: 'aide'}, 'Ensuite : effets, filtres, texte, autocollants, retouche, coupe et vitesse. Chaque vidéo est vérifiée avant d’être visible par tous.'),
      h('p', {class: 'aide'}, h('strong', {}, 'Déjà montée avec CapCut ? '), 'Enregistrez-la dans CapCut sur votre appareil, puis touchez Galerie.'));
  }

  // Caméra : filmer directement
  async function camera() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      // Appareil sans enregistreur : on passe par la caméra du téléphone
      const i = h('input', {type: 'file', accept: 'video/*', capture: 'environment', class: 'fichier-cache', onchange: () => { if (i.files[0]) { etat.genre = 'video'; etat.fichiers = [i.files[0]]; monter(); } }});
      zone.append(i); return i.click();
    }
    let face = 'user', enreg = null, morceaux = [], debutEnreg = 0, minuteur = null, max = 30;
    const apercu = h('video', {autoplay: true, muted: true, playsinline: true, class: 'studio-camera'});
    const temps = h('span', {class: 'studio-temps'}, '0 s');
    const durees = h('div', {class: 'studio-puces'}, ...[15, 30, 60].map(d => h('button', {type: 'button', class: 'puce' + (d === max ? ' actif' : ''), onclick: e => { max = d; durees.querySelectorAll('.puce').forEach(b => b.classList.toggle('actif', b === e.currentTarget)); }}, d + ' s')));
    const rond = h('button', {class: 'studio-rond', type: 'button', 'aria-label': 'Enregistrer', onclick: () => enreg ? arreter() : demarrer()});
    async function ouvrir() {
      fermerCamera();
      try {
        etat.flux = await navigator.mediaDevices.getUserMedia({video: {facingMode: face, width: {ideal: 1080}, height: {ideal: 1920}}, audio: true});
        apercu.srcObject = etat.flux; apercu.classList.toggle('miroir', face === 'user');
      } catch (e) { zone.replaceChildren(alerte('La caméra n’est pas accessible : autorisez-la dans les réglages du navigateur, ou choisissez une vidéo dans la galerie.'), h('button', {class: 'bouton bouton-ligne', type: 'button', onclick: choisir}, 'Retour')); }
    }
    function demarrer() {
      morceaux = []; const type = typeEnregistrement();
      enreg = new MediaRecorder(etat.flux, type ? {mimeType: type, videoBitsPerSecond: 8000000} : undefined);
      enreg.ondataavailable = e => e.data.size && morceaux.push(e.data);
      enreg.onstop = () => {
        clearInterval(minuteur); fermerCamera();
        etat.genre = 'video'; etat.fichiers = [new Blob(morceaux, {type: enreg.mimeType || 'video/webm'})]; etat.debut = 0; etat.fin = null; enreg = null; monter();
      };
      enreg.start(250); debutEnreg = Date.now(); rond.classList.add('actif'); durees.hidden = true;
      minuteur = setInterval(() => { const s = Math.floor((Date.now() - debutEnreg) / 1000); temps.textContent = s + ' s / ' + max + ' s'; if (s >= max) arreter(); }, 250);
    }
    function arreter() { if (enreg && enreg.state !== 'inactive') enreg.stop(); }
    zone.replaceChildren(
      h('div', {class: 'studio-cadre'}, apercu, h('div', {class: 'studio-haut'}, temps,
        h('button', {class: 'studio-mini', type: 'button', 'aria-label': 'Changer de caméra', onclick: () => { if (!enreg) { face = face === 'user' ? 'environment' : 'user'; ouvrir(); } }}, icone('actualiser'))),
        h('div', {class: 'studio-bas'}, durees, rond)),
      h('button', {class: 'bouton bouton-ligne', type: 'button', onclick: () => { arreter(); fermerCamera(); choisir(); }}, 'Retour'));
    ouvrir();
  }

  // 2. Montage : filtres, texte, coupe, vitesse, son
  async function monter() {
    zone.replaceChildren(alerte('Préparation du montage…', 'info'));
    let source;
    try { source = await chargerSource(etat); } catch (e) { return zone.replaceChildren(alerte(e.message), h('button', {class: 'bouton bouton-ligne', type: 'button', onclick: choisir}, 'Retour')); }
    if (etat.genre === 'video' && etat.fin == null) etat.fin = Math.min(source.video.duration || DUREE_MAX_VIDEO, DUREE_MAX_VIDEO);
    const cv = h('canvas', {width: 540, height: 960, class: 'studio-toile'}), g = cv.getContext('2d');
    let anime = true, t0 = performance.now();
    if (source.video) { const v = source.video; v.muted = true; v.loop = false; v.currentTime = etat.debut; v.playbackRate = etat.vitesse; v.play().catch(() => {}); }
    const boucle = () => {
      if (!anime || !document.body.contains(cv)) { anime = false; source.video?.pause(); return; }
      if (window.__studioSansApercu) return; // réservé aux tests automatiques
      if (source.video) { const v = source.video; if (v.currentTime >= etat.fin || v.ended) { v.currentTime = etat.debut; v.play().catch(() => {}); } }
      dessinerImage(g, 540, 960, source, etat, (performance.now() - t0) / 1000);
      setTimeout(boucle, 40); // 25 images par seconde suffisent pour l'aperçu
    };
    const outils = h('div', {class: 'studio-outil'});
    const onglets = [['effets', 'etincelle', 'Effets'], ['filtres', 'palette', 'Filtres'], ['texte', 'stylo', 'Texte'], ['autocollants', 'coeur', 'Autocollants'], ['retouche', 'engrenage', 'Retouche'],
      ...(etat.genre === 'video' ? [['couper', 'sablier', 'Couper'], ['vitesse', 'fleche', 'Vitesse'], ['son', 'son', 'Son']] : [['photos', 'image', 'Photos'], ['duree', 'sablier', 'Durée'], ['son', 'son', 'Son']])];
    const barre = h('div', {class: 'studio-onglets', 'aria-label': 'Outils de montage'});
    const puces = (liste, actuel, choisirV) => h('div', {class: 'studio-puces'}, ...liste.map(([v, t]) => h('button', {type: 'button', class: 'puce' + (v === actuel ? ' actif' : ''), 'aria-pressed': String(v === actuel), onclick: e => { choisirV(v); e.currentTarget.parentNode.querySelectorAll('.puce').forEach(b => { const oui = b === e.currentTarget; b.classList.toggle('actif', oui); b.setAttribute('aria-pressed', String(oui)); }); }}, t)));
    const curseur = (nom, k, min, max, pas = 1, base = 100) => h('label', {class: 'curseur'}, nom, h('input', {type: 'range', min, max, step: pas, value: etat[k] == null ? base : etat[k], oninput: e => { etat[k] = +e.currentTarget.value; }}));
    // Le texte et les autocollants se déplacent au doigt sur l'image
    let pris = null; const ou = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    cv.addEventListener('pointerdown', e => { const [x, y] = ou(e), yT = etat.ty != null ? etat.ty : {haut: .15, milieu: .5, bas: .72}[etat.posTexte], P = etat.autocollants.map(a => [a, Math.hypot(a.x - x, (a.y - y) * 1.78) - .06 * a.k]); if (etat.texte) P.push(['texte', Math.max(Math.abs((etat.tx == null ? .5 : etat.tx) - x) - .25, Math.abs(yT - y) * 1.78 - .04)]); P.sort((a, b) => a[1] - b[1]); if (!P.length || P[0][1] > .12) return; pris = P[0][0]; cv.setPointerCapture(e.pointerId); e.preventDefault(); });
    cv.addEventListener('pointermove', e => { if (!pris) return; const [x, y] = ou(e).map(v => Math.min(.96, Math.max(.04, v))); if (pris === 'texte') { etat.tx = x; etat.ty = y; } else { pris.x = x; pris.y = y; } });
    ['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, () => { pris = null; }));
    function outil(nom) {
      barre.querySelectorAll('button').forEach(b => { b.classList.toggle('actif', b.dataset.o === nom); b.setAttribute('aria-pressed', String(b.dataset.o === nom)); });
      if (nom === 'effets') outils.replaceChildren(h('div', {class: 'studio-puces'}, EFFETS_VIDEO.map(([k, t]) => h('button', {type: 'button', class: 'puce' + (etat.effets.includes(k) ? ' actif' : ''), 'aria-pressed': String(etat.effets.includes(k)), onclick: () => {
        if (etat.effets.includes(k)) etat.effets = etat.effets.filter(x => x !== k); else { if (etat.effets.length >= 3) return toast('Trois effets au maximum'); etat.effets.push(k); if (k === 'fondu') t0 = performance.now(); } outil('effets'); }}, t))), etat.effets.length ? h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => { etat.effets = []; outil('effets'); }}, 'Tout enlever') : h('p', {class: 'meta'}, 'Choisissez jusqu’à trois effets.'));
      if (nom === 'filtres') outils.replaceChildren(puces(FILTRES_VIDEO.map(f => [f[0], f[1]]), etat.filtre, v => etat.filtre = v));
      if (nom === 'texte') {
        const t = h('input', {maxlength: 80, value: etat.texte, placeholder: 'Votre texte sur la vidéo', 'aria-label': 'Votre texte sur la vidéo', oninput: () => etat.texte = t.value});
        outils.replaceChildren(t, puces([['haut', 'En haut'], ['milieu', 'Au milieu'], ['bas', 'En bas']], etat.ty == null ? etat.posTexte : null, v => { etat.posTexte = v; etat.tx = etat.ty = null; }), puces([['fond', 'Avec fond'], ['contour', 'Contour'], ['neon', 'Néon'], ['simple', 'Simple']], etat.styleTexte, v => etat.styleTexte = v),
          h('div', {class: 'studio-couleurs'}, COULEURS_TEXTE.map(([c, n]) => h('button', {type: 'button', 'aria-label': n, 'aria-pressed': String(etat.couleurTexte === c), style: 'background:' + c, onclick: e => { etat.couleurTexte = c; [...e.currentTarget.parentNode.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); }}))), curseur('Taille', 'tailleTexte', .7, 1.8, .1, 1), h('p', {class: 'meta'}, 'Déplacez le texte avec le doigt sur l’image.'));
      }
      if (nom === 'autocollants') outils.replaceChildren(h('div', {class: 'studio-emojis'}, ['🔥', '❤️', '😍', '👏', '🎉', '⭐', '✅', '👉', '🛍️', '💰', '🚚', '🎁', '🆕', '💯', '🌍', '😂'].map(x => h('button', {type: 'button', 'aria-label': 'Ajouter ' + x, onclick: () => { if (etat.autocollants.length >= 6) return toast('Six autocollants au maximum'); etat.autocollants.push({e: x, x: .5, y: .3 + .07 * etat.autocollants.length, k: 1}); outil('autocollants'); }}, x))),
        ...etat.autocollants.map((a, i) => h('div', {class: 'studio-pose'}, h('span', {}, a.e), h('input', {type: 'range', min: .5, max: 2.5, step: .1, value: a.k, 'aria-label': 'Taille de ' + a.e, oninput: e => { a.k = +e.currentTarget.value; }}), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => { etat.autocollants.splice(i, 1); outil('autocollants'); }}, 'Enlever'))), h('p', {class: 'meta'}, etat.autocollants.length ? 'Déplacez-les avec le doigt sur l’image.' : 'Touchez un autocollant pour le poser.'));
      if (nom === 'retouche') outils.replaceChildren(puces([['remplir', 'Plein écran'], ['entier', 'Image entière']], etat.cadre, v => etat.cadre = v), curseur('Lumière', 'lum', 60, 140), curseur('Contraste', 'con', 60, 140), curseur('Couleurs', 'sat', 0, 180),
        h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => { etat.lum = etat.con = etat.sat = 100; outil('retouche'); }}, 'Remettre à zéro'), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => {
          const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; dessinerImage(c.getContext('2d'), 1080, 1920, source, etat, Math.max(1.3, (performance.now() - t0) / 1000)); c.toBlob(b => { if (!b) return toast('Image impossible sur cet appareil'); const u = URL.createObjectURL(b); h('a', {href: u, download: 'makciss-image.jpg'}).click(); setTimeout(() => URL.revokeObjectURL(u), 10000); }, 'image/jpeg', .92); }}, 'Enregistrer cette image')));
      if (nom === 'photos') outils.replaceChildren(h('div', {class: 'studio-vignettes'}, source.images.map((im, i) => { const c = h('canvas', {width: 90, height: 120}), e = Math.max(90 / im.width, 120 / im.height); c.getContext('2d').drawImage(im, (90 - im.width * e) / 2, (120 - im.height * e) / 2, im.width * e, im.height * e);
          return h('div', {}, c, h('div', {}, h('button', {type: 'button', 'aria-label': 'Mettre avant', disabled: i === 0, onclick: () => { source.images.splice(i - 1, 0, source.images.splice(i, 1)[0]); outil('photos'); }}, '‹'), h('button', {type: 'button', 'aria-label': 'Enlever cette photo', disabled: source.images.length < 2, onclick: () => { source.images.splice(i, 1); outil('photos'); }}, '✕'))); })),
        ...(source.images.length > 1 ? [h('strong', {}, 'Passage d’une photo à l’autre'), puces([['fondu', 'Fondu'], ['glisse', 'Glisser'], ['zoom', 'Zoom'], ['aucune', 'Direct']], etat.transition, v => etat.transition = v)] : []));
      if (nom === 'couper') {
        const d = source.video.duration || DUREE_MAX_VIDEO, lib = h('span', {class: 'meta'});
        const maj = () => { lib.textContent = 'De ' + etat.debut.toFixed(1) + ' s à ' + etat.fin.toFixed(1) + ' s (' + (etat.fin - etat.debut).toFixed(1) + ' s)'; };
        const a = h('input', {type: 'range', min: 0, max: d, step: .1, value: etat.debut, 'aria-label': 'Début', oninput: () => { etat.debut = Math.min(+a.value, etat.fin - 1); source.video.currentTime = etat.debut; maj(); }});
        const b = h('input', {type: 'range', min: 0, max: d, step: .1, value: etat.fin, 'aria-label': 'Fin', oninput: () => { etat.fin = Math.max(+b.value, etat.debut + 1); if (etat.fin - etat.debut > DUREE_MAX_VIDEO) etat.fin = etat.debut + DUREE_MAX_VIDEO; maj(); }});
        maj(); outils.replaceChildren(h('label', {}, 'Début', a), h('label', {}, 'Fin', b), lib);
      }
      if (nom === 'vitesse') outils.replaceChildren(puces([[0.5, 'Lent ×0,5'], [1, 'Normal'], [1.5, '×1,5'], [2, 'Rapide ×2']], etat.vitesse, v => { etat.vitesse = v; source.video.playbackRate = v; }));
      if (nom === 'duree') outils.replaceChildren(puces([[2, '2 s par photo'], [3, '3 s'], [4, '4 s']], etat.parPhoto, v => etat.parPhoto = v));
      if (nom === 'son') outilSon();
    }
    // Onglet Son : garder le son, couper le son, ou ajouter une musique réutilisable (comme TikTok)
    let lecteurSon = null;
    const arreterLecteur = () => { if (lecteurSon) { lecteurSon.pause(); lecteurSon = null; } };
    window.addEventListener('hashchange', arreterLecteur, {once: true});
    async function outilSon() {
      const choisie = h('div', {class: 'studio-son-choix'});
      const majChoisie = () => {
        if (etat.musique) choisie.replaceChildren(h('div', {class: 'studio-son-actuelle'}, icone('son'),
          h('div', {class: 'studio-son-info'}, h('strong', {}, etat.musique.titre), etat.musique.artiste ? h('span', {class: 'meta'}, etat.musique.artiste) : null),
          h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => { etat.musique = null; etat.son = true; outilSon(); }}, 'Enlever')));
        else choisie.replaceChildren();
      };
      const liste = h('div', {class: 'studio-son-liste'});
      const ligneSon = s => {
        const url = sonPublique(s.chemin);
        return h('div', {class: 'studio-son-ligne'},
          h('button', {type: 'button', class: 'studio-son-play', 'aria-label': 'Écouter ' + s.titre, onclick: () => { const rejouer = lecteurSon && lecteurSon.dataset.id === s.id; arreterLecteur(); if (rejouer || !url) return; lecteurSon = new Audio(url); lecteurSon.dataset.id = s.id; lecteurSon.play().catch(() => {}); }}, icone('son')),
          h('div', {class: 'studio-son-info'}, h('strong', {}, s.titre), h('span', {class: 'meta'}, (s.artiste || 'Musique libre') + (s.nb_videos ? ' · ' + s.nb_videos + ' vidéos' : ''))),
          h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: () => { arreterLecteur(); etat.musique = {id: s.id, titre: s.titre, artiste: s.artiste || '', url, debut: 0}; etat.son = false; toast('Musique ajoutée'); outilSon(); }}, 'Utiliser'));
      };
      const charger = async q => {
        liste.replaceChildren(h('p', {class: 'meta'}, 'Recherche…'));
        let r = sb.from('sons').select('id,titre,artiste,chemin,nb_videos').eq('statut', 'publie').eq('public', true).neq('genre', 'original');
        if (q) r = r.or('titre.ilike.%' + q + '%,artiste.ilike.%' + q + '%');
        const {data, error} = await r.order('nb_videos', {ascending: false}).limit(40);
        if (error) return liste.replaceChildren(h('p', {class: 'meta'}, 'Musiques indisponibles pour le moment.'));
        if (!data.length) return liste.replaceChildren(h('p', {class: 'meta'}, q ? 'Aucune musique trouvée.' : 'La bibliothèque arrive bientôt. En attendant, gardez le son de votre vidéo : il devient réutilisable par les autres.'));
        liste.replaceChildren(...data.map(ligneSon));
      };
      const rech = h('input', {type: 'search', placeholder: 'Chercher une musique (titre, artiste)', 'aria-label': 'Chercher une musique', oninput: () => { clearTimeout(rech._t); rech._t = setTimeout(() => charger(rech.value.trim()), 300); }});
      majChoisie();
      const estVideo = etat.genre === 'video';
      outils.replaceChildren(...[
        estVideo ? puces([[true, 'Garder le son'], [false, 'Sans son']], etat.musique ? null : etat.son, v => { etat.son = v; }) : null,
        h('p', {class: 'meta'}, estVideo ? 'Ou ajoutez une musique — et le son que vous gardez devient réutilisable par les autres, comme sur TikTok.' : 'Ajoutez une musique à vos photos, comme sur TikTok.'),
        choisie, rech, liste].filter(Boolean));
      charger('');
    }
    barre.replaceChildren(...onglets.map(([n, ic, t]) => h('button', {type: 'button', 'data-o': n, onclick: () => outil(n)}, icone(ic), h('span', {}, t))));
    outil('effets');
    setTimeout(boucle, 0);
    zone.replaceChildren(
      h('div', {class: 'studio-montage'}, cv, h('div', {class: 'studio-panneau'}, barre, outils,
        h('div', {class: 'boutons'},
          h('button', {class: 'bouton bouton-ligne', type: 'button', onclick: () => { anime = false; source.liberer(); choisir(); }}, 'Recommencer'),
          h('button', {class: 'bouton bouton-plein', type: 'button', onclick: async e => {
            anime = false; e.target.disabled = true;
            const prog = h('progress', {max: 100, value: 0, class: 'studio-progression'}), info = h('p', {class: 'meta'}, 'Fabrication de votre vidéo… gardez l’écran allumé.');
            zone.replaceChildren(h('div', {class: 'carte'}, info, prog));
            try { const blob = await exporterVideo(source, etat, p => prog.value = p); source.liberer(); publier(blob); }
            catch (err) { zone.replaceChildren(alerte('La vidéo n’a pas pu être fabriquée sur cet appareil : ' + err.message), h('button', {class: 'bouton bouton-ligne', type: 'button', onclick: choisir}, 'Retour')); }
          }}, 'Suivant')))));
  }

  // 3. Publication : titre, description, hashtags, produit, aide de l'IA
  function publier(blob) {
    const titre = h('input', {required: true, minlength: 3, maxlength: 90, value: etat.texte || '', placeholder: 'Un titre court et clair'});
    const desc = h('textarea', {rows: 4, maxlength: 300, placeholder: 'Décrivez votre vidéo. Ajoutez des #hashtags et mentionnez quelqu’un avec @.'});
    const compte = h('span', {class: 'meta'}, '0 / 300'); desc.addEventListener('input', () => compte.textContent = desc.value.length + ' / 300');
    const produitSel = h('select', {}, h('option', {value: ''}, 'Aucun produit'));
    const champProduit = h('label', {hidden: !['vendeur', 'fondateur'].includes(moi.role)}, 'Ajouter un produit à la vidéo (facultatif)', produitSel);
    if (['vendeur', 'fondateur'].includes(moi.role)) sb.from('produits').select('id, titre, categorie').eq('vendeur_id', moi.id).eq('statut', 'publie').then(({data}) => {
      (data || []).forEach(p => produitSel.append(h('option', {value: p.id, selected: p.id === etat.produit}, p.titre)));
      majTags();
    });
    if (espace() !== 'proprietaire') sb.from('commandes').select('produit_id, produit:produits(titre)').eq('client_id', moi.id).eq('statut', 'livree').limit(50).then(({data}) => { const vu = new Set(); (data || []).forEach(c => { if (!c.produit || vu.has(c.produit_id)) return; vu.add(c.produit_id); produitSel.append(h('option', {value: c.produit_id}, 'Mon avis sur : ' + c.produit.titre)); }); champProduit.hidden = produitSel.options.length < 2; });
    else sb.from('produits_partenaires').select('id, titre, partenaire_nom').eq('statut', 'publie').order('titre').limit(500).then(({data}) => { (data || []).forEach(p => produitSel.append(h('option', {value: 'p:' + p.id}, p.titre + ' · ' + p.partenaire_nom))); });
    let duo = null; const duoNom = h('div', {class: 'duo-choisi'}), champDuo = h('details', {class: 'champ-duo'}, h('summary', {}, 'Publier avec quelqu’un (facultatif)'), duoNom, choisirMembre(m => { duo = m; duoNom.replaceChildren('Avec ' + m.nom + ' ', h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => { duo = null; duoNom.replaceChildren(); }}, 'Retirer')); }));
    const tags = h('div', {class: 'studio-puces'});
    function majTags() {
      const cat = produitSel.selectedOptions[0]?.dataset?.cat;
      const base = ['MAKCISS', 'MAKCISSTV', 'marche', 'bonplan', 'livraison', 'commerce', 'Afrique', 'monde'];
      tags.replaceChildren(...base.map(t => h('button', {type: 'button', class: 'puce', onclick: () => { if (!desc.value.includes('#' + t)) { desc.value = (desc.value.trim() + ' #' + t).trim().slice(0, 300); desc.dispatchEvent(new Event('input')); } }}, '#' + t)));
    }
    majTags();
    const msgIA = h('div'), boutonIA = h('span');
    iaStatut().then(st => {
      if (!st.texte) return;
      boutonIA.append(h('button', {class: 'bouton bouton-petit bouton-ligne', type: 'button', onclick: async e => {
        e.target.disabled = true; msgIA.replaceChildren(alerte('L’IA écrit votre description…', 'info'));
        try {
          if (produitSel.value && !produitSel.value.startsWith('p:')) {
            const r = await ia('texte_pub', {produit_id: produitSel.value, langue: window.MakLangue?.langue || 'fr'});
            desc.value = String(r.tiktok || '').slice(0, 300);
          } else {
            desc.value = String(await ia('description_video', {titre: titre.value || 'vidéo du marché', texte: desc.value, langue: window.MakLangue?.langue || 'fr'})).slice(0, 300);
          }
          desc.dispatchEvent(new Event('input')); msgIA.replaceChildren(alerte('Proposition de l’IA : relisez-la et changez ce que vous voulez.', 'ok'));
        } catch (err) { msgIA.replaceChildren(alerte(err.message)); }
        e.target.disabled = false;
      }}, ...texteAvecIcones('✨ Écrire avec l’IA')));
    });
    const etatEnvoi = h('div');
    const form = h('form', {class: 'studio-publier', onsubmit: async ev => {
      ev.preventDefault();
      if (blob.size > 60 * 1024 * 1024) return etatEnvoi.replaceChildren(alerte('Vidéo trop lourde (60 Mo maximum) : coupez-la un peu.'));
      await envoyerVideo(blob, titre.value, desc.value, produitSel.value || null, etatEnvoi, form, duo, etat);
    }},
      h('div', {class: 'studio-publier-haut'}, h('video', {src: URL.createObjectURL(blob), controls: true, playsinline: true, loop: true, class: 'studio-couverture'}),
        h('div', {class: 'pile'}, h('label', {}, 'Titre', titre), h('label', {}, h('span', {class: 'ligne'}, 'Description', compte), desc), aideMention(desc), boutonIA, msgIA)),
      h('div', {}, h('p', {class: 'meta'}, 'Hashtags proposés : touchez pour ajouter'), tags),
      champProduit,
      champDuo,
      h('div', {class: 'studio-regles'}, icone('bouclier'), h('span', {}, 'Visible par tous après vérification. Interdit : numéros de téléphone, liens pour vendre hors du marché, contenu choquant ou copié.')),
      etatEnvoi,
      h('div', {class: 'boutons'},
        h('button', {class: 'bouton bouton-ligne', type: 'button', onclick: monter}, 'Modifier le montage'),
        h('a', {class: 'bouton bouton-ligne', href: URL.createObjectURL(blob), download: 'makciss-video.' + (blob.type.includes('mp4') ? 'mp4' : 'webm')}, ...texteAvecIcones('⬇ Enregistrer sur mon appareil')),
        h('button', {class: 'bouton bouton-plein', type: 'submit'}, ...texteAvecIcones('📤 Publier'))));
    zone.replaceChildren(h('h2', {}, 'Publier'), form);
  }

  choisir();
  return zone;
}

function typeEnregistrement() {
  if (!window.MediaRecorder) return '';
  return ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.4D0028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
}

async function chargerSource(etat) {
  const urls = [];
  const url = f => { if (typeof f === 'string') return f; const u = URL.createObjectURL(f); urls.push(u); return u; };
  const liberer = () => urls.forEach(u => URL.revokeObjectURL(u));
  if (etat.genre === 'video') {
    const v = document.createElement('video'); v.playsInline = true; v.muted = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.src = url(etat.fichiers[0]);
    await new Promise((ok, ko) => { v.onloadeddata = ok; v.onerror = () => ko(new Error('cette vidéo ne peut pas être lue ici')); setTimeout(ok, 8000); });
    if (!isFinite(v.duration)) { v.currentTime = 1e9; await new Promise(r => { v.ondurationchange = r; setTimeout(r, 1500); }); v.currentTime = 0; }
    return {video: v, liberer};
  }
  const images = [];
  for (const f of etat.fichiers) {
    try {
      // Réduites une fois pour toutes (1920 px au plus, la hauteur de la vidéo) : l'aperçu reste fluide même sur un petit téléphone
      const im = await chargerImage(url(f)), e = Math.min(1, 1920 / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * e); c.height = Math.round(im.naturalHeight * e);
      const k = c.getContext('2d'); k.imageSmoothingQuality = 'high'; k.drawImage(im, 0, 0, c.width, c.height); images.push(c);
    } catch (e) {}
  }
  if (!images.length) throw new Error('aucune photo lisible');
  return {images, liberer};
}

// Effets faits par MAKCISS : ils sont dessinés image par image, dans l'aperçu et dans la vidéo finale
const EFFETS_VIDEO = [['zoom', 'Zoom lent'], ['battement', 'Battement'], ['secousse', 'Secousse'], ['miroir', 'Miroir'], ['decale', 'Couleurs décalées'], ['lumiere', 'Fuite de lumière'], ['neige', 'Neige'], ['confettis', 'Confettis'], ['etincelles', 'Étincelles'], ['pluie', 'Pluie'], ['film', 'Vieux film'], ['cinema', 'Cinéma'], ['vignette', 'Bords sombres'], ['fondu', 'Ouverture en fondu']];
const COULEURS_TEXTE = [['#FFFFFF', 'Blanc'], ['#0E1638', 'Bleu nuit'], ['#FFC400', 'Jaune'], ['#FF4D6D', 'Rose'], ['#19C37D', 'Vert'], ['#4D7CFF', 'Bleu']];
// Certains iPhone n'ont pas les filtres de dessin : on obtient presque la même couleur avec des calques
const FILTRE_NATIF = typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;
const CALQUES_FILTRE = {lumineux: ['soft-light', 'rgba(255,255,255,.45)'], chaud: ['soft-light', 'rgba(255,150,40,.55)'], froid: ['soft-light', 'rgba(40,130,255,.45)'], vif: ['overlay', 'rgba(128,110,128,.45)'], doux: ['lighten', 'rgba(120,120,130,.35)'], nb: ['saturation', '#808080'], vintage: ['color', 'rgba(150,105,60,.45)']};
const toileTampon = document.createElement('canvas');
const hasard = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function dessinerEffets(g, W, H, etat, t) {
  const a = e => (etat.effets || []).includes(e);
  if (a('miroir')) { toileTampon.width = W / 2; toileTampon.height = H; toileTampon.getContext('2d').drawImage(g.canvas, 0, 0, W / 2, H, 0, 0, W / 2, H); g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(toileTampon, 0, 0); g.restore(); }
  if (a('decale')) { const d = W * .012 * (1 + .6 * Math.sin(t * 5)); [['#ff2040', d], ['#20e0ff', -d]].forEach(([c, x]) => { toileTampon.width = W / 2; toileTampon.height = H / 2; const k = toileTampon.getContext('2d'); k.drawImage(g.canvas, 0, 0, W / 2, H / 2); k.globalCompositeOperation = 'multiply'; k.fillStyle = c; k.fillRect(0, 0, W / 2, H / 2); g.save(); g.globalCompositeOperation = 'lighten'; g.globalAlpha = .8; g.drawImage(toileTampon, x, 0, W, H); g.restore(); }); }
  if (a('lumiere')) { const x = W * (.5 + .6 * Math.sin(t * .7)), d = g.createRadialGradient(x, H * .15, 0, x, H * .15, W * .95); d.addColorStop(0, 'rgba(255,170,70,.6)'); d.addColorStop(.5, 'rgba(255,80,110,.22)'); d.addColorStop(1, 'rgba(255,80,110,0)'); g.save(); g.globalCompositeOperation = 'screen'; g.fillStyle = d; g.fillRect(0, 0, W, H); g.restore(); }
  if (a('neige')) { g.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 70; i++) { const r = W * (.003 + .007 * hasard(i)), y = ((hasard(i + 90) + t * (.05 + .09 * hasard(i + 7))) % 1.05) * H, x = (hasard(i + 40) + .03 * Math.sin(t + i)) * W; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
  if (a('confettis')) { const C = ['#FFC400', '#FF4D6D', '#4D7CFF', '#19C37D', '#FFFFFF']; for (let i = 0; i < 60; i++) { const y = ((hasard(i + 11) + t * (.12 + .16 * hasard(i))) % 1.08) * H, x = (hasard(i + 60) + .04 * Math.sin(t * 2 + i)) * W; g.save(); g.translate(x, y); g.rotate(t * 3 * (hasard(i) - .5) * 2 + i); g.fillStyle = C[i % 5]; g.fillRect(-W * .011, -W * .006, W * .022, W * .012 * Math.abs(Math.cos(t * 4 + i))); g.restore(); } }
  if (a('etincelles')) { g.fillStyle = '#FFF3B8'; for (let i = 0; i < 26; i++) { const v = .5 + .5 * Math.sin(t * 2.4 + i * 1.9), r = W * .022 * v * (.4 + hasard(i)), x = hasard(i + 3) * W, y = hasard(i + 70) * H; g.globalAlpha = v; g.beginPath(); for (let k = 0; k < 8; k++) { const q = k % 2 ? r * .18 : r, an = k * Math.PI / 4; g.lineTo(x + Math.cos(an) * q, y + Math.sin(an) * q); } g.closePath(); g.fill(); } g.globalAlpha = 1; }
  if (a('pluie')) { g.strokeStyle = 'rgba(220,232,255,.5)'; g.lineWidth = Math.max(1, W * .003); g.beginPath(); for (let i = 0; i < 90; i++) { const y = ((hasard(i) + t * (.9 + .5 * hasard(i + 5))) % 1.1) * H, x = hasard(i + 33) * W; g.moveTo(x, y); g.lineTo(x - W * .008, y + H * .035); } g.stroke(); }
  if (a('film')) { g.fillStyle = 'rgba(120,85,40,.2)'; g.fillRect(0, 0, W, H); const n = Math.floor(t * 8); for (let i = 0; i < 60; i++) { g.fillStyle = hasard(n + i) > .5 ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.32)'; g.fillRect(hasard(n * 3 + i) * W, hasard(n * 7 + i * 2) * H, W * .005, W * .005); } g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(hasard(Math.floor(t * 3)) * W, 0, W * .003, H); }
  if (a('vignette') || a('film')) { const d = g.createRadialGradient(W / 2, H / 2, W * .4, W / 2, H / 2, H * .62); d.addColorStop(0, 'rgba(0,0,0,0)'); d.addColorStop(1, 'rgba(0,0,0,.72)'); g.fillStyle = d; g.fillRect(0, 0, W, H); }
  if (a('cinema')) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H * .1); g.fillRect(0, H * .9, W, H * .1); }
  if (a('fondu') && t < 1.2) { g.fillStyle = 'rgba(0,0,0,' + (1 - t / 1.2) + ')'; g.fillRect(0, 0, W, H); }
}
// Dessine une image du montage (aperçu ou export) : cadrage, couleurs, effets, autocollants, texte
function dessinerImage(g, W, H, source, etat, t) {
  const eff = etat.effets || [], c01 = v => (v == null ? 100 : v) / 100;
  g.save(); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  if (FILTRE_NATIF) { const f = (FILTRES_VIDEO.find(x => x[0] === etat.filtre) || FILTRES_VIDEO[0])[2], r = [['brightness', etat.lum], ['contrast', etat.con], ['saturate', etat.sat]].filter(x => x[1] != null && x[1] !== 100).map(([n, v]) => n + '(' + c01(v) + ')').join(' '); g.filter = [f === 'none' ? '' : f, r].filter(Boolean).join(' ') || 'none'; }
  const zEff = (eff.includes('zoom') ? 1 + .12 * (.5 - .5 * Math.cos(t * .5)) : 1) * (eff.includes('battement') ? 1 + .06 * Math.pow(Math.max(0, Math.sin(t * Math.PI * 1.6)), 6) : 1) * (eff.includes('secousse') ? 1.05 : 1);
  const n10 = Math.floor(t * 10), dx = eff.includes('secousse') ? (hasard(n10) - .5) * W * .035 : 0, dy = eff.includes('secousse') ? (hasard(n10 + 50) - .5) * W * .035 : 0;
  const poser = (el, iw, ih, zoom = 1, alpha = 1, gx = 0) => {
    const e = Math.max(W / iw, H / ih) * zoom * zEff, w = iw * e, hh = ih * e; g.globalAlpha = alpha; g.drawImage(el, (W - w) / 2 + dx + gx, (H - hh) / 2 + dy, w, hh);
    if (etat.cadre === 'entier') { g.fillStyle = 'rgba(8,12,34,.72)'; g.fillRect(gx, 0, W, H); const e2 = Math.min(W / iw, H / ih) * zoom * zEff; g.drawImage(el, (W - iw * e2) / 2 + dx + gx, (H - ih * e2) / 2 + dy, iw * e2, ih * e2); }
    g.globalAlpha = 1;
  };
  if (source.video) { if (source.video.videoWidth) poser(source.video, source.video.videoWidth, source.video.videoHeight); }
  else {
    const n = source.images.length, d = etat.parPhoto, tt = t % (n * d), i = Math.min(n - 1, Math.floor(tt / d)), f = (tt % d) / d, im = source.images[i], tr = etat.transition || 'fondu', p = n > 1 && tr !== 'aucune' && f > .85 ? (f - .85) / .15 : 0, s = source.images[(i + 1) % n];
    if (p && tr === 'glisse') { poser(im, im.width, im.height, 1 + .08 * f, 1, -W * p); poser(s, s.width, s.height, 1, 1, W * (1 - p)); }
    else { poser(im, im.width, im.height, 1 + .08 * f + (tr === 'zoom' ? p * .6 : 0)); if (p) poser(s, s.width, s.height, tr === 'zoom' ? 1.6 - .6 * p : 1, p); }
  }
  if (FILTRE_NATIF) g.filter = 'none';
  else {
    const calque = (mode, c) => { g.save(); g.globalCompositeOperation = mode; g.fillStyle = c; g.fillRect(0, 0, W, H); g.restore(); }, k = CALQUES_FILTRE[etat.filtre]; if (k) calque(...k);
    const l = c01(etat.lum) - 1, co = c01(etat.con) - 1, s = c01(etat.sat) - 1;
    if (l) calque('soft-light', l > 0 ? 'rgba(255,255,255,' + l * 1.6 + ')' : 'rgba(0,0,0,' + -l * 1.6 + ')'); if (co) calque(co > 0 ? 'overlay' : 'normal', 'rgba(128,128,128,' + Math.abs(co) * (co > 0 ? 1.4 : .7) + ')'); if (s) calque('saturation', s > 0 ? 'rgba(255,0,0,' + s * .5 + ')' : 'rgba(128,128,128,' + -s * 2 + ')');
  }
  dessinerEffets(g, W, H, etat, t);
  (etat.autocollants || []).forEach(a => { g.font = Math.round(W * .16 * a.k) + 'px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(a.e, a.x * W, a.y * H); });
  if (etat.texte) {
    const taille = Math.round(W * .062 * (etat.tailleTexte || 1)), coul = etat.couleurTexte || '#FFFFFF', style = etat.styleTexte || 'fond', sombre = coul === '#0E1638'; g.font = '700 ' + taille + 'px "Atkinson Hyperlegible", system-ui, sans-serif';
    const lignes = []; let l = ''; for (const m of etat.texte.split(/\s+/)) { const essai = l ? l + ' ' + m : m; if (g.measureText(essai).width > W * .8 && l) { lignes.push(l); l = m; } else l = essai; } if (l) lignes.push(l);
    const hl = taille * 1.3, hb = lignes.length * hl + taille * .8, cx = (etat.tx == null ? .5 : etat.tx) * W, y0 = etat.ty != null ? etat.ty * H - hb / 2 : etat.posTexte === 'haut' ? H * .1 : etat.posTexte === 'milieu' ? (H - hb) / 2 : H * .66, lb = Math.max(...lignes.map(x => g.measureText(x).width)) + taille * 1.2;
    if (style === 'fond') { g.fillStyle = sombre ? 'rgba(255,255,255,.9)' : 'rgba(14,22,56,.72)'; g.beginPath(); g.roundRect ? g.roundRect(cx - lb / 2, y0, lb, hb, taille * .5) : g.rect(cx - lb / 2, y0, lb, hb); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (style === 'neon') { g.shadowColor = coul; g.shadowBlur = taille * .7; }
    lignes.forEach((x, k) => { const y = y0 + taille * .4 + hl * (k + .5); if (style === 'contour') { g.strokeStyle = sombre ? '#fff' : '#0E1638'; g.lineWidth = taille * .22; g.strokeText(x, cx, y); } g.fillStyle = style === 'neon' ? '#fff' : coul; g.fillText(x, cx, y); });
    g.shadowBlur = 0;
  }
  g.restore();
}

// Fabrique la vidéo finale dans le navigateur : 1080 × 1920 (Full HD). 720 × 1280 si l'appareil a peu de mémoire ou si la vidéo filmée est plus petite.
const POIDS_MAX_VIDEO = 45e6; // octets : au-delà, l'envoi serait refusé
async function exporterVideo(source, etat, progres) {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error('enregistrement vidéo non pris en charge par ce navigateur');
  const sv = source.video, petite = navigator.deviceMemory <= 2 || (sv && sv.videoWidth && Math.max(sv.videoWidth, sv.videoHeight) <= 1280);
  const W = petite ? 720 : 1080, H = petite ? 1280 : 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), flux = cv.captureStream(30); g.imageSmoothingQuality = 'high';
  let audio = null, musEl = null;
  const v = source.video;
  if (window.AudioContext && ((v && etat.son) || etat.musique)) {
    try {
      audio = new AudioContext(); const dest = audio.createMediaStreamDestination();
      if (v && etat.son) { audio.createMediaElementSource(v).connect(dest); v.muted = false; }
      if (etat.musique && etat.musique.url) {
        musEl = new Audio(); musEl.crossOrigin = 'anonymous'; musEl.src = etat.musique.url; musEl.loop = true;
        audio.createMediaElementSource(musEl).connect(dest);
      }
      dest.stream.getAudioTracks().forEach(t => flux.addTrack(t));
    } catch (e) { audio = null; musEl = null; }
  }
  const type = typeEnregistrement();
  const duree = v ? (etat.fin - etat.debut) / etat.vitesse : Math.min(source.images.length * etat.parPhoto, DUREE_MAX_VIDEO);
  const debit = Math.round(Math.min(petite ? 5e6 : 8e6, POIDS_MAX_VIDEO * 8 / Math.max(1, duree) - 2e5));
  const rec = new MediaRecorder(flux, type ? {mimeType: type, videoBitsPerSecond: debit} : undefined), morceaux = [];
  rec.ondataavailable = e => e.data.size && morceaux.push(e.data);
  const fini = new Promise(ok => rec.onstop = ok);
  if (v) { v.pause(); v.currentTime = etat.debut; await new Promise(r => { v.onseeked = r; setTimeout(r, 1500); }); v.playbackRate = etat.vitesse; }
  rec.start(500);
  if (v) await v.play().catch(() => {});
  if (musEl) { try { musEl.currentTime = etat.musique.debut || 0; } catch (e) {} await musEl.play().catch(() => {}); }
  const t0 = performance.now();
  await new Promise(ok => {
    (function image() {
      const t = (performance.now() - t0) / 1000;
      dessinerImage(g, W, H, source, etat, t);
      progres(Math.min(99, Math.round(t / duree * 100)));
      if ((v && (v.currentTime >= etat.fin || v.ended)) || t >= duree + .2) return ok();
      requestAnimationFrame(image);
    })();
  });
  v?.pause(); musEl?.pause(); rec.stop(); await fini; audio?.close();
  progres(100);
  return new Blob(morceaux, {type: (rec.mimeType || type || 'video/webm').split(';')[0]});
}

async function envoyerVideo(blob, titre, legende, produitId, etat, form, duo, montage = {}) {
  const bouton = form.querySelector('button[type=submit]'); bouton.disabled = true;
  etat.replaceChildren(alerte('Envoi de la vidéo… gardez l’application ouverte.', 'info'));
  const type = blob.type || 'video/mp4', ext = type.includes('webm') ? 'webm' : type.includes('quicktime') ? 'mov' : 'mp4';
  const chemin = moi.id + '/' + Date.now() + '.' + ext;
  const {error: e1} = await sb.storage.from('videos').upload(chemin, blob, {contentType: type.split(';')[0]});
  if (e1) { bouton.disabled = false; return etat.replaceChildren(alerte(erreurLisible(e1))); }
  const {data: creee, error: e2} = await sb.from('videos').insert({auteur_id: moi.id, titre: titre.trim(), legende: legende.trim(), chemin, ...(moi.role === 'fondateur' ? {statut: 'publie'} : {}), ...(montage.musique ? {son_id: montage.musique.id, son_debut: montage.musique.debut || 0} : {}), ...(String(produitId || '').startsWith('p:') ? {partenaire_produit_id: produitId.slice(2)} : {produit_id: produitId})}).select('id').single();
  bouton.disabled = false;
  if (e2) { await sb.storage.from('videos').remove([chemin]); return etat.replaceChildren(alerte(erreurLisible(e2))); }
  // Son original : le son gardé de cette vidéo devient réutilisable par les autres (comme sur TikTok)
  if (creee && montage.genre === 'video' && !montage.musique && montage.son) {
    const {data: sonCree} = await sb.from('sons').insert({titre: 'Son original · ' + (moi.nom || 'Membre'), artiste: moi.nom || '', genre: 'original', video_origine_id: creee.id, auteur_id: moi.id, statut: moi.role === 'fondateur' ? 'publie' : 'en_verification'}).select('id').single();
    if (sonCree) await sb.from('videos').update({son_id: sonCree.id}).eq('id', creee.id);
  }
  let suite = ''; if (duo && creee) { const {error} = await sb.rpc('tv_inviter', {p_video: creee.id, p_profil: duo.id}); suite = error ? ' Invitation non envoyée : ' + erreurLisible(error) : ' ' + duo.nom + ' a reçu votre invitation.'; }
  etat.replaceChildren(alerte((moi.role === 'fondateur' ? 'Vidéo en ligne sur MAKCISS TV.' : 'Vidéo envoyée. Elle est sur votre profil. Les autres la verront après vérification.') + suite, 'ok'));
  setTimeout(() => { location.hash = '#profil'; }, 1500);
}

function chargerImage(src) {
  return new Promise((ok, ko) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ko(new Error('photo illisible')); i.src = src; });
}
async function blocVideosFondateur(bloc) {
  const {data, error} = await sb.from('videos').select('*').eq('statut', 'en_verification').order('cree_le');
  if (error) return bloc.replaceChildren(alerte(error.message));
  if (!data.length) return bloc.replaceChildren(h('p', {class: 'meta'}, 'Aucune vidéo à valider.'));
  bloc.replaceChildren(...data.map(v => h('article', {class: 'carte'},
    h('video', {src: videoPublique(v.chemin), controls: true, playsinline: true, preload: 'metadata', class: 'studio-apercu'}),
    h('h3', {}, v.titre), h('p', {class: 'meta'}, (v.auteur_affiche || 'Membre') + ' · ' + date(v.cree_le)), v.legende ? h('p', {}, v.legende) : null,
    h('div', {class: 'actions'},
      h('button', {class: 'bouton bouton-petit bouton-indigo', onclick: async () => { await sb.from('videos').update({statut: 'publie'}).eq('id', v.id); blocVideosFondateur(bloc); }}, 'Publier'),
      h('button', {class: 'bouton bouton-petit bouton-danger', onclick: async () => { await sb.from('videos').update({statut: 'retire'}).eq('id', v.id); blocVideosFondateur(bloc); }}, 'Refuser')))));
}

// ---------- Invitations : chaque membre fait venir des vendeurs, des clients, des livreurs ----------
async function blocInviter(bloc) {
  if (!moi.code_invitation) { const {data} = await sb.from('profils').select('code_invitation').eq('id', moi.id).single(); if (data) moi.code_invitation = data.code_invitation; }
  if (!moi.code_invitation) return bloc.replaceChildren(vide('Votre lien arrive', 'Il est en préparation. Revenez dans un moment.'));
  const lien = location.origin + '/app.html?invite=' + moi.code_invitation + '#inscription';
  const texte = 'Rejoins-moi sur MAKCISS CAPITAL : le marché du monde dans ton téléphone. Vendeurs vérifiés, livraison suivie, inscription gratuite : ' + lien;
  const etat = h('span', {class: 'meta'}), liste = h('div', {class: 'pile'});
  bloc.replaceChildren(h('div', {class: 'carte inviter'},
    h('h2', {style: 'font-size:1.2rem'}, 'Inviter des gens'),
    h('p', {}, 'Vendeurs, clients, livreurs, fournisseurs : partagez votre lien. Vous êtes prévenu à chaque inscription.'),
    h('input', {value: lien, readonly: true, 'aria-label': 'Votre lien d’invitation', onclick: e => e.target.select()}),
    h('div', {class: 'actions'},
      h('a', {class: 'bouton bouton-petit bouton-whatsapp', href: 'https://wa.me/?text=' + encodeURIComponent(texte), target: '_blank', rel: 'noopener'}, 'WhatsApp'),
      h('a', {class: 'bouton bouton-petit bouton-indigo', href: 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(lien), target: '_blank', rel: 'noopener'}, 'Facebook'),
      h('button', {class: 'bouton bouton-petit', onclick: async () => {
        try { if (navigator.share) await navigator.share({title: 'MAKCISS CAPITAL', text: texte}); else { await navigator.clipboard.writeText(texte); etat.textContent = 'Copié.'; } } catch (e) {}
      }}, navigator.share ? 'Partager…' : 'Copier'), etat),
    h('h3', {style: 'margin-top:1rem;font-size:1rem'}, 'Mes invités'), liste));
  const {data} = await sb.rpc('mes_invites');
  liste.replaceChildren(...(data && data.length ? data.map(i => h('div', {class: 'ligne'}, h('span', {}, i.nom + ' · ' + libelleRole(i)), h('span', {class: 'etat ' + (i.verifie ? 'etat-service' : 'etat-construction')}, i.verifie ? 'Vérifié' : 'En vérification')))
    : [h('p', {class: 'meta'}, 'Personne pour l’instant. Envoyez votre lien à 5 personnes de confiance pour commencer.')]));
}

// ---------- Atelier du fondateur : tous les outils pour construire et réparer le système ----------
function atelier() {
  const outils = [
    ['Claude Code', 'Parlez à l’IA qui écrit le code : elle ajoute, répare et construit dans votre dépôt GitHub, comme pendant nos séances.', 'https://claude.ai/code'],
    ['Code du site (GitHub)', 'Toutes les pages, l’application, les agents et les migrations. Chaque changement est gardé dans l’historique.', 'https://github.com/Makancissoko999-hue/makcisscapital-site.'],
    ['Base de données (Supabase)', 'Membres, produits, commandes, agents, sécurité, réglages d’authentification.', 'https://supabase.com/dashboard/project/enwpmycfpbuavyvihiov'],
    ['Agents automatiques (GitHub Actions)', 'Radar, actualités et devises qui tournent sur les serveurs de GitHub.', 'https://github.com/Makancissoko999-hue/makcisscapital-site./actions'],
    ['Automatisations (n8n)', 'Vos scénarios n8n existants.', 'https://mak22.app.n8n.cloud'],
    ['Test complet du marché', 'Le scénario de 36 contrôles, à relancer dans Supabase > SQL Editor après un gros changement.', 'https://github.com/Makancissoko999-hue/makcisscapital-site./blob/main/supabase/tests/scenario_complet.sql']];
  return h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Visible par vous seul. Chaque lien s’ouvre avec votre propre compte.'),
    ...outils.map(([t, d, u]) => h('a', {class: 'carte outil-atelier', href: u, target: '_blank', rel: 'noopener'}, h('strong', {}, t), h('span', {class: 'meta'}, d))));
}

// ---------- Espace privé du fondateur ----------
// ---------- Vérification d'identité (obligatoire avant toute action) ----------
const DOCUMENTS = [['passeport', 'Passeport', 'passeport'], ['carte_identite', 'Carte d’identité', 'carte'], ['permis', 'Permis de conduire', 'permis'], ['titre_sejour', 'Titre de séjour', 'sejour']];
const NOM_DOC = Object.fromEntries(DOCUMENTS.map(([k, l]) => [k, l]));
let PAYS = null;

// ---------- Adresse de livraison complète (on ne livre pas sans savoir où) ----------
// Gardée sur le téléphone pour la prochaine commande. Envoyée au vendeur et au livreur seulement.
function blocAdresse() {
  let memo = {}; try { memo = JSON.parse(localStorage.getItem('mk-adresse') || '{}'); } catch (e) {}
  const champ = (nom, label, opts = {}) => h('label', {class: opts.large ? 'adr-large' : ''}, label + (opts.required ? ' *' : ''),
    h('input', Object.assign({name: 'adr_' + nom, value: memo[nom] || opts.defaut || '', autocomplete: opts.ac || 'on'}, opts.required ? {required: true} : {}, opts.type ? {type: opts.type} : {}, opts.placeholder ? {placeholder: opts.placeholder} : {})));
  const pays = h('select', {name: 'adr_pays', required: true, autocomplete: 'country-name'}, h('option', {value: ''}, 'Choisir le pays'), ...listePays().map(n => h('option', {value: n}, n)));
  pays.value = memo.pays || moi?.pays || '';
  return h('fieldset', {class: 'bloc-adresse'},
    h('legend', {}, '📍 Adresse de livraison'),
    h('label', {class: 'adr-large'}, 'Pays *', pays),
    champ('region', 'Région / État / Province', {ac: 'address-level1'}),
    champ('ville', 'Ville', {required: true, ac: 'address-level2'}),
    champ('quartier', 'Quartier', {required: true, ac: 'address-level3'}),
    champ('rue', 'Rue et numéro', {large: true, ac: 'address-line1', placeholder: 'Ex. : Rue 245, porte 12'}),
    champ('immeuble', 'Immeuble / bâtiment', {ac: 'address-line2'}),
    champ('etage', 'Étage, appartement, porte'),
    champ('cp', 'Code postal', {ac: 'postal-code'}),
    champ('repere', 'Point de repère', {large: true, placeholder: 'Ex. : en face de la pharmacie, portail bleu'}),
    champ('telephone', 'Téléphone pour le livreur', {required: true, type: 'tel', ac: 'tel', defaut: moi?.telephone || '', placeholder: '+34 600 000 000'}),
    boutonPosition(),
    champ('email', 'Courrier électronique', {type: 'email', ac: 'email', defaut: moi?.email || ''}),
    h('p', {class: 'aide'}, 'Votre adresse n’est montrée qu’au vendeur et au livreur de cette commande.'));
}
// Position exacte de la porte : le livreur arrive sans chercher. Rien n'est envoyé sans l'accord du client.
function boutonPosition() {
  const lat = h('input', {type: 'hidden', name: 'adr_lat'}), lng = h('input', {type: 'hidden', name: 'adr_lng'});
  const etat = h('span', {class: 'meta'});
  const b = h('button', {type: 'button', class: 'bouton bouton-petit', style: 'background:#E3F1EA;color:var(--baobab)', onclick: () => {
    if (!navigator.geolocation) return etat.textContent = 'Votre téléphone ne donne pas sa position.';
    etat.textContent = 'Recherche de votre position…';
    navigator.geolocation.getCurrentPosition(pos => {
      lat.value = pos.coords.latitude.toFixed(6); lng.value = pos.coords.longitude.toFixed(6);
      etat.replaceChildren('✓ Position enregistrée (précision ' + Math.round(pos.coords.accuracy) + ' m) · ', h('a', {href: carte(lat.value, lng.value), target: '_blank', rel: 'noopener'}, 'vérifier sur la carte'));
      b.textContent = '📍 Mettre à jour ma position';
    }, err => { etat.textContent = err.code === 1 ? 'Position refusée : remplissez bien le quartier et le point de repère.' : 'Position introuvable : réessayez dehors ou près d’une fenêtre.'; }, {enableHighAccuracy: true, timeout: 15000});
  }}, '📍 Je suis à l’adresse : envoyer ma position exacte');
  return h('div', {class: 'adr-large'}, b, ' ', etat, lat, lng, h('p', {class: 'aide'}, 'Facultatif. Seuls le vendeur et le livreur de cette commande la voient.'));
}
const carte = (lat, lng) => 'https://www.google.com/maps?q=' + lat + ',' + lng;
// Lit le bloc, le garde pour la prochaine fois et renvoie le texte complet de l'adresse
function lireAdresse(f) {
  const v = k => String(f.get('adr_' + k) || '').trim();
  const a = {pays: v('pays'), region: v('region'), ville: v('ville'), quartier: v('quartier'), rue: v('rue'), immeuble: v('immeuble'), etage: v('etage'), cp: v('cp'), repere: v('repere'), telephone: v('telephone'), email: v('email')};
  try { localStorage.setItem('mk-adresse', JSON.stringify(a)); } catch (e) {}
  const lignes = [
    [a.rue, a.immeuble && 'Immeuble ' + a.immeuble, a.etage].filter(Boolean).join(', '),
    [a.quartier && 'Quartier ' + a.quartier, [a.cp, a.ville].filter(Boolean).join(' ')].filter(Boolean).join(', '),
    [a.region, a.pays].filter(Boolean).join(', '),
    a.repere && 'Repère : ' + a.repere,
    a.email && 'Courriel : ' + a.email].filter(Boolean);
  const lat = parseFloat(f.get('adr_lat')), lng = parseFloat(f.get('adr_lng'));
  return {texte: lignes.join('\n'), telephone: a.telephone, adresse: a, lat: isFinite(lat) ? lat : null, lng: isFinite(lng) ? lng : null};
}

function listePays() {
  if (PAYS) return PAYS;
  const noms = new Intl.DisplayNames(['fr'], {type: 'region'}), exclus = new Set(['EU', 'EZ', 'UN', 'QO', 'XA', 'XB', 'ZZ', 'AA', 'QM', 'QN', 'QP', 'QQ', 'QR', 'QS', 'QT', 'QU', 'QV', 'QW', 'QX', 'QY', 'QZ', 'XC', 'XD', 'XE', 'XF', 'XG', 'XH', 'XI', 'XJ', 'XL', 'XM', 'XN', 'XO', 'XP', 'XQ', 'XR', 'XS', 'XT', 'XU', 'XV', 'XW', 'XX', 'XY', 'XZ']);
  const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', res = [];
  for (const a of L) for (const b of L) { const c = a + b; if (exclus.has(c)) continue; try { const n = noms.of(c); if (n && n !== c) res.push(n); } catch (e) {} }
  return PAYS = [...new Set(res)].sort((x, y) => x.localeCompare(y, 'fr'));
}
// Garde une photo nette (max 2048 px, JPEG) sans envoyer un fichier trop lourd. « mini » : refuse une photo trop petite, qui serait floue une fois agrandie.
const PHOTO_MINI = 800;
async function compresser(fichier, mini = 0) {
  const img = await createImageBitmap(fichier);
  if (Math.max(img.width, img.height) < mini) throw new Error('Photo trop petite (' + img.width + ' × ' + img.height + ') : elle serait floue. Choisissez une photo d’au moins ' + mini + ' pixels.');
  const r = Math.min(1, 2048 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error('Photo illisible')), 'image/jpeg', 0.9));
}
function champPhoto(nom, titre, aide, iconeNom, camera, requis) {
  const apercu = h('div', {class: 'photo-apercu'}, icone(iconeNom));
  const entree = h('input', {type: 'file', name: nom, accept: 'image/*', capture: camera, required: requis, class: 'sr-only', onchange: () => {
    const f = entree.files[0]; if (!f) return;
    apercu.replaceChildren(h('img', {src: URL.createObjectURL(f), alt: ''})); bloc.classList.add('rempli');
  }});
  const bloc = h('label', {class: 'case-photo'}, entree, apercu, h('strong', {}, titre), h('span', {class: 'aide'}, aide), h('span', {class: 'bouton bouton-petit bouton-indigo'}, icone('photo'), 'Prendre la photo'));
  return bloc;
}
// La date de naissance vient avant la pièce : 18 ans pour acheter ou vendre. Elle reste privée.
function vueNaissance() {
  const m = h('div'), le = h('input', {type: 'date', name: 'le', required: true, autocomplete: 'bday', max: new Date().toISOString().slice(0, 10), min: '1916-01-01'});
  coque('verification', [h('div', {class: 'titre-vue'}, h('h1', {}, 'Votre identité')), h('form', {class: 'form carte', onsubmit: async e => { e.preventDefault(); const {error} = await sb.rpc('donner_naissance', {p_le: le.value}); if (error) return m.replaceChildren(alerte(erreurLisible(error))); if (espace() === 'acheteur') { moi.statut = 'actif'; toast('Votre compte est ouvert'); if (retourAchat()) return; location.hash = 'catalogue'; return; } vueVerification(); }},
    h('p', {}, espace() === 'acheteur' ? 'Il faut avoir 18 ans pour acheter. On ne vous demande pas de pièce d’identité.' : 'Pour vendre, fournir ou livrer, il faut votre date de naissance, puis votre pièce d’identité.'), h('label', {}, 'Date de naissance', le), h('p', {class: 'aide'}, espace() === 'acheteur' ? 'Elle reste privée.' : 'Seul le contrôleur de MAKCISS la voit. Elle doit être la même que sur votre pièce.'), m,
    h('button', {type: 'submit', class: 'bouton bouton-plein'}, iconePro('ok'), 'Continuer'), h('a', {class: 'bouton bouton-ligne', href: '#catalogue'}, iconePro('oeil'), 'Regarder le marché'))]);
}
async function vueVerification() {
  if (moi.statut === 'a_verifier') { const {data: ok} = await sb.rpc('ma_naissance'); if (ok === false || espace() === 'acheteur') return vueNaissance(); }
  if (moi.statut === 'suspendu') return coque('verification', [h('div', {class: 'titre-vue'}, h('h1', {}, 'Compte suspendu')),
    alerte('Ce compte est suspendu. Écrivez à contact@makcisscapital.com pour en connaître la raison.')]);
  coque('verification', h('p', {class: 'meta'}, 'Chargement…'));
  const {data: vs} = await sb.from('verifications').select('*').eq('profil_id', moi.id).order('cree_le', {ascending: false}).limit(1);
  const derniere = vs && vs[0];
  if (derniere && derniere.statut === 'en_attente') {
    const minuterie = setInterval(async () => {
      if (!document.querySelector('.etat-identite')) return clearInterval(minuterie);
      const {data} = await sb.from('profils').select('statut').eq('id', moi.id).single();
      if (data && data.statut !== moi.statut) { clearInterval(minuterie); moi.statut = data.statut; afficher(); }
    }, 30000);
    return coque('verification', [h('div', {class: 'titre-vue'}, h('h1', {}, 'Vérification en cours')),
      h('div', {class: 'etat-identite carte'}, h('div', {class: 'grand-picto'}, icone('sablier')),
        h('h2', {}, 'Nous contrôlons votre pièce'),
        h('p', {}, NOM_DOC[derniere.type_document] + ' · ' + derniere.pays + ' · envoyé le ' + date(derniere.cree_le)),
        h('p', {class: 'meta'}, 'Dès que c’est validé, votre compte s’ouvre ici automatiquement.'), blocPush(),
        h('button', {class: 'bouton bouton-indigo', onclick: () => demarrer()}, 'Actualiser'))]);
  }
  const msg = h('div');
  if (derniere && derniere.statut === 'refusee') msg.append(alerte('Votre dernière pièce a été refusée : ' + derniere.motif + '. Recommencez avec des photos nettes.'));
  const choixDoc = h('div', {class: 'choix-documents'}, DOCUMENTS.map(([k, l, ic], i) =>
    h('label', {class: 'case-document'}, h('input', {type: 'radio', name: 'type_document', value: k, required: true, checked: i === 0, class: 'sr-only'}), icone(ic), h('span', {}, l))));
  const form = h('form', {class: 'form carte form-identite', onsubmit: async ev => {
    ev.preventDefault();
    const f = new FormData(form), bouton = form.querySelector('button[type=submit]');
    bouton.disabled = true; bouton.textContent = 'Envoi en cours…'; msg.replaceChildren();
    try {
      const pays = String(f.get('pays')).trim();
      if (!listePays().includes(pays)) throw new Error('Choisissez votre pays dans la liste.');
      const t = Date.now(), chemins = {};
      for (const cle of ['recto', 'verso', 'selfie']) {
        const fichier = f.get(cle);
        if (!fichier || !fichier.size) continue;
        const chemin = moi.id + '/' + t + '-' + cle + '.jpg';
        const {error} = await sb.storage.from('identites').upload(chemin, await compresser(fichier), {contentType: 'image/jpeg'});
        if (error) throw error;
        chemins[cle] = chemin;
      }
      if (!chemins.recto || !chemins.selfie) throw new Error('La photo de la pièce et le selfie sont obligatoires.');
      if (f.get('type_document') !== 'passeport' && !chemins.verso) throw new Error('Ajoutez aussi la photo du dos de la pièce.');
      const {error} = await sb.from('verifications').insert({profil_id: moi.id, pays, type_document: f.get('type_document'),
        nom_document: String(f.get('nom_document')).trim(), recto: chemins.recto, verso: chemins.verso || null, selfie: chemins.selfie});
      if (error) throw error;
      vueVerification();
    } catch (e) {
      msg.replaceChildren(alerte(erreurLisible(e)));
      bouton.disabled = false; bouton.textContent = 'Envoyer pour vérification';
    }
  }},
    h('div', {class: 'etape-id'}, h('span', {class: 'num'}, '1'), h('h2', {}, 'Votre pays')),
    h('label', {}, 'Pays qui a délivré la pièce', h('input', {name: 'pays', list: 'liste-pays', required: true, autocomplete: 'off', value: listePays().includes(moi.pays) ? moi.pays : ''})),
    h('datalist', {id: 'liste-pays'}, listePays().map(n => h('option', {value: n}))),
    h('div', {class: 'etape-id'}, h('span', {class: 'num'}, '2'), h('h2', {}, 'Votre pièce')),
    choixDoc,
    h('label', {}, 'Nom complet écrit sur la pièce', h('input', {name: 'nom_document', required: true, minlength: 2, value: moi.nom || ''})),
    h('div', {class: 'etape-id'}, h('span', {class: 'num'}, '3'), h('h2', {}, 'Les photos')),
    h('div', {class: 'photos-identite'},
      champPhoto('recto', 'Devant de la pièce', 'Toute la pièce, bien nette, sans reflet.', 'carte', 'environment', true),
      champPhoto('verso', 'Dos de la pièce', 'Pas besoin pour un passeport.', 'carte', 'environment', false),
      champPhoto('selfie', 'Selfie avec la pièce', 'Votre visage et la pièce à côté.', 'selfie', 'user', true)),
    h('p', {class: 'aide'}, 'Vos photos vont dans un coffre privé : seuls vous et le contrôleur MAKCISS CAPITAL pouvez les voir. Elles ne sont jamais montrées aux autres membres.'),
    msg,
    h('button', {class: 'bouton bouton-plein', type: 'submit'}, 'Envoyer pour vérification'));
  coque('verification', [h('div', {class: 'titre-vue'}, h('h1', {}, 'Vérifiez votre identité')),
    h('div', {class: 'bandeau-identite'}, h('div', {class: 'grand-picto'}, icone('verification')),
      h('p', {}, 'Pour protéger tout le monde, chaque membre montre une pièce officielle avant d’acheter, de vendre, de livrer ou d’écrire.')),
    form]);
}

// ---------- Espace privé du fondateur ----------
// Boutiques partenaires : elles acceptent par écrit que MAKCISS publie leurs produits ; chaque vente = commission MAKCISS.
// Sans preuve d'accord, la base refuse d'activer le partenaire et de publier ses produits.
function blocBoutiquesPartenaires() {
  const zone = h('div', {class: 'pile'}), msg = h('div');
  const STATUTS = {propose: 'Proposé (pas encore d’accord)', accord: 'Accord reçu', actif: 'Actif : produits en ligne', suspendu: 'Suspendu'};
  const form = h('form', {class: 'form carte', onsubmit: async ev => {
    ev.preventDefault(); const f = new FormData(form);
    const {error} = await sb.from('partenaires_vente').insert({nom: f.get('nom'), site: f.get('site'), plateforme: f.get('plateforme'), contact: f.get('contact'), commission_pct: +f.get('commission') || 10});
    if (error) return msg.replaceChildren(alerte(error.message));
    form.reset(); msg.replaceChildren(alerte('Partenaire ajouté. Notez son accord écrit pour pouvoir publier ses produits.', 'ok')); charger();
  }},
    h('h3', {}, '➕ Ajouter une boutique partenaire'),
    h('label', {}, 'Nom de la boutique *', h('input', {name: 'nom', required: true})),
    h('label', {}, 'Site (https://…) *', h('input', {name: 'site', type: 'url', required: true, placeholder: 'https://boutique-exemple.com'})),
    h('label', {}, 'Plateforme', h('select', {name: 'plateforme'}, h('option', {value: 'shopify'}, 'Shopify'), h('option', {value: 'woocommerce'}, 'WooCommerce'), h('option', {value: 'tiktok'}, 'TikTok Shop'), h('option', {value: 'autre'}, 'Autre'))),
    h('label', {}, 'Contact (email ou WhatsApp)', h('input', {name: 'contact'})),
    h('label', {}, 'Commission MAKCISS sur chaque vente (%)', h('input', {name: 'commission', type: 'number', min: 0, max: 60, step: 0.5, value: 10})),
    h('button', {class: 'bouton bouton-plein', type: 'submit'}, 'Ajouter'));
  async function importer(p, sortie) {
    const devise = prompt('Monnaie des prix de cette boutique (EUR, USD, XOF…) :', 'EUR'); if (!devise) return;
    sortie.replaceChildren(alerte('Lecture du catalogue de ' + p.site + '…', 'ok'));
    const {data: {session}} = await sb.auth.getSession();
    try {
      const r = await fetch(MOTEUR_BASE + '/api/partenaire-import?site=' + encodeURIComponent(p.site) + '&devise=' + encodeURIComponent(devise), {method: 'POST', headers: {authorization: 'Bearer ' + session.access_token}});
      const d = await r.json();
      if (!r.ok) return sortie.replaceChildren(alerte(d.erreur || 'Import impossible'));
      const lignes = d.produits.map(x => ({partenaire_id: p.id, ref_externe: x.ref_externe, titre: x.titre, description: x.description, image: x.image, prix: x.prix, devise: x.devise, lien: x.lien, categorie: x.categorie, statut: 'a_valider'}));
      const {error} = await sb.from('produits_partenaires').upsert(lignes, {onConflict: 'partenaire_id,ref_externe', ignoreDuplicates: true});
      if (error) return sortie.replaceChildren(alerte(error.message));
      sortie.replaceChildren(alerte(lignes.length + ' produit(s) lus sur ' + d.plateforme + '. Ils attendent votre validation ci-dessous.', 'ok')); charger();
    } catch (e) { sortie.replaceChildren(alerte('Le moteur ne répond pas : ' + e.message)); }
  }
  async function charger() {
    const [{data: P, error}, {data: PP}, {data: V}, {data: K}] = await Promise.all([
      sb.from('partenaires_vente').select('*').order('cree_le', {ascending: false}),
      sb.from('produits_partenaires').select('id, partenaire_id, titre, prix, devise, image, lien, statut').order('importe_le', {ascending: false}).limit(500),
      sb.from('ventes_partenaires').select('id, partenaire_id, produit_id, reference, montant, devise, commission, commission_estimee, statut, confirmee_le, paye_le, quand').order('quand', {ascending: false}),
      sb.from('clics_partenaires').select('produit_id').gte('quand', new Date(Date.now() - 30 * 864e5).toISOString()).limit(5000)]);
    if (error) return zone.replaceChildren(alerte(error.message));
    if (!P.length) return zone.replaceChildren(vide('Aucune boutique partenaire', 'Ajoutez une boutique qui accepte que vous vendiez ses produits contre une commission.'));
    const clics = {}; (K || []).forEach(k => { clics[k.produit_id] = (clics[k.produit_id] || 0) + 1; });
    zone.replaceChildren(...P.map(p => {
      const sortie = h('div'), prods = (PP || []).filter(x => x.partenaire_id === p.id), ventes = (V || []).filter(v => v.partenaire_id === p.id);
      const nbClics = prods.reduce((t, x) => t + (clics[x.id] || 0), 0);
      // Une commission n'est due qu'une fois confirmée par le partenaire ; chaque monnaie est comptée à part
      const parDevise = {}; ventes.filter(v => v.statut === 'declaree' && v.confirmee_le).forEach(v => { parDevise[v.devise] = (parDevise[v.devise] || 0) + Number(v.commission); });
      const du = Object.entries(parDevise).map(([d, m]) => argent(m, d)).join(' + ');
      const maj = async (champs) => { const {error} = await sb.from('partenaires_vente').update(champs).eq('id', p.id); error ? sortie.replaceChildren(alerte(error.message)) : charger(); };
      const actions = [];
      if (p.statut === 'propose') actions.push(h('button', {class: 'bouton bouton-petit bouton-indigo', onclick: () => {
        const preuve = prompt('Collez ou résumez la preuve de son accord écrit (email, message WhatsApp, contrat) : date, qui, ce qui est accepté (publication + commission ' + p.commission_pct + ' %).');
        if (preuve && preuve.trim().length > 15) maj({statut: 'accord', accord_preuve: preuve.trim()}); else if (preuve !== null) alert('Preuve trop courte : écrivez la date, la personne et ce qu’elle a accepté.');
      }}, '✍️ J’ai son accord écrit'));
      if (['accord', 'actif'].includes(p.statut)) {
        const programme = PROGRAMMES.find(x => x.nom === p.nom || x.inscrire === p.site);
        actions.push(programme ? h('button', {class: 'bouton bouton-petit bouton-plein', type: 'button', onclick: () => { if (location.hash === '#prive/revenus') location.hash = '#prive'; location.hash = '#prive/revenus'; }}, iconePro('colis'), programme.code === 'cj-dropshipping' ? 'Choisir des produits CJ' : 'Ajouter un produit')
          : h('button', {class: 'bouton bouton-petit', style: 'background:#EEF0F7;color:var(--indigo)', onclick: () => importer(p, sortie)}, '⬇️ Importer son catalogue'));
      }
      if (p.statut === 'accord') actions.push(h('button', {class: 'bouton bouton-petit bouton-plein', onclick: () => maj({statut: 'actif'})}, '✅ Activer (produits visibles)'));
      if (p.statut === 'actif') actions.push(h('button', {class: 'bouton bouton-petit bouton-danger', onclick: () => confirm('Suspendre ce partenaire ? Tous ses produits disparaissent du catalogue.') && maj({statut: 'suspendu'})}, 'Suspendre'));
      if (p.statut === 'suspendu') actions.push(h('button', {class: 'bouton bouton-petit', onclick: () => maj({statut: 'actif'})}, 'Réactiver'));
      if (['accord', 'actif'].includes(p.statut)) actions.push(h('button', {class: 'bouton bouton-petit', type: 'button', onclick: () => sortie.replaceChildren(formVentePartenaire(p, prods, charger))}, '💶 Déclarer une vente'));
      const aValider = prods.filter(x => x.statut === 'a_valider'), enLigne = prods.filter(x => x.statut === 'publie');
      const publier = async (ids, statut) => { const {error} = await sb.from('produits_partenaires').update({statut}).in('id', ids); error ? sortie.replaceChildren(alerte(error.message)) : charger(); };
      return h('article', {class: 'carte'},
        h('div', {class: 'ligne'}, h('div', {}, h('h3', {}, '🤝 ' + p.nom), h('p', {class: 'meta'}, p.site + ' · ' + p.plateforme + ' · commission ' + p.commission_pct + ' % · code ' + p.code_suivi)),
          h('span', {class: 'etat ' + (p.statut === 'actif' ? 'etat-service' : p.statut === 'suspendu' ? 'etat-reserve' : 'etat-construction')}, STATUTS[p.statut])),
        h('p', {class: 'meta'}, enLigne.length + ' produit(s) en ligne · ' + aValider.length + ' à valider · ' + nbClics + ' clic(s) en 30 j · ' + ventes.length + ' vente(s) déclarée(s)' + (du ? ' · commission due : ' + du : '')),
        p.accord_preuve ? h('details', {}, h('summary', {}, 'Preuve de l’accord'), h('p', {class: 'meta', style: 'white-space:pre-line'}, p.accord_preuve)) : h('p', {class: 'aide'}, 'Pas encore d’accord écrit : rien ne peut être publié.'),
        aValider.length ? h('div', {class: 'pile'}, h('div', {class: 'ligne'}, h('strong', {}, aValider.length + ' produit(s) à valider'),
            p.statut === 'actif' ? h('button', {class: 'bouton bouton-petit bouton-plein', onclick: () => publier(aValider.map(x => x.id), 'publie')}, 'Tout publier') : h('span', {class: 'meta'}, 'Activez le partenaire pour publier')),
          h('div', {class: 'grille-mini'}, aValider.slice(0, 24).map(x => h('div', {class: 'mini-produit'}, x.image ? h('img', {src: x.image, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer'}) : null,
            h('span', {}, x.titre), h('span', {class: 'meta'}, x.prix != null ? argent(x.prix, x.devise || 'EUR') : ''),
            h('div', {class: 'actions'}, p.statut === 'actif' ? h('button', {class: 'bouton bouton-petit', onclick: () => publier([x.id], 'publie')}, 'Publier') : null, h('button', {class: 'bouton bouton-petit bouton-danger', onclick: () => publier([x.id], 'retire')}, 'Écarter')))))) : null,
        enLigne.length ? h('details', {}, h('summary', {}, enLigne.length + ' produit(s) en ligne'), h('ul', {}, enLigne.map(x => h('li', {}, x.titre + ' · ' + (clics[x.id] || 0) + ' clic(s) ', h('button', {class: 'bouton bouton-petit bouton-danger', onclick: () => publier([x.id], 'retire')}, 'Retirer'))))) : null,
        ventes.length ? h('details', {}, h('summary', {}, ventes.length + ' vente(s)'), h('div', {class: 'pile'}, ventes.map(v => ligneVentePartenaire(v, prods, charger)))) : null,
        sortie, h('div', {class: 'actions'}, actions));
    }));
  }
  charger();
  return h('div', {class: 'pile'}, alerte('Vendez sans stock : une boutique accepte par écrit que vous publiiez ses produits. Le client commande chez elle grâce à votre lien (code de suivi) et elle vous verse votre commission. Sans accord écrit, rien n’est publié.', 'info'), form, msg, zone);
}
// Déclarer une vente partenaire : la base estime la commission, le partenaire la confirme, puis elle est encaissée
const nombreSaisi = t => parseFloat(String(t || '').replace(/\s/g, '').replace(',', '.'));
function formVentePartenaire(p, prods, fini) {
  const msg = h('div');
  return h('form', {class: 'form pile', onsubmit: async e => {
    e.preventDefault(); const f = new FormData(e.target), montant = nombreSaisi(f.get('montant')), bouton = e.target.querySelector('[type=submit]');
    if (!(montant > 0)) return msg.replaceChildren(alerte('Écrivez le montant de la vente.'));
    bouton.disabled = true;
    const {error} = await sb.from('ventes_partenaires').insert({partenaire_id: p.id, produit_id: f.get('produit') || null, montant, devise: f.get('devise'), reference: f.get('reference').trim()});
    bouton.disabled = false;
    if (error) return msg.replaceChildren(alerte(error.code === '23505' ? 'Cette commande est déjà enregistrée pour ce partenaire.' : erreurLisible(error)));
    toast('Vente enregistrée'); fini();
  }},
    h('label', {}, 'Produit vendu', h('select', {name: 'produit'}, h('option', {value: ''}, 'Autre produit'), prods.map(x => h('option', {value: x.id}, x.titre)))),
    h('label', {}, 'Montant de la vente', h('input', {name: 'montant', inputmode: 'decimal', required: true})),
    h('label', {}, 'Monnaie', h('select', {name: 'devise'}, DEVISES.map(d => h('option', {value: d}, d)))),
    h('label', {}, 'Référence de la commande', h('input', {name: 'reference', required: true, maxlength: 100})),
    msg, h('button', {type: 'submit', class: 'bouton bouton-plein'}, 'Enregistrer la vente'));
}
function ligneVentePartenaire(v, prods, fini) {
  const msg = h('div'), produit = prods.find(x => x.id === v.produit_id);
  const agir = async (bouton, nom, params, ok) => { bouton.disabled = true; const {error} = await sb.rpc(nom, params); bouton.disabled = false; if (error) return msg.replaceChildren(alerte(erreurLisible(error))); toast(ok); fini(); };
  const etat = v.paye_le ? 'Encaissée' : v.statut === 'contestee' ? 'Contestée' : v.confirmee_le ? 'Confirmée, à encaisser' : 'À confirmer';
  const commission = v.confirmee_le ? 'commission ' + argent(v.commission, v.devise) : v.commission_estimee != null ? 'commission estimée ' + argent(v.commission_estimee, v.devise) : 'commission inconnue';
  const champ = h('input', {inputmode: 'decimal', 'aria-label': 'Commission confirmée par le partenaire', value: v.commission_estimee != null ? String(v.commission_estimee) : '', placeholder: 'Commission'});
  return h('div', {class: 'pile'}, h('strong', {}, (produit ? produit.titre : 'Autre produit') + ' · ' + argent(v.montant, v.devise)),
    h('p', {class: 'meta'}, 'Commande ' + v.reference + ' · ' + commission + ' · ' + etat),
    v.statut !== 'declaree' ? null : v.confirmee_le
      ? h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: e => { if (confirm('Cet argent est bien arrivé sur votre compte ?')) agir(e.currentTarget, 'encaisser_vente_partenaire', {p_vente: v.id}, 'Commission encaissée'); }}, 'Argent reçu'))
      : h('div', {class: 'actions'}, champ, h('button', {type: 'button', class: 'bouton bouton-petit', onclick: e => { const c = nombreSaisi(champ.value); if (!(c > 0)) return msg.replaceChildren(alerte('Écrivez la commission annoncée par le partenaire.')); agir(e.currentTarget, 'confirmer_vente_partenaire', {p_vente: v.id, p_commission: c}, 'Commission confirmée'); }}, 'Confirmer la commission')),
    msg);
}
// Porte des revenus : les pistes réelles, de la plus proche de l'argent à la plus lointaine, et ce que les agents ont retenu
const VERDICT_REVENU = {developper: ['etat-service', 'Développer'], continuer: ['etat-service', 'Continuer'], tester: ['etat-construction', 'À tester'], changer: ['etat-reserve', 'Changer']};
function blocPorteRevenus() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…'));
  (async () => {
    const {data, error} = await sb.rpc('porte_des_revenus', {p_max: 30});
    if (error) return z.replaceChildren(alerte(erreurLisible(error)));
    const jour = d => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', {day: 'numeric', month: 'long'});
    const ligne = x => h('article', {class: 'carte pile'}, h('h3', {}, x.titre), h('p', {class: 'meta'}, [x.constat, x.commission_eur != null ? 'Commission annoncée : ' + argent(x.commission_eur, 'EUR') + ' par vente' : null, x.echeance ? 'Avant le ' + jour(x.echeance) : null].filter(Boolean).join(' · ')),
      h('div', {class: 'actions'}, h('a', {class: 'bouton bouton-petit' + (x.rang >= 80 ? ' bouton-plein' : ''), href: x.lien}, x.geste)));
    const proches = data.pistes.filter(x => x.rang >= 80), autres = data.pistes.filter(x => x.rang < 80);
    z.replaceChildren(
      proches.length ? h('h3', {class: 'titre-groupe'}, 'À faire en premier (' + proches.length + ')') : vide('Rien d’urgent', 'Les agents continuent de chercher.'), ...proches.map(ligne),
      autres.length ? h('details', {}, h('summary', {}, autres.length + ' autre(s) piste(s)'), h('div', {class: 'pile'}, autres.map(ligne))) : '',
      data.memoire.length ? h('details', {}, h('summary', {}, 'Ce que les agents ont retenu'), h('ul', {class: 'pile'}, data.memoire.map(m => h('li', {}, h('strong', {}, m.libelle), ' : ' + m.essais + ' essai(s), ' + (m.interets + m.reponses) + ' signe(s) d’intérêt' + (Number(m.gain_eur) > 0 ? ', ' + argent(m.gain_eur, 'EUR') + ' encaissés' : '') + ' ', h('span', {class: 'etat ' + VERDICT_REVENU[m.verdict][0]}, VERDICT_REVENU[m.verdict][1]))))) : '');
  })();
  return z;
}
// Supprimer son compte sans écrire d'email : demande enregistrée, date annoncée, annulation possible
function blocSuppression() {
  const z = h('div', {class: 'pile'}), msg = h('div');
  const date = d => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric'});
  const agir = async (bouton, nom) => { bouton.disabled = true; const {error} = await sb.rpc(nom); bouton.disabled = false; if (error) return msg.replaceChildren(alerte(erreurLisible(error))); charger(); };
  async function charger() {
    const {data, error} = await sb.from('demandes_suppression').select('prevue_le').eq('profil_id', moi.id).maybeSingle();
    if (error) return z.replaceChildren(alerte(erreurLisible(error)));
    msg.replaceChildren();
    z.replaceChildren(...(data
      ? [alerte('Suppression demandée. Votre compte et vos données seront effacés au plus tard le ' + date(data.prevue_le) + '.', 'info'), msg, h('button', {type: 'button', class: 'bouton', onclick: e => agir(e.currentTarget, 'annuler_suppression_compte')}, 'Garder mon compte')]
      : [h('p', {}, 'Sous 30 jours, votre compte sera fermé et rendu anonyme. Vos coordonnées, vos produits, les photos de votre pièce d’identité et les fichiers envoyés dans vos messages seront effacés. Les factures, les preuves de paiement et de livraison, le texte des messages et l’historique des commandes et de la vérification (sans les photos) restent dans notre registre protégé contre la fraude. Vous pouvez annuler avant.'), msg,
        h('button', {type: 'button', class: 'bouton bouton-danger', onclick: e => { if (confirm('Demander la suppression de votre compte ?')) agir(e.currentTarget, 'demander_suppression_compte'); }}, 'Supprimer mon compte')]));
  }
  charger(); return z;
}
// Comptes à effacer : le fondateur confirme, les fichiers partent d'abord, puis la base vide le compte d'un seul coup
function blocEffacements() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), msg = h('div');
  const date = d => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric'});
  async function effacer(c, bouton) {
    if (!confirm('Effacer les données de ' + c.nom + ' et fermer son compte ?\nLes factures, les preuves de paiement et le texte des messages restent. C’est impossible à annuler.')) return;
    bouton.disabled = true; msg.replaceChildren(alerte('Effacement en cours…', 'info'));
    try {
      for (const seau of new Set(c.fichiers.map(f => f.seau))) {
        const chemins = c.fichiers.filter(f => f.seau === seau).map(f => f.chemin);
        for (let i = 0; i < chemins.length; i += 100) { const {error} = await sb.storage.from(seau).remove(chemins.slice(i, i + 100)); if (error) throw error; }
      }
      const {error} = await sb.rpc('effacer_compte', {p_profil: c.id}); if (error) throw error;
      await charger(); msg.replaceChildren(alerte('Compte fermé et rendu anonyme. Le membre ne peut plus se connecter.', 'info'));
    } catch (e) { await charger(); msg.replaceChildren(alerte('Le compte n’est pas encore effacé : ' + erreurLisible(e) + ' Vous pouvez recommencer.')); }
  }
  async function charger() {
    const {data, error} = await sb.rpc('suppressions_fondateur');
    if (error) return z.replaceChildren(alerte(erreurLisible(error)));
    z.replaceChildren(msg, ...(data.length ? data.map(c => h('article', {class: 'carte pile'}, h('h3', {}, c.nom || 'Sans nom'),
      h('p', {class: 'meta'}, [c.email, 'À effacer avant le ' + date(c.prevue_le), c.fichiers.length + ' fichier(s) à retirer', c.preuves_gardees ? c.preuves_gardees + ' preuve(s) de paiement ou de livraison gardée(s)' : null].filter(Boolean).join(' · ')),
      c.obstacles.length ? alerte('À terminer d’abord : ' + c.obstacles.join(', ') + '.')
        : h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit bouton-danger', onclick: e => effacer(c, e.currentTarget)}, 'Effacer ce compte')))) : [vide('Aucun compte à effacer', 'Les demandes des membres arrivent ici.')]));
  }
  charger(); return z;
}
// Prospection : l'agent trouve des commerces de tous genres et des sociétés de livraison (fiches publiques),
// les analyse et prépare un message. Rien ne part sans votre validation, email par email.
const AVIS_REPONSE = {oui: ['ok', 'Intéressée'], plus_tard: ['sablier', 'À rappeler'], non: ['croix', 'Pas intéressée']};
function formReponse(p, enregistrer) {
  const note = h('textarea', {rows: 3, maxlength: 1000, 'aria-label': 'Sa réponse', placeholder: 'Ce qu’elle a dit (facultatif)'}, p.reponse_note || '');
  return h('div', {class: 'reponse-prospect'}, h('strong', {}, 'Qu’a-t-elle répondu ?'), note,
    h('div', {class: 'revue-actions'}, Object.entries(AVIS_REPONSE).map(([k, [ico, nom]]) => h('button', {type: 'button', class: 'bouton' + (k === 'oui' ? ' bouton-plein' : ''),
      onclick: () => enregistrer({statut: 'repondu', reponse_avis: k, reponse_note: note.value.trim() || null}, 'Réponse notée : ' + nom.toLowerCase())}, iconePro(ico), nom))));
}
// La preuve d'un contact à la main : le moyen, la personne, le résultat. Sans elle, la base refuse « contactée »
const MOYENS_CONTACT = {appel: 'Appel', whatsapp: 'WhatsApp', email: 'Email', formulaire: 'Formulaire du site', visite: 'Visite'}, RESULTATS_CONTACT = {envoye: 'Message envoyé', parle: 'J’ai parlé avec une personne', message_laisse: 'Message laissé', pas_de_reponse: 'Pas de réponse, à rappeler'};
function formPreuve(p, apres) {
  const qui = {appel: p.telephone, whatsapp: p.telephone, email: p.email, formulaire: p.site, visite: p.ville}, dire = h('div', {'aria-live': 'polite'}), choix = (o, vide) => h('select', {required: true}, h('option', {value: ''}, vide), Object.keys(o).map(k => h('option', {value: k}, o[k])));
  const moyen = choix(MOYENS_CONTACT, 'Choisir'), resultat = choix(RESULTATS_CONTACT, 'Choisir'), a = h('input', {required: true, minlength: 3, maxlength: 200, autocomplete: 'off'}), note = h('input', {maxlength: 500, placeholder: 'Facultatif'});
  moyen.addEventListener('change', () => { a.value = qui[moyen.value] || ''; });
  const f = h('form', {class: 'form reponse-prospect', onsubmit: async e => { e.preventDefault(); const b = f.querySelector('button'); b.disabled = true; const {data, error} = await sb.rpc('prospect_contacter', {p_id: p.id, p_moyen: moyen.value, p_destinataire: a.value, p_resultat: resultat.value, p_note: note.value || null}); if (error) { b.disabled = false; return dire.replaceChildren(alerte(erreurLisible(error))); } toast(data === 'ok' ? 'Contact noté' : 'Noté : à rappeler'); apres(); }},
    h('strong', {}, 'Comment l’avez-vous contactée ?'), h('label', {}, 'Moyen', moyen), h('label', {}, 'Numéro, adresse ou personne', a), h('label', {}, 'Résultat', resultat), h('label', {}, 'Note', note), dire, h('button', {class: 'bouton bouton-plein', type: 'submit'}, iconePro('ok'), 'Enregistrer le contact'));
  return f;
}
async function voirPreuves(p, z) { const {data, error} = await sb.rpc('prospect_historique', {p_id: p.id}); if (error) return z.replaceChildren(alerte(erreurLisible(error))); const l = data || [];
  z.replaceChildren(l.length ? h('div', {class: 'reponse-prospect'}, h('strong', {}, 'Historique'), l.map(x => h('p', {class: 'meta'}, x.moyen === 'correction' ? [date(x.le), ' · Remise à contacter : ', x.note] : [date(x.le), ' · ', MOYENS_CONTACT[x.moyen], ' · ', x.destinataire, ' · ', RESULTATS_CONTACT[x.resultat], x.note ? ' · ' + x.note : '', x.identifiant ? ' · confirmation ' + x.identifiant : '']))) : alerte('Aucune preuve enregistrée pour ce contact.')); }
// Matériel confié : des propriétaires vendent, l'agent « Chercheur d'acheteurs » trouve les achats ouverts qui correspondent
function blocMateriel() {
  const zone = h('div', {class: 'pile'}), lienPage = 'https://makcisscapital.com/materiel.html';
  const ETATS = {nouveau: 'À vérifier', actif: 'En recherche', refuse: 'Refusé', conclu: 'Conclu'};
  async function charger() {
    zone.replaceChildren(h('p', {class: 'meta'}, 'Chargement…'));
    const {data: brut, error} = await sb.rpc('materiel_fondateur');
    if (error) return zone.replaceChildren(alerte(erreurLisible(error)));
    const data = Array.isArray(brut) ? brut.map(m => ({...m, acheteurs: m.acheteurs || []})) : [];
    if (!data.length) return zone.replaceChildren(vide('Aucun matériel confié pour l’instant', 'Partagez le lien : chaque propriétaire peut déposer son matériel sans compte.'));
    zone.replaceChildren(...data.map(carte));
  }
  function carte(m) {
    const msg = h('div'), tel = (m.telephone || '').replace(/\D/g, '');
    const texte = 'Bonjour ' + (m.nom || '') + ', c’est MAKCISS CAPITAL. Vous nous avez confié : ' + m.produit + '. ' + (m.acheteurs.length ? 'Nous avons trouvé des achats ouverts qui peuvent correspondre. ' : 'Nous cherchons des acheteurs. ') + 'Avant la mise en relation, nous signons un accord écrit avec la commission de ' + m.commission_pct + ' %. Êtes-vous toujours intéressé ?';
    const decider = async (statut, motif) => { const {error} = await sb.rpc('decider_materiel', {p_id: m.id, p_statut: statut, p_motif: motif || null}); if (error) return msg.replaceChildren(alerte(erreurLisible(error))); toast('Enregistré'); charger(); };
    return h('article', {class: 'carte pile'},
      h('div', {class: 'ligne'}, h('h3', {}, m.produit), h('span', {class: 'etat'}, ETATS[m.statut])),
      h('p', {class: 'meta'}, [m.etat === 'neuf' ? 'Neuf' : 'Occasion', m.quantite, m.prix ? argent(m.prix, m.devise) : null, m.pays, 'commission ' + m.commission_pct + ' %', m.envoi_direct ? 'envoie au client' : null].filter(Boolean).join(' · ')),
      m.details ? h('p', {}, m.details) : null, h('p', {class: 'meta'}, [m.nom, m.email, m.telephone].filter(Boolean).join(' · ')),
      h('details', {}, h('summary', {}, iconePro('loupe'), ' ' + m.acheteurs.length + ' achat(s) ouvert(s)'), h('div', {class: 'pile'}, m.acheteurs.map(a => h('div', {}, h('a', {href: /^https?:/.test(a.lien) ? a.lien : '#', target: '_blank', rel: 'noopener'}, a.titre), h('p', {class: 'meta'}, [a.acheteur, a.pays, a.date_limite ? 'avant le ' + date(a.date_limite) : null].filter(Boolean).join(' · ')))))),
      msg, h('div', {class: 'actions'},
        m.statut === 'nouveau' ? h('button', {class: 'bouton bouton-petit bouton-plein', type: 'button', onclick: () => decider('actif')}, iconePro('ok'), 'Accepter') : null,
        tel ? h('a', {class: 'bouton bouton-petit', href: 'https://wa.me/' + tel + '?text=' + encodeURIComponent(texte), target: '_blank', rel: 'noopener'}, iconePro('bulle'), 'WhatsApp') : null,
        m.email ? h('a', {class: 'bouton bouton-petit', href: 'mailto:' + encodeURIComponent(m.email) + '?subject=' + encodeURIComponent('Votre matériel : ' + m.produit) + '&body=' + encodeURIComponent(texte)}, iconePro('courrier'), 'Email') : null,
        m.statut === 'actif' ? h('button', {class: 'bouton bouton-petit', type: 'button', onclick: () => { if (confirm('La vente est-elle vraiment conclue ?')) decider('conclu'); }}, iconePro('accord'), 'Vente conclue') : null,
        ['nouveau', 'actif'].includes(m.statut) ? h('button', {class: 'bouton bouton-petit bouton-danger', type: 'button', onclick: () => { const x = prompt('Raison du refus (le propriétaire la verra) :'); if (x) decider('refuse', x); }}, iconePro('croix'), 'Refuser') : null));
  }
  charger();
  return h('div', {class: 'pile'}, h('div', {class: 'carte pile'}, h('strong', {}, 'Lien à partager aux propriétaires'), h('p', {class: 'meta'}, 'makcisscapital.com/materiel.html'),
    h('div', {class: 'actions'}, h('button', {class: 'bouton bouton-petit bouton-plein', type: 'button', onclick: async () => {
      const d = {title: 'MAKCISS CAPITAL', text: 'Vous avez du matériel à vendre ? Voyez combien d’acheteurs le cherchent :', url: lienPage};
      try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(d.text + ' ' + d.url); toast('Lien copié'); } } catch (e) {}
    }}, iconePro('partage'), 'Partager'), h('a', {class: 'bouton bouton-petit', href: lienPage, target: '_blank', rel: 'noopener'}, iconePro('oeil'), 'Voir la page'))), zone);
}
function blocProspection() {
  const zone = h('div', {class: 'pile'}), filtre = h('select', {class: 'choix-filtre', 'aria-label': 'Filtrer les prospects'},
    h('option', {value: 'brouillon'}, 'À examiner'), h('option', {value: 'valide'}, 'Validés (envoi en cours)'), h('option', {value: 'envoye'}, 'Envoyés'),
    h('option', {value: 'repondu'}, 'Ont répondu'), h('option', {value: 'ecarte'}, 'Écartés'), h('option', {value: 'opposition'}, 'Ne veulent plus être contactés'));
  const typeF = h('select', {class: 'choix-filtre', 'aria-label': 'Type'}, h('option', {value: ''}, 'Commerces et livraison'), h('option', {value: 'commerce'}, 'Commerces'), h('option', {value: 'livraison'}, 'Livraison'));
  async function charger() {
    zone.replaceChildren(h('p', {class: 'meta'}, 'Chargement…'));
    let req = sb.from('prospects_partenaires').select('*').eq('statut', filtre.value).order('trouve_le', {ascending: false}).limit(200);
    if (typeF.value) req = req.eq('type', typeF.value);
    const {data, error} = await req;
    if (error) return zone.replaceChildren(alerte(error.message));
    if (!data.length) return zone.replaceChildren(vide('Rien ici', 'L’agent Prospecteur cherche de nouveaux commerces et livreurs toutes les 6 heures, ville après ville.'));
    data.sort((a, b) => (b.diagnostic?.score || 0) - (a.diagnostic?.score || 0));
    // Un seul « oui » : tous les emails prêts sont validés (rythme fixé par quota_envoi)
    const prets = filtre.value === 'brouillon' ? data.filter(p => p.canal === 'email') : [];
    const tout = prets.length ? h('div', {class: 'carte valider-tout'}, h('div', {}, h('strong', {}, '✉️ ' + prets.length + ' email(s) prêts à partir'),
        h('p', {class: 'meta'}, 'Lisez-en quelques-uns, puis validez tout d’un coup. Ils partent peu à peu, selon la limite du jour, chacun avec son lien de désinscription.')),
      h('button', {class: 'bouton bouton-plein', type: 'button', onclick: async ev => {
        if (!confirm('Valider les ' + prets.length + ' email(s) ? Ils partiront peu à peu, selon la limite du jour.')) return;
        ev.target.disabled = true;
        const {error} = await sb.from('prospects_partenaires').update({statut: 'valide'}).in('id', prets.map(p => p.id)).eq('statut', 'brouillon');
        if (error) { ev.target.disabled = false; return toast(erreurLisible(error)); }
        toast('✅ ' + prets.length + ' email(s) validés'); charger();
      }}, '✅ Tout valider (' + prets.length + ')')) : null;
    const aLaMain = filtre.value === 'brouillon' ? data.filter(p => p.canal !== 'email') : [];
    const revue = aLaMain.length > 1 ? h('button', {type: 'button', class: 'bouton bouton-plein revue-lancer', onclick: () => revueManuelle(aLaMain)}, iconePro('fleche'), 'Revue rapide : ' + aLaMain.length + ' entreprise(s) à contacter à la main') : null;
    zone.replaceChildren(...[tout, revue].filter(Boolean), h('p', {class: 'meta'}, data.length + ' prospect(s)'), ...data.map(carteProspect));
  }
  // Revue rapide des contacts à la main : une entreprise à la fois ; c'est vous qui appelez ou écrivez, l'application note le résultat
  function revueManuelle(file) {
    let i = 0;
    const boite = h('div', {class: 'revue-fond', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Revue rapide des contacts'});
    const clavier = e => { if (e.key === 'Escape') fermer(); };
    const fermer = () => { boite.remove(); document.removeEventListener('keydown', clavier); charger(); };
    document.addEventListener('keydown', clavier);
    const suivant = () => { i++; montrer(); };
    function montrer() {
      if (i >= file.length) return boite.replaceChildren(h('div', {class: 'revue-carte'}, h('h2', {}, 'Revue terminée'), h('p', {class: 'meta'}, 'Toutes les entreprises ont été vues.'), h('button', {class: 'bouton bouton-plein', type: 'button', onclick: fermer}, 'Fermer')));
      const p = file[i], d = p.diagnostic || {}, msg = h('div');
      const texte = h('textarea', {rows: 7, 'aria-label': 'Message'}, p.brouillon_texte || '');
      const noter = async (champs, ok) => {
        const {error} = await sb.from('prospects_partenaires').update(champs).eq('id', p.id);
        if (error) return msg.replaceChildren(alerte(erreurLisible(error)));
        toast(ok); suivant();
      };
      const tel = p.telephone ? p.telephone.replace(/[^+\d]/g, '') : '';
      boite.replaceChildren(h('div', {class: 'revue-carte'},
        h('div', {class: 'revue-tete'}, h('span', {class: 'meta'}, (i + 1) + ' sur ' + file.length), h('button', {type: 'button', class: 'assist-ico', 'aria-label': 'Fermer', onclick: fermer}, iconePro('croix'))),
        h('div', {class: 'revue-barre'}, h('span', {style: 'width:' + Math.round(i / file.length * 100) + '%'})),
        h('h2', {}, p.nom),
        h('p', {class: 'meta'}, [p.secteur, [p.ville, p.pays].filter(Boolean).join(', '), d.score != null ? d.score + '/100' : null].filter(Boolean).join(' · ')),
        h('ul', {class: 'revue-analyse'}, (d.pour || []).map(t => h('li', {class: 'pour'}, '+ ' + t)), (d.contre || []).map(t => h('li', {class: 'contre'}, '− ' + t))),
        texte, msg,
        h('div', {class: 'revue-actions'},
          p.site ? h('a', {class: 'bouton', href: /^https?:/.test(p.site) ? p.site : 'https://' + p.site, target: '_blank', rel: 'noopener'}, iconePro('globe'), 'Site') : null,
          tel ? h('a', {class: 'bouton', href: 'tel:' + tel}, iconePro('appel'), 'Appeler') : null,
          tel ? h('a', {class: 'bouton', href: '#', target: '_blank', rel: 'noopener', onclick: e => { e.currentTarget.href = 'https://wa.me/' + tel.replace(/\D/g, '') + '?text=' + encodeURIComponent(texte.value); }}, iconePro('bulle'), 'WhatsApp') : null,
          h('button', {class: 'bouton', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(texte.value); msg.replaceChildren(alerte('Message copié.', 'ok')); } catch (e) {} }}, iconePro('liste'), 'Copier')),
        h('div', {class: 'revue-actions'},
          h('button', {class: 'bouton bouton-plein', type: 'button', onclick: () => msg.replaceChildren(formPreuve(p, suivant))}, iconePro('ok'), 'Je l’ai contactée'),
          h('button', {class: 'bouton', type: 'button', onclick: () => msg.replaceChildren(formReponse(p, noter))}, iconePro('main'), 'A répondu'),
          h('button', {class: 'bouton', type: 'button', onclick: suivant}, iconePro('sablier'), 'Plus tard'),
          h('button', {class: 'bouton bouton-danger', type: 'button', onclick: () => noter({statut: 'ecarte'}, 'Écartée')}, iconePro('croix'), 'Écarter'))));
    }
    document.body.append(boite); montrer();
  }
  function carteProspect(p) {
    const msg = h('div'), d = p.diagnostic || {};
    const objet = h('input', {value: p.brouillon_objet || '', 'aria-label': 'Objet'}), texte = h('textarea', {rows: 10, 'aria-label': 'Message'}, p.brouillon_texte || '');
    const modifiable = p.statut === 'brouillon';
    if (!modifiable) { objet.readOnly = true; texte.readOnly = true; }
    const maj = async (champs, ok) => {
      const {error} = await sb.from('prospects_partenaires').update(champs).eq('id', p.id);
      if (error) return msg.replaceChildren(alerte(error.message));
      msg.replaceChildren(alerte(ok, 'ok')); setTimeout(charger, 900);
    };
    const actions = [];
    const lire = boutonLire(() => objet.value + '. ' + texte.value); if (lire) actions.push(lire);
    if (modifiable && p.canal === 'email') actions.push(h('button', {class: 'bouton bouton-petit bouton-plein', onclick: () => {
      if (!confirm('Envoyer cet email à ' + p.email + ' ?\nIl partira selon la limite du jour, avec un lien de désinscription.')) return;
      maj({brouillon_objet: objet.value, brouillon_texte: texte.value, statut: 'valide'}, 'Validé : il partira selon la limite du jour.');
    }}, '✅ Valider l’envoi'));
    if (modifiable) actions.push(h('button', {class: 'bouton bouton-petit', onclick: () => maj({brouillon_objet: objet.value, brouillon_texte: texte.value}, 'Texte enregistré.')}, '💾 Enregistrer le texte'));
    actions.push(h('button', {class: 'bouton bouton-petit', onclick: async () => { try { await navigator.clipboard.writeText(objet.value + '\n\n' + texte.value); msg.replaceChildren(alerte('Message copié.', 'ok')); } catch (e) { msg.replaceChildren(alerte('Copie impossible : sélectionnez le texte.')); } }}, '📋 Copier'));
    if (p.site) actions.push(h('a', {class: 'bouton bouton-petit', href: p.site, target: '_blank', rel: 'noopener'}, '🌐 Site'));
    if (p.telephone) actions.push(h('a', {class: 'bouton bouton-petit', href: 'tel:' + p.telephone.replace(/[^+\d]/g, '')}, '📞 Appeler'),
      h('a', {class: 'bouton bouton-petit', href: 'https://wa.me/' + p.telephone.replace(/[^\d]/g, ''), target: '_blank', rel: 'noopener'}, '💬 WhatsApp'));
    if (['brouillon', 'envoye'].includes(p.statut)) actions.push(h('button', {class: 'bouton bouton-petit', style: 'background:#E3F1EA;color:var(--baobab)', onclick: () => msg.replaceChildren(formReponse(p, maj))}, '🙋 Il a répondu'));
    if (p.statut === 'brouillon' && p.canal !== 'email') actions.push(h('button', {class: 'bouton bouton-petit', onclick: () => msg.replaceChildren(formPreuve(p, charger))}, iconePro('ok'), 'Je l’ai contactée'));
    actions.push(h('button', {class: 'bouton bouton-petit', onclick: () => voirPreuves(p, msg)}, iconePro('liste'), 'Historique'));
    if (p.statut === 'repondu') actions.push(h('button', {class: 'bouton bouton-petit', onclick: () => {
      if (confirm('Annuler ? Cette entreprise n’a pas répondu : elle revient dans la liste.')) maj({statut: p.envoye_le ? 'envoye' : 'brouillon'}, 'Annulé.');
    }}, iconePro('croix'), 'Elle n’a pas répondu'));
    if (p.statut === 'brouillon') actions.push(h('button', {class: 'bouton bouton-petit bouton-danger', onclick: () => maj({statut: 'ecarte'}, 'Écarté.')}, 'Écarter'));
    const couleur = d.score >= 60 ? 'etat-service' : d.score >= 40 ? 'etat-construction' : 'etat-reserve';
    return h('article', {class: 'carte'},
      h('div', {class: 'ligne'}, h('div', {}, h('h3', {}, (p.type === 'livraison' ? '🚚 ' : '🏪 ') + p.nom), h('p', {class: 'meta'}, [p.secteur, [p.ville, p.pays].filter(Boolean).join(', '), p.plateforme ? 'site ' + p.plateforme : null].filter(Boolean).join(' · '))),
        h('span', {class: 'etat ' + couleur}, (d.score ?? '?') + '/100 · ' + (d.verdict || ''))),
      h('ul', {class: 'liste-diagnostic'}, (d.pour || []).map(x => h('li', {class: 'pour'}, '✓ ' + x)), (d.contre || []).map(x => h('li', {class: 'contre'}, '⚠️ ' + x))),
      h('p', {class: 'meta'}, [p.email ? '✉️ ' + p.email : null, p.telephone ? '📞 ' + p.telephone : null, p.canal === 'email' ? 'Envoi par email possible après validation' : 'Contact à la main seulement'].filter(Boolean).join(' · ')),
      h('div', {class: 'form'}, h('label', {}, 'Objet', objet), h('label', {}, 'Message', texte)),
      p.envoye_le ? h('p', {class: 'meta'}, 'Envoyé le ' + date(p.envoye_le)) : null,
      p.statut === 'repondu' && p.reponse_avis ? h('p', {}, h('strong', {}, AVIS_REPONSE[p.reponse_avis][1]), p.reponse_note ? ' : ' + p.reponse_note : '') : null,
      p.statut === 'repondu' && p.reponse_avis === 'oui' ? h('p', {class: 'meta'}, p.type === 'livraison' ? 'Prochaine étape : invitez-la à créer un compte « Je livre ».' : 'Prochaine étape : ajoutez-la dans « Boutiques partenaires » avec son accord écrit.') : null,
      msg, p.statut === 'repondu' && p.reponse_avis !== 'oui' && p.reponse_avis !== 'non' ? formReponse(p, maj) : null, h('div', {class: 'actions'}, actions));
  }
  filtre.addEventListener('change', charger); typeF.addEventListener('change', charger);
  charger();
  return h('div', {class: 'pile'}, h('details', {class: 'explication'}, h('summary', {}, 'Comment ça marche ?'), h('p', {}, 'L’agent Prospecteur cherche, toutes les 6 heures, des commerces de tous genres (mode, électronique, alimentation, matériaux, artisanat, gros…) et des sociétés de livraison qui publient elles-mêmes leurs coordonnées professionnelles. Il visite leur site, note l’intérêt et les risques, et prépare un message dans leur langue. Rien ne part sans votre « Valider » : selon la limite du jour, avec désinscription, jamais deux fois la même adresse. Dans les pays où la loi demande un accord préalable (Espagne, Afrique…), le contact se fait à la main : site, appel, WhatsApp.')),
    h('div', {class: 'ligne'}, filtre, typeF), zone);
}
// Le chemin vers le premier revenu : ce qui bloque, dans l'ordre, avec le bouton qui débloque
function blocChemin(aller) {
  const z = h('div', {class: 'carte pile'}, h('p', {class: 'meta'}, 'Chargement…'));
  sb.rpc('chemin_revenus').then(({data: d, error}) => {
    if (error) return z.replaceChildren(alerte(erreurLisible(error)));
    if (!d) return marquerVide(z);
    const enc = Object.entries(d.encaisse || {}).map(([k, v]) => argent(v, k)).join(' + ') || '0';
    const E = [
      [d.comptes > 0, 'Dire où on vous paie', d.comptes ? d.comptes + ' compte(s) de réception' : 'Aucun compte : personne ne peut vous payer', 'Ajouter mon compte', () => { location.hash = '#portefeuille'; }],
      [d.programmes > 0, 'Rejoindre un programme à commission', d.programmes ? d.programmes + ' programme(s) rejoint(s)' : 'Gratuit, sans stock', 'Choisir', () => aller('Centre des revenus (sans stock)')],
      [d.produits_commission > 0, 'Publier 5 produits à commission', d.produits_commission + ' en ligne', 'Publier', () => aller('Centre des revenus (sans stock)')],
      [d.materiel + d.vendeurs > 0, 'Avoir un premier vendeur ou un premier matériel', d.vendeurs + ' vendeur(s) · ' + d.materiel + ' matériel(s)', 'Partager le lien', () => aller('Matériel confié : trouver l’acheteur')],
      [d.payants > 0, 'Premier abonnement Pro', d.payants + ' abonné(s)', null, null]];
    const suivante = E.findIndex(e => !e[0]);
    z.replaceChildren(h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('billet'), 'Vers le premier revenu'), h('span', {class: 'pastille-resume'}, 'Encaissé : ' + enc)),
      d.aides ? h('button', {type: 'button', class: 'ligne-a-faire', onclick: () => aller('Aides demandées')}, h('span', {class: 'ico-a-faire'}, iconePro('main')), h('strong', {}, String(d.aides)), h('span', {}, 'membre(s) demandent votre aide pour un achat'), h('span', {class: 'fleche-a-faire'}, '›')) : '',
      ...E.map(([ok, t, s, b, f], i) => h('div', {class: 'chemin-etape' + (ok ? ' fait' : i === suivante ? ' suivante' : '')}, h('span', {class: 'chemin-num'}, ok ? iconePro('ok') : String(i + 1)), h('div', {}, h('strong', {}, t), h('p', {class: 'meta'}, s)),
        b && (ok || i === suivante) ? h('button', {type: 'button', class: 'bouton bouton-petit' + (ok ? '' : ' bouton-plein'), onclick: f}, ok ? 'Ouvrir' : b) : null)));
  });
  return z;
}
// La tournée : aller voir les commerces de Jerez, un par un, avec quoi dire en espagnol
function blocTournee() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')); let ici = null, tout = false;
  const DIRE = {beaute: ['¿Tiene clientas que pagan más tarde? Con esto lo apunta en el móvil y ellas ven lo que queda.', 'Avez-vous des clientes qui paient plus tard ? Vous le notez dans le téléphone et elles voient ce qui reste.'],
    bar: ['¿Tiene clientes habituales con cuenta abierta? Con esto no se pierde nada: cada uno ve lo que debe.', 'Avez-vous des habitués avec une ardoise ? Avec ça rien ne se perd : chacun voit ce qu’il doit.'],
    alimentation: ['¿Todavía apunta lo que le deben en una libreta? Aquí lo tiene en el móvil y le avisa si se retrasan.', 'Notez-vous encore les dettes sur un cahier ? Ici c’est dans le téléphone, et il vous prévient des retards.'],
    mode: ['¿Le reservan ropa o pagan en varias veces? Aquí apunta cada pago y el cliente ve lo que queda.', 'On vous réserve des habits ou on paie en plusieurs fois ? Notez chaque paiement, le client voit ce qui reste.'],
    reparation: ['Cuando entrega un trabajo, ¿siempre le pagan todo? Aquí hace el recibo y apunta lo que queda.', 'Quand vous rendez un travail, on vous paie toujours tout ? Ici vous faites le reçu et notez ce qui reste.'],
    autre: ['¿Cómo apunta sus ventas y lo que le deben? Esto lo hace en el móvil, gratis.', 'Comment notez-vous vos ventes et vos dettes ? Ceci le fait dans le téléphone, gratuitement.']};
  const GENRE = {beaute: 'Coiffure et beauté', bar: 'Bar ou café', alimentation: 'Alimentation', mode: 'Habits et mode', reparation: 'Réparation et matériel', autre: 'Commerce'};
  const carte = l => 'https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=' + l.lat + ',' + l.lon;
  function montrerQR() {
    const f = h('dialog', {class: 'carte tournee-qr'}, h('h2', {}, 'Tu negocio en tu teléfono'), h('img', {src: 'assets/qr-petit-commerce.svg', alt: 'Code QR vers la page petit commerce', width: 260, height: 260}), h('p', {}, 'Apunte con la cámara de su móvil. Gratis.'), h('button', {type: 'button', class: 'bouton bouton-plein', onclick: () => { f.close(); f.remove(); }}, 'Fermer'));
    document.body.append(f); f.addEventListener('close', () => f.remove()); f.showModal();
  }
  async function noter(l, r, demander) {
    let note = null; if (demander) { note = prompt('Une note ? (prénom, jour pour revenir…)', l.note || ''); if (note === null) return; }
    const {error} = await sb.rpc('tournee_noter', {p_osm: l.osm, p_resultat: r, p_note: note}); if (error) return toast(erreurLisible(error)); ici = null; toast('Noté'); charger();
  }
  function etape(l, i) {
    const d = DIRE[l.genre] || DIRE.autre;
    return h('article', {class: 'carte pile'}, h('div', {class: 'bloc-tete'}, h('h3', {}, l.nom), h('span', {class: 'pastille-resume'}, l.metres < 1000 ? 'à ' + l.metres + ' m' : 'à ' + (l.metres / 1000).toLocaleString(LOC, {maximumFractionDigits: 1}) + ' km')),
      h('p', {class: 'meta'}, [GENRE[l.genre] || GENRE.autre, l.adresse, l.deja ? 'À revoir' : null, l.note].filter(Boolean).join(' · ')),
      i ? null : h('blockquote', {class: 'tournee-dire'}, h('p', {lang: 'es'}, h('strong', {}, '« Hola, buenas. Vivo aquí en Jerez y he hecho una aplicación para comercios. ' + d[0] + ' ¿Le enseño dos minutos? »')), h('p', {class: 'meta'}, 'Bonjour. J’habite ici à Jerez et j’ai fait une application pour les commerces. ' + d[1] + ' Je vous montre deux minutes ?')),
      h('div', {class: 'actions'}, h('a', {class: 'bouton bouton-petit', href: carte(l), target: '_blank', rel: 'noopener'}, iconePro('repere'), 'Y aller'), i ? null : h('a', {class: 'bouton bouton-petit bouton-plein', href: 'outils.html?l=es#carnet', target: '_blank', rel: 'noopener'}, iconePro('oeil'), 'Montrer le carnet'), i ? null : h('button', {type: 'button', class: 'bouton bouton-petit', onclick: montrerQR}, iconePro('mobile'), 'Montrer le code')),
      i ? null : h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: () => noter(l, 'inscrit', true)}, iconePro('ok'), 'Inscrit'), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => noter(l, 'interesse', true)}, iconePro('pouce'), 'Intéressé'), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => noter(l, 'repasser', true)}, iconePro('actualiser'), 'Repasser'), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => noter(l, 'non')}, iconePro('croix'), 'Non'), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => noter(l, 'ferme')}, 'N’existe plus')));
  }
  async function charger() {
    const {data: d, error} = await sb.rpc('tournee', ici ? {p_lat: ici[0], p_lon: ici[1]} : {}); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    z.replaceChildren(...[h('div', {class: 'stats'}, ...[[d.aujourdhui + ' / 3', 'visites aujourd’hui'], [d.vus, 'commerces vus'], [d.reste, 'encore à voir']].map(([n, t]) => h('div', {class: 'stat'}, h('strong', {}, String(n)), h('span', {}, t)))),
      h('button', {type: 'button', class: 'bouton', onclick: e => { if (!navigator.geolocation) return toast('Position indisponible'); e.currentTarget.disabled = true; const b = e.currentTarget; navigator.geolocation.getCurrentPosition(p => { ici = [p.coords.latitude, p.coords.longitude]; const J = ici[0] > 36.5 && ici[0] < 36.9 && ici[1] > -6.4 && ici[1] < -5.9; if (!J) { ici = null; b.disabled = false; return toast('Vous n’êtes pas à Jerez : la route part du centre'); } charger(); }, () => { b.disabled = false; toast('Autorisez la position dans le navigateur'); }, {timeout: 10000}); }}, iconePro('repere'), 'Partir d’où je suis'),
      ...(d.route.length ? d.route.slice(0, tout ? 8 : 3).map(etape) : [vide('La liste arrive', 'L’agent lit la carte de Jerez. Revenez dans quelques minutes.')]),
      d.route.length > 3 && !tout ? h('button', {type: 'button', class: 'bouton', onclick: () => { tout = true; charger(); }}, 'Voir la suite de la route') : null,
      d.suivis.length ? h('details', {open: true}, h('summary', {}, 'À suivre (' + d.suivis.length + ')'), ...d.suivis.map(l => h('div', {class: 'entreprise-ligne'}, h('span', {}, l.nom, h('small', {class: 'meta'}, ' · ' + [l.statut === 'inscrit' ? 'Inscrit' : 'Intéressé', l.adresse, l.note].filter(Boolean).join(' · '))), h('a', {class: 'bouton bouton-petit', href: carte(l), target: '_blank', rel: 'noopener'}, 'Y aller')))) : null,
      h('p', {class: 'meta'}, 'Votre position sert seulement à calculer la route : elle n’est pas gardée. Commerces : © ', h('a', {href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener'}, 'contributeurs OpenStreetMap'), '. Un magasin peut avoir changé.')].filter(Boolean));
  }
  charger(); return z;
}
// Radars VIP : un radar par secteur et par pays ; les entreprises s'inscrivent, le VIP se paie au mois
function blocRadars() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), prixTxt = v => argent(v, 'EUR');
  const ES = {'Automobile et pièces': 'recambios o vehículos', 'Électronique': 'informática o material eléctrico', 'Maison et mobilier': 'mobiliario o artículos para el hogar', 'Machines et équipements': 'maquinaria o equipos', 'Matériaux de construction': 'materiales de construcción', 'Agroalimentaire': 'alimentación', 'Textile et mode': 'ropa de trabajo o textil', 'Agriculture et matières premières': 'productos agrícolas', 'Cosmétiques et beauté': 'productos de higiene'};
  async function charger() {
    const {data: d, error} = await sb.rpc('radars_fondateur'); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    const partage = r => { const es = r.p === 'ESP', lien = location.origin + '/radar-vip.html?s=' + encodeURIComponent(r.s) + '&p=' + r.p + '&c=whatsapp' + (es ? '&l=es' : ''), txt = es ? '¿Vende ' + (ES[r.s] || r.s) + '? Ahora mismo hay ' + r.n + ' compras públicas abiertas en España. Reciba gratis las nuevas en su email: ' + lien : 'Vous vendez dans ce secteur : ' + r.s + ' ? ' + r.n + ' achats publics sont ouverts en ce moment (' + r.fr + '). Recevez gratuitement les nouveaux par email : ' + lien;
      return h('div', {class: 'entreprise-ligne'}, h('span', {}, r.s + ' · ' + r.fr, h('small', {class: 'meta'}, ' · ' + r.n + ' ouverts' + (r.nv ? ', ' + r.nv + ' nouveau(x)' : ''))), h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: async () => { try { if (navigator.share) await navigator.share({text: txt}); else { await navigator.clipboard.writeText(txt); toast('Message copié : collez-le'); } } catch (e) {} }}, iconePro('partage'), 'Partager')); };
    const choisis = [...d.liste.filter(r => r.p === 'ESP'), ...d.liste.filter(r => r.p === 'FRA')], reste = d.liste.filter(r => r.p !== 'ESP' && r.p !== 'FRA'), m = h('div');
    const f = h('form', {class: 'form', onsubmit: async e => { e.preventDefault(); const n = Number(String(new FormData(f).get('prix')).replace(',', '.')); const {error: er} = await sb.rpc('radar_vip_prix', {p_prix: n || 0}); if (er) return m.replaceChildren(alerte(erreurLisible(er))); toast('Prix enregistré'); charger(); }}, h('label', {}, 'Prix du VIP par mois, en euros', h('input', {name: 'prix', inputmode: 'decimal', required: true, maxlength: 7, value: String(d.offre.prix)})), m, h('button', {class: 'bouton bouton-plein'}, 'Changer le prix'));
    z.replaceChildren(...[h('div', {class: 'stats'}, ...[[d.radars, 'radars au travail'], [d.achats, 'achats ouverts'], [d.nouveaux, 'nouveaux (2 jours)'], [d.abonnes, 'entreprises inscrites'], [d.vip, 'VIP payants']].map(([n, t]) => h('div', {class: 'stat'}, h('strong', {}, String(n)), h('span', {}, t)))),
      d.offre.ouvert ? null : h('button', {type: 'button', class: 'ligne-a-faire', onclick: () => { location.hash = '#prive/ventes'; }}, h('span', {class: 'ico-a-faire'}, iconePro('cadenas')), h('span', {}, 'L’inscription gratuite marche. Pour vendre le VIP, remplissez « Qui vend ? ».'), h('span', {class: 'fleche-a-faire'}, '›')),
      h('h3', {}, 'Entreprises inscrites'), ...(d.gens.length ? d.gens.map(g => { const vip = g.vip_jusqu_a && new Date(g.vip_jusqu_a) > new Date(); return h('div', {class: 'entreprise-agent'}, h('strong', {}, g.email), h('span', {class: 'meta'}, g.secteur + ' · ' + g.pays), h('span', {}, vip ? 'VIP jusqu’au ' + new Date(g.vip_jusqu_a).toLocaleDateString(LOC) : g.vip_demande_le ? 'Demande le VIP : écrivez-lui pour le paiement' : 'Gratuit'),
        vip || g.vip_demande_le ? h('div', {class: 'actions'}, h('a', {class: 'bouton bouton-petit', href: 'mailto:' + g.email}, iconePro('courrier'), 'Écrire'), h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: async () => { if (!confirm('Vous avez bien reçu ' + prixTxt(d.offre.prix) + ' de ' + g.email + ' ?')) return; const {error: er} = await sb.rpc('radar_vip_paye', {p_id: g.id, p_mois: 1}); if (er) return toast(erreurLisible(er)); toast('VIP actif pour 1 mois'); charger(); }}, 'Payé : 1 mois')) : null); }) : [vide('Aucune entreprise pour l’instant', 'Partagez un radar ci-dessous à une entreprise que vous connaissez.')]),
      h('h3', {}, 'Partager un radar'), ...choisis.slice(0, 6).map(partage), h('details', {}, h('summary', {}, 'Tous les radars (' + d.radars + ')'), ...choisis.slice(6).map(partage), ...reste.map(partage)),
      h('details', {}, h('summary', {}, 'Prix du VIP : ' + prixTxt(d.offre.prix) + ' par mois'), h('p', {class: 'meta'}, 'Gratuit : jusqu’à 3 achats par semaine. VIP : jusqu’à 15 par jour.'), f)].filter(Boolean));
  }
  charger(); return z;
}
// Mon entreprise : les agents sont les travailleurs ; but commun : regagner l'argent dépensé, puis grandir
// Les 1000 agents : dix directeurs, quarante responsables, 950 agents. « Au travail » veut dire qu'un vrai traitement passe.
const ETAT_AGENT = {actif: 'Au travail', alerte: 'En alerte', reserve: 'En réserve', suspendu: 'Suspendu'};
function blocAgents(aller) {
  const z = h('div', {class: 'carte pile', id: idSection('Mes 1000 agents')}, h('p', {class: 'meta'}, 'Chargement…')), nb = v => Number(v || 0).toLocaleString(LOC), quand = t => t ? new Date(t).toLocaleString(LOC, {dateStyle: 'short', timeStyle: 'short'}) : '';
  const ICO = {marche: 'loupe', produits: 'colis', technique: 'engrenage', ecommerce: 'boutique', marketing: 'porte-voix', vente: 'accord', contenu: 'film', automatisation: 'actualiser', finance: 'billet', client: 'personne', securite: 'bouclier', innovation: 'boussole'};
  async function fiche(id, zone) {
    if (zone.childNodes.length) return zone.replaceChildren();
    const {data: a, error} = await sb.rpc('agent_fiche', {p_id: id}); if (error || !a) return toast(erreurLisible(error || {message: 'Réessayez'}));
    const agir = (quoi, question) => async e => { if (question && !confirm(question)) return; const b = e.currentTarget; b.disabled = true; const {error: er} = await sb.rpc('agent_commander', {p_id: id, p_action: quoi}); b.disabled = false; if (er) return toast(erreurLisible(er)); toast('Fait'); zone.replaceChildren(); fiche(id, zone); };
    const l = (t, v) => v ? h('p', {}, h('span', {class: 'meta'}, t + ' : '), v) : null;
    zone.replaceChildren(h('div', {class: 'entreprise-but'}, ...[l('État', ETAT_AGENT[a.statut]), l('Numéro', String(a.id)), l('Département', a.dept_nom || 'Direction'), l('Chef', a.chef_nom || 'Vous'), l('Spécialité', a.specialite), l('Mission', a.mission), l('Chaque jour', a.objectif_jour), l('Chaque semaine', a.objectif_semaine), l('Outils', (a.outils || []).join(', ')), l('Droits', a.autorisation), l('Budget', argent(a.budget, 'EUR')), l('Mesure', a.indicateur), l('Dernier résultat', a.resultat), l('Dernier passage', quand(a.passage)),
      a.niveau === 3 && a.cle ? h('div', {class: 'actions'}, a.statut === 'suspendu' ? h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: agir('activer')}, 'Remettre au travail') : h('button', {type: 'button', class: 'bouton bouton-petit', onclick: agir('suspendre', 'Suspendre cet agent ?')}, 'Suspendre'), /^(poste|s):/.test(a.cle) ? null : h('button', {type: 'button', class: 'bouton bouton-petit', onclick: agir('reaffecter', 'Lui donner une autre mission ?')}, 'Changer sa mission')) : null,
      h('details', {}, h('summary', {}, 'Historique'), ...(a.historique.length ? a.historique.map(x => h('p', {class: 'meta'}, quand(x.le) + ' · ' + x.fait + (x.detail ? ' · ' + x.detail : ''))) : [h('p', {class: 'meta'}, 'Rien encore.')]))].filter(Boolean)));
  }
  const ligne = a => { const s = h('div'); return h('div', {}, h('button', {type: 'button', class: 'ligne-agent ' + a.statut, onclick: () => fiche(a.id, s)}, h('span', {}, h('strong', {}, a.nom), h('small', {class: 'meta'}, a.resultat || 'Attend une mission')), h('span', {class: 'etat-agent'}, ETAT_AGENT[a.statut])), s); };
  function recherche(dept) {
    let page = 0, statut = '', q = ''; const l = h('div'), plus = h('button', {type: 'button', class: 'bouton', onclick: () => { page++; charger(true); }}, 'Voir plus'), barre = h('div', {class: 'cc-onglets'});
    async function charger(suite) { if (!suite) page = 0; const {data, error} = await sb.rpc('agents_liste', {p_dept: dept, p_statut: statut, p_q: q, p_page: page}); if (error) return l.replaceChildren(alerte(erreurLisible(error))); const n = data.map(ligne); if (suite) l.append(...n); else l.replaceChildren(...(n.length ? n : [h('p', {class: 'meta'}, 'Aucun agent ici.')])); plus.hidden = data.length < 25; }
    const dessiner = () => barre.replaceChildren(...[['', 'Tous'], ['actif', 'Au travail'], ['alerte', 'En alerte'], ['reserve', 'En réserve'], ['suspendu', 'Suspendus']].map(([k, t]) => h('button', {type: 'button', class: 'cc-onglet' + (k === statut ? ' actif' : ''), onclick: () => { statut = k; dessiner(); charger(); }}, t))); dessiner();
    const champ = h('input', {type: 'search', placeholder: 'Nom ou numéro', maxlength: 60, 'aria-label': 'Chercher un agent', onchange: e => { q = e.target.value.trim(); charger(); }});
    charger(); return h('div', {class: 'pile'}, dept ? null : champ, barre, l, plus);
  }
  const ouvrir = (det, f) => { det.addEventListener('toggle', () => { if (det.open && !det.dataset.plein) { det.dataset.plein = 1; det.append(f()); } }); return det; };
  async function charger() {
    const {data: d, error} = await sb.rpc('organisation_fondateur'); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    const c = d.compte;
    z.replaceChildren(h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('robot'), 'Mes 1000 agents'), h('span', {class: 'pastille-resume'}, d.arret ? 'À l’arrêt' : nb(c.actif) + ' au travail')),
      ...(d.arret ? [alerte('Arrêt d’urgence actif. Tout est arrêté, sauf la sécurité, les paiements et le contrôle du site. Les chiffres ci-dessous datent d’avant l’arrêt.')] : []),
      h('div', {class: 'accueil-chiffres quatre'}, ...[[c.actif, 'au travail'], [c.alerte, 'en alerte'], [c.reserve, 'en réserve'], [c.suspendu, 'suspendus']].map(([v, t]) => h('div', {class: 'accueil-chiffre'}, h('strong', {}, nb(v)), h('span', {}, t)))),
      h('p', {class: 'aide'}, 'Au travail : une vraie tâche passe et donne un résultat. En réserve : pas encore de travail pour lui (il faut plus de clients, de produits ou de commandes). Chaque agent est un programme automatique avec sa mission ; aucun ne peut dépenser ni retirer d’argent.'),
      h('details', {class: 'entreprise-service'}, h('summary', {}, iconePro('immeuble'), ' La direction · 10'), ...d.direction.map(ligne)),
      ...d.depts.map(x => ouvrir(h('details', {class: 'entreprise-service'}, h('summary', {}, iconePro(ICO[x.code] || 'robot'), ' ' + x.nom + ' · ' + nb(x.actif) + ' / ' + nb(x.quota)), h('p', {class: 'meta'}, x.mission), ...x.chefs.map(k => h('div', {class: 'entreprise-agent'}, h('strong', {}, k.nom.split(' · ')[0]), h('span', {}, k.resultat || '')))), () => recherche(x.code))),
      ouvrir(h('details', {}, h('summary', {}, 'Chercher un agent')), () => recherche('')),
      h('details', {}, h('summary', {}, 'Façons de gagner de l’argent · ' + d.moteur.length), h('p', {class: 'meta'}, 'Score sur 100 : ventes et demande mesurées, plus des estimations (concurrence, répétition). Rien ne se lance sans preuve.'), ...d.moteur.map(m => h('div', {class: 'entreprise-agent'}, h('strong', {}, m.nom + ' · ' + m.score), h('span', {class: 'meta'}, m.preuve + ' · ' + nb(m.ventes) + ' vente(s) · ' + m.decision), h('span', {}, 'Il manque : ' + m.blocage)))),
      h('button', {type: 'button', class: 'bouton' + (d.arret ? ' bouton-plein' : ''), onclick: async () => { if (!d.arret) { if (await demanderVerrou('Arrêter les agents', 'Les recherches, les emails, les publicités et les vidéos s’arrêtent. La sécurité, les paiements et le contrôle du site continuent.', 'Tout arrêter', p_mdp => sb.rpc('agents_arreter', {p_arret: true, p_mdp}))) toast('Fait'); return charger(); } if (!confirm('Remettre les agents au travail ?')) return; const {error: er} = await sb.rpc('agents_arreter', {p_arret: false}); if (er) return toast(erreurLisible(er)); toast('Fait'); charger(); }}, iconePro('cadenas'), d.arret ? 'Remettre au travail' : 'Arrêt d’urgence'));
  }
  charger(); return z;
}
// La chaîne : du produit trouvé à l'argent reçu. Chaque étape montre qui travaille, ce qui est fait, ce qui attend et ce qui dépend du fondateur.
function blocChaine(aller) {
  const z = h('div', {class: 'carte pile', id: idSection('La chaîne des agents')}, h('p', {class: 'meta'}, 'Chargement…')), nb = v => Number(v || 0).toLocaleString(LOC), quand = t => t ? new Date(t).toLocaleString(LOC, {dateStyle: 'short', timeStyle: 'short'}) : '';
  const etape = (x, i, suite) => { const vide = !x.fait, stop = vide && suite[i - 1] && suite[i - 1].fait > 0;
    return h('li', {class: 'chaine-etape' + (vide ? ' zero' : '') + (stop ? ' stop' : '')}, h('span', {class: 'chaine-num'}, vide ? String(i + 1) : iconePro('ok')),
      h('span', {}, h('strong', {}, x.nom), h('small', {class: 'meta'}, x.vous && x.attente ? 'Attend votre décision : ' + nb(x.attente) : x.agent + (x.attente ? ' · ' + nb(x.attente) + ' en attente' : '') + (x.quand ? ' · passé le ' + quand(x.quand) : ''))), h('strong', {class: 'chaine-nb'}, nb(x.fait))); };
  async function charger() {
    const {data: d, error} = await sb.rpc('chaine_fondateur'); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    const liste = l => h('ol', {class: 'chaine'}, l.map(etape));
    z.replaceChildren(h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('actualiser'), 'La chaîne des agents'), h('span', {class: 'pastille-resume'}, d.auto ? 'Automatique' : 'En pause')),
      h('p', {class: 'aide'}, 'En 24 heures : ' + nb(d.jour.trouves) + ' produit(s) trouvé(s), ' + nb(d.jour.juges) + ' contrôlé(s), ' + nb(d.jour.publies) + ' mis en vente. La limite est de ' + d.par_jour + ' par jour.'),
      h('h3', {}, 'Vendre nos produits'), liste(d.vente),
      h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: () => aller('Mes réseaux : Facebook et Instagram')}, iconePro('porte-voix'), 'Publier sur mes réseaux'), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => aller('Ventes et publicités')}, iconePro('bulle'), 'Partager moi-même'), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => aller('Produits CJ (vente sans stock)')}, iconePro('colis'), 'Voir ou retirer un produit')),
      h('details', {}, h('summary', {}, 'Gagner une commission'), liste(d.commission)),
      d.rayons ? h('details', {class: 'entreprise-service'}, h('summary', {}, iconePro('loupe'), ' Qui cherche quoi : ' + d.rayons.length + ' rayons'), h('p', {class: 'aide'}, 'Chaque rayon passe à son tour, le moins servi d’abord.'), ...d.rayons.map(x => h('div', {class: 'entreprise-agent'}, h('strong', {}, 'Chercheur · ' + x.rayon), h('span', {}, x.mots), h('span', {class: 'meta'}, x.dernier ? nb(x.passages) + ' recherche(s) · ' + quand(x.dernier) : 'Attend son tour')))) : '',
      h('details', {}, h('summary', {}, 'Ce que les agents se disent'), ...(d.journal.length ? d.journal.map(x => h('div', {class: 'entreprise-agent'}, h('strong', {}, x.de + ' → ' + x.vers), h('span', {}, x.fait), h('span', {class: 'meta'}, quand(x.le)))) : [h('p', {class: 'meta'}, 'Rien encore.')])),
      h('button', {type: 'button', class: 'bouton', onclick: async e => { if (!confirm(d.auto ? 'Arrêter la mise en vente automatique ? Les produits déjà en vente restent.' : 'Laisser les agents mettre des produits en vente tout seuls ?')) return; const b = e.currentTarget; b.disabled = true; const {error: er} = await sb.rpc('regler_publication_auto', {p_oui: !d.auto}); b.disabled = false; if (er) return toast(erreurLisible(er)); toast('Fait'); charger(); }}, iconePro(d.auto ? 'cadenas' : 'ok'), d.auto ? 'Mettre la publication en pause' : 'Relancer la publication automatique'));
  }
  charger(); return z;
}
// Tableau du marché : le chemin d'une vente, ce qui est fort, ce qui est faible, et la police des agents
function blocMarche(aller) {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), nb = v => Number(v || 0).toLocaleString(LOC);
  const FAIBLE = {visites: ['Pas assez de visites', 'Il faut d’abord plus de monde. Publiez et partagez : c’est la priorité.', 'Mes réseaux : Facebook et Instagram'], reservations: ['Des visites, mais pas de réservation', 'Regardez les prix et les photos des produits les plus vus.', 'Ventes et publicités'], paiement: ['Des réservations, mais pas de paiement', 'Ouvrez la carte, Apple Pay et Google Pay.', 'Carte, Apple Pay et Google Pay'], volume: ['Il faut plus de volume', 'Répétez ce qui se vend déjà.', 'Ventes et publicités']};
  sb.rpc('tableau_marche').then(({data: d, error}) => {
    if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    const F = FAIBLE[d.faible], P = d.police, Q = d.preuves, sain = !P.tables_ouvertes && !P.pages_en_panne, etat = x => x.ventes ? 'Se vend' : x.reservations ? 'Réservé' : Number(x.vues) >= 5 ? 'Regardé' : 'Pas encore vu';
    const pas = (ic, n, t, x) => h('li', {class: 'chaine-etape' + (Number(n) ? '' : ' zero')}, h('span', {class: 'chaine-num'}, iconePro(ic)), h('span', {}, h('strong', {}, t), h('small', {class: 'meta'}, x)), h('strong', {class: 'chaine-nb'}, nb(n))), li = (t, v) => h('div', {class: 'entreprise-ligne'}, h('span', {}, t), h('strong', {}, v));
    z.replaceChildren(h('h3', {}, 'Le chemin d’une vente, 7 jours'), h('ol', {class: 'chaine'}, pas('oeil', d.visites, 'Visites de produits', 'Les gens qui regardent'), pas('chariot', d.reservations, 'Réservations', 'Les gens qui veulent acheter'), pas('billet', d.ventes, 'Ventes payées et prouvées', 'But : ' + nb(d.but) + ' par semaine')),
      h('div', {class: 'carte pile'}, h('strong', {}, iconePro('alerte'), ' Point faible : ' + F[0]), h('p', {}, F[1]), h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: () => aller(F[2])}, 'Y aller')),
      h('h3', {}, 'Ce qui se vend, ce qui ne se vend pas'), ...d.produits.map(x => h('div', {class: 'marche-ligne'}, h('strong', {}, x.titre), h('span', {class: 'badge-statut ' + (x.ventes || x.reservations ? 'ok' : 'attente')}, etat(x)), h('small', {class: 'meta'}, nb(x.vues) + ' visite(s) · ' + nb(x.reservations) + ' réservation(s) · ' + nb(x.ventes) + ' vente(s) · ' + nb(x.publications) + ' publication(s)'))),
      h('details', {}, h('summary', {}, 'D’où viennent les visites'), ...(d.canaux.length ? d.canaux.map(x => li((CANAUX[x.canal] || [0, x.canal])[1], nb(x.n))) : [h('p', {class: 'meta'}, 'Aucune visite mesurée.')])),
      h('h3', {}, 'Police des agents'), h('p', {}, iconePro(sain ? 'bouclier' : 'alerte'), sain ? ' Données fermées et pages en ligne' : ' Un problème demande votre attention'), li('Agents de contrôle', nb(P.agents)), li('Données sans protection', nb(P.tables_ouvertes)), li('Pages en panne', nb(P.pages_en_panne) + ' sur ' + nb(P.pages_testees)), li('Tâches échouées en 24 h', nb(P.echecs) + ' sur ' + nb(P.taches)), li('Refaites par l’Agent Réparateur', nb(P.reparees)), li('Alertes ouvertes', nb(P.alertes)), li('Signalements ouverts', nb(P.signalements)),
      h('h3', {}, 'Travail prouvé en 24 heures'), li('Produits trouvés', nb(Q.trouves)), li('Produits contrôlés par l’IA', nb(Q.controles)), li('Produits mis en vente', nb(Q.en_vente)), li('Emails envoyés à des entreprises', nb(Q.emails)), li('Publications Facebook', nb(Q.publications)), li('Occasions avancées', nb(Q.occasions)),
      h('details', {}, h('summary', {}, 'Membres actifs par métier'), ...(Object.keys(d.membres).length ? Object.entries(d.membres).map(([k, n]) => li(k[0].toUpperCase() + k.slice(1), nb(n))) : [h('p', {class: 'meta'}, 'Aucun membre actif.')])));
  });
  return z;
}
// Radars, Académie, Exécution : chaque occasion avance étape par étape jusqu'à un résultat mesuré
// Agent Gardien : la porte des commandes et les comptes bloqués
// Règles publiques des plateformes, relues le 23/12/2026. L'Agent Règles applique le contrôle dans la base avant chaque envoi.
function blocRegles() {
  const P = [['TikTok', 'musique', 'Mention « IA » obligatoire si une personne ou une voix paraît réelle. Mention « Votre marque » pour nos produits.', '10 000 abonnés et 100 000 vues en 30 jours. Vidéos originales d’une minute ou plus, compte personnel. Une publicité ne compte pas.'],
    ['Facebook', 'pouce', 'Vidéo originale, sans le logo d’une autre application, 10 secondes ou plus.', 'Sur invitation de Facebook. La page doit avoir au moins 30 jours.'],
    ['Instagram', 'photo', 'Vidéo originale, 5 hashtags au plus.', 'Pas de paiement à la vue en Espagne aujourd’hui. Elle sert à amener des acheteurs.'],
    ['YouTube', 'film', 'Pas de vidéos faites en série avec le même modèle.', '1 000 abonnés et 8 000 heures vues en un an, à partir du 1er février 2027.']];
  return h('div', {class: 'pile'}, h('p', {class: 'aide'}, 'L’Agent Règles relit chaque publication avant l’envoi. Il bloque un mauvais prix, une fausse promesse, un faux témoignage, une fausse urgence, un numéro privé ou un produit interdit.'),
    ...P.map(x => h('div', {class: 'carte pile'}, h('strong', {}, iconePro(x[1]), ' ' + x[0]), h('p', {}, h('b', {}, 'Règle : '), x[2]), h('p', {class: 'meta'}, h('b', {}, 'Pour être payé : '), x[3]))),
    h('p', {class: 'aide'}, 'Une publicité rapporte par les ventes. Une vidéo payée par la plateforme doit apprendre ou montrer quelque chose d’utile.'));
}
// TikTok automatique : Buffer (approuvé par TikTok, gratuit) publie une vidéo par jour à la demande de l'Agent TikTok
function blocTikTokAuto() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…'));
  const lien = (url, ic, t) => h('a', {class: 'bouton bouton-petit', href: url, target: '_blank', rel: 'noopener'}, iconePro(ic), t), etape = (n, ...x) => h('li', {}, h('span', {class: 'chemin-num'}, String(n)), h('span', {}, ...x));
  const regler = (a, q) => async () => { if (q && !confirm(q)) return; const {error} = await sb.rpc('buffer_regler', {p_action: a}); if (error) return toast(erreurLisible(error)); toast('Fait'); setTimeout(charger, a === 'verifier' ? 6000 : 0); };
  const bouton = (ic, t, f, plein) => h('button', {type: 'button', class: 'bouton bouton-petit' + (plein ? ' bouton-plein' : ''), onclick: f}, iconePro(ic), t);
  function formulaire() {
    const cle = h('input', {type: 'password', autocomplete: 'off', required: true, maxlength: 400, placeholder: 'Clé donnée par Buffer', 'aria-label': 'Clé Buffer'}), m = h('div'); ['autocapitalize', 'autocorrect'].forEach(a => cle.setAttribute(a, 'off')); cle.spellcheck = false;
    return h('div', {class: 'pile'}, h('ol', {class: 'cj-etapes'},
      etape(1, 'Créez un compte Buffer gratuit, sans carte bancaire. ', lien('https://login.buffer.com/signup', 'compte', 'Créer le compte')),
      etape(2, 'Reliez votre compte TikTok. ', lien('https://publish.buffer.com/settings/channels', 'musique', 'Relier TikTok')),
      etape(3, 'Créez une clé et copiez-la. ', lien('https://publish.buffer.com/settings/api', 'cle', 'Créer la clé')),
      etape(4, 'Collez la clé ici.')),
    h('form', {class: 'form', onsubmit: async e => { e.preventDefault(); const {error} = await sb.rpc('buffer_relier', {p_cle: cle.value}); if (error) return m.replaceChildren(alerte(erreurLisible(error))); cle.value = ''; toast('Clé enregistrée, essai en cours'); setTimeout(charger, 6000); }}, cle, m, h('button', {type: 'submit', class: 'bouton bouton-plein'}, iconePro('cadenas'), 'Relier TikTok'), h('p', {class: 'aide'}, 'N’envoyez jamais cette clé dans un message, même à Claude.')));
  }
  async function charger() {
    const {data: d, error} = await sb.rpc('tiktok_auto'); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    const b = d.buffer, ETAT = {publiee: 'En ligne', refusee: 'Refusée', incertaine: 'À vérifier sur TikTok', en_envoi: 'En cours'}, ok = b && b.etat === 'ok';
    z.replaceChildren(...[h('div', {class: 'bloc-tete'}, h('strong', {}, iconePro('robot'), ' Agent TikTok'), h('span', {class: 'pastille-resume'}, !b ? 'Attend la clé' : !ok ? (b.etat === 'essai' ? 'Essai en cours' : 'À corriger') : b.auto ? 'Automatique' : 'En pause')),
      h('p', {class: 'aide'}, 'Il publie chaque jour, avec le texte et les hashtags. TikTok accepte environ 15 vidéos par jour. Le nombre monte tout seul avec le nombre de vidéos différentes. La même vidéo ne revient pas avant 4 jours.'),
      ...(!b ? [formulaire()] : [ok ? h('p', {}, iconePro('ok'), ' Compte TikTok : ', h('strong', {}, b.canal || '')) : b.etat === 'echec' ? alerte('Buffer : ' + (b.erreur || 'liaison à vérifier')) : h('p', {class: 'meta'}, 'Touchez « Vérifier » dans un instant.'),
        h('div', {class: 'actions'}, ok ? bouton(b.auto ? 'cadenas' : 'ok', b.auto ? 'Mettre en pause' : 'Publier de nouveau', regler(b.auto ? 'pause' : 'marche')) : null, bouton('actualiser', 'Vérifier', regler('verifier'), !ok), bouton('corbeille', 'Effacer la clé', regler('oublier', 'Effacer la clé Buffer ? L’agent s’arrêtera.')))]),
      ...d.dernieres.map(x => h('div', {class: 'entreprise-agent'}, h('strong', {}, x.titre || 'Produit'), h('span', {}, ETAT[x.statut] + (x.erreur ? ' : ' + x.erreur : '')), h('span', {class: 'meta'}, new Date(x.le).toLocaleString(LOC, {dateStyle: 'short', timeStyle: 'short'})), x.lien ? lien(x.lien, 'oeil', 'Voir') : ''))].filter(Boolean));
  }
  charger(); return h('div', {class: 'pile'}, h('div', {class: 'carte pile'}, z), h('details', {}, h('summary', {}, 'Publier à la main'), blocTikTok()));
}
// TikTok : ses règles refusent un robot pour un seul compte. Son outil gratuit programme les vidéos à l'avance.
function blocTikTok() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…'));
  const charger = async () => {
    const [{data: l, error}, films] = await Promise.all([sb.rpc('tiktok_fondateur'), fetch('data/videos-ia.json', {cache: 'no-store'}).then(r => r.ok ? r.json() : []).catch(() => [])]);
    if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!l) return marquerVide(z);
    const prix = x => String(Math.round(Number(x.prix) * 100)), avec = l.map(x => ({...x, film: films.find(v => v.type === 'produit' && v.langue === 'es' && v.produit_id === x.produit && v.id.includes('-' + prix(x) + '-'))})).filter(x => x.film);
    const reste = avec.filter(x => !x.fait), faits = avec.filter(x => x.fait);
    const base = new Date(); base.setHours(12, 0, 0, 0); // la prochaine date libre suit la dernière vidéo déjà programmée
    for (const x of faits) if (x.prevu) { const d = new Date(x.prevu + 'T12:00:00'); if (d > base) base.setTime(d.getTime()); }
    const jour = i => { const j = new Date(base); j.setDate(j.getDate() + 1 + i); return j; }, iso = j => j.getFullYear() + '-' + String(j.getMonth() + 1).padStart(2, '0') + '-' + String(j.getDate()).padStart(2, '0');
    const marquer = async (x, oui, j) => { const {error: e} = await sb.rpc('tiktok_marquer', {p_produit: x.produit, p_fait: oui, p_prevu: j ? iso(j) : null}); if (e) return toast(erreurLisible(e)); charger(); };
    const carte = (x, i) => { const j = jour(i);
      return h('article', {class: 'carte pile pub-jour'}, h('div', {class: 'bloc-tete'}, h('strong', {}, (i + 1) + '. ' + x.titre), h('span', {class: 'pastille-resume'}, j.toLocaleDateString(LOC, {weekday: 'short', day: 'numeric', month: 'short'}) + ' · 19:00')),
        h('video', {src: x.film.video, poster: x.film.image, controls: true, playsinline: true, preload: 'none', style: 'width:100%;max-width:220px;border-radius:12px'}), h('p', {class: 'meta', style: 'white-space:pre-line;overflow-wrap:anywhere'}, x.texte),
        h('div', {class: 'actions'}, h('a', {class: 'bouton bouton-petit bouton-plein', href: x.film.video, download: 'tiktok-' + (i + 1) + '.mp4'}, iconePro('disquette'), 'Enregistrer la vidéo'),
          h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async () => { try { await navigator.clipboard.writeText(x.texte); toast('Texte copié'); } catch (e) { toast('Copie impossible sur ce téléphone'); } }}, iconePro('liste'), 'Copier le texte'),
          h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => marquer(x, true, j)}, iconePro('ok'), 'C’est programmé'))); };
    const pas = (n, t) => h('li', {}, h('span', {class: 'chemin-num'}, String(n)), h('span', {}, t));
    z.replaceChildren(h('ol', {class: 'cj-etapes'}, pas(1, 'Enregistrez la vidéo et copiez son texte.'), pas(2, 'Ouvrez TikTok Studio, choisissez la vidéo et collez le texte.'), pas(3, 'Choisissez « Programmer » avec le jour et l’heure écrits ici.'), pas(4, 'Activez « Votre marque » et « Contenu généré par l’IA » (la voix), puis validez.')),
      h('a', {class: 'bouton bouton-plein', href: 'https://www.tiktok.com/tiktokstudio/upload', target: '_blank', rel: 'noopener'}, iconePro('musique'), 'Ouvrir TikTok Studio'),
      ...(reste.length ? reste.map(carte) : [h('p', {class: 'meta'}, 'Tout est programmé. Les prochaines vidéos arriveront ici.')]),
      ...(faits.length ? [h('details', {}, h('summary', {}, faits.length + ' déjà programmée(s)'), ...faits.map(x => h('div', {class: 'entreprise-agent'}, h('strong', {}, x.titre + (x.prevu ? ' · ' + new Date(x.prevu + 'T12:00:00').toLocaleDateString(LOC, {day: 'numeric', month: 'short'}) : '')), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => marquer(x, false)}, 'Remettre'))))] : []),
      h('p', {class: 'aide'}, 'TikTok publie ensuite tout seul.'));
  };
  charger(); return z;
}
// Mes portes : le fondateur ouvre ou ferme les nouvelles inscriptions, métier par métier. La base refuse elle-même une inscription à une porte fermée.
const PORTES = [['client', 'acheteur', 'Acheteurs'], ['vendeur', 'vendeur', 'Vendeurs'], ['fournisseur', 'fournisseur', 'Fournisseurs'], ['usine', 'usine', 'Usines'], ['partenaire', 'partenaire', 'Collaborateurs'], ['livreur', 'livreur', 'Livreurs']];
function blocPortes() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), msg = h('div');
  const regler = async (cle, ouvrir) => {
    if (!ouvrir) { await demanderVerrou(cle === 'toutes' ? 'Fermer toutes les portes' : 'Fermer la porte : ' + PORTES.find(p => p[0] === cle)[2], 'Plus personne ne pourra s’inscrire par ici. Vos membres gardent leur accès.', 'Fermer', p_mdp => sb.rpc('porte_regler', {p_cle: cle, p_ouverte: false, p_mdp})); return lire(); }
    const {error} = await sb.rpc('porte_regler', {p_cle: cle, p_ouverte: true}); msg.replaceChildren(error ? alerte(erreurLisible(error)) : ''); await lire(); };
  async function lire() {
    const {data, error} = await sb.rpc('portes_fondateur'); if (error || !data) return z.replaceChildren(alerte(error ? erreurLisible(error) : 'Vos portes ne sont pas encore installées.', 'info'));
    const P = Object.fromEntries(data.map(p => [p.cle, p])), nb = data.filter(p => p.ouverte).length;
    z.replaceChildren(msg, h('p', {class: 'aide'}, 'Une porte fermée bloque les nouvelles inscriptions. Les membres déjà inscrits gardent leur accès. Pour fermer, votre mot de passe est demandé.'),
      h('div', {class: 'liste-prive'}, PORTES.filter(([k]) => P[k]).map(([k, e, nom]) => { const p = P[k];
        const b = h('button', {type: 'button', class: 'porte', role: 'switch', 'aria-checked': String(p.ouverte), 'aria-label': 'Porte des ' + nom.toLowerCase(), onclick: () => { b.disabled = true; regler(k, !p.ouverte); }}, h('span', {}, p.ouverte ? 'Ouverte' : 'Fermée'), h('i', {'aria-hidden': 'true'}));
        return lignePrive(ESPACES[e].ico, nom, Number(p.membres).toLocaleString(LOC) + (p.membres > 1 ? ' membres' : ' membre'), b); })),
      h('div', {class: 'actions'}, nb ? h('button', {type: 'button', class: 'bouton', onclick: () => { regler('toutes', false); }}, iconePro('cadenas'), 'Tout fermer') : null,
        nb < data.length ? h('button', {type: 'button', class: 'bouton bouton-plein', onclick: () => { if (confirm('Ouvrir toutes les portes ? Tout le monde pourra s’inscrire.')) regler('toutes', true); }}, iconePro('ok'), 'Tout ouvrir') : null));
  }
  lire(); return z;
}
// Fermer une porte ou arrêter les agents : le mot de passe est demandé, et c'est la base qui le vérifie. Il n'est gardé nulle part.
function demanderVerrou(titre, texte, bouton, action) {
  return new Promise(fin => {
    const mdp = h('input', {type: 'password', required: true, autocomplete: 'current-password', 'aria-label': 'Votre mot de passe'}), m = h('div', {'aria-live': 'polite'}), ok = h('button', {class: 'bouton bouton-danger', type: 'submit'}, bouton);
    let fait = false;
    const d = h('dialog', {class: 'carte verrou', 'aria-label': titre, onclose: () => { d.remove(); fin(fait); }}, h('form', {class: 'pile', onsubmit: async e => {
      e.preventDefault(); ok.disabled = true; m.replaceChildren();
      const {data, error} = await action(mdp.value); ok.disabled = false; mdp.value = '';
      if (!error && data === 'ok') { fait = true; return d.close(); }
      m.replaceChildren(alerte(error ? erreurLisible(error) : data === 'bloque' ? 'Trop d’erreurs. Attendez 15 minutes. Rien n’a changé.' : 'Mot de passe incorrect. Rien n’a changé.')); mdp.focus();
    }}, h('h2', {}, iconePro('cadenas'), ' ', titre), h('p', {}, texte), h('label', {}, 'Votre mot de passe', mdp), m,
      h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton', onclick: () => d.close()}, 'Annuler'), ok)));
    document.body.append(d); d.showModal(); mdp.focus();
  });
}
const quandCourt = d => d ? new Date(d).toLocaleString(LOC, {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) : 'jamais';
const chiffres = l => h('div', {class: 'accueil-chiffres quatre'}, l.map(([v, t]) => h('div', {class: 'accueil-chiffre'}, h('strong', {}, v == null ? '—' : typeof v === 'number' ? v.toLocaleString(LOC) : v), h('span', {}, t))));
const jauge = (v, nom) => h('span', {class: 'jauge' + (v == null ? ' vide' : v >= 80 ? ' haut' : v < 40 ? ' bas' : ''), role: 'img', 'aria-label': nom + ' : ' + (v == null ? 'pas encore de note' : v + ' sur 100')}, h('i', {style: 'width:' + (v || 0) + '%'}));
// Surveillance des membres : chaque compte, ses points, ce que les contrôleurs ont vu. Un contrôleur ne suspend jamais : le fondateur décide.
function blocBouclier() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…'));
  const lire = async mot => {
    const {data: d, error} = await sb.rpc('bouclier_tableau'); if (error || !d) return z.replaceChildren(alerte(error ? erreurLisible(error) : 'Le bouclier n’est pas encore installé.', 'info'));
    const n = d.controles.reduce((s, c) => s + (c.ok ? c.poids : 0), 0), niveau = !d.allume || n < 60 ? (n < 50 ? 'Faible' : 'Moyen') : n >= 90 ? 'Élevé' : 'Bon';
    z.replaceChildren(mot || '', h('div', {class: 'carte bouclier-niveau'}, h('span', {class: 'meta'}, 'Niveau de sécurité'), h('strong', {}, niveau), jauge(n, 'Sécurité'), h('span', {class: 'meta'}, n + ' points sur 100')),
      chiffres([[d.coupes.length, 'coupés maintenant'], [d.mois, 'attaques repoussées en 30 jours'], [d.allume ? 'Allumé' : 'Éteint', 'bouclier'], [d.passage ? quandCourt(d.passage) : '—', 'dernier contrôle']]),
      h('h3', {}, 'Ce qui est vérifié'), h('ul', {class: 'raisons-confiance'}, d.controles.map(c => h('li', {class: c.ok ? 'pour' : 'contre'}, icone(c.ok ? 'ok' : 'alerte'), c.t + (c.ok ? '' : ' : pas encore')))),
      h('h3', {}, 'Accès coupés'), d.coupes.length ? h('div', {class: 'liste-suivi'}, d.coupes.map(c => h('div', {class: 'agent-suivi'}, h('strong', {'data-langue-fixe': ''}, c.qui), h('span', {}, c.motif), h('span', {class: 'meta'}, 'Coupé jusqu’au ' + quandCourt(c.jusqua) + (c.fois > 1 ? ' · ' + c.fois + 'e fois' : '')),
        h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async () => { if (!confirm('Rouvrir l’accès de ' + c.qui + ' ?')) return; const {error: e} = await sb.rpc('bouclier_rouvrir', {p_id: c.id}); lire(e ? alerte(erreurLisible(e)) : alerte('Accès rouvert.', 'ok')); }}, 'Rouvrir')))) : h('p', {class: 'meta'}, 'Personne n’est coupé. Tout est calme.'),
      h('p', {class: 'aide'}, 'Celui qui attaque est coupé : 1 heure ou 24 heures, puis plus longtemps, jusqu’à 30 jours. Le site continue pour les autres. Votre compte n’est jamais coupé.'));
  };
  lire(); return z;
}
function blocSurveillance() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), METIER = Object.fromEntries(PORTES.map(([k, , n]) => [k, n.slice(0, -1)]));
  let filtre = 'tous', ouvert = null;
  async function lire(mot) {
    const {data: d, error} = await sb.rpc('membres_surveillance'); if (error || !d) return z.replaceChildren(alerte(error ? erreurLisible(error) : 'La surveillance n’est pas encore installée.', 'info'));
    const M = d.membres, doutes = M.filter(m => m.doutes), susp = M.filter(m => m.statut === 'suspendu'), l = filtre === 'doutes' ? doutes : filtre === 'suspendus' ? susp : M;
    const decider = async (k, faute) => { const {error: e} = await sb.rpc('membre_decider', {p_id: k.id, p_faute: faute}); lire(e ? alerte(erreurLisible(e)) : alerte(faute ? k.points + ' points retirés.' : 'Doute écarté. Aucun point retiré.', 'ok')); };
    const suspendre = async m => { const arret = m.statut !== 'suspendu'; if (!confirm(arret ? 'Suspendre ' + m.nom + ' ? Ses produits seront retirés du marché et cette personne sera prévenue.' : 'Réactiver ' + m.nom + ' ?')) return;
      const {error: e} = await sb.rpc('changer_statut_membre', {p_id: m.id, p_statut: arret ? 'suspendu' : 'actif'}); lire(e ? alerte(erreurLisible(e)) : alerte(arret ? 'Compte suspendu.' : 'Compte réactivé.', 'ok')); };
    const fiche = m => { const perte = m.avant != null && m.note < m.avant ? m.avant - m.note : 0;
      const f = h('details', {class: 'membre-suivi', open: ouvert === m.id, ontoggle: () => { if (f.open) ouvert = m.id; else if (ouvert === m.id) ouvert = null; }}, h('summary', {},
        h('span', {class: 'membre-nom'}, h('strong', {}, m.nom), h('span', {class: 'meta'}, [METIER[m.metier] || m.metier, m.pays, m.statut === 'suspendu' ? 'Suspendu' : m.statut === 'a_verifier' ? 'À vérifier' : null].filter(Boolean).join(' · '))),
        h('span', {class: 'membre-note'}, h('b', {}, m.note + ' / 100'), jauge(m.note, 'Points'), perte ? h('small', {class: 'perte'}, '−' + perte + ' points') : m.doutes ? h('small', {class: 'perte'}, m.doutes + ' à vérifier') : null)),
        h('div', {class: 'pile'}, h('dl', {class: 'fiche-faits'}, ...[['Potentiel', m.potentiel + ' / 100'], ['Application installée', m.installee == null ? 'Pas encore vu' : m.installee ? 'Oui' : 'Non'], ['Dernier passage', quandCourt(m.vu)], ['Inscription', quandCourt(m.inscrit)], ['Produits en ligne', m.produits], ['Commandes', m.commandes]].flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, String(b))])),
          ...m.constats.map(k => h('div', {class: 'constat constat-' + k.statut}, h('p', {}, h('strong', {}, k.texte), h('br'), h('span', {class: 'meta'}, k.agent + ' · ' + quandCourt(k.le) + (k.statut === 'confirme' ? ' · −' + k.points + ' points' : ''))),
            k.statut === 'a_verifier' ? h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit bouton-danger', onclick: () => decider(k, true)}, 'C’est une faute (−' + k.points + ')'), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => decider(k, false)}, 'Ce n’est rien')) : null)),
          h('ul', {class: 'raisons-confiance'}, ...((m.raisons || {}).pour || []).map(t => h('li', {class: 'pour'}, icone('ok'), t)), ...((m.raisons || {}).contre || []).map(t => h('li', {class: 'contre'}, icone('alerte'), t))),
          h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit ' + (m.statut === 'suspendu' ? 'bouton-plein' : 'bouton-danger'), onclick: () => suspendre(m)}, m.statut === 'suspendu' ? 'Réactiver le compte' : 'Suspendre le compte')))); return f; };
    z.replaceChildren(mot || '', chiffres([[M.length, M.length > 1 ? 'membres' : 'membre'], [d.installes, 'avec l’application'], [doutes.length, 'à vérifier'], [susp.length, 'suspendus']]),
      h('div', {class: 'filtres-suivi', role: 'group', 'aria-label': 'Filtrer'}, [['tous', 'Tous'], ['doutes', 'À vérifier'], ['suspendus', 'Suspendus']].map(([k, t]) => h('button', {type: 'button', class: 'bouton bouton-petit' + (filtre === k ? ' bouton-indigo' : ''), 'aria-pressed': String(filtre === k), onclick: () => { filtre = k; lire(); }}, t))),
      l.length ? h('div', {class: 'liste-suivi'}, l.map(fiche)) : h('p', {class: 'meta'}, filtre === 'tous' ? 'Aucun membre pour le moment.' : 'Personne ici. Tout va bien.'),
      h('h3', {}, 'Les contrôleurs'), h('p', {class: 'aide'}, 'Ils passent toutes les 15 minutes, jour et nuit. Ils signalent un doute ; vous seul retirez des points pour faute ou suspendez.'),
      h('div', {class: 'liste-suivi'}, d.agents.map(a => h('div', {class: 'agent-suivi'}, h('strong', {}, a.nom), h('span', {}, a.mission), h('span', {class: 'meta'}, (a.resultat || 'Premier contrôle dans quelques minutes') + (a.passage ? ' · ' + quandCourt(a.passage) : ''))))));
  }
  lire(); return z;
}
// Courbe sobre : la moyenne des examens, jour après jour (donnée déjà calculée par la base). Un seul accent, traits fins.
function courbeProgres(progres) {
  const pts = (progres || []).filter(p => p.note != null);
  if (pts.length < 2) return '';
  const W = 320, H = 92, px = 6, py = 10, n = pts.length;
  const fx = i => px + i * (W - 2 * px) / (n - 1), fy = v => H - py - Math.max(0, Math.min(100, v)) / 100 * (H - 2 * py);
  const ligne = pts.map((p, i) => fx(i).toFixed(1) + ',' + fy(p.note).toFixed(1)).join(' ');
  const aire = 'M' + fx(0).toFixed(1) + ',' + (H - py) + ' L' + ligne.replace(/ /g, ' L') + ' L' + fx(n - 1).toFixed(1) + ',' + (H - py) + ' Z';
  const dernier = Math.round(pts[n - 1].note), jour = t => new Date(t).toLocaleDateString(LOC, {day: '2-digit', month: 'short'});
  const c = h('div', {class: 'courbe-ecole'});
  c.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="Moyenne des examens par jour sur ' + n + ' jours. Dernière : ' + dernier + ' %.">' +
    '<line x1="' + px + '" y1="' + fy(50).toFixed(1) + '" x2="' + (W - px) + '" y2="' + fy(50).toFixed(1) + '" class="courbe-grille"/>' +
    '<path d="' + aire + '" class="courbe-aire"/><polyline points="' + ligne + '" class="courbe-ligne"/>' +
    '<circle cx="' + fx(n - 1).toFixed(1) + '" cy="' + fy(pts[n - 1].note).toFixed(1) + '" r="3" class="courbe-point"/></svg>';
  return h('div', {class: 'carte courbe-bloc'}, h('p', {class: 'meta'}, 'Progression · moyenne des examens par jour'), c,
    h('div', {class: 'courbe-pieds'}, h('span', {class: 'meta'}, jour(pts[0].jour)), h('strong', {}, dernier + ' %'), h('span', {class: 'meta'}, jour(pts[n - 1].jour))));
}
// L'école : les notes viennent de vrais examens, corrigés par la base. Rien n'est estimé.
function blocEcole() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), pc = v => v == null ? '—' : v + ' %';
  (async () => {
    const {data: d, error} = await sb.rpc('ecole_tableau'); if (error || !d) return z.replaceChildren(alerte(error ? erreurLisible(error) : 'L’école n’est pas encore installée.', 'info'));
    const N = d.niveaux || {};
    const branche = b => { const corps = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')); let lu = false;
      const f = h('details', {class: 'membre-suivi', ontoggle: async () => { if (!f.open || lu) return; lu = true; const {data: x, error: e} = await sb.rpc('ecole_branche', {p_id: b.id}); if (e || !x) { lu = false; return corps.replaceChildren(alerte(e ? erreurLisible(e) : 'Rien reçu')); }
        corps.replaceChildren(h('p', {class: 'aide'}, 'Guide : ' + b.guide + '. Sujet : ' + b.sujet + '.'), h('div', {class: 'liste-suivi'}, x.eleves.map(e => h('details', {class: 'membre-suivi eleve'}, h('summary', {}, h('span', {class: 'membre-nom'}, h('strong', {}, 'Élève n° ' + e.id), h('span', {class: 'meta'}, e.niveau)), h('span', {class: 'membre-note'}, h('b', {}, pc(e.note)), jauge(e.note, 'Note'))),
            h('p', {class: 'meta'}, e.lecons + ' leçon(s) apprise(s) · ' + e.examens + ' examen(s) · dernier : ' + quandCourt(e.dernier)), e.memoire ? h('p', {}, h('strong', {}, 'Ce qu’il a retenu : '), e.memoire) : null))),
          h('h3', {}, 'Leçons'), x.lecons.length ? h('div', {class: 'liste-suivi'}, x.lecons.map(l => h('details', {class: 'membre-suivi'}, h('summary', {}, h('span', {class: 'membre-nom'}, h('strong', {}, l.titre), h('span', {class: 'meta'}, 'Source : ' + l.source))), h('p', {}, l.contenu),
            h('ul', {class: 'raisons-confiance'}, (l.questions || []).map(q => h('li', {class: q.reponse ? 'pour' : 'contre'}, icone(q.reponse ? 'ok' : 'alerte'), (q.reponse ? 'Vrai : ' : 'Faux : ') + q.enonce)))))) : h('p', {class: 'meta'}, 'Pas encore de leçon.')); }},
        h('summary', {}, h('span', {class: 'membre-nom'}, h('strong', {}, b.nom), h('span', {class: 'meta'}, b.eleves + ' élèves · ' + b.lecons + ' leçon(s)' + (b.prets ? ' · ' + b.prets + ' prêt(s)' : ''))), h('span', {class: 'membre-note'}, h('b', {}, pc(b.note)), jauge(b.note, 'Moyenne'))), corps); return f; };
    z.replaceChildren(d.examens ? '' : alerte('L’école est installée. Les premiers examens n’ont pas encore eu lieu.', 'info'), chiffres([[d.eleves, 'élèves'], [pc(d.moyenne), 'moyenne'], [d.jour, 'examens en 24 h'], [d.reserve, 'en réserve']]),
      h('ol', {class: 'niveaux-ecole'}, [['Recrue', 'pas encore d’examen'], ['Élève', 'il apprend'], ['Confirmé', 'un examen fort réussi'], ['Avancé', '5 forts, 60 leçons'], ['Prêt', '400 leçons, 15 forts de suite'], ['Maître', '2000 leçons'], ['Inventeur', '5000 leçons, peut inventer']].map(([n, t]) => h('li', {}, h('b', {}, String(N[n] || 0)), h('strong', {}, n), h('span', {class: 'meta'}, t)))),
      courbeProgres(d.progres),
      h('p', {class: 'aide'}, 'Une leçon a toujours une source. L’élève écrit ce qu’il retient, puis répond vrai, faux ou « je ne sais pas » à dix questions, avec sa mémoire seulement. Bonne réponse +1, mauvaise −1, « je ne sais pas » 0 : deviner ne rapporte rien, seul le vrai savoir fait monter la note. Dernier examen : ' + quandCourt(d.dernier) + '.'), h('div', {class: 'liste-suivi'}, (d.branches || []).map(branche)));
  })(); return z;
}
// Les règles s'acceptent avant d'entrer. Si la base ne répond pas, personne n'est mis dehors.
async function reglesAcceptees() { if (moi.role === 'fondateur') return true; const {data, error} = await sb.rpc('mes_regles').then(r => r, e => ({error: e})); return !!error || !data || !!data.accepte_le || (moi.regles = data.version, false); }
const REGLES_COURTES = {tous: ['Je donne mes vraies informations. J’ai 18 ans ou plus.', 'Je respecte les gens : pas d’insulte, pas de menace, pas d’envoi en masse.', 'Pas d’arnaque, de contrefaçon ni de produit interdit par la loi.', 'Pas de robot ni d’IA extérieure sans l’accord écrit de MAKCISS CAPITAL.', 'Si je dépasse les limites, mon compte peut être suspendu. Je peux demander la raison et contester.'],
  acheteur: ['Je paie le vendeur directement. MAKCISS CAPITAL ne garde pas mon argent.', 'Je garde mes droits de consommateur, comme le droit de changer d’avis quand la loi le prévoit.'], vendeur: ['Je vends seulement ce que j’ai le droit de vendre, au prix affiché.', 'J’envoie à temps et je réponds des garanties prévues par la loi.', 'Je paie la commission affichée avant la vente, seulement si la vente est réelle.'],
  livreur: ['Je livre avec soin et je donne une preuve de livraison.', 'J’ai les papiers et les assurances demandés par la loi pour mon activité.'], partenaire: ['Je dis clairement quand je gagne une commission.', 'Ma commission vient d’une vente réelle et confirmée.']};
function afficherRegles() {
  const e = espace(), m = h('div', {'aria-live': 'polite'}), lu = h('input', {type: 'checkbox', required: true}), suite = [...REGLES_COURTES.tous, ...(REGLES_COURTES[['fournisseur', 'usine'].includes(e) ? 'vendeur' : e] || [])];
  racine.replaceChildren(h('main', {class: 'contenu page-regles'}, h('form', {class: 'carte pile', onsubmit: async ev => { ev.preventDefault(); const b = ev.submitter; if (b) b.disabled = true; const {error} = await sb.rpc('regles_accepter', {p_version: moi.regles, p_lu: lu.checked}); if (b) b.disabled = false; if (error) return m.replaceChildren(alerte(erreurLisible(error))); demarrer(); }},
    h('img', {src: 'assets/logo.svg', alt: '', width: 48, height: 48}), h('h1', {}, 'Les règles avant d’entrer'), h('p', {}, 'Elles protègent tout le monde : vous, les autres membres et la plateforme.'), h('ul', {class: 'regles-liste'}, suite.map(t => h('li', {}, icone('ok'), h('span', {}, t)))),
    h('p', {}, h('a', {href: 'conditions.html', target: '_blank', rel: 'noopener'}, 'Lire toutes les règles'), ' · ', h('a', {href: 'confidentialite.html', target: '_blank', rel: 'noopener'}, 'Mes données')),
    h('label', {class: 'regles-case'}, lu, h('span', {}, 'J’ai lu les règles et je les accepte.')), m, h('div', {class: 'actions'}, h('button', {class: 'bouton bouton-plein', type: 'submit'}, 'Accepter et entrer'), h('button', {class: 'bouton', type: 'button', onclick: async () => { await sb.auth.signOut(); location.hash = ''; demarrer(); }}, 'Refuser et sortir')))));
}
// Page d'entrée : une porte fermée se voit tout de suite, avant de remplir quoi que ce soit
async function montrerPortes(form, commerce) {
  const {data: P} = await sb.rpc('portes_ouvertes'); if (!P) return;
  const fermee = r => P[r] === false, zone = document.querySelector('.entree-portes');
  if (zone) zone.querySelectorAll('button[data-porte]').forEach(b => { if (fermee(b.dataset.porte)) { b.disabled = true; b.append(h('small', {}, 'Fermé')); } });
  const choix = [...form.querySelectorAll('input[type=radio][name=role]')], ouverts = choix.filter(i => !fermee(i.value));
  choix.forEach(i => { if (fermee(i.value)) { i.disabled = true; i.closest('label').classList.add('porte-fermee'); i.closest('label').append(h('small', {}, 'Fermé')); } });
  if (commerce ? fermee('vendeur') : choix.length && !ouverts.length) return form.replaceChildren(alerte('Les inscriptions sont fermées pour le moment. Revenez bientôt.', 'info'), h('button', {type: 'button', class: 'bouton', onclick: () => afficherConnexion()}, 'Se connecter'));
  const pris = choix.find(i => i.checked); if (pris && pris.disabled) { ouverts[0].checked = true; ouverts[0].dispatchEvent(new Event('change')); }
}
function blocGardien() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), quand = d => new Date(d).toLocaleString(LOC, {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'});
  const charger = async () => {
    const {data: d, error} = await sb.rpc('gardien_fondateur'); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    const l = (ic, t, x) => h('div', {class: 'entreprise-agent'}, h('strong', {}, iconePro(ic), ' ' + t), h('span', {class: 'meta'}, x));
    z.replaceChildren(l(d.ouvert ? 'ok' : 'alerte', d.ouvert ? 'Commandes ouvertes' : 'Commandes fermées par sécurité', d.passage ? 'Dernier contrôle : ' + quand(d.passage) : 'Premier contrôle dans 5 minutes'),
      l('cadenas', 'Compte obligatoire', 'Personne ne commande sans se connecter. Chacun voit seulement ses commandes.'),
      l('bouclier', d.alertes + ' alerte(s) ouverte(s)', d.suspendus + ' compte(s) suspendu(s) · ' + d.passes + ' blocage(s) terminé(s)'),
      ...(d.liste.length ? d.liste.map(b => h('div', {class: 'carte pile'}, h('strong', {}, b.qui), h('span', {}, b.motif), h('span', {class: 'meta'}, 'Bloqué jusqu’au ' + quand(b.jusqua)),
        h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async () => { if (!confirm('Débloquer ?')) return; const {error: e} = await sb.rpc('gardien_lever', {p_id: b.id}); if (e) return toast(erreurLisible(e)); toast('Débloqué'); charger(); }}, iconePro('ok'), 'Débloquer'))) : [h('p', {class: 'meta'}, 'Aucun blocage en ce moment.')]),
      h('p', {class: 'aide'}, 'Le Gardien ferme les commandes 30 minutes s’il en arrive 25 en 10 minutes. Il bloque un compte qui annule 4 fois en 7 jours, ou plusieurs comptes avec le même téléphone ou la même adresse. Il ne supprime jamais un compte.'));
  };
  charger(); return z;
}
function blocOccasions() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), nb = v => Number(v || 0).toLocaleString(LOC);
  const E = {reperee: 'Repérée', solution: 'Méthode choisie', mesure: 'Fait, on mesure', reussie: 'Réussie', echouee: 'Sans résultat'};
  const G = {peu_vu: 'Produit trop peu vu', demande: 'Demande sans réponse', rayon: 'Rayon à fouiller', fiche: 'Fiche sans espagnol', prix: 'Vu mais pas réservé', membre: 'Inscription pas finie', reservation: 'Client qui attend', publier: 'Produit accepté'};
  sb.rpc('occasions_fondateur').then(({data: d, error}) => {
    if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    const q = d.equipes || {}, e = d.etapes || {}, pas = (ic, n, t, x) => h('li', {class: 'chaine-etape' + (n ? '' : ' zero')}, h('span', {class: 'chaine-num'}, iconePro(ic)), h('span', {}, h('strong', {}, t), h('small', {class: 'meta'}, x)), h('strong', {class: 'chaine-nb'}, nb(n)));
    z.replaceChildren(h('ol', {class: 'chaine'}, pas('loupe', q.or, 'Agents Radar', 'Ils repèrent les occasions dans le marché'), pas('livre', q.oa, 'Agents Académie', 'Ils choisissent la méthode qui a le mieux marché'), pas('actualiser', q.oe, 'Agents Exécution', 'Ils font le travail, une occasion chacun'),
        pas('ok', e.reussie, 'Occasions réussies', nb(e.echouee) + ' sans résultat, l’Académie en tient compte'), pas('billet', d.ventes, 'Ventes payées et prouvées', 'Le seul vrai but')),
      h('p', {class: 'aide'}, nb(d.reserve) + ' agents restent en réserve. Chaque nouvelle occasion en appelle un.'),
      h('h3', {}, 'Occasions en ce moment'), ...(d.liste.length ? d.liste.slice(0, 40).map(x => h('div', {class: 'entreprise-agent'}, h('strong', {}, x.titre), h('span', {}, (G[x.genre] || x.genre) + ' · ' + (E[x.etape] || x.etape)), h('span', {class: 'meta'}, [x.methode, x.preuve !== x.methode ? x.preuve : ''].filter(Boolean).join(' · ')))) : [h('p', {class: 'meta'}, 'Aucune occasion pour l’instant.')]),
      h('details', {}, h('summary', {}, 'Ce que l’Académie a appris'), ...d.methodes.map(x => h('div', {class: 'entreprise-agent'}, h('strong', {}, x.texte), h('span', {class: 'meta'}, x.essais ? nb(x.essais) + ' essai(s) · ' + nb(x.reussites) + ' réussite(s)' : 'Pas encore essayée')))),
      h('p', {class: 'aide'}, 'Une occasion réussie n’est pas une vente. Ces agents ne dépensent rien et ne changent aucun prix : ils vous le proposent.'));
  });
  return z;
}
// Finances : 1 020 ventes payées par semaine. Une commande en attente, annulée ou d'essai ne compte pas.
function blocFinances() {
  const z = h('div', {class: 'carte pile', id: idSection('Mes finances')}, h('p', {class: 'meta'}, 'Chargement…')), e = v => argent(v, 'EUR'), nb = v => Number(v || 0).toLocaleString(LOC);
  sb.rpc('finances_fondateur').then(({data: d, error}) => {
    if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    const V = d.ventes, C = d.commandes, E = d.encaisse, D = d.depenses, li = (t, v) => h('div', {class: 'entreprise-ligne'}, h('span', {}, t), h('strong', {}, v));
    const barre = (t, v, but) => h('div', {}, h('p', {}, h('strong', {}, nb(v)), ' / ' + nb(but) + ' ventes · ' + t), h('div', {class: 'mission-barre', role: 'img', 'aria-label': v + ' / ' + but}, h('span', {style: 'width:' + Math.min(100, 100 * v / but) + '%'})));
    z.replaceChildren(h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('billet'), 'Mes finances'), h('span', {class: 'pastille-resume'}, nb(V.semaine) + ' / ' + nb(d.buts.semaine))),
      h('div', {class: 'entreprise-but'}, barre('cette semaine', V.semaine, d.buts.semaine), barre('aujourd’hui', V.jour, d.buts.jour)),
      h('details', {}, h('summary', {}, 'Mois et année'), barre('ce mois', V.mois, d.buts.mois), barre('cette année', V.annee, d.buts.annee)),
      h('h3', {}, 'Commandes'), li('Prouvées par un prestataire (comptées)', nb(V.total)), li('Dites payées par le vendeur, sans preuve (non comptées)', nb(C.sans_preuve)), li('En attente de paiement (pas des ventes)', nb(C.attente)), li('Livrées', nb(V.livrees)), C.essais ? li('Essais, non comptés', nb(C.essais)) : '',
      h('h3', {}, 'Argent, cette semaine'), li('Valeur des ventes', e(V.valeur)), li('Encaissé par MAKCISS', e(E.semaine)), li('Coût des produits', '− ' + e(E.cout_semaine)), li('Dépenses notées', '− ' + e(D.semaine)), li('Marge nette, avant impôts', e(E.semaine - E.cout_semaine - D.semaine)),
      h('h3', {}, 'Coût pour gagner un client'), li('Publicité payée ÷ clients', d.cac.cout == null ? 'Pas encore de client' : e(d.cac.cout)), li('Nouveaux clients cette semaine', nb(d.cac.clients_semaine)),
      h('details', {}, h('summary', {}, 'Depuis le début'), li('Encaissé', e(E.total)), li('Coût des produits', '− ' + e(E.cout)), li('Dépenses notées', '− ' + e(D.total)), li('Marge nette, avant impôts', e(E.total - E.cout - D.total)), li('Paiements déclarés, à vérifier', e(d.a_verifier)), li('Factures pas encore payées', e(d.impayees)), ...d.activites.map(x => li(x.a + ' · ' + nb(x.n), e(x.m))), ...d.produits.map(x => li('Produit : ' + x.a + ' · ' + nb(x.n), e(x.m)))),
      h('details', {}, h('summary', {}, 'Les 6 dernières semaines'), ...d.semaines.map(x => li('Semaine du ' + new Date(x.le).toLocaleDateString(LOC), nb(x.n) + ' · ' + e(x.m)))),
      d.panier ? h('details', {}, h('summary', {}, 'Si le but est atteint (estimation)'), h('p', {class: 'meta'}, nb(d.buts.semaine) + ' ventes de votre boutique à ' + e(d.panier) + ' en moyenne : ' + e(d.ca_but) + ' encaissés et ' + e(d.marge_but) + ' de marge par semaine, avant publicité et impôts. Sur la vente d’un autre vendeur, vous touchez seulement votre commission.')) : '',
      h('p', {class: 'aide'}, (C.prestataire ? '' : 'Aucun prestataire de paiement n’est encore relié : le compteur reste à 0 tant que rien n’est prouvé. ') + 'Une vente compte seulement quand un prestataire de paiement prouve l’argent. Votre compte en banque n’est pas relié. Notez vos dépenses et votre publicité dans « Mon entreprise ».'));
  });
  return z;
}
// Carte, Apple Pay, Google Pay par Stripe : clé de test, essai réussi, puis vraie clé limitée, puis ouverture
function blocCarte() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), m = h('div'); let tours = 0;
  const charger = async () => { const {data: d, error} = await sb.rpc('stripe_fondateur'); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z); dessiner(d); };
  const etape = (fait, t, ...c) => h('div', {class: 'carte pile'}, h('div', {class: 'ligne'}, h('strong', {}, iconePro(fait ? 'ok' : 'actualiser'), ' ' + t), h('span', {class: 'badge-statut ' + (fait ? 'ok' : 'attente')}, fait ? 'Fait' : 'À faire')), ...c.filter(Boolean));
  const cle = (debut, reel) => { const i = h('input', {type: 'password', autocomplete: 'off', spellcheck: 'false', required: true, placeholder: debut}); return h('form', {class: 'form', onsubmit: async e => { e.preventDefault(); const v = i.value; i.value = ''; if (reel !== /_live_/.test(v)) return m.replaceChildren(alerte('Ici, la clé commence par ' + debut)); const {error} = await sb.rpc('stripe_relier', {p_cle: v}); if (error) return m.replaceChildren(alerte(erreurLisible(error))); m.replaceChildren(alerte('Clé rangée dans le coffre. Stripe la vérifie.', 'ok')); setTimeout(charger, 4000); }}, h('label', {}, 'Clé Stripe', i, h('span', {class: 'aide'}, 'Tapez-la seulement ici, jamais dans une conversation.')), h('button', {type: 'submit', class: 'bouton bouton-petit bouton-indigo'}, 'Enregistrer')); };
  const etat = x => x ? h('p', {class: 'meta'}, {verification: 'Vérification en cours…', pret: 'Clé acceptée par Stripe', refus: 'Stripe a refusé : ' + (x.texte || '')}[x.etat]) : null;
  function dessiner(d) {
    const e1 = d.essai && d.essai.etat === 'pret', e2 = !!d.essai_reussi, e3 = d.reel && d.reel.etat === 'pret';
    if (((d.essai && d.essai.etat === 'verification') || (d.reel && d.reel.etat === 'verification')) && tours++ < 8) setTimeout(charger, 3000);
    if (e1 && !e2 && /carte=retour/.test(location.search) && tours++ < 12) setTimeout(charger, 4000);
    z.replaceChildren(h('p', {}, d.ouvert ? 'Vos clients paient par carte, Apple Pay ou Google Pay. Votre IBAN et votre Bizum ne sont plus montrés pour vos produits.' : 'Le client paie sur la page sécurisée de Stripe. Il ne voit ni votre IBAN ni votre Bizum, et l’argent arrive sur votre compte.'),
      d.a_verifier ? alerte(d.a_verifier + ' paiement(s) à vérifier dans Stripe. Rien n’a été compté.') : '',
      etape(e1, '1. Clé de test', e1 ? null : h('p', {class: 'meta'}, 'Ouvrez votre compte sur stripe.com, restez en mode test, puis copiez la clé secrète de test.'), e1 ? null : h('a', {class: 'bouton bouton-petit bouton-ligne', href: 'https://dashboard.stripe.com/test/apikeys', target: '_blank', rel: 'noopener'}, 'Ouvrir Stripe'), etat(d.essai), e1 ? null : cle('sk_test_', false)),
      etape(e2, '2. Essai sans argent réel', e1 && !e2 ? h('p', {class: 'meta'}, 'Payez 1 € fictif avec la carte de test 4242 4242 4242 4242, une date future et trois chiffres.') : null, e1 ? h('button', {type: 'button', class: 'bouton bouton-petit bouton-indigo', onclick: async ev => { ev.target.disabled = true; const {data: i, error} = await sb.rpc('stripe_essayer'); const x = error ? {erreur: erreurLisible(error)} : await fetch(CFG.supabaseUrl + '/functions/v1/paiement', {method: 'POST', headers: {'Content-Type': 'application/json', apikey: CFG.supabaseAnonKey}, body: JSON.stringify({essai: i})}).then(r => r.json()).catch(() => ({erreur: 'Connexion impossible.'})); if (x.url) location.href = x.url; else { ev.target.disabled = false; m.replaceChildren(alerte(x.erreur)); } }}, 'Faire l’essai') : null, e2 ? h('p', {class: 'meta'}, 'Dernier essai réussi : ' + date(d.essai_reussi)) : null),
      etape(e3, '3. Vraie clé, limitée', e2 && !e3 ? h('p', {class: 'meta'}, 'Dans Stripe, créez une clé limitée avec seulement deux droits en écriture : « Checkout Sessions » et « Webhook Endpoints ». Elle ne peut pas sortir d’argent.') : null, etat(d.reel), e2 && !e3 ? cle('rk_live_', true) : null),
      etape(d.ouvert, '4. Ouvrir aux clients', e3 ? h('button', {type: 'button', class: 'bouton bouton-petit ' + (d.ouvert ? 'bouton-ligne' : 'bouton-plein'), onclick: async () => { const {error} = await sb.rpc('stripe_ouvrir', {p_oui: !d.ouvert}); if (error) return m.replaceChildren(alerte(erreurLisible(error))); charger(); }}, d.ouvert ? 'Fermer la carte' : 'Ouvrir la carte') : null), m,
      h('p', {class: 'aide'}, 'Une vente est comptée une seule fois, quand Stripe la prouve. Stripe garde une commission sur chaque paiement : regardez ses tarifs sur son site.'));
  }
  charger(); return z;
}
// D'où vient l'argent : chaque somme reçue avec sa preuve, et le document à montrer à la banque
const NIVEAU_ORIGINE = {prouve: ['Prouvé par le prestataire', 'Probado por el proveedor de pago'], confirme: ['Confirmé par vous', 'Confirmado por el titular'], sans_preuve: ['Sans preuve du prestataire', 'Sin prueba del proveedor'], note: ['Noté par vous', 'Anotado por el titular']};
function blocOrigine() {
  const an = new Date().getFullYear(), z = h('div', {class: 'pile'}), m = h('div'), du = h('input', {type: 'date', value: an + '-01-01', 'aria-label': 'Du'}), au = h('input', {type: 'date', value: new Date().toISOString().slice(0, 10), 'aria-label': 'Au'});
  let d = null;
  const charger = async () => { const {data, error} = await sb.rpc('origine_argent', {p_du: du.value, p_au: au.value}); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!data) return marquerVide(z); d = data; dessiner(); };
  const totaux = L => { const t = {}; L.forEach(x => { t[x.devise] = (t[x.devise] || 0) + Number(x.montant); }); return Object.entries(t).map(([k, v]) => argent(v, k)).join(' + ') || argent(0, 'EUR'); };
  const sures = () => d.lignes.filter(x => ['prouve', 'confirme'].includes(x.niveau)), autres = () => d.lignes.filter(x => !['prouve', 'confirme'].includes(x.niveau));
  function ligne(x) {
    const mm = h('div'), le = h('input', {type: 'date', required: true, max: new Date().toISOString().slice(0, 10), value: x.banque_le || ''}), ref = h('input', {required: true, minlength: 3, maxlength: 120, value: x.banque_ref || '', placeholder: 'Référence du virement'});
    return h('article', {class: 'carte'}, h('div', {class: 'ligne'}, h('strong', {}, argent(x.montant, x.devise)), h('span', {class: 'meta'}, new Date(x.le).toLocaleDateString(LOC))), h('p', {}, x.pourquoi), h('p', {class: 'meta'}, [x.activite, x.payeur, x.numero].filter(Boolean).join(' · ')),
      h('p', {class: 'meta'}, NIVEAU_ORIGINE[x.niveau][0] + (x.preuve ? ' · ' + x.preuve : '')),
      h('details', {}, h('summary', {}, x.banque_le ? 'Arrivé en banque le ' + new Date(x.banque_le).toLocaleDateString(LOC) : 'Noter l’arrivée en banque'), h('form', {class: 'form', onsubmit: async e => { e.preventDefault(); const {error} = await sb.rpc('banque_noter', {p_ref: x.ref, p_le: le.value, p_reference: ref.value}); if (error) return mm.replaceChildren(alerte(erreurLisible(error))); charger(); }},
        h('label', {}, 'Date sur le relevé', le), h('label', {}, 'Référence sur le relevé', ref, h('span', {class: 'aide'}, 'Jamais d’IBAN ni de numéro de compte ici.')), mm, h('button', {type: 'submit', class: 'bouton bouton-petit bouton-indigo'}, iconePro('ok'), 'Enregistrer'))));
  }
  function document_(es) {
    const T = es ? ['Justificante del origen de los fondos', 'Titular', 'Periodo', 'Importe total justificado', 'Fecha', 'Pagado por', 'Motivo', 'Documento', 'Importe', 'Prueba', 'Llegada al banco', 'Anotado a mano o sin prueba, no incluido en el total', 'Ningún ingreso confirmado en este periodo.', 'Documento preparado por el titular a partir del registro de makcisscapital.com. No es un documento bancario ni fiscal. Adjunte las facturas y los extractos.', 'Imprimir o guardar en PDF', 'Firma']
      : ['Justificatif de l’origine des fonds', 'Titulaire', 'Période', 'Total justifié', 'Date', 'Payé par', 'Pour quoi', 'Document', 'Montant', 'Preuve', 'Arrivée en banque', 'Noté à la main ou sans preuve, non compté dans le total', 'Aucune somme confirmée sur cette période.', 'Document préparé par le titulaire à partir du registre de makcisscapital.com. Ce n’est ni un document bancaire ni un document fiscal. Joignez les factures et les relevés.', 'Imprimer ou enregistrer en PDF', 'Signature'];
    const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c])), j = x => x ? new Date(x).toLocaleDateString(es ? 'es-ES' : 'fr-FR') : '—', I = d.identite || {};
    const MOTS = [['Vente de produits', 'Venta de productos'], ['Affiliation', 'Afiliación'], ['Abonnement', 'Suscripción'], ['Commission sur la vente', 'Comisión por la venta'], ['Commission', 'Comisión'], ['Apport d’affaires', 'Intermediación'], ['Noté par vous', 'Anotado por el titular'], ['Réservation', 'Reserva'], ['Commande', 'Pedido'], ['Facture', 'Factura'], ['Virement', 'Transferencia'], ['Paiement de facture', 'Pago de factura'], ['Programme partenaire', 'Programa asociado']];
    const tr = t => es ? MOTS.reduce((x, [f, e]) => x.split(f).join(e), String(t || '')) : String(t || '');
    const table = L => '<div class="t"><table><thead><tr>' + T.slice(4, 11).map(t => '<th>' + t + '</th>').join('') + '</tr></thead><tbody>' + L.map(x => '<tr>' + [j(x.le), x.payeur ? tr(x.payeur) : '—', tr(x.activite + ' : ' + x.pourquoi), tr(x.numero), argent(x.montant, x.devise), NIVEAU_ORIGINE[x.niveau][es ? 1 : 0] + (x.moyen ? ' · ' + tr(x.moyen) : '') + (x.preuve ? ' · ' + x.preuve : ''), x.banque_le ? j(x.banque_le) + ' · ' + x.banque_ref : '—'].map(v => '<td>' + esc(v) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
    const w = window.open('', '_blank'); if (!w) return m.replaceChildren(alerte('Autorisez l’ouverture de fenêtres pour voir le document.'));
    const S = sures(), A = autres();
    w.document.write('<!doctype html><html lang="' + (es ? 'es' : 'fr') + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + T[0] + '</title><style>body{font-family:system-ui,sans-serif;max-width:960px;margin:24px auto;padding:0 16px;color:#0E1433}h1{font-size:1.35rem;margin:.2rem 0 1rem}.marque{font-weight:800;letter-spacing:.04em;margin:0}.t{overflow-x:auto}table{width:100%;border-collapse:collapse;margin:14px 0;font-size:.84rem}th,td{padding:7px 5px;border-bottom:1px solid #D5D9E8;text-align:left;vertical-align:top}.n{color:#4A5070;font-size:.85rem}.tot{font-size:1.15rem}button{padding:.8rem 1.2rem;border:0;border-radius:12px;background:#1B2150;color:#fff;font:inherit}@media print{button{display:none}.t{overflow:visible}}</style></head><body><p class="marque">MAKCISS CAPITAL</p><h1>' + T[0] + '</h1><p>' + T[1] + ' : <strong>' + esc(I.nom || '—') + '</strong>' + (I.nif ? ' · NIF ' + esc(I.nif) : '') + (I.adresse ? '<br>' + esc(I.adresse) : '') + '</p><p>' + T[2] + ' : ' + j(du.value) + ' – ' + j(au.value) + '</p><p class="tot">' + T[3] + ' : <strong>' + esc(totaux(S)) + '</strong></p>' + (S.length ? table(S) : '<p>' + T[12] + '</p>') + (A.length ? '<h2>' + T[11] + '</h2>' + table(A) : '') + '<p class="n">' + T[13] + '</p><p>' + T[15] + ' : ______________________</p><button onclick="print()">' + T[14] + '</button></body></html>'); w.document.close();
  }
  function dessiner() {
    const S = sures(), A = autres();
    z.replaceChildren(h('div', {class: 'chiffre-origine'}, h('span', {class: 'meta'}, 'Total justifié'), h('strong', {}, totaux(S))), h('p', {class: 'meta'}, 'Qui a payé, pour quoi, et avec quelle preuve. L’argent reste sur votre compte en banque : ici, on garde seulement son histoire.'),
      h('div', {class: 'duo-champs'}, h('label', {}, 'Du', du), h('label', {}, 'Au', au)), h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-plein', onclick: () => document_(true)}, iconePro('billet'), 'Document pour la banque (espagnol)'), h('button', {type: 'button', class: 'bouton bouton-ligne', onclick: () => document_(false)}, iconePro('billet'), 'En français')), m,
      ...(d.lignes.length ? [...S].reverse().concat([...A].reverse()).map(ligne) : [vide('Aucune somme reçue sur cette période', 'La première somme payée apparaîtra ici toute seule, avec sa preuve.')]));
  }
  du.addEventListener('change', charger); au.addEventListener('change', charger); charger(); return z;
}
// Résultats mesurés par département et par agent
function blocPerformances() {
  const z = h('div', {class: 'carte pile', id: idSection('Résultats des agents')}, h('p', {class: 'meta'}, 'Chargement…')), nb = v => Number(v || 0).toLocaleString(LOC);
  sb.rpc('performances_fondateur').then(({data: d, error}) => {
    if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    const phrase = x => x.essais ? nb(x.essais) + ' essai(s) · ' + nb(x.signes) + ' réponse(s) ou visite(s) · ' + nb(x.gagnes) + ' gagné(s)' : nb(x.progres) + ' résultat(s) nouveau(x) en 7 jours';
    z.replaceChildren(h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('trophee'), 'Résultats des agents'), h('span', {class: 'pastille-resume'}, nb(d.depts.reduce((a, x) => a + Number(x.gagnes), 0)) + ' gagné(s)')),
      ...d.depts.map(x => h('div', {class: 'entreprise-agent'}, h('strong', {}, x.nom), h('span', {}, phrase(x)), h('span', {class: 'meta'}, nb(x.actifs) + ' au travail' + (x.alertes ? ' · ' + nb(x.alertes) + ' en alerte' : '')))),
      h('details', {}, h('summary', {}, 'Les 10 agents les plus avancés'), ...(d.agents.length ? d.agents.map(x => h('div', {class: 'entreprise-agent'}, h('strong', {}, x.nom + ' · n° ' + x.id), h('span', {}, phrase(x)))) : [h('p', {class: 'meta'}, 'Aucun essai pour l’instant.')])),
      h('p', {class: 'aide'}, 'Un même essai peut compter pour plusieurs départements : ne les additionnez pas. « Gagné » veut dire une vente ou une affaire conclue.'));
  });
  return z;
}
// Mission : 1 020 ventes par semaine. Seulement des chiffres vrais ; l'hypothèse est dite quand rien n'est encore mesuré.
function blocMission(aller) {
  const z = h('div', {class: 'carte pile', id: idSection('Mission 1020 ventes')}, h('p', {class: 'meta'}, 'Chargement…')), nb = v => Number(v || 0).toLocaleString(LOC);
  const M = {intermediaire: ['accord', 'Intermédiaires', 'Un par marché : relient un acheteur et des vendeurs', 'Affaires du Négociateur'], recruteur: ['loupe', 'Chercheurs de vendeurs', 'Un par secteur et par pays', 'Affaires du Négociateur'], vendeur: ['porte-voix', 'Vendeurs de la boutique', 'Un par produit, par réseau et par façon de dire', 'Ventes et publicités']};
  const ANGLE = {question: 'une question', prix: 'le prix', confiance: 'la confiance', cadeau: 'le cadeau', neuf: 'le neuf', avis: 'demander l’avis', direct: 'le nom du produit'};
  sb.rpc('mission_fondateur').then(({data: d, error}) => {
    if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    const B = d.brigade || {}, total = Object.values(B).reduce((a, x) => a + x.n, 0), max = Math.max(1, ...d.semaines.map(x => x.n));
    z.replaceChildren(h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('trophee'), 'Mission : 1 020 ventes par semaine'), h('span', {class: 'pastille-resume'}, nb(total) + ' agents de vente')),
      h('div', {class: 'entreprise-but'}, h('p', {}, h('strong', {}, nb(d.ventes)), ' vente(s) payée(s) cette semaine · prochain palier : ', h('strong', {}, nb(d.palier))), h('div', {class: 'mission-barre', role: 'img', 'aria-label': d.ventes + ' sur ' + d.palier}, h('span', {style: 'width:' + Math.min(100, 100 * d.ventes / d.palier) + '%'})),
        h('p', {class: 'meta'}, nb(d.visites) + ' visite(s) cette semaine. Il en faut environ ' + nb(d.visites_palier) + ' pour ce palier, ' + nb(d.visites_but) + ' pour 1 020 ventes' + (d.mesure ? ' (votre taux réel : ' : ' (hypothèse, pas encore mesuré : ') + String(d.taux).replace('.', ',') + ' % des visiteurs achètent).')),
      h('button', {type: 'button', class: 'ligne-a-faire', onclick: () => aller('Ventes et publicités')}, h('span', {class: 'ico-a-faire'}, iconePro('partage')), h('strong', {}, nb(d.a_partager)), h('span', {}, 'publicité(s) prête(s) : votre geste du jour'), h('span', {class: 'fleche-a-faire'}, '›')),
      ...Object.entries(M).filter(([k]) => B[k]).map(([k, [i, t, txt, ou]]) => h('details', {class: 'entreprise-service'}, h('summary', {}, iconePro(i), ' ' + t + ' · ' + nb(B[k].travail) + ' / ' + nb(B[k].n) + ' au travail'),
        h('p', {class: 'meta'}, txt + '. Essais : ' + nb(B[k].essais) + ' · ' + (k === 'vendeur' ? 'visites : ' : 'réponses : ') + nb(B[k].signes) + ' · gagnés : ' + nb(B[k].gagnes)),
        ...(d.meilleurs || []).filter(x => x.metier === k).map(x => h('div', {class: 'entreprise-agent'}, h('strong', {}, k === 'vendeur' ? x.titre : x.secteur + ' · ' + x.pays), k === 'vendeur' ? h('span', {class: 'meta'}, (CANAUX[x.canal] || CANAUX.site)[1] + ' · commence par ' + (ANGLE[x.angle] || x.angle)) : null, h('span', {}, x.resultat || 'Premier passage à venir'))),
        h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => aller(ou)}, 'Ouvrir'))),
      h('details', {}, h('summary', {}, 'Les 6 dernières semaines'), ...d.semaines.map(x => h('div', {class: 'entreprise-ligne'}, h('span', {}, 'Semaine du ' + new Date(x.le).toLocaleDateString(LOC)), h('strong', {}, nb(x.n))))),
      h('p', {class: 'aide'}, 'Comment ils apprennent : chaque heure, les vrais résultats sont comptés. Ce qui marche passe devant, ce qui échoue s’arrête 14 jours, puis recommence. Un nouveau produit crée 25 nouveaux agents.'));
  });
  return z;
}
// Caisse : chaque achat, paiement, facture et inscription, avec la part de MAKCISS
function blocCaisse() {
  const z = h('div', {class: 'carte pile', id: idSection('Caisse : tout ce qui passe')}, h('p', {class: 'meta'}, 'Chargement…'));
  const G = {achat: 'chariot', reservation: 'etiquette', facture: 'recu', inscription: 'personne'}, F = [['', 'Tout'], ['achat', 'Achats'], ['facture', 'Commissions'], ['inscription', 'Inscriptions']]; let choix = '';
  sb.rpc('caisse_fondateur').then(({data: d, error}) => {
    if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    const liste = h('div', {class: 'pile'}), barre = h('div', {class: 'cc-onglets'});
    const dessiner = () => { barre.replaceChildren(...F.map(([k, t]) => h('button', {type: 'button', class: 'cc-onglet' + (k === choix ? ' actif' : ''), onclick: () => { choix = k; dessiner(); }}, t)));
      const l = d.fil.filter(x => !choix || x.genre === choix || (choix === 'achat' && x.genre === 'reservation'));
      liste.replaceChildren(...(l.length ? l.map(x => h('div', {class: 'entreprise-ligne'}, h('span', {}, iconePro(G[x.genre]), ' ', h('strong', {}, x.titre), h('small', {class: 'meta', style: 'display:block'}, [x.detail, new Date(x.le).toLocaleString(LOC, {dateStyle: 'short', timeStyle: 'short'}), x.etat].filter(Boolean).join(' · '))),
        x.montant != null ? h('span', {style: 'text-align:right'}, x.essai ? h('strong', {style: 'display:block'}, 'Essai, non compté') : [x.genre === 'facture' ? null : argent(x.montant, x.devise), h('strong', {style: 'display:block'}, 'Ma part : ' + argent(x.part, x.devise))],
          h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async ev => { if (!confirm(x.essai ? 'Compter cette ligne comme réelle ?' : 'C’est un essai ? Il ne comptera plus dans les ventes ni dans l’argent.')) return; ev.currentTarget.disabled = true; const {error: er} = await sb.rpc('marquer_essai', {p_ref: x.ref, p_oui: !x.essai}); if (er) return toast(erreurLisible(er)); x.essai = !x.essai; toast('Fait'); dessiner(); }}, x.essai ? 'C’est réel' : 'C’est un essai')) : null)) : [h('p', {class: 'meta'}, 'Rien ici.')])); };
    dessiner();
    z.replaceChildren(h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('billet'), 'Caisse : tout ce qui passe')),
      h('div', {class: 'accueil-chiffres'}, ...[[d.prevue, 'ma part, ventes payées en cours'], [d.a_recevoir, 'commissions à recevoir'], [d.recue, 'gagné']].map(([v, t]) => h('div', {class: 'accueil-chiffre'}, h('strong', {}, argent(v, 'EUR')), h('span', {}, t)))), barre, liste,
      h('p', {class: 'aide'}, 'Votre part vient des ventes : 5 % (Gratuit), 3 % (Pro) ou 1,5 % (Entreprise), et toute la marge sur votre boutique. S’inscrire reste gratuit.'));
  });
  return z;
}
function blocEntreprise(aller) {
  const z = h('div', {class: 'carte pile', id: idSection('Mon entreprise')}, h('p', {class: 'meta'}, 'Chargement…')), eur = v => argent(v, 'EUR');
  const ICO = {Direction: 'boussole', Finances: 'billet', Ventes: 'accord', 'Publicité': 'porte-voix', Recherche: 'loupe', 'Académie': 'livre', 'Contrôle': 'bouclier'};
  async function charger(ouvert) {
    const {data: d, error} = await sb.rpc('entreprise_fondateur'); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    const gens = d.services.flatMap(x => x.gens), actifs = gens.filter(g => g.actif).length, pct = d.depense ? Math.max(0, Math.min(100, Math.floor(100 * d.gagne / d.depense))) : 0, suivant = d.paliers.findIndex(p => !(p.but > 0 && p.fait >= p.but)), m = h('div');
    const f = h('form', {class: 'form', onsubmit: async e => {
        e.preventDefault(); const v = new FormData(f), n = Number(String(v.get('montant')).replace(/\s/g, '').replace(',', '.'));
        if (!(n > 0)) return m.replaceChildren(alerte('Écrivez le montant en chiffres, par exemple 250'));
        const {error: er} = await sb.rpc('livre_ajouter', {p_type: v.get('type') === 'publicite' ? 'depense' : v.get('type'), p_categorie: v.get('type') === 'publicite' ? 'publicite' : 'autre', p_libelle: v.get('libelle'), p_montant: n}); if (er) return m.replaceChildren(alerte(erreurLisible(er))); toast('Noté'); charger(true);
      }}, h('label', {}, 'Quoi ?', h('select', {name: 'type'}, h('option', {value: 'depense'}, 'J’ai dépensé'), h('option', {value: 'publicite'}, 'J’ai payé de la publicité'), h('option', {value: 'gain'}, 'J’ai gagné (hors de l’application)'))),
      h('label', {}, 'Pour quoi ?', h('input', {name: 'libelle', required: true, minlength: 2, maxlength: 120, placeholder: 'Ordinateur'})), h('label', {}, 'Combien, en euros ?', h('input', {name: 'montant', required: true, inputmode: 'decimal', maxlength: 12, placeholder: '250'})), m, h('button', {class: 'bouton bouton-plein'}, 'Noter'));
    z.replaceChildren(...[h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('immeuble'), 'Mon entreprise'), h('span', {class: 'pastille-resume'}, actifs + ' / ' + gens.length + ' au travail')),
      d.depense ? h('div', {class: 'entreprise-but'}, h('p', {}, h('strong', {}, eur(d.gagne)), ' regagnés sur ' + eur(d.depense)), h('div', {class: 'mission-barre', role: 'img', 'aria-label': pct + ' %'}, h('span', {style: 'width:' + pct + '%'})),
          h('p', {class: 'meta'}, d.reste > 0 ? 'Il manque ' + eur(d.reste) + (d.ventes_a_faire ? ' : environ ' + d.ventes_a_faire + ' vente(s), à ' + eur(d.marge) + ' de marge chacune, avant impôts.' : '.') : 'Tout est regagné. Maintenant, on grandit.'))
        : h('p', {}, 'Notez ce que vous avez dépensé (ordinateur, domaine…). Toute l’équipe travaille d’abord à le regagner.'),
      d.cap ? h('div', {class: 'entreprise-cap'}, h('p', {class: 'meta'}, 'Le cap du Visionnaire'), h('p', {}, h('strong', {}, d.cap.constat)), h('button', {type: 'button', class: 'bouton bouton-plein', onclick: () => aller(d.cap.section)}, d.cap.action), d.cap.horizon ? h('p', {class: 'meta'}, d.cap.horizon) : null) : null,
      h('div', {class: 'entreprise-ligne'}, h('span', {}, h('strong', {}, 'Proposer l’application aux commerces'), h('small', {class: 'meta'}, ' · carnet, reçus, dettes, appels')), h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: async () => { const txt = '¿Tiene un comercio? Lleve sus ventas, recibos y lo que le deben en el móvil, gratis: ' + location.origin + '/petit-commerce.html?l=es'; try { if (navigator.share) await navigator.share({text: txt}); else { await navigator.clipboard.writeText(txt); toast('Message copié : collez-le'); } } catch (e) {} }}, iconePro('partage'), 'Partager')),
      h('details', {open: ouvert || !d.depense ? true : null}, h('summary', {}, 'Dépenses et gains'), f, ...d.livre.map(l => h('div', {class: 'entreprise-ligne'}, h('span', {}, l.libelle, h('small', {class: 'meta'}, ' · ' + new Date(l.le).toLocaleDateString(LOC))), h('strong', {}, (l.type === 'gain' ? '+ ' : '− ') + eur(l.montant)),
          h('button', {type: 'button', class: 'bouton bouton-petit bouton-ligne', 'aria-label': 'Annuler ' + l.libelle, onclick: async () => { if (!confirm('Annuler « ' + l.libelle + ' » ?')) return; const {error: er} = await sb.rpc('livre_annuler', {p_id: l.id}); if (er) return toast(erreurLisible(er)); charger(true); }}, 'Annuler'))),
        ...d.gains.map(g => h('div', {class: 'entreprise-ligne'}, h('span', {}, g.source + (g.libelle ? ' : ' + g.libelle : ''), h('small', {class: 'meta'}, ' · ' + new Date(g.le).toLocaleDateString(LOC))), h('strong', {}, '+ ' + eur(g.montant)))),
        h('p', {class: 'meta'}, 'Les ventes payées et les commissions reçues dans l’application s’ajoutent seules : ne les notez pas ici.')),
      h('details', {}, h('summary', {}, 'Les paliers pour grandir'), ...d.paliers.map((p, i) => { const ok = p.but > 0 && p.fait >= p.but; return h('div', {class: 'chemin-etape' + (ok ? ' fait' : i === suivant ? ' suivante' : '')}, h('span', {class: 'chemin-num'}, ok ? iconePro('ok') : String(i + 1)), h('div', {}, h('strong', {}, p.titre), h('p', {class: 'meta'}, p.but > 0 ? (p.code === 'vendeurs10' ? p.fait + ' / ' + p.but : eur(p.fait) + ' / ' + eur(p.but)) : 'Notez d’abord vos dépenses'))); })),
      h('details', {}, h('summary', {}, 'Mes travailleurs, par service'), ...d.services.map(x => h('details', {class: 'entreprise-service'}, h('summary', {}, iconePro(ICO[x.nom] || 'robot'), ' ' + x.nom + ' · ' + x.gens.filter(g => g.actif).length + ' / ' + x.gens.length),
        ...x.gens.map(g => h('div', {class: 'entreprise-agent'}, h('strong', {}, g.nom), h('span', {class: 'meta'}, g.poste), h('span', {}, g.resultat || 'Pas encore passé'), h('small', {class: 'meta'}, g.quand ? new Date(g.quand).toLocaleString('fr-FR', {dateStyle: 'short', timeStyle: 'short'}) : ''))))))].filter(Boolean));
  }
  charger(); return z;
}
// Mes appels : une seule offre, une entreprise après l'autre, et les vrais chiffres des 14 premiers jours
const PAROLES_APPEL = {
  fr: ['Français', e => 'Bonjour, je suis Mak, de MAKCISS CAPITAL. Un acheteur public cherche en ce moment : ' + e.marche + '. Il faut répondre avant le ' + e.fin + '. L’avis est public et gratuit. Mon travail, c’est de vous aider à réunir les documents demandés. Vous ne payez rien maintenant : ' + e.pct + ' % seulement si vous gagnez. Est-ce que ce marché vous intéresse ?', 'Si oui : « Je vous envoie un accord d’une page à lire et à signer, et l’avis officiel juste après. Sur quel email ou numéro ? »'],
  es: ['Espagnol', e => 'Hola, soy Mak, de MAKCISS CAPITAL. Un comprador público busca ahora mismo: ' + e.marche + '. Hay que responder antes del ' + e.fin + '. El anuncio es público y gratuito. Mi trabajo es ayudarle a reunir los documentos que piden. No paga nada ahora: ' + e.pct + ' % solo si gana. ¿Le interesa este contrato?', 'Si dice que sí: «Le envío un acuerdo de una página para leer y firmar, y el anuncio oficial justo después. ¿A qué correo o número?»'],
  en: ['Anglais', e => 'Hello, I am Mak from MAKCISS CAPITAL. A public buyer is looking for this right now: ' + e.marche + '. The answer is due before ' + e.fin + '. The notice is public and free. My job is to help you gather the requested documents. You pay nothing now: ' + e.pct + '% only if you win. Are you interested in this contract?', 'If yes: “I will send you a one-page agreement to read and sign, and the official notice right after. Which email or number?”'],
};
const RAISONS_NON = ['Pas intéressé', 'Pas le bon produit', 'Date trop proche', 'Commission refusée', 'Répond déjà sans aide', 'Autre'];
function blocAppels() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), LANG_LOC = {fr: 'fr-FR', es: 'es-ES', en: 'en-GB'};
  const date = (d, l) => new Date(d + (d.length === 10 ? 'T12:00:00' : '')).toLocaleDateString(LANG_LOC[l] || LOC, {day: 'numeric', month: 'long'});
  const officiel = u => /^https:\/\//.test(u || '');
  const lienAccord = j => 'https://makcisscapital.com/accord.html#' + j;
  let passes = new Set();
  const charger = async () => {
    const {data: d, error} = await sb.rpc('appels_du_jour');
    if (error) return z.replaceChildren(alerte(erreurLisible(error)));
    if (!d) return marquerVide(z);
    dessiner(d);
  };
  function suivi(d) {
    const jauge = (n, but, t) => h('li', {}, h('strong', {}, n + ' / ' + but), h('span', {}, t), h('div', {class: 'revue-barre', role: 'progressbar', 'aria-label': t, 'aria-valuemin': 0, 'aria-valuemax': but, 'aria-valuenow': Math.min(n, but)}, h('span', {style: 'width:' + Math.min(100, Math.round(n / but * 100)) + '%'})));
    const fini = d.jour >= 14, bilan = d.signes >= 3 ? 'Objectif atteint : continuez avec cette offre.' : fini ? 'Les 14 jours sont finis, avec ' + d.signes + ' accord(s) signé(s). Regardez les raisons des « non » avant de continuer.' : '';
    return h('section', {class: 'carte pile'}, h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('appel'), 'Mes 14 jours d’appels'), h('span', {class: 'pastille-resume'}, d.jour ? 'Jour ' + d.jour : 'Commence au premier appel')),
      h('ul', {class: 'appels-jauges'}, jauge(d.appelees, 30, 'entreprises appelées'), jauge(d.oui, 10, 'intéressées'), jauge(d.signes, 3, 'accords signés')),
      bilan ? h('p', {role: 'status'}, h('strong', {}, bilan)) : null,
      d.raisons.length ? h('details', {}, h('summary', {}, 'Pourquoi elles disent non'), h('ul', {}, d.raisons.map(r => h('li', {}, r.raison + ' : ' + r.n)))) : null);
  }
  function aSigner(l) {
    return h('section', {class: 'carte pile'}, h('div', {class: 'bloc-tete'}, h('h2', {}, 'Elles ont dit oui : envoyez l’accord')), ...l.map(k => {
      const T = {fr: 'Bonjour, comme convenu, voici l’accord à lire et à signer. Vous recevez l’avis officiel juste après : ', es: 'Hola, como acordamos, aquí está el acuerdo para leer y firmar. Recibirá el anuncio oficial justo después: ', en: 'Hello, as agreed, here is the agreement to read and sign. You receive the official notice right after: '}[k.langue] + lienAccord(k.jeton);
      return h('div', {class: 'bloc-appel'}, h('strong', {'data-pas-traduire': ''}, k.entreprise), h('p', {class: 'meta'}, (k.vu_le ? 'Page ouverte le ' + date(k.vu_le) : 'Pas encore ouverte') + ' · avant le ' + date(k.date_limite)),
        h('div', {class: 'boutons'}, h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: async () => { try { if (navigator.share) await navigator.share({text: T}); else { await navigator.clipboard.writeText(T); toast('Message copié'); } } catch (e) {} }}, iconePro('partage'), 'Envoyer le lien'),
          h('a', {class: 'bouton bouton-petit', href: lienAccord(k.jeton).replace('#', '?apercu=1#'), target: '_blank', rel: 'noopener'}, iconePro('oeil'), 'Voir l’accord')));
    }));
  }
  function numero(e) {
    const c = h('input', {type: 'tel', required: true, maxlength: 22, autocomplete: 'off', placeholder: '+33 …', 'aria-label': 'Numéro de ' + e.entreprise}), er = h('div');
    return h('form', {class: 'pile', onsubmit: async x => {
      x.preventDefault(); const {error} = await sb.rpc('noter_numero', {p_accord: e.accord_id, p_telephone: c.value});
      if (error) return er.replaceChildren(alerte(erreurLisible(error))); charger();
    }}, h('p', {class: 'meta'}, 'Pas de numéro sûr. Prenez-le sur le site officiel de l’entreprise, puis écrivez-le ici.'), h('div', {class: 'ligne'}, c, h('button', {class: 'bouton bouton-petit bouton-plein'}, 'Garder')),
      h('a', {href: 'https://www.google.com/search?q=' + encodeURIComponent('"' + e.entreprise + '" téléphone'), target: '_blank', rel: 'noopener'}, 'Chercher son numéro'), er);
  }
  function resultat(e) {
    const bloc = h('div', {class: 'apres-appel'}), note = h('input', {type: 'text', maxlength: 240, placeholder: 'Nom de la personne, à retenir… (facultatif)', 'aria-label': 'Note sur l’appel'}), non = h('div', {class: 'boutons', hidden: true});
    const dire = async (r, raison) => {
      const tous = bloc.querySelectorAll('button'); tous.forEach(b => { b.disabled = true; });
      const {error} = await sb.rpc('noter_appel', {p_affaire: e.affaire_id, p_resultat: r, p_note: [raison, note.value.trim()].filter(Boolean).join(' · ') || null});
      if (error) { tous.forEach(b => { b.disabled = false; }); return toast(erreurLisible(error)); }
      toast({oui: 'Noté. L’accord est prêt à envoyer, en haut.', rappeler: 'Noté. Elle revient demain.', non: 'Noté. On ne la dérange plus.', mauvais: 'Noté. Ce numéro est écarté.'}[r]); charger();
    };
    non.append(...RAISONS_NON.map(r => h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => dire('non', r)}, r)));
    bloc.append(h('strong', {}, 'Qu’a-t-elle répondu ?'), note, h('div', {class: 'boutons'}, ...[['pouce', 'Intéressée', () => dire('oui')], ['sablier', 'À rappeler', () => dire('rappeler')], ['croix', 'Non', () => { non.hidden = !non.hidden; }], ['alerte', 'Mauvais numéro', () => dire('mauvais')]].map(([i, t, f]) => h('button', {type: 'button', class: 'bouton bouton-petit', onclick: f}, iconePro(i), t))), non);
    return bloc;
  }
  function fiche(e, reste) {
    const parole = h('div'), choix = h('select', {'aria-label': 'Langue de l’appel', onchange: () => dire()}, ...Object.entries(PAROLES_APPEL).map(([k, v]) => h('option', {value: k}, v[0])));
    choix.value = PAROLES_APPEL[e.langue] ? e.langue : 'fr';
    const dire = () => { const l = choix.value, P = PAROLES_APPEL[l]; parole.replaceChildren(h('p', {lang: l, 'data-pas-traduire': ''}, P[1]({marche: e.marche, fin: date(e.date_limite, l), pct: String(e.pct).replace('.', l === 'en' ? '.' : ',')})), h('p', {lang: l, class: 'meta', 'data-pas-traduire': ''}, P[2])); };
    dire();
    const jours = Math.round((new Date(e.date_limite + 'T12:00:00') - Date.now()) / 864e5);
    const sur = e.avis === 'correspond' ? ['avis-sure', 'Semble convenir'] : ['avis-a_verifier', 'À vérifier au téléphone'];
    return h('article', {class: 'carte pile fiche-appel'},
      h('div', {class: 'bloc-tete'}, h('h2', {'data-pas-traduire': ''}, e.entreprise), h('span', {class: 'pastille-resume ' + sur[0]}, sur[1])),
      e.ouvert_le ? h('p', {}, h('strong', {}, 'A ouvert l’accord le ' + date(e.ouvert_le) + ', sans signer.')) : null,
      e.a_rappeler ? h('p', {}, h('strong', {}, 'Vous aviez noté : à rappeler.')) : null,
      h('dl', {class: 'appel-faits'}, h('dt', {}, 'Achat'), h('dd', {'data-pas-traduire': ''}, e.marche), h('dt', {}, 'Acheteur'), e.acheteur ? h('dd', {'data-pas-traduire': ''}, e.acheteur) : h('dd', {}, 'Voir l’avis'), h('dt', {}, 'Date limite'), h('dd', {}, date(e.date_limite) + ' · ' + jours + ' jours'), h('dt', {}, 'Source'), h('dd', {}, officiel(e.lien) ? h('a', {href: e.lien, target: '_blank', rel: 'noopener'}, 'Avis officiel') : 'Lien absent : ne promettez rien')),
      e.telephone ? h('div', {class: 'pile'}, h('a', {class: 'bouton bouton-plein', href: 'tel:' + e.telephone.replace(/[^+0-9]/g, '')}, iconePro('appel'), 'Appeler', ' ' + e.telephone),
        h('p', {class: 'meta'}, officiel(e.numero_source) ? ['Numéro lu sur', ' ', h('a', {href: e.numero_source, target: '_blank', rel: 'noopener'}, new URL(e.numero_source).hostname), '. ', 'Demandez d’abord si c’est la bonne entreprise.'] : 'Numéro sans page source. Demandez d’abord si c’est la bonne entreprise.')) : numero(e),
      h('details', {open: true}, h('summary', {}, 'Quoi dire'), h('div', {class: 'pile'}, choix, parole)),
      e.raison ? h('details', {}, h('summary', {}, 'Pourquoi cette entreprise'), h('p', {}, e.raison), h('p', {class: 'meta'}, 'Avis écrit par l’IA : à confirmer pendant l’appel.')) : null,
      e.telephone ? resultat(e) : null,
      reste > 1 ? h('button', {type: 'button', class: 'bouton bouton-ligne', onclick: () => { passes.add(e.accord_id); dessiner(dernier); }}, 'Passer à la suivante') : null);
  }
  let dernier = null;
  function dessiner(d) {
    dernier = d;
    let l = d.liste.filter(e => !passes.has(e.accord_id)); if (!l.length && d.liste.length) { passes = new Set(); l = d.liste; }
    const avec = d.liste.filter(e => e.telephone).length;
    z.replaceChildren(...[suivi(d), d.a_signer.length ? aSigner(d.a_signer) : null,
      l.length ? fiche(l[0], d.liste.length) : h('p', {class: 'carte'}, 'Aucune entreprise à appeler aujourd’hui. Les agents cherchent les prochaines.'),
      l.length > 1 ? h('details', {class: 'carte'}, h('summary', {}, 'Toute la liste : ' + d.liste.length + ' entreprises, ' + avec + ' avec numéro'),
        h('div', {}, d.liste.map(e => h('button', {type: 'button', class: 'ligne-a-faire', onclick: () => { passes = new Set(d.liste.filter(x => x !== e).map(x => x.accord_id)); dessiner(d); z.querySelector('.fiche-appel').scrollIntoView({block: 'start'}); }}, h('span', {class: 'ico-a-faire'}, iconePro(e.telephone ? 'appel' : 'loupe')), h('strong', {'data-pas-traduire': ''}, e.entreprise), h('span', {}, 'avant le ' + date(e.date_limite)), h('span', {class: 'fleche-a-faire'}, '›'))))) : null].filter(Boolean));
  }
  charger(); return z;
}
// Aujourd'hui : les gestes qui peuvent rapporter, à refaire chaque jour, et ce que chacun donne vraiment
function blocPlan(aller) {
  const z = h('div', {class: 'carte pile'}, h('p', {class: 'meta'}, 'Chargement…'));
  sb.rpc('plan_du_jour').then(({data: d, error}) => {
    if (error) return z.replaceChildren(alerte(erreurLisible(error)));
    if (!d) return marquerVide(z);
    const R = Object.fromEntries((d.recettes || []).map(r => [r.code, r]));
    const G = [['tournee', 'repere', 'Aller voir des commerces', 'Phrase en espagnol prête', () => aller('Ma tournée des commerces')], ['appels', 'appel', 'Appeler des vendeurs', d.a_appeler + ' à appeler', () => aller('Mes appels')], ['annonces', 'partage', 'Partager des annonces', 'Produits et matériel', () => aller('Ventes et publicités')],
      ['demandes', 'loupe', 'Partager « Je cherche »', 'But : 1 demande reçue', () => aller('Ce que les gens cherchent')], ['boutique', 'boutique', 'Mettre un produit en vente', d.cle_cj ? 'Choisir dans la liste CJ' : 'Il manque la clé CJ', () => aller('Produits CJ (vente sans stock)')]].filter(([c]) => R[c]);
    const faits = G.filter(([c]) => R[c].aujourdhui >= R[c].objectif).length;
    const tete = x => h('tr', {}, ...x.map(t => h('th', {scope: 'col'}, t)));
    z.replaceChildren(h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('actualiser'), 'À refaire chaque jour'), h('span', {class: 'pastille-resume'}, faits + ' / ' + G.length)),
      d.ouverts ? h('button', {type: 'button', class: 'ligne-a-faire', onclick: () => aller('Mes appels')}, h('span', {class: 'ico-a-faire'}, iconePro('oeil')), h('strong', {}, String(d.ouverts)), h('span', {}, 'entreprise(s) ont ouvert l’accord : appelez-les d’abord'), h('span', {class: 'fleche-a-faire'}, '›')) : null,
      ...G.map(([c, i, t, s, f]) => { const r = R[c], ok = r.aujourdhui >= r.objectif; return h('div', {class: 'chemin-etape' + (ok ? ' fait' : ' suivante')}, h('span', {class: 'chemin-num'}, iconePro(ok ? 'ok' : i)), h('div', {}, h('strong', {}, t), h('p', {class: 'meta'}, r.aujourdhui + ' / ' + r.objectif + ' aujourd’hui · ' + s)), h('button', {type: 'button', class: 'bouton bouton-petit' + (ok ? '' : ' bouton-plein'), onclick: f}, 'Ouvrir')); }),
      h('details', {}, h('summary', {}, 'Ce qui rapporte vraiment'), h('table', {class: 'table-recettes'}, h('thead', {}, tete(['Façon', 'Essais', 'Intérêt', 'Gagnés'])), h('tbody', {}, d.recettes.map(r => h('tr', {}, h('th', {scope: 'row'}, r.nom), h('td', {}, String(r.essais)), h('td', {}, String(r.signes)), h('td', {}, String(r.gagnes))))))),
      h('details', {}, h('summary', {}, 'Leçons de l’Académie'), ...(d.lecons.length ? d.lecons.map(l => { const u = (/Source : (https:\/\/\S+)/.exec(l.contenu) || [])[1]; return h('p', {}, u ? h('a', {href: u, target: '_blank', rel: 'noopener'}, l.titre) : l.titre, h('span', {class: 'meta'}, ' · ' + l.source)); }) : [h('p', {class: 'meta'}, 'Les prochaines leçons arrivent demain matin.')])),
      h('details', {}, h('summary', {}, 'Registre · ' + d.trace.lignes + ' événement(s) · ' + (d.trace.anomalies ? d.trace.anomalies + ' anomalie(s)' : 'intact')), h('div', {class: 'equipe-fil'}, d.journal.map(j => h('p', {class: 'equipe-bulle'}, h('strong', {}, j.acteur), h('span', {}, [j.action, j.cible, j.detail].filter(Boolean).join(' · ')), h('small', {}, new Date(j.le).toLocaleString('fr-FR', {dateStyle: 'short', timeStyle: 'short'})))))));
  });
  return z;
}
// L'équipe : chaque agent passe son travail au suivant ; à la fin, une annonce vraie à partager, dont on mesure le résultat
function blocEquipe() {
  const z = h('div', {class: 'carte pile'}, h('p', {class: 'meta'}, 'Chargement…'));
  const charger = async () => {
    const [{data: d, error}, {data: q}] = await Promise.all([sb.rpc('equipe_fondateur'), sb.rpc('equipe_salon')]);
    if (error) return z.replaceChildren(alerte(erreurLisible(error)));
    if (!d) return marquerVide(z);
    const e = d.etapes || {}, min = d.dernier ? Math.max(0, Math.round((Date.now() - new Date(d.dernier)) / 60000)) : null;
    // On montre le travail fait, pas la file d'attente : une file vide se lisait « 0 », comme si l'agent dormait.
    const v = k => e[k] || 0, sorties = v('a_partager') + v('partagee') + v('ecartee'), ecrites = v('redigee') + v('verifiee') + sorties, file = v('selectionnee') + v('redigee');
    const C = [['boussole', 'Radars', d.achats, 'achats lus'], ['loupe', 'Sélectionneur', ecrites + v('selectionnee'), 'produits choisis'], ['stylo', 'Rédacteur', ecrites, 'annonces écrites'], ['bouclier', 'Vérificateur', v('verifiee') + sorties, 'vérifiées'], ['personne', 'Chef d’équipe', v('a_partager'), 'prêtes pour vous'], ['partage', 'Vous', v('partagee'), 'partagées'], ['billet', 'Résultat', d.depots, 'dépôts']];
    z.replaceChildren(h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('robot'), 'L’équipe au travail'), h('span', {class: 'pastille-resume'}, d.agents + ' agents · ' + (min === null ? '—' : min < 1 ? 'à l’instant' : 'il y a ' + min + ' min'))),
      h('ol', {class: 'equipe-chaine'}, C.map(([i, n, v, t]) => h('li', {}, h('span', {class: 'chemin-num'}, iconePro(i)), h('strong', {}, String(v)), h('span', {}, n), h('small', {}, t)))),
      h('p', {class: 'aide'}, (file ? file + ' en préparation en ce moment. ' : 'Aucun retard chez les agents. ') + (v('partagee') ? '' : v('a_partager') ? 'Vous n’avez encore partagé aucune annonce : c’est pour cela que le résultat reste à 0.' : '')),
      q ? h('ol', {class: 'equipe-chaine'}, [['loupe', q.etudies, 'Acheteurs', 'étudiés'], ['boutique', q.vendeurs, 'Vendeurs', 'trouvés'], ['stylo', q.proposes, 'Propositions', 'écrites'], ['bulle', q.ecrits, 'Vendeurs', 'contactés'], ['ok', q.reponses, 'Réponses', 'notées']].map(([i, v, n, t]) => h('li', {}, h('span', {class: 'chemin-num'}, iconePro(i)), h('strong', {}, String(v)), h('span', {}, n), h('small', {}, t)))) : null,
      q ? h('details', {class: 'equipe-salon'}, h('summary', {}, 'Ce que les agents se disent · ' + q.aujourdhui + ' messages en 24 h'), h('div', {class: 'equipe-fil'}, q.messages.length ? q.messages.map(m => h('p', {class: 'equipe-bulle'}, h('strong', {}, m.de + ' → ' + m.pour), h('span', {}, m.texte), h('small', {}, new Date(m.cree_le).toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'})))) : h('p', {class: 'meta'}, 'Pas encore de message.'))) : null,
      d.taches.length ? h('p', {}, 'Partagez une annonce. Si un propriétaire dépose son matériel grâce à elle, vous le verrez ici.') : h('p', {class: 'meta'}, 'L’équipe prépare les prochaines annonces.'),
      ...d.taches.map(t => {
        const entier = t.texte + ' ' + t.lien;
        const fini = async s => { const {error: er} = await sb.rpc('tache_equipe', {p_id: t.id, p_etape: s}); if (er) return toast(erreurLisible(er)); charger(); };
        return h('article', {class: 'equipe-tache'}, h('strong', {}, t.produit), h('p', {class: 'meta'}, t.nb + ' achats ouverts · ' + t.nb_pays + ' pays'),
          h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: async () => {
              try { if (navigator.share) await navigator.share({text: entier}); else { await navigator.clipboard.writeText(entier); toast('Annonce copiée : collez-la où vous voulez'); } fini('partagee'); } catch (x) {}
            }}, iconePro('partage'), 'Partager'),
            h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => fini('ecartee')}, 'Une autre')),
          h('details', {}, h('summary', {}, 'Lire l’annonce et le travail de l’équipe'), h('p', {style: 'white-space:pre-line;overflow-wrap:anywhere'}, entier), h('ul', {class: 'meta'}, t.journal.slice(-5).map(j => h('li', {}, j.agent + ' : ' + j.fait)))));
      }));
  };
  charger(); const minuteur = setInterval(() => { if (z.dataset.vu && !z.isConnected) return clearInterval(minuteur); if (z.isConnected) z.dataset.vu = '1'; if (!document.hidden && z.isConnected && !z.querySelector('.equipe-tache details[open]')) { const f = z.querySelector('.equipe-fil'); if (!f || f.scrollTop < 5) charger(); } }, 60000);
  return z;
}
// Ce que les gens cherchent : demandes reçues, recherches sans réponse, produits les plus voulus
function blocBesoins() {
  const z = h('div', {class: 'pile'});
  const charger = async () => {
    const {data: d, error} = await sb.rpc('besoins_fondateur'); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    const LIEN = 'https://makcisscapital.com/je-cherche.html';
    z.replaceChildren(h('div', {class: 'carte pile'}, h('strong', {}, 'Faites venir des demandes'), h('p', {class: 'meta'}, 'Partagez ce lien dans vos groupes : chacun écrit ce qu’il cherche, sans compte.'),
        h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: async () => { const t = 'Vous cherchez un produit et vous ne le trouvez pas ? Dites-le ici, on cherche pour vous. Gratuit : ' + LIEN; try { if (navigator.share) await navigator.share({text: t}); else { await navigator.clipboard.writeText(t); toast('Texte copié'); } } catch (e) {} }}, iconePro('partage'), 'Partager'), h('a', {class: 'bouton bouton-petit', href: 'je-cherche.html', target: '_blank', rel: 'noopener'}, iconePro('oeil'), 'Voir la page'))),
      ...(d.besoins.length ? d.besoins.map(b => {
        const tel = (b.telephone || '').replace(/\D/g, ''), p = b.produits[0], url = l => /^https?:/.test(l) ? l : 'https://makcisscapital.com/' + l;
        const texte = 'Bonjour ' + b.nom + ', c’est MAKCISS CAPITAL. Vous cherchez : ' + b.mot + '. ' + (p ? 'Voici ce que nous avons : ' + p.titre + ' ' + url(p.lien) : 'Nous cherchons pour vous. Pouvez-vous me donner plus de détails ?');
        const dire = async s => { const {error: e} = await sb.rpc('decider_besoin', {p_id: b.id, p_statut: s}); if (e) return toast(erreurLisible(e)); charger(); };
        return h('article', {class: 'carte pile'}, h('div', {class: 'ligne'}, h('strong', {}, b.mot), h('span', {class: 'etat'}, {nouveau: 'Nouvelle', en_recherche: 'En recherche', propose: 'Répondu'}[b.statut])), h('p', {class: 'meta'}, [b.nom, b.pays, b.budget, date(b.cree_le)].filter(Boolean).join(' · ')), b.details ? h('p', {}, b.details) : null,
          b.produits.length ? h('ul', {}, b.produits.map(x => h('li', {}, h('a', {href: url(x.lien), target: '_blank', rel: 'noopener'}, x.titre + (x.prix != null ? ' · ' + argent(x.prix, x.devise || 'EUR') : ''))))) : h('p', {class: 'meta'}, 'Rien chez nous pour l’instant : l’Agent CJ le cherche dès qu’il a sa clé.'),
          h('div', {class: 'actions'}, tel ? h('a', {class: 'bouton bouton-petit bouton-plein', href: 'https://wa.me/' + tel + '?text=' + encodeURIComponent(texte), target: '_blank', rel: 'noopener', onclick: () => dire('propose')}, iconePro('bulle'), 'Répondre') : b.email ? h('a', {class: 'bouton bouton-petit bouton-plein', href: 'mailto:' + encodeURIComponent(b.email) + '?subject=' + encodeURIComponent('Votre demande : ' + b.mot) + '&body=' + encodeURIComponent(texte), onclick: () => dire('propose')}, iconePro('courrier'), 'Répondre') : null,
            h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => dire('termine')}, iconePro('ok'), 'Terminé')));
      }) : [vide('Aucune demande pour l’instant', 'Partagez le lien pour en recevoir.')]),
      d.manques.length ? h('div', {class: 'carte pile'}, h('strong', {}, 'Cherché, mais pas chez nous'), h('ul', {}, d.manques.map(x => h('li', {}, x.mot + ' · ' + x.nb + ' fois')))) : null,
      d.voulus.length ? h('div', {class: 'carte pile'}, h('strong', {}, 'Ce que les administrations achètent le plus'), h('ul', {}, d.voulus.map(x => h('li', {}, x.produit + ' · ' + x.nb + ' achats ouverts, ' + x.nb_pays + ' pays')))) : '');
  };
  charger(); return z;
}
function blocAides() {
  const z = h('div', {class: 'pile'});
  const charger = async () => {
    const {data, error} = await sb.rpc('aides_fondateur');
    if (error) return z.replaceChildren(alerte(erreurLisible(error)));
    if (!data || !data.length) return z.replaceChildren(vide('Aucune demande pour l’instant', 'Quand un membre touche « Aidez-moi à répondre », sa demande arrive ici.'));
    const S = {nouvelle: 'Nouvelle', en_cours: 'En cours', terminee: 'Terminée'};
    z.replaceChildren(...data.map(d => {
      const tel = (d.telephone || '').replace(/\D/g, ''), dire = async s => { const {error: e} = await sb.rpc('decider_aide', {p_id: d.id, p_statut: s}); if (e) return toast(erreurLisible(e)); charger(); };
      const texte = 'Bonjour ' + (d.membre || '') + ', c’est MAKCISS CAPITAL. Vous voulez répondre à cet achat : ' + d.titre + '. Avant de commencer, nous fixons ensemble la commission par écrit. Quand pouvons-nous parler ?';
      return h('article', {class: 'carte pile'}, h('div', {class: 'ligne'}, h('strong', {}, d.membre || 'Membre'), h('span', {class: 'etat'}, S[d.statut])), h('a', {href: /^https?:/.test(d.lien || '') ? d.lien : '#', target: '_blank', rel: 'noopener'}, d.titre), h('p', {class: 'meta'}, [d.pays, d.fin ? 'avant le ' + date(d.fin) : null].filter(Boolean).join(' · ')),
        h('div', {class: 'actions'}, tel ? h('a', {class: 'bouton bouton-petit', href: 'https://wa.me/' + tel + '?text=' + encodeURIComponent(texte), target: '_blank', rel: 'noopener'}, iconePro('bulle'), 'WhatsApp') : null,
          d.statut === 'nouvelle' ? h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: () => dire('en_cours')}, 'Je m’en occupe') : null, d.statut !== 'terminee' ? h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => dire('terminee')}, 'Terminée') : null));
    }));
  };
  charger(); return z;
}
const SECTION_COURTE = {effacements: 'Comptes à effacer', comite: 'Comité : les agents décident', vitrine: 'Ma vitrine TikTok sur le site', createurs: 'Créateurs : produits et vidéos', reseaux: 'Mes réseaux : Facebook et Instagram', chaine: 'La chaîne des agents', marche: 'Tableau du marché', occasions: 'Radars, Académie, Exécution', gardien: 'Gardien : sécurité des commandes', tiktok: 'TikTok automatique', regles: 'Règles et monétisation', agents: 'Mes 1000 agents', finances: 'Mes finances', origine: 'D’où vient l’argent (pour la banque)', carte: 'Carte, Apple Pay et Google Pay', resultats: 'Résultats des agents', mission: 'Mission 1020 ventes', caisse: 'Caisse : tout ce qui passe', tournee: 'Ma tournée des commerces', radars: 'Radars VIP', entreprise: 'Mon entreprise', ventes: 'Ventes et publicités', cj: 'Produits CJ (vente sans stock)', besoins: 'Ce que les gens cherchent', aides: 'Aides demandées', assistance: 'Assistance : questions des membres', confiance: 'Confiance des comptes', entreprises: 'Entreprises à vérifier', revenus: 'Centre des revenus (sans stock)', tvmembres: 'Vidéos MAKCISS TV à valider', signalements: 'Signalements', videos: 'Vidéos et affiches de l’IA', materiel: 'Matériel confié : trouver l’acheteur', prospection: 'Prospection : commerces et livraison', boutiques: 'Boutiques partenaires (vente sans stock)', appels: 'Mes appels', negociateur: 'Affaires du Négociateur', argent: 'Argent', identites: 'Identités à contrôler', produits: 'Produits à valider', reglages: 'Agents', missions: 'Missions des agents aujourd’hui', plan: 'À refaire chaque jour', plateformes: 'Mes plateformes', chemin: 'Vers le premier revenu', porte: 'Porte des revenus'};
const idSection = t => 'sect-' + t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------- Vidéos et affiches fabriquées par l'IA : le fondateur publie en un toucher ----------
const nomVideoIA = e => e.video.split('/').pop().replace(/\.mp4$/, '');
async function videosIA() {
  try { const r = await fetch('data/videos-ia.json', {cache: 'no-store'}); return r.ok ? await r.json() : []; } catch (e) { return []; }
}
function blocVideosIA() {
  const zone = h('div', {class: 'pile'}), etat = h('p', {class: 'meta'}, 'Chargement…');
  async function charger() {
    const attente = (await videosIA()).filter(e => e.voix);
    etat.textContent = attente.length ? attente.length + ' vidéo(s) avec voix à l’antenne' : '';
    if (!attente.length) return zone.replaceChildren(vide('Pas encore de vidéo', 'La fabrique passe toutes les 2 heures.'));
    zone.replaceChildren(...attente.map(carteVideoIA));
  }
  function carteVideoIA(e) {
    const msg = h('div');
    const texte = h('textarea', {rows: 3, maxlength: 300, 'aria-label': 'Texte de la publication'}, [e.legende, e.hashtags].filter(Boolean).join('\n'));
    const fini = t => { msg.replaceChildren(alerte(t, 'ok')); setTimeout(charger, 1200); };
    const partager = h('button', {class: 'bouton bouton-petit bouton-indigo', type: 'button', onclick: async () => {
      try {
        const f = new File([await (await fetch(e.video)).blob()], 'makciss-' + nomVideoIA(e) + '.mp4', {type: 'video/mp4'});
        if (navigator.canShare && navigator.canShare({files: [f]})) await navigator.share({files: [f], text: texte.value});
        else { await navigator.clipboard?.writeText(texte.value); const a = h('a', {href: e.video, download: f.name}); document.body.append(a); a.click(); a.remove(); msg.replaceChildren(alerte('Vidéo téléchargée et texte copié : collez-le sur TikTok, Instagram ou WhatsApp.', 'info')); }
      } catch (x) { if (x.name !== 'AbortError') msg.replaceChildren(alerte(x.message || String(x))); }
    }}, '📤 Partager (TikTok, WhatsApp…)');
    return h('article', {class: 'carte pile carte-video-ia'},
      h('div', {class: 'ligne'}, h('h3', {}, e.titre), h('span', {class: 'etat etat-service'}, ({journal: 'Journal', produit: 'Produit', maison: 'MAKCISS'}[e.type] || '') + ' · ' + String(e.langue || '').toUpperCase())),
      h('video', {src: e.video, poster: e.image, controls: true, playsinline: true, preload: 'none', class: 'video-ia'}),
      h('div', {class: 'form'}, h('label', {}, '✍️ Texte de la publication', texte)),
      msg,
      h('div', {class: 'actions'},
        partager,
        h('a', {class: 'bouton bouton-petit', href: e.video, download: 'makciss-' + nomVideoIA(e) + '.mp4'}, '⬇️ Vidéo'),
        h('a', {class: 'bouton bouton-petit', href: e.image, download: 'makciss-' + nomVideoIA(e) + '.jpg'}, '🖼️ Affiche'),
        h('button', {class: 'bouton bouton-petit', type: 'button', onclick: ev => { navigator.clipboard?.writeText(texte.value); ev.target.textContent = '✓ Copié'; }}, '📋 Copier le texte')));
  }
  charger();
  return h('div', {class: 'pile'}, h('details', {class: 'explication'}, h('summary', {}, 'Comment ça marche ?'),
    h('p', {}, 'Toutes les 2 heures, la fabrique prépare le journal du jour, une publicité pour chaque produit réellement en vente et nos propres publicités, en français et en espagnol, avec une voix créée par IA. Elles passent seules sur MAKCISS TV. Un produit retiré perd sa vidéo. Vous pouvez aussi les partager sur TikTok et WhatsApp.')), etat, zone);
}

// ---------- Chasseur de marques : la marque, le message prêt, la réponse, puis les produits ----------
const messageMarque = m => (m.langue === 'French' || (m.pays === 'FR' && m.langue !== 'Spanish') ? ['Bonjour,', 'Je suis Makan Cissoko, fondateur de MAKCISS CAPITAL (https://makcisscapital.com), un marché en ligne ouvert depuis l’Espagne aux clients d’Espagne et de France.',
  'J’aimerais présenter les produits de ' + m.nom + ' sur notre marché, avec vos photos, vos prix à jour et un lien direct vers votre boutique. Le client achète chez vous.',
  'Nous écrivons toujours « Publicité ». Nous n’achetons pas de publicité sur le nom de votre marque et nous n’inventons pas de code promo.', 'Notre site est récent : je préfère vous le dire. Merci de votre réponse.'] :
  ['Hola:', 'Soy Makan Cissoko, fundador de MAKCISS CAPITAL (https://makcisscapital.com), un mercado en línea con sede en Sevilla para clientes de España y Francia.',
  'Me gustaría presentar los productos de ' + m.nom + ' en nuestro mercado, con sus fotos, sus precios actualizados y un enlace directo a su tienda. El cliente compra en su tienda.',
  'Siempre indicamos «Publicidad». No compramos anuncios con el nombre de su marca ni inventamos códigos de descuento.', 'Nuestra web es reciente y prefiero decírselo. Gracias por su respuesta.']).join('\n\n');
const AVIS = {sure: 'Sûre', a_verifier: 'À vérifier', risquee: 'Risquée'};
function vueMarques() {
  const z = h('div', {class: 'pile'}); let ouvertes = 5;
  const decider = (m, s, t) => async ev => { ev.currentTarget.disabled = true; const {error} = await sb.rpc('marques_awin_decider', {p_id: m.id, p_statut: s}); if (error) { toast(erreurLisible(error)); return lire(); } toast(t); lire(); };
  const ligne = m => { const texte = messageMarque(m); return h('details', {class: 'carte marque-trouvee'},
    h('summary', {}, h('span', {}, h('strong', {}, m.nom), h('span', {class: 'meta'}, (m.pays === 'FR' ? 'France' : m.pays === 'ES' ? 'Espagne' : m.pays || '') + ' · ' + (m.produits ? Number(m.produits).toLocaleString('fr-FR') + ' produits' : 'grande marque'))), h('span', {class: 'pastille-resume avis-' + m.avis.verdict}, AVIS[m.avis.verdict] + ' · ' + m.avis.confiance)),
    h('div', {class: 'avis-marque'}, m.avis.pour.length ? h('div', {}, h('strong', {}, 'Points forts'), h('ul', {}, m.avis.pour.map(x => h('li', {}, x)))) : null, m.avis.contre.length ? h('div', {}, h('strong', {}, 'Points faibles'), h('ul', {}, m.avis.contre.map(x => h('li', {}, x)))) : null),
    m.avis.verdict === 'risquee' ? h('p', {class: 'aide'}, 'L’agent conseille de ne pas écrire à cette marque.') : h('details', {class: 'explication'}, h('summary', {}, 'Message prêt'), h('p', {class: 'message-marque'}, texte)), h('div', {class: 'actions'},
      m.avis.verdict === 'risquee' ? null : h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async () => { try { await navigator.clipboard.writeText(texte); toast('Message copié'); } catch { toast('Copie impossible ici'); } }}, iconePro('stylo'), 'Copier le message'),
      h('a', {class: 'bouton bouton-petit bouton-plein', href: 'https://ui.awin.com/merchant-profile/' + m.id, target: '_blank', rel: 'noopener'}, iconePro('fleche'), 'Voir la marque'),
      h('button', {type: 'button', class: 'bouton bouton-petit', onclick: decider(m, 'demandee', 'Demande notée')}, iconePro('ok'), 'Demande envoyée'),
      h('button', {type: 'button', class: 'bouton bouton-petit', onclick: decider(m, 'ecartee', 'Marque écartée')}, 'Pas pour nous'))); };
  async function lire() {
    const {data: d, error} = await sb.rpc('marques_awin_liste'); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return z.replaceChildren();
    const c = d.compte || {}, neuves = d.marques.filter(m => m.statut === 'nouvelle'), attente = d.marques.filter(m => m.statut === 'demandee');
    z.replaceChildren(...[h('h3', {class: 'titre-groupe'}, 'Nouvelles marques à rejoindre'),
      h('div', {class: 'marques-compte'}, ...[['nouvelle', 'À demander'], ['demandee', 'En attente'], ['acceptee', 'Acceptées']].map(([k, t]) => h('div', {class: 'carte'}, h('strong', {}, String(c[k] || 0)), h('span', {class: 'meta'}, t)))),
      h('p', {class: 'aide'}, 'Avant tout message, l’agent calcule la confiance sur 100 : la marque paie-t-elle, accepte-t-elle les ventes, livre-t-elle chez nous ? Vous dites oui, puis ses produits arrivent seuls sur le marché quand elle accepte.'),
      ...neuves.slice(0, ouvertes).map(ligne), !neuves.length ? h('p', {class: 'meta'}, d.le ? 'Aucune nouvelle marque aujourd’hui.' : 'Premier passage bientôt.') : null,
      neuves.length > ouvertes ? h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => { ouvertes += 10; lire(); }}, 'Voir plus (' + (neuves.length - ouvertes) + ')') : null,
      attente.length ? h('details', {class: 'explication'}, h('summary', {}, attente.length + ' marque(s) n’ont pas encore répondu'), h('p', {}, attente.map(m => m.nom).join(', '))) : null].filter(Boolean));
  }
  lire(); return z;
}
// ---------- Centre des revenus : programmes de vente sans stock et d'affiliation ----------
// Chaque programme : son icône, son lien d'inscription OFFICIEL, l'accès à son espace. Une fois inscrit, le fondateur colle
// ses liens de produits à commission : ils sont publiés dans le catalogue, et l'usine en fait des vidéos publicitaires.
const PROGRAMMES = [
  {code: 'tiktok-shop', nom: 'TikTok Shop', ico: '🎵', fond: '#111', groupe: 'Réseaux sociaux qui vendent', plateforme: 'tiktok', quoi: 'Vendez les produits des marques dans vos vidéos TikTok : commission sur chaque vente.', note: 'TikTok demande une pièce d’identité et des documents d’entreprise. À faire plus tard, quand vous serez déclaré.', inscrire: 'https://business.tiktokshop.com/', espace: 'https://www.tiktok.com/'},
  {code: 'amazon-fr', nom: 'Amazon Partenaires (France)', ico: '📦', fond: '#232F3E', groupe: 'Grands marchés', plateforme: 'autre', quoi: 'Partagez des liens de produits Amazon : commission sur les achats.', inscrire: 'https://partenaires.amazon.fr/', espace: 'https://partenaires.amazon.fr/home'},
  {code: 'amazon-es', nom: 'Amazon Afiliados (Espagne)', ico: '📦', fond: '#37475A', groupe: 'Grands marchés', plateforme: 'autre', quoi: 'Le même programme pour les clients d’Espagne.', inscrire: 'https://afiliados.amazon.es/', espace: 'https://afiliados.amazon.es/home'},
  {code: 'aliexpress', nom: 'AliExpress Portals', ico: '🛒', fond: '#E43225', groupe: 'Grands marchés', plateforme: 'autre', quoi: 'Des millions de produits livrés partout : liens à commission.', inscrire: 'https://portals.aliexpress.com/', espace: 'https://portals.aliexpress.com/'},
  {code: 'jumia', nom: 'Jumia KOL (Afrique)', ico: '🟠', fond: '#F68B1E', groupe: 'Grands marchés', plateforme: 'autre', quoi: 'Le grand marché africain : commission sur les ventes faites par vos liens.', inscrire: 'https://kol.jumia.com/register', espace: 'https://kol.jumia.com/'},
  {code: 'ebay', nom: 'eBay Partner Network', ico: '🏷️', fond: '#0064D2', groupe: 'Grands marchés', plateforme: 'autre', quoi: 'Liens à commission vers les produits eBay du monde entier.', inscrire: 'https://partnernetwork.ebay.com/', espace: 'https://partnernetwork.ebay.com/'},
  {code: 'cj-dropshipping', nom: 'CJ Dropshipping', ico: '🚚', fond: '#1F7A4D', groupe: 'Fournisseurs sans stock (dropshipping)', plateforme: 'autre', quoi: 'Le fournisseur stocke et livre : vous vendez sans stock et gardez la marge.', inscrire: 'https://cjdropshipping.com/', espace: 'https://cjdropshipping.com/'},
  {code: 'temu', nom: 'Temu', ico: '🛍️', fond: '#D6521F', groupe: 'Grands marchés', plateforme: 'autre', quoi: 'Partagez des produits Temu avec votre lien : commission sur les commandes de vos nouveaux filleuls.', note: 'Règles de Temu : toujours écrire « Publicité », ne jamais modifier le lien, pas de publicité payée sur le mot Temu, pas de messages en masse, pas de robot pour cliquer. Touchez « Je suis inscrit » quand Temu a validé votre compte.', inscrire: 'https://www.temu.com/affiliate_question.html', espace: 'https://www.temu.com/affiliate_account_activity.html'},
  {code: 'printful', nom: 'Printful (t-shirts à votre marque)', ico: '👗', fond: '#1B2150', groupe: 'Vos produits imprimés (sans stock)', plateforme: 'autre', quoi: 'Vous dessinez un t-shirt ou une tasse, ils l’impriment et l’envoient quand un client achète. Atelier à Barcelone.', note: 'Gratuit pour commencer : vous payez seulement quand un client commande.', inscrire: 'https://www.printful.com/', espace: 'https://www.printful.com/dashboard'},
  {code: 'printify', nom: 'Printify (produits imprimés)', ico: '👗', fond: '#1B2150', groupe: 'Vos produits imprimés (sans stock)', plateforme: 'autre', quoi: 'Même idée, avec beaucoup d’imprimeurs en Europe : comparez les prix.', note: 'Formule gratuite, sans carte bancaire à l’inscription.', inscrire: 'https://printify.com/', espace: 'https://printify.com/app'},
  {code: 'travelpayouts', nom: 'Travelpayouts (voyages)', ico: '✈️', fond: '#1B2150', groupe: 'Réseaux de marques', plateforme: 'autre', quoi: 'Billets d’avion, hôtels et activités : commission sur les réservations faites par votre lien.', inscrire: 'https://www.travelpayouts.com/', espace: 'https://app.travelpayouts.com/'},
  {code: 'tradedoubler', nom: 'Tradedoubler (marques d’Europe)', ico: '🌐', fond: '#1B2150', groupe: 'Réseaux de marques', plateforme: 'autre', quoi: 'Un réseau de marques en Espagne et en France. Chaque marque accepte ou non votre demande.', note: 'Au début, choisissez « Publisher ».', inscrire: 'https://www.tradedoubler.com/register', espace: 'https://publishers.tradedoubler.com/'},
  {code: 'tradetracker', nom: 'TradeTracker (Espagne et Europe)', ico: '🌐', fond: '#1B2150', groupe: 'Réseaux de marques', plateforme: 'autre', quoi: 'Comme Awin : un seul compte pour demander à beaucoup de marques. Bureau en Espagne.', note: 'Une personne de TradeTracker regarde votre site avant de vous accepter.', inscrire: 'https://affiliate.tradetracker.com/signup/step1?loc=es_ES', espace: 'https://affiliate.tradetracker.com/user/login'},
  {code: 'webgains', nom: 'Webgains (Espagne, France, Italie)', ico: '🌐', fond: '#1B2150', groupe: 'Réseaux de marques', plateforme: 'autre', quoi: 'Comme Awin, avec environ 1 800 marques. Inscription gratuite.', inscrire: 'https://platform.webgains.io/publisher/sign-up?locale=es-ES', espace: 'https://login.webgains.io/?redirect=https://platform.webgains.io/'},
  {code: 'kwanko', nom: 'Kwanko (France et Espagne)', ico: '🌐', fond: '#1B2150', groupe: 'Réseaux de marques', plateforme: 'autre', quoi: 'Un réseau français de marques. Inscription gratuite, paiement à partir de 50 €.', inscrire: 'https://www.kwanko.com/es/register-publishers/', espace: 'https://publisher.kwanko.com/login'},
  {code: 'awin', nom: 'Awin (milliers de marques)', ico: '🌐', fond: '#3B4BD8', groupe: 'Réseaux de marques', plateforme: 'autre', quoi: 'Un seul compte pour rejoindre les programmes de milliers de marques.', inscrire: 'https://www.awin.com/', espace: 'https://ui.awin.com/'},
  {code: 'shopify', nom: 'Shopify Affiliés', ico: '🛍️', fond: '#5E8E3E', groupe: 'Réseaux de marques', plateforme: 'shopify', quoi: 'Commission quand un commerçant ouvre sa boutique Shopify grâce à vous.', inscrire: 'https://www.shopify.com/affiliates', espace: 'https://app.impact.com/'},
];
// CJ Dropshipping en français : l'agent cherche et compte, vous décidez
function blocCJ() {
  const z = h('div', {class: 'bloc-cj pile'}, h('p', {class: 'meta'}, 'Chargement…'));
  const eur = n => argent(n, 'EUR');
  async function charger() {
    const {data: d, error} = await sb.rpc('cj_fondateur');
    if (error) return z.replaceChildren(alerte(erreurLisible(error)));
    if (!d) return marquerVide(z);
    if (!d.cle) return z.replaceChildren(formCle());
    const props = d.produits.filter(p => p.statut === 'propose'), pub = d.produits.filter(p => p.statut === 'publie');
    const {data: cmd} = await sb.rpc('cj_commandes_fondateur');
    z.replaceChildren(...[...(cmd || []).map(commandeCJ), h('div', {class: 'bloc-tete'}, h('strong', {}, 'Agent CJ'), h('span', {class: 'pastille-resume'}, pub.length + ' en vente · ' + props.length + ' à choisir')),
      h('p', {class: 'meta'}, (d.agent || {}).resultat || ''), d.agent && d.agent.statut !== 'ok' ? alerte(/1600001|clé|key/i.test(d.agent.resultat) ? 'CJ refuse la clé : recopiez-la en entier.' : 'L’agent n’a pas pu finir. Il réessaie tout seul dans quelques heures.') : null,
      props.length ? h('p', {class: 'aide'}, 'Publiez seulement si vous êtes prêt à livrer : quand un client achète, vous êtes le vendeur. Vous payez CJ, CJ expédie. Commandez d’abord un exemplaire pour vérifier la qualité.') : h('p', {class: 'meta'}, 'Les produits arrivent ici après le premier passage de l’agent (environ 2 minutes).'),
      h('div', {class: 'cj-liste'}, [...props, ...pub].map(carteCJ)),
      h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit', onclick: charger}, iconePro('actualiser'), 'Actualiser'),
        h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async () => { if (!confirm('Effacer la clé CJ ? L’agent s’arrêtera.')) return; const {error: e} = await sb.rpc('cj_oublier_cle'); if (e) return toast(erreurLisible(e)); charger(); }}, iconePro('corbeille'), 'Effacer la clé'))].filter(Boolean));
  }
  // Un client a payé : ce qu'il faut acheter chez CJ, et où l'envoyer
  function commandeCJ(c) {
    const m = h('div'), suivi = h('input', {maxlength: 80, value: c.suivi || '', placeholder: 'Numéro de suivi donné par CJ', 'aria-label': 'Numéro de suivi'});
    const dire = async (s, q) => { if (q && !confirm(q)) return; const {error} = await sb.rpc('cj_commande_avancer', {p_id: c.id, p_statut: s, p_suivi: suivi.value || null}); if (error) return m.replaceChildren(alerte(erreurLisible(error))); toast('Enregistré'); charger(); };
    const adresse = [c.client, c.adresse, c.telephone].filter(Boolean).join('\n');
    return h('article', {class: 'carte pile cj-commande'}, h('div', {class: 'bloc-tete'}, h('strong', {}, iconePro('chariot'), c.statut === 'a_commander' ? 'À commander chez CJ' : 'Commandé chez CJ'), h('span', {class: 'pastille-resume'}, c.numero)),
      h('p', {}, c.quantite + ' × ' + c.titre), c.variante || c.sku ? h('p', {class: 'meta'}, [c.variante && 'Modèle : ' + c.variante, c.sku && 'Référence CJ : ' + c.sku].filter(Boolean).join(' · ')) : null, h('ul', {class: 'cj-compte'}, h('li', {}, h('span', {}, 'Le client a payé'), h('strong', {}, eur(c.paye))), h('li', {}, h('span', {}, 'Coût prévu chez CJ'), h('strong', {}, eur(c.cout)))),
      h('p', {style: 'white-space:pre-line;overflow-wrap:anywhere'}, adresse),
      h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async () => { try { await navigator.clipboard.writeText(adresse); toast('Adresse copiée'); } catch (e) {} }}, iconePro('liste'), 'Copier l’adresse'), c.statut === 'a_commander' ? h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async () => { try { await navigator.clipboard.writeText(c.sku || c.titre_original || c.titre); toast('Référence copiée : collez-la dans la recherche CJ'); } catch (e) {} window.open('https://www.cjdropshipping.com/', '_blank', 'noopener'); }}, iconePro('loupe'), 'Trouver chez CJ') : null),
      suivi, m, h('div', {class: 'actions'}, c.statut === 'a_commander' ? h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: () => dire('commandee', 'Avez-vous déjà commandé et payé chez CJ ?')}, iconePro('ok'), 'C’est commandé') : [h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => dire('commandee')}, iconePro('camion'), 'Envoyer le suivi au client'), h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: () => dire('livree', 'Le client a bien reçu son colis ?')}, iconePro('ok'), 'Colis reçu')]));
  }
  function carteCJ(p) {
    const m = h('div'), titre = h('input', {maxlength: 140, value: p.titre, 'aria-label': 'Nom du produit'}), prix = h('input', {type: 'number', step: '0.01', min: 1, value: p.prix_conseille, 'aria-label': 'Prix de vente en euros'}), reste = h('strong', {});
    const calc = () => { const v = Number(prix.value) / 1.21 - p.cout_eur; reste.textContent = eur(Math.round(v * 100) / 100); reste.style.color = v > 0 ? '' : '#9A1F2B'; }; prix.addEventListener('input', calc); calc();
    const ecarter = async () => { if (p.statut === 'publie' && !confirm('Retirer ce produit de la vente ?')) return; const {error} = await sb.rpc('cj_ecarter', {p_pid: p.pid}); if (error) return m.replaceChildren(alerte(erreurLisible(error))); charger(); };
    return h('article', {class: 'cj-produit'}, p.image ? h('img', {src: p.image, alt: '', loading: 'lazy'}) : h('span', {class: 'cj-vide'}, iconePro('image')),
      h('div', {class: 'pile'}, p.statut === 'publie' ? h('strong', {}, p.titre) : titre, p.variante ? h('p', {class: 'meta'}, 'Modèle : ' + p.variante) : null, (p.photos || []).length > 1 || p.description ? h('details', {}, h('summary', {}, 'Photos et description'), h('div', {class: 'cj-photos'}, (p.photos || []).map(x => h('img', {src: photoPublique(x), alt: '', loading: 'lazy'}))), p.description ? h('p', {style: 'white-space:pre-line'}, p.description) : h('p', {class: 'meta'}, 'La description en français arrive au prochain passage de l’agent.')) : null,
        h('ul', {class: 'cj-compte'}, h('li', {}, h('span', {}, 'Vous payez (produit + transport)'), h('strong', {}, eur(p.cout_eur))), p.statut === 'publie' ? null : h('li', {}, h('span', {}, 'Le client paie'), prix), p.statut === 'publie' ? null : h('li', {}, h('span', {}, 'Il reste, TVA enlevée'), reste)),
        h('p', {class: 'meta'}, 'Stock ' + ({ES: 'Espagne', FR: 'France', DE: 'Allemagne', PL: 'Pologne'}[p.entrepot] || p.entrepot) + ' : ' + p.stock + ' · livré en ' + ({ES: 'Espagne', FR: 'France'}[p.destination] || p.destination) + (p.delai ? ' en ' + p.delai + ' jours' : '')), m,
        h('div', {class: 'actions'}, p.statut === 'publie' ? h('a', {class: 'bouton bouton-petit', href: 'produit.html?id=' + p.produit_id, target: '_blank', rel: 'noopener'}, iconePro('oeil'), 'Voir') : h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: async () => {
            if (!confirm('Mettre en vente à ' + eur(Number(prix.value)) + ' ?')) return;
            const {error} = await sb.rpc('cj_publier', {p_pid: p.pid, p_titre: titre.value, p_prix: Number(prix.value)}); if (error) return m.replaceChildren(alerte(erreurLisible(error))); toast('Produit en vente'); charger();
          }}, iconePro('ok'), 'Mettre en vente'), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: ecarter}, iconePro('croix'), p.statut === 'publie' ? 'Retirer' : 'Non'))));
  }
  function formCle() {
    const cle = h('input', {type: 'password', autocomplete: 'off', required: true, placeholder: 'Collez la clé ici', 'aria-label': 'Clé CJ'}), m = h('div');
    const etape = (n, ...x) => h('li', {}, h('span', {class: 'chemin-num'}, String(n)), h('span', {}, ...x));
    return h('form', {class: 'form', onsubmit: async e => { e.preventDefault(); const {error} = await sb.rpc('cj_enregistrer_cle', {p_cle: cle.value}); cle.value = ''; if (error) return m.replaceChildren(alerte(erreurLisible(error))); toast('Clé enregistrée : l’agent commence'); charger(); }},
      h('strong', {}, 'Donnez la clé CJ à l’agent'), h('ol', {class: 'cj-etapes'},
        etape(1, h('a', {class: 'bouton bouton-petit bouton-plein', href: 'https://www.cjdropshipping.com/my.html#/authorize/API', target: '_blank', rel: 'noopener'}, iconePro('cle'), 'Ouvrir ma clé CJ')),
        etape(2, 'Sur la ligne de votre clé, touchez l’image avec deux carrés : elle copie la clé. Si l’écran est trop petit, faites glisser vers la droite. Pas encore de clé ? Touchez ', h('strong', {}, 'Add API'), ', écrivez MAKCISS, puis ', h('strong', {}, 'Confirm'), '.'),
        etape(3, 'Revenez ici et touchez ', h('strong', {}, 'Coller'), '.')),
      h('button', {type: 'button', class: 'bouton bouton-plein', onclick: async e => {
        try { const t = (await navigator.clipboard.readText()).trim(); if (t.length < 20) return m.replaceChildren(alerte('Ce n’est pas la clé. Retournez dans CJ et touchez les deux carrés.')); cle.value = t; e.target.closest('form').requestSubmit(); }
        catch (x) { cle.focus(); m.replaceChildren(alerte('Votre téléphone bloque ce bouton : appuyez longtemps dans la case, puis touchez Coller.')); }
      }}, iconePro('liste'), 'Coller'),
      cle, m, h('button', {type: 'submit', class: 'bouton bouton-petit'}, iconePro('cle'), 'Donner la clé à l’agent'), h('p', {class: 'aide'}, 'La clé est gardée chiffrée et ne s’affiche plus jamais. Ne l’envoyez à personne, même pas dans un message à Claude. Les agents cherchent et mettent en vente ; ils n’achètent rien et ne paient rien.'));
  }
  charger(); return z;
}
// Ce que personne ne peut faire à la place du fondateur : son identité, ses mots de passe, sa signature. Tout le reste avance sans lui.
function blocDossiers(aller) {
  const z = h('div', {class: 'carte pile', id: idSection('À faire par vous')}, h('p', {class: 'meta'}, 'Chargement…')), ICO = {identite: 'personne', facebook: 'pouce', iban: 'billet', courrier: 'courrier', stripe: 'cadenas', mali: 'globe'};
  async function charger() {
    const {data: d, error} = await sb.rpc('dossiers_fondateur'); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    z.replaceChildren(h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('personne'), 'À faire par vous'), h('span', {class: 'pastille-resume'}, d.length ? String(d.length) : 'Rien')),
      h('p', {class: 'aide'}, d.length ? 'Il faut votre identité, votre mot de passe ou votre signature. Les agents continuent le reste. Commencez par le premier.' : 'Tout est fait. Les agents continuent seuls.'),
      ...d.map((x, i) => h('details', {class: 'entreprise-service', open: i === 0}, h('summary', {}, iconePro(ICO[x.code] || 'liste'), ' ' + x.operation), h('p', {class: 'meta'}, x.plateforme), h('p', {}, x.raison), h('p', {}, h('strong', {}, 'Déjà prêt : '), x.pret), h('p', {}, h('strong', {}, 'Il manque : '), x.manque), h('p', {}, h('strong', {}, 'Après : '), x.apres),
        h('div', {class: 'actions'}, x.section && SECTION_COURTE[x.section] ? h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: () => aller(SECTION_COURTE[x.section])}, iconePro('ok'), 'Ouvrir') : null, /^https:/.test(x.lien || '') ? h('a', {class: 'bouton bouton-petit', href: x.lien, target: '_blank', rel: 'noopener'}, iconePro('globe'), 'Site officiel') : null,
          x.a_cocher ? h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async e => { const b = e.currentTarget; b.disabled = true; const {error: er} = await sb.rpc('dossier_fait', {p_code: x.code}); b.disabled = false; if (er) return toast(erreurLisible(er)); toast('Fait'); charger(); }}, iconePro('ok'), 'C’est fait') : null))));
  }
  charger(); return z;
}
// Agent Diffuseur : relier la page Facebook une fois, puis il publie seul. La clé part chiffrée dans le coffre et ne revient jamais ici.
const RETOUR_RESEAUX = {ok: ['Facebook est relié. L’agent peut publier.', 'ok'], sanspage: ['Aucune page trouvée. Créez d’abord votre page, puis touchez « Relier ma page » et cochez-la.'], expire: ['Le lien a expiré. Touchez encore « Relier ma page ».'], annule: ['Vous avez annulé. Rien n’a changé.'], cle: ['Donnez d’abord la clé de votre application.'], refuse: ['Demande refusée : elle ne vient pas de votre bouton.'], erreur: ['Facebook a refusé. La raison est écrite plus bas.']};
function blocReseaux() {
  const z = h('div', {class: 'carte pile'}, h('p', {class: 'meta'}, 'Chargement…')), quand = t => t ? new Date(t).toLocaleString(LOC, {dateStyle: 'short', timeStyle: 'short'}) : '';
  const URI = 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/diffuseur', copier = async (t, m) => { try { await navigator.clipboard.writeText(t); toast(m); } catch (e) { toast('Copie impossible sur ce téléphone'); } };
  const regler = (a, q, page) => async e => { if (q && !confirm(q)) return; const b = e.currentTarget; b.disabled = true; const {error} = await sb.rpc('diffuseur_regler', {p_action: a, p_page: page || null}); b.disabled = false; if (error) return toast(erreurLisible(error)); toast('Fait'); charger(); };
  const relier = ig => async e => { const b = e.currentTarget; b.disabled = true; const {data, error} = await sb.rpc('diffuseur_lien', {p_instagram: ig}); b.disabled = false; if (error) return toast(erreurLisible(error)); if (!/^https:\/\/www\.facebook\.com\//.test(data || '')) return toast('Lien refusé'); location.href = data; };
  const lien = (url, ic, t) => h('a', {class: 'bouton bouton-petit', href: url, target: '_blank', rel: 'noopener'}, iconePro(ic), t), etape = (n, ...x) => h('li', {}, h('span', {class: 'chemin-num'}, String(n)), h('span', {}, ...x));
  const boutonsRelier = () => h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-plein', onclick: relier(false)}, iconePro('pouce'), 'Relier ma page Facebook'), h('button', {type: 'button', class: 'bouton', onclick: relier(true)}, iconePro('photo'), 'Relier Facebook et Instagram'));
  function formulaire() {
    const id = h('input', {inputmode: 'numeric', autocomplete: 'off', maxlength: 20, required: true, placeholder: 'Identifiant de l’application (chiffres)', 'aria-label': 'Identifiant de l’application'}), cle = h('input', {type: 'password', autocomplete: 'off', maxlength: 80, required: true, placeholder: 'Clé secrète de l’application', 'aria-label': 'Clé secrète de l’application'}), m = h('div'), compte = h('p', {class: 'aide', 'aria-live': 'polite'}, 'La clé a 32 caractères : des chiffres et les lettres a à f.');
    // On enlève les espaces et les majuscules que le téléphone ajoute, et on dit tout de suite ce qui manque
    const propre = () => cle.value.replace(/[\s\u200b]/g, '').toLowerCase();
    const juger = () => { const v = propre(), faux = [...new Set(v.replace(/[0-9a-f]/g, ''))]; compte.replaceChildren(...(!v ? ['La clé a 32 caractères : des chiffres et les lettres a à f.'] : faux.length ? [v.length + ' / 32 · ' + faux.join(' ') + ' : ce caractère n’existe pas dans une clé'] : v.length === 32 ? [iconePro('ok'), ' 32 / 32 · la clé est complète'] : [v.length + ' / 32 · ' + (v.length < 32 ? 'il en manque ' + (32 - v.length) : 'il y en a ' + (v.length - 32) + ' de trop')])); return !faux.length && v.length === 32; };
    cle.addEventListener('input', juger); ['autocapitalize', 'autocorrect'].forEach(a => cle.setAttribute(a, 'off')); cle.spellcheck = false;
    const voir = h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => { const vu = cle.type === 'text'; cle.type = vu ? 'password' : 'text'; voir.replaceChildren(iconePro(vu ? 'oeil' : 'cadenas'), vu ? 'Voir ce que j’écris' : 'Cacher'); }}, iconePro('oeil'), 'Voir ce que j’écris');
    return h('form', {class: 'form', onsubmit: async e => { e.preventDefault(); if (!juger()) return m.replaceChildren(alerte('La clé n’est pas complète. Regardez le compteur sous la case.')); const {error} = await sb.rpc('diffuseur_app', {p_id: id.value.replace(/\D/g, ''), p_secret: propre()}); if (error) return m.replaceChildren(alerte(erreurLisible(error))); cle.value = ''; toast('Clé enregistrée'); charger(); }},
      h('ol', {class: 'cj-etapes'},
        etape(1, 'Créez votre page MAKCISS (c’est gratuit). Votre compte personnel ne peut pas publier tout seul, une page oui. ', lien('https://www.facebook.com/pages/create', 'pouce', 'Créer ma page')),
        etape(2, 'Ouvrez l’espace des applications et créez une application pour gérer une page. ', lien('https://developers.facebook.com/apps/?locale=fr_FR', 'cle', 'Créer l’application')),
        etape(3, 'Dans « Facebook Login », collez cette adresse de retour. ', h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => copier(URI, 'Adresse copiée')}, iconePro('liste'), 'Copier l’adresse')),
        etape(4, 'Dans « Paramètres », copiez l’identifiant et la clé secrète, puis collez-les ici.')),
      id, cle, compte, voir, m, h('button', {type: 'submit', class: 'bouton bouton-plein'}, iconePro('cadenas'), 'Enregistrer la clé'), h('p', {class: 'aide'}, 'N’envoyez jamais cette clé dans un message, même à Claude. Elle est gardée chiffrée et ne s’affiche plus.'));
  }
  function telegram(t) {
    if (t) return h('div', {class: 'chemin-etape' + (t.etat === 'ok' ? ' fait' : '')}, h('span', {class: 'chemin-num'}, iconePro(t.etat === 'ok' ? 'ok' : 'partage')), h('div', {}, h('strong', {}, 'Telegram ' + t.canal), h('p', {class: 'meta'}, t.etat === 'ok' ? 'Relié : chaque publication y part aussi.' : t.etat === 'echec' ? 'Refusé : ' + (t.erreur || 'vérifiez que le robot est administrateur du canal') : 'Essai en cours : rechargez dans un instant.')), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async () => { if (!confirm('Effacer la clé Telegram ?')) return; const {error} = await sb.rpc('telegram_oublier'); if (error) return toast(erreurLisible(error)); charger(); }}, iconePro('corbeille'), 'Effacer'));
    const canal = h('input', {autocomplete: 'off', required: true, maxlength: 60, placeholder: '@nomducanal', 'aria-label': 'Nom public du canal'}), cle = h('input', {type: 'password', autocomplete: 'off', required: true, maxlength: 80, placeholder: 'Clé donnée par BotFather', 'aria-label': 'Clé du robot Telegram'}), m = h('div');
    return h('details', {class: 'carte'}, h('summary', {}, iconePro('partage'), ' Ajouter Telegram (gratuit)'), h('ol', {class: 'cj-etapes'},
      etape(1, 'Dans Telegram : Nouveau canal, « Makciss Capital », puis « Public » et choisissez un nom.'), etape(2, 'Ouvrez BotFather, écrivez /newbot, donnez un nom. Il vous donne une clé. ', lien('https://t.me/BotFather', 'robot', 'Ouvrir BotFather')), etape(3, 'Dans le canal : Administrateurs, ajoutez votre robot.'), etape(4, 'Collez ici le nom du canal et la clé.')),
      h('form', {class: 'form', onsubmit: async e => { e.preventDefault(); const {error} = await sb.rpc('telegram_relier', {p_jeton: cle.value, p_canal: canal.value}); if (error) return m.replaceChildren(alerte(erreurLisible(error))); cle.value = ''; toast('Clé enregistrée, essai en cours'); setTimeout(charger, 5000); }}, canal, cle, m, h('button', {type: 'submit', class: 'bouton bouton-plein'}, iconePro('cadenas'), 'Relier Telegram'), h('p', {class: 'aide'}, 'N’envoyez jamais cette clé dans un message, même à Claude.')));
  }
  async function charger() {
    const {data: d, error} = await sb.rpc('diffuseur_fondateur'); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    const p = d.page, ret = RETOUR_RESEAUX[new URLSearchParams(location.search).get('reseaux')], NOM = {facebook: 'Facebook', instagram: 'Instagram'}, ETAT = {publiee: 'En ligne', refusee: 'Refusée', incertaine: 'À vérifier sur la page', en_envoi: 'En cours'}, GENRE = {vendeurs: 'Appel aux vendeurs', acheteurs: 'Appel aux acheteurs'};
    z.replaceChildren(...[h('div', {class: 'bloc-tete'}, h('strong', {}, iconePro('porte-voix'), ' Agent Diffuseur'), h('span', {class: 'pastille-resume'}, !p ? 'Attend votre page' : d.auto ? 'Automatique' : 'En pause')), ret ? alerte(ret[0], ret[1]) : null,
      h('p', {class: 'aide'}, 'Il publie chaque jour sur Facebook, Telegram et Instagram. Maximum accepté : 30 vidéos par jour sur Facebook, 100 sur Instagram. Le nombre monte tout seul avec le nombre de vidéos différentes. La même vidéo ne revient pas avant 2 jours. Tous les 2 jours, il invite des vendeurs ou des acheteurs. Il n’écrit à personne et ne dépense rien.'),
      d.agent && d.agent.resultat ? h('p', {class: 'meta'}, d.agent.resultat + ' · ' + quand(d.agent.quand)) : null,
      ...(!d.cle ? [formulaire()] : !p && d.pages.length > 1 ? [h('p', {}, 'Sur quelle page publier ?'), h('div', {class: 'actions'}, d.pages.map(x => h('button', {type: 'button', class: 'bouton', onclick: regler('page', null, x.id)}, iconePro('pouce'), x.nom)))] : !p ? [h('p', {}, 'La clé est enregistrée. Il reste un seul toucher.'), boutonsRelier()] : [
        h('p', {}, iconePro('ok'), ' Page : ', h('strong', {}, p.nom), p.ig_nom ? ' · Instagram : @' + p.ig_nom : ' · Instagram pas encore relié'),
        h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: regler(d.auto ? 'pause' : 'marche')}, iconePro(d.auto ? 'cadenas' : 'ok'), d.auto ? 'Mettre en pause' : 'Publier de nouveau'), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: relier(true)}, iconePro('actualiser'), 'Relier encore'))]),
      telegram(d.telegram),
      d.dernieres.length ? h('details', {open: true}, h('summary', {}, 'Dernières publications'), ...d.dernieres.map(x => h('div', {class: 'entreprise-agent'}, h('strong', {}, (NOM[x.reseau] || x.reseau) + ' · ' + (x.titre || GENRE[x.genre] || '')), h('span', {}, ETAT[x.statut] + (x.erreur ? ' : ' + x.erreur : '')), h('span', {class: 'meta'}, quand(x.le)), x.statut === 'publiee' && x.reseau === 'facebook' && /^[\d_]+$/.test(x.post || '') ? lien('https://www.facebook.com/' + x.post, 'oeil', 'Voir') : ''))) : null,
      d.cle ? h('button', {type: 'button', class: 'bouton bouton-petit', onclick: regler('oublier', 'Effacer la clé Facebook ? L’agent s’arrêtera.')}, iconePro('corbeille'), 'Effacer la clé') : null].filter(Boolean));
  }
  charger(); return z;
}
// Réservations, publicités du jour, catalogue pour les plateformes, et ce que chaque canal rapporte
const CANAUX = {whatsapp: ['bulle', 'WhatsApp'], facebook: ['pouce', 'Facebook'], instagram: ['photo', 'Instagram'], tiktok: ['musique', 'TikTok'], telegram: ['partage', 'Telegram'], annonces: ['liste', 'Petites annonces'], google: ['loupe', 'Google'], pinterest: ['image', 'Pinterest'], site: ['globe', 'Site direct']};
function blocVentes() {
  const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), FLUX = 'https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/flux';
  const copier = async (t, m) => { try { await navigator.clipboard.writeText(t); toast(m); } catch (e) { toast('Copie impossible sur ce téléphone'); } };
  async function charger() {
    const {data: d, error} = await sb.rpc('ventes_fondateur'); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return marquerVide(z);
    const actives = d.reservations.filter(x => !['livree', 'refusee', 'annulee'].includes(x.statut));
    z.replaceChildren(...[d.france_payable === false ? h('button', {type: 'button', class: 'ligne-a-faire', onclick: () => { location.hash = '#portefeuille'; }}, h('span', {class: 'ico-a-faire'}, iconePro('billet')), h('span', {}, 'Bizum ne marche qu’avec une banque espagnole. Ajoutez un IBAN ou PayPal pour vendre aussi en France.'), h('span', {class: 'fleche-a-faire'}, '›')) : null, identite(d.identite, d.reservations.length),
      h('div', {class: 'bloc-tete'}, h('h3', {}, iconePro('chariot'), 'Réservations'), h('span', {class: 'pastille-resume'}, actives.length + ' en cours')),
      ...(d.reservations.length ? d.reservations.map(reservation) : [vide('Aucune réservation pour l’instant', 'Partagez une publicité ci-dessous : le client se connecte, puis il réserve.')]),
      h('div', {class: 'bloc-tete'}, h('h3', {}, iconePro('porte-voix'), 'Publicités du jour'), h('span', {class: 'pastille-resume'}, d.annonces.length + ' prête(s)')),
      ...(d.annonces.length ? d.annonces.map(publicite) : [h('p', {class: 'meta'}, d.en_vente ? 'L’Agent Publicitaire en prépare d’autres (toutes les 3 heures).' : 'Mettez d’abord un produit en vente.')]),
      plateformes(d.en_vente), canaux(d.canaux || []),
      h('details', {class: 'carte'}, h('summary', {}, 'Les agents de vente'), ...(d.agents || []).map(a => h('p', {}, h('strong', {}, a.nom), h('span', {class: 'meta'}, ' · ' + a.resultat)))) ].filter(Boolean));
  }
  function identite(i, n) {
    const m = h('div'), f = h('form', {class: 'form', onsubmit: async e => { e.preventDefault(); const v = new FormData(f), {error} = await sb.rpc('enregistrer_vendeur_identite', {p_nom: v.get('nom'), p_adresse: v.get('adresse'), p_nif: v.get('nif')}); if (error) return m.replaceChildren(alerte(erreurLisible(error))); toast('Enregistré'); charger(); }},
      h('label', {}, 'Votre nom complet ou celui de l’entreprise', h('input', {name: 'nom', required: true, minlength: 3, maxlength: 120, value: i ? i.nom : ''})), h('label', {}, 'Adresse complète', h('input', {name: 'adresse', required: true, minlength: 10, maxlength: 250, value: i ? i.adresse : ''})), h('label', {}, 'Numéro fiscal (NIF), si vous l’avez', h('input', {name: 'nif', maxlength: 40, value: i && i.nif || ''})), m,
      h('button', {type: 'submit', class: 'bouton bouton-petit bouton-plein'}, iconePro('disquette'), 'Enregistrer'), h('p', {class: 'aide'}, 'Montré seulement au client dont vous acceptez la réservation. La loi demande de dire qui vend avant le paiement.'));
    return h('details', {class: 'carte', open: !i && n > 0 ? true : null}, h('summary', {}, i ? 'Qui vend : ' + i.nom : 'À remplir : qui vend ?'), f);
  }
  function reservation(r) {
    const E = {nouvelle: 'Nouvelle', acceptee: 'Attend le paiement', paiement_declare: 'Dit avoir payé', payee: 'Payée : à commander', commandee: 'Colis en route', livree: 'Livrée', refusee: 'Refusée', annulee: 'Annulée'};
    const m = h('div'), suivi = h('input', {maxlength: 80, value: r.suivi || '', placeholder: 'Numéro de suivi', 'aria-label': 'Numéro de suivi'}), tel = (r.telephone || '').replace(/\D/g, ''), lien = location.origin + '/reservation.html#' + r.jeton;
    const dire = async (a, q) => { if (q && !confirm(q)) return; const {error} = await sb.rpc('decider_reservation', {p_id: r.id, p_action: a, p_suivi: suivi.value || null}); if (error) return m.replaceChildren(alerte(erreurLisible(error))); toast('Enregistré'); charger(); };
    const mots = {nouvelle: 'j’ai bien reçu votre réservation : ' + r.titre + '.', acceptee: 'votre produit est disponible : ' + r.titre + '. Voici comment payer :', commandee: 'votre colis est en route.'}[r.statut] || 'à propos de votre réservation : ' + r.titre + '.';
    const b = (a, ico, t, plein, q) => h('button', {type: 'button', class: 'bouton bouton-petit' + (plein ? ' bouton-plein' : ''), onclick: () => dire(a, q)}, iconePro(ico), t);
    const adresse = [r.nom, r.adresse, r.pays, r.telephone].filter(Boolean).join('\n');
    return h('article', {class: 'carte pile'}, h('div', {class: 'bloc-tete'}, h('strong', {}, 'n° ' + r.numero + ' · ' + r.titre), h('span', {class: 'pastille-resume'}, r.vendeur && r.statut === 'nouvelle' && r.valide_makciss_le ? 'Chez le vendeur' : E[r.statut])),
      r.vendeur ? h('p', {}, iconePro('boutique'), ' Vendeur : ', h('strong', {}, r.vendeur), h('span', {class: 'meta'}, r.valide_vendeur_le ? ' · confirmée totalement' : r.valide_makciss_le ? ' · vous avez confirmé, il doit confirmer' : ' · 1. vous confirmez, 2. il confirme')) : null,
      h('p', {class: 'meta'}, r.quantite + ' × · ' + argent(r.total, r.devise) + (r.cout ? ' · coût CJ ' + argent(r.cout, 'EUR') : '') + ' · venu de ' + (CANAUX[r.canal] || CANAUX.site)[1]), r.nom ? h('p', {style: 'white-space:pre-line;overflow-wrap:anywhere'}, adresse) : null, r.note ? h('p', {}, '« ' + r.note + ' »') : null, r.statut === 'payee' && r.cj_ordre ? h('div', {class: 'carte-paiement'}, h('p', {}, iconePro('ok'), h('strong', {}, ' Commande prête chez CJ')), h('p', {}, 'Numéro CJ : ' + r.cj_ordre + ' (MAK-' + r.numero + '). L’adresse est déjà remplie : il reste à la payer.'), h('a', {class: 'bouton bouton-petit bouton-plein', href: 'https://www.cjdropshipping.com/', target: '_blank', rel: 'noopener'}, iconePro('billet'), 'Payer chez CJ')) : r.sku && r.statut === 'payee' ? h('p', {}, h('strong', {}, (r.cj_etat === 'en_cours' ? 'L’agent prépare la commande chez CJ : ' : 'À commander chez CJ : ') + r.sku), r.variante ? ' · ' + r.variante : '') : null, ['payee', 'commandee'].includes(r.statut) ? suivi : null, m,
      h('div', {class: 'actions'}, tel && !['refusee', 'annulee'].includes(r.statut) ? h('a', {class: 'bouton bouton-petit', href: 'https://wa.me/' + tel + '?text=' + encodeURIComponent('Bonjour ' + r.nom + ', c’est MAKCISS CAPITAL, ' + mots + ' ' + lien), target: '_blank', rel: 'noopener'}, iconePro('bulle'), 'Lui écrire') : null,
        ...(r.vendeur ? (r.statut !== 'nouvelle' ? [] : [r.valide_makciss_le ? null : b('accepter', 'ok', 'Je confirme ma part', 1), b('refuser', 'croix', 'Refuser', 0, 'Refuser cette réservation ?')]) : r.statut === 'nouvelle' ? [b('accepter', 'ok', 'Accepter', 1), b('refuser', 'croix', 'Refuser', 0, 'Refuser cette réservation ?')] : r.statut === 'acceptee' ? [b('payee', 'billet', 'Argent reçu', 1, 'L’argent est vraiment sur votre compte ?'), b('refuser', 'croix', 'Annuler', 0, 'Annuler ?')] : r.statut === 'paiement_declare' ? [b('payee', 'billet', 'Argent reçu', 1, 'L’argent est vraiment sur votre compte ?'), b('non_recu', 'alerte', 'Rien reçu')] :
          r.statut === 'payee' ? [h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => copier(adresse, 'Adresse copiée')}, iconePro('liste'), 'Copier l’adresse'), r.sku ? h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => { copier(r.sku, 'Référence copiée : collez-la dans la recherche CJ'); window.open('https://www.cjdropshipping.com/', '_blank', 'noopener'); }}, iconePro('loupe'), 'Trouver chez CJ') : null, b('commandee', 'camion', 'C’est commandé', 1, 'Avez-vous commandé et payé le produit ?')] : r.statut === 'commandee' ? [b('commandee', 'camion', 'Enregistrer le suivi'), b('livree', 'ok', 'Colis reçu', 1, 'Le client a bien reçu son colis ?')] : [])));
  }
  // Le lien vient juste après « Reserva aquí : », les hashtags restent à la fin
  const avecLien = (t, lien) => { const m = t.trim().match(/^([\s\S]*?)\n+(#[^\n]+)$/); return m ? m[1].trim() + ' ' + lien + '\n\n' + m[2] : t.trim() + ' ' + lien; };
  function publicite(a) {
    const c = CANAUX[a.canal] || CANAUX.site, es = /envío incluido|con envío/.test(a.texte), t = h('textarea', {rows: 5, maxlength: 1500, 'aria-label': 'Texte de la publicité'}, a.texte), photo = (a.photos || [])[0];
    // La page du produit montre sa photo dans l'aperçu WhatsApp et Facebook ; si elle n'est pas encore écrite, l'ancienne adresse marche aussi
    let lien = location.origin + '/produit.html?id=' + a.produit + '&s=' + a.canal + (es ? '&l=es' : '');
    const page = '/p/' + a.produit + (es ? '-es' : '') + '.html'; fetch(page, {method: 'HEAD'}).then(r => { if (r.ok) lien = location.origin + page + '?s=' + a.canal; }).catch(() => {});
    let fichier = null; if (photo && navigator.canShare) fetch(photoPublique(photo)).then(r => r.blob()).then(b => { const f = new File([b], 'produit.' + (b.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg'), {type: b.type}); if (navigator.canShare({files: [f]})) fichier = f; }).catch(() => {});
    const fini = async e => { const {error} = await sb.rpc('annonce_partagee', {p_id: a.id, p_etat: e}); if (error) return toast(erreurLisible(error)); charger(); };
    return h('article', {class: 'carte pile pub-jour'}, h('div', {class: 'bloc-tete'}, h('strong', {}, iconePro(c[0]), c[1]), h('span', {class: 'meta'}, a.titre)), h('div', {class: 'pub-corps'}, photo ? h('img', {src: photoPublique(photo), alt: '', loading: 'lazy'}) : null, t),
      h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: async () => { const tout = avecLien(t.value, lien); try { if (navigator.share) await navigator.share(fichier ? {files: [fichier], text: tout} : {text: tout}); else await copier(tout, 'Publicité copiée : collez-la'); fini('partagee'); } catch (e) {} }}, iconePro('partage'), 'Partager'), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => copier(avecLien(t.value, lien), 'Texte copié')}, iconePro('liste'), 'Copier'), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => fini('ecartee')}, iconePro('croix'), 'Une autre')));
  }
  function plateformes(n) {
    const P = [['loupe', 'Google', 'google', 'https://merchants.google.com/'], ['pouce', 'Facebook et Instagram', 'facebook', 'https://business.facebook.com/commerce/'], ['image', 'Pinterest', 'pinterest', 'https://www.pinterest.com/business/catalogs/']];
    return h('details', {class: 'carte'}, h('summary', {}, 'Ouvrir ma boutique sur Google, Facebook, Instagram, Pinterest'), h('p', {}, 'Votre catalogue (' + n + ' produits) est prêt dans un lien. Vous le donnez une seule fois à chaque plateforme ; elle revient ensuite le lire toute seule : produits, prix, stock.'),
      h('ol', {class: 'cj-etapes'}, h('li', {}, h('span', {class: 'chemin-num'}, '1'), h('span', {}, 'Touchez « Copier le lien ».')), h('li', {}, h('span', {class: 'chemin-num'}, '2'), h('span', {}, 'Touchez « Ouvrir » et connectez-vous (compte gratuit).')), h('li', {}, h('span', {class: 'chemin-num'}, '3'), h('span', {}, 'Dans « Catalogue » ou « Flux de données », choisissez l’ajout par lien, puis collez.'))),
      ...P.map(([i, t, c, u]) => h('div', {class: 'chemin-etape'}, h('span', {class: 'chemin-num'}, iconePro(i)), h('strong', {}, t), h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => copier(FLUX + '?pour=' + c, 'Lien du catalogue copié')}, 'Copier le lien'), h('a', {class: 'bouton bouton-petit bouton-plein', href: u, target: '_blank', rel: 'noopener'}, 'Ouvrir')))),
      h('p', {class: 'aide'}, 'Ces plateformes vérifient qui vend. Elles demandent une adresse et peuvent refuser tant que l’activité n’est pas déclarée.'));
  }
  function canaux(l) {
    return h('details', {class: 'carte'}, h('summary', {}, 'Ce que chaque canal rapporte'), h('table', {class: 'table-recettes'}, h('thead', {}, h('tr', {}, ...['Canal', 'Partagé', 'Visites', 'Réservés', 'Vendus'].map(t => h('th', {scope: 'col'}, t)))), h('tbody', {}, l.map(c => h('tr', {}, h('th', {scope: 'row'}, (CANAUX[c.canal] || CANAUX.site)[1]), h('td', {}, String(c.partages)), h('td', {}, String(c.visites)), h('td', {}, String(c.reservations)), h('td', {}, String(c.ventes)))))));
  }
  charger(); return z;
}
// Toutes les plateformes en icônes : un toucher ouvre leur site officiel
function blocPlateformes(aller) {
  const z = h('div', {class: 'carte pile'}, h('p', {class: 'meta'}, 'Chargement…'));
  sb.from('plateformes_revenus').select('code, statut').then(({data}) => {
    const oui = new Set((data || []).filter(x => x.statut === 'inscrit').map(x => x.code));
    const l = [...PROGRAMMES].sort((a, b) => oui.has(b.code) - oui.has(a.code));
    z.replaceChildren(h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('globe'), 'Mes plateformes'), h('span', {class: 'pastille-resume'}, oui.size + ' / ' + l.length + ' rejointes')),
      h('p', {class: 'meta'}, 'Touchez une icône : son site officiel s’ouvre.'),
      h('div', {class: 'raccourcis-prive'}, l.map(p => h('a', {class: 'tuile-prive' + (oui.has(p.code) ? ' tuile-jointe' : ''), href: oui.has(p.code) ? p.espace : p.inscrire, target: '_blank', rel: 'noopener'},
        h('span', {class: 'tuile-prive-ico', 'aria-hidden': 'true'}, p.ico), h('span', {}, p.nom.replace(/ \(.*\)$/, p.code === 'amazon-es' ? ' Espagne' : p.code === 'amazon-fr' ? ' France' : '').replace('Amazon Afiliados', 'Amazon').replace('Amazon Partenaires', 'Amazon')), oui.has(p.code) ? h('small', {}, 'Rejointe') : null))),
      h('button', {type: 'button', class: 'bouton', onclick: aller}, iconePro('ok'), 'Je suis inscrit : ajouter des produits'));
  });
  return z;
}
function blocRevenus() {
  const zone = h('div', {class: 'pile'});
  async function charger() {
    const {data, error} = await sb.from('plateformes_revenus').select('*');
    if (error) return zone.replaceChildren(alerte(erreurLisible(error)));
    const etat = Object.fromEntries((data || []).map(x => [x.code, x]));
    const inscrits = PROGRAMMES.filter(p => etat[p.code]?.statut === 'inscrit').length;
    const groupes = [...new Set(PROGRAMMES.map(p => p.groupe))];
    // Une seule chose à faire à la fois ; tout le reste est le travail des agents
    const {data: af} = await sb.rpc('affiliation_etat'), oui = c => etat[c]?.statut === 'inscrit', prog = c => PROGRAMMES.find(p => p.code === c);
    const suite = !oui('awin') ? ['Rejoindre Awin', 'Un seul compte pour des milliers de marques.', prog('awin')?.inscrire] : !af?.flux ? ['Relier le catalogue Awin', 'Collez son adresse une seule fois dans la carte Awin. Ensuite, l’agent publie seul les produits avec leur prix et leur photo.', null]
      : !oui('tradetracker') ? ['Rejoindre TradeTracker', 'Le deuxième site, comme Awin, avec d’autres marques.', prog('tradetracker')?.inscrire] : !oui('aliexpress') ? ['Rejoindre AliExpress', 'Le grand marché suivant.', prog('aliexpress')?.inscrire] : !oui('tradedoubler') ? ['Rejoindre Tradedoubler', 'D’autres marques d’Europe.', prog('tradedoubler')?.inscrire] : null;
    zone.replaceChildren(...[
      af?.flux ? vueMarques() : null,
      suite ? h('div', {class: 'carte prochaine-etape'}, h('span', {class: 'pastille-resume'}, 'À faire maintenant'), h('strong', {}, suite[0]), h('p', {class: 'meta'}, suite[1]), suite[2] ? h('a', {class: 'bouton bouton-petit bouton-plein', href: suite[2], target: '_blank', rel: 'noopener'}, iconePro('fleche'), 'Ouvrir') : null) : null,
      h('div', {class: 'revenus-resume'}, h('span', {'aria-hidden': 'true'}, '💰'), h('div', {}, h('strong', {}, inscrits + ' / ' + PROGRAMMES.length + ' programmes rejoints'),
        h('p', {class: 'meta'}, '1. 📝 Inscrivez-vous sur le site officiel · 2. ✅ Touchez « Je suis inscrit » · 3. 🔗 Collez vos liens de produits : ils passent au catalogue et en vidéo.'))),
      ...(inscrits ? [h('h3', {class: 'titre-groupe'}, 'Mes plateformes'), h('div', {class: 'grille-programmes'}, PROGRAMMES.filter(p => etat[p.code]?.statut === 'inscrit').map(p => carte(p, etat[p.code])))] : []),
      ...groupes.flatMap(g => { const l = PROGRAMMES.filter(p => p.groupe === g && etat[p.code]?.statut !== 'inscrit'); return l.length ? [h('h3', {class: 'titre-groupe'}, g), h('div', {class: 'grille-programmes'}, l.map(p => carte(p, etat[p.code])))] : []; })].filter(Boolean));
  }
  function carte(p, e) {
    const statut = e?.statut || 'a_rejoindre', msg = h('div');
    const marquer = async () => {
      const ident = prompt('Votre identifiant d’affilié chez ' + p.nom + ' (facultatif, jamais votre mot de passe) :', e?.identifiant || '');
      if (ident === null) return;
      let partenaire = e?.partenaire_id;
      if (!partenaire) {
        const {data: pv, error: ep} = await sb.from('partenaires_vente').insert({nom: p.nom, site: p.inscrire, plateforme: p.plateforme, statut: 'actif', commission_pct: 0,
          accord_preuve: 'Programme officiel ' + p.nom + ' : conditions acceptées par le fondateur à son inscription (' + new Date().toLocaleDateString('fr-FR') + ').'}).select('id').single();
        if (ep) return msg.replaceChildren(alerte(erreurLisible(ep)));
        partenaire = pv.id;
      }
      const {error} = await sb.from('plateformes_revenus').upsert({code: p.code, nom: p.nom, statut: 'inscrit', identifiant: ident.trim() || null, partenaire_id: partenaire, maj_le: new Date().toISOString()});
      if (error) return msg.replaceChildren(alerte(erreurLisible(error)));
      charger();
    };
    // Awin : l'adresse du catalogue officiel, donnée une fois ; ensuite l'Agent Affiliation publie seul
    const formAwin = () => {
      const z = h('div', {class: 'pile'}, h('p', {class: 'meta'}, 'Chargement…')), etape = (n, ...x) => h('li', {}, h('span', {class: 'chemin-num'}, String(n)), h('span', {}, ...x));
      const regler = (a, q) => async () => { if (q && !confirm(q)) return; const {error} = await sb.rpc('affiliation_regler', {p_action: a}); if (error) return toast(erreurLisible(error)); toast('Fait'); lire(); };
      const bouton = (ic, t, f) => h('button', {type: 'button', class: 'bouton bouton-petit', onclick: f}, iconePro(ic), t);
      async function lire() {
        const {data: d, error} = await sb.rpc('affiliation_etat'); if (error) return z.replaceChildren(alerte(erreurLisible(error))); if (!d) return z.replaceChildren();
        const f = d.flux, u = h('input', {type: 'password', autocomplete: 'off', required: true, maxlength: 3000, placeholder: 'https://ui.awin.com/productdata-darwin-download/…', 'aria-label': 'Adresse du catalogue Awin'}), m = h('div');
        z.replaceChildren(...[h('div', {class: 'bloc-tete'}, h('strong', {}, iconePro('robot'), ' Agent Affiliation'), h('span', {class: 'pastille-resume'}, !f ? 'Attend le catalogue' : !f.auto ? 'En pause' : f.etat === 'ok' ? 'Automatique' : f.etat === 'echec' ? 'À corriger' : 'Premier passage bientôt')),
          h('p', {class: 'aide'}, 'Toutes les 3 heures, il lit les catalogues des marques qui vous ont accepté. Il publie jusqu’à 5 000 nouveaux produits à chaque fois, met les prix à jour et retire ce qui n’existe plus. Toutes les monnaies et tous les pays sont acceptés.'),
          f ? h('p', {}, d.enligne + ' produit(s) en ligne · ' + d.marques + ' marque(s)') : null, f && f.erreur ? alerte(f.erreur) : null,
          f ? h('div', {class: 'actions'}, bouton(f.auto ? 'cadenas' : 'ok', f.auto ? 'Mettre en pause' : 'Relancer', regler(f.auto ? 'pause' : 'marche')), bouton('corbeille', 'Effacer l’adresse', regler('oublier', 'Effacer l’adresse du catalogue ? L’agent s’arrêtera.')))
            : h('form', {class: 'form', onsubmit: async ev => { ev.preventDefault(); const {error: er} = await sb.rpc('affiliation_relier', {p_url: u.value}); if (er) return m.replaceChildren(alerte(erreurLisible(er))); u.value = ''; toast('Catalogue relié'); lire(); }},
              h('ol', {class: 'cj-etapes'}, etape(1, 'Dans Awin, ouvrez « Outils », puis « Create-a-Feed ».'), etape(2, 'En haut de la page, copiez l’adresse qui finit par « feedList ».'), etape(3, 'Collez-la ici, une seule fois. Elle vaut pour toutes les marques qui vous acceptent, maintenant et plus tard.'), etape(4, 'Elle contient une clé : ne l’envoyez dans aucun message.')),
              u, m, h('button', {class: 'bouton bouton-plein', type: 'submit'}, iconePro('cadenas'), 'Relier le catalogue'))].filter(Boolean));
      }
      lire(); return z;
    };
    // Temu : on colle un ou plusieurs textes de partage d'un coup, l'application retrouve les liens et les noms
    const formTemu = () => {
      const t = h('textarea', {rows: 6, placeholder: 'Collez ici le texte partagé par Temu. Vous pouvez en coller plusieurs à la suite.', 'aria-label': 'Textes partagés par Temu'}), l = h('div', {class: 'pile'}), m = h('div');
      const lire = () => {
        const vus = new Set(), trouves = []; let debut = 0;
        for (const x of t.value.matchAll(/https:\/\/(?:temu\.to|(?:[a-z]+\.)?temu\.com)\/[^\s,;)"']+/gi)) {
          const nom = t.value.slice(debut, x.index).split('\n').map(y => y.replace(/[^\p{L}\p{N} ,.'’()\/+-]/gu, ' ').replace(/\s+/g, ' ').trim()).filter(y => y.length > 3 && !/^(lien|enlace|link|item link|veuillez|consulta|pub|frais d|copier|jusqu)/i.test(y)).pop() || ''; debut = x.index + x[0].length;
          if (!vus.has(x[0])) { vus.add(x[0]); trouves.push([x[0], nom.slice(0, 120)]); }
        }
        l.replaceChildren(...trouves.map(([lien, nom]) => h('label', {'data-lien': lien}, 'Nom du produit', h('input', {maxlength: 120, value: nom, placeholder: 'Écrivez le nom exact du produit'}), h('span', {class: 'meta', style: 'overflow-wrap:anywhere'}, lien))));
        m.replaceChildren(...(t.value.trim() && !trouves.length ? [alerte('Aucun lien Temu dans ce texte.')] : []));
      };
      t.addEventListener('input', lire);
      return h('form', {class: 'form', onsubmit: async ev => {
        ev.preventDefault(); const lignes = [...l.querySelectorAll('[data-lien]')].map(x => ({lien: x.dataset.lien, titre: x.querySelector('input').value.trim()}));
        if (!lignes.length) return m.replaceChildren(alerte('Collez d’abord un texte avec un lien Temu.'));
        if (lignes.some(x => x.titre.length < 4)) return m.replaceChildren(alerte('Donnez un nom à chaque produit.'));
        const {error} = await sb.from('produits_partenaires').upsert(lignes.map(x => ({partenaire_id: e.partenaire_id, partenaire_nom: p.nom, ref_externe: x.lien.slice(0, 180), titre: x.titre, lien: x.lien, statut: 'publie'})), {onConflict: 'partenaire_id,ref_externe'});
        if (error) return m.replaceChildren(alerte(erreurLisible(error)));
        t.value = ''; l.replaceChildren(); m.replaceChildren(alerte(lignes.length + ' produit(s) publié(s), avec la mention « Publicité ».', 'ok'));
      }}, t, l, m, h('button', {class: 'bouton bouton-plein', type: 'submit'}, iconePro('ok'), 'Publier sur le site'), photosTemu());
    };
    // Photos : seulement celles que Temu donne avec son bouton « Enregistrer l'image »
    const photosTemu = () => {
      const z = h('div', {class: 'pile'}), lire = async () => {
        const {data} = await sb.from('produits_partenaires').select('id, titre').eq('partenaire_id', e.partenaire_id).eq('statut', 'publie').is('image', null).order('importe_le', {ascending: false}).limit(30);
        z.replaceChildren(...((data || []).length ? [h('strong', {}, 'Ajouter les photos'), h('p', {class: 'aide'}, 'Chez Temu, touchez « Partager », puis « Enregistrer l’image ». Choisissez ensuite cette image ici.'),
          ...data.map(x => h('label', {}, x.titre, h('input', {type: 'file', accept: 'image/*', onchange: async ev => {
            const f = ev.target.files[0]; if (!f) return; ev.target.disabled = true;
            try {
              const chemin = moi.id + '/partenaire-' + x.id + '-' + Date.now() + '.jpg', {error: a} = await sb.storage.from('produits').upload(chemin, await compresser(f), {contentType: 'image/jpeg'}); if (a) throw a;
              const {error: b} = await sb.from('produits_partenaires').update({image: photoPublique(chemin)}).eq('id', x.id); if (b) throw b; toast('Photo publiée'); lire();
            } catch (err) { ev.target.disabled = false; toast(erreurLisible(err)); }
          }})))] : []));
      };
      lire(); return z;
    };
    const formLien = () => {
      const lien = h('input', {type: 'url', required: true, placeholder: 'https://… (votre lien à commission)'}), titre = h('input', {required: true, maxlength: 120, placeholder: 'Nom du produit'});
      const prix = h('input', {type: 'number', step: '0.01', min: 0, placeholder: 'Prix'}), devise = h('select', {}, DEVISES.map(d => h('option', {}, d)));
      const image = h('input', {type: 'url', placeholder: 'https://… (photo du produit, facultatif)'}), m = h('div');
      return h('form', {class: 'form', onsubmit: async ev => {
        ev.preventDefault();
        if (!/^https:\/\//.test(lien.value) || (image.value && !/^https:\/\//.test(image.value))) return m.replaceChildren(alerte('Les liens doivent commencer par https://'));
        const {error} = await sb.from('produits_partenaires').insert({partenaire_id: e.partenaire_id, partenaire_nom: p.nom, ref_externe: 'lien-' + Date.now(), titre: titre.value.trim(), lien: lien.value.trim(),
          image: image.value.trim() || null, prix: prix.value ? +prix.value : null, devise: devise.value, statut: 'publie'});
        if (error) return m.replaceChildren(alerte(erreurLisible(error)));
        ev.target.reset(); m.replaceChildren(alerte('✅ Publié dans le catalogue. Une vidéo publicitaire sera montée automatiquement.', 'ok'));
      }}, h('label', {}, '🔗 Lien à commission', lien), h('label', {}, '🏷️ Nom du produit', titre), h('div', {class: 'ligne'}, h('label', {}, '💶 Prix', prix), h('label', {}, 'Devise', devise)), h('label', {}, '🖼️ Photo', image), m,
        h('button', {class: 'bouton bouton-plein', type: 'submit'}, '🚀 Publier au catalogue'));
    };
    return h('article', {class: 'carte-programme' + (statut === 'inscrit' ? ' inscrit' : '')},
      h('div', {class: 'programme-tete'}, h('span', {class: 'programme-ico', style: 'background:' + p.fond, 'aria-hidden': 'true'}, p.ico),
        h('div', {}, h('strong', {}, p.nom), h('span', {class: 'badge-programme ' + statut}, statut === 'inscrit' ? '✅ Inscrit' + (e.identifiant ? ' · ' + e.identifiant : '') : '⚪ À rejoindre'))),
      h('p', {class: 'meta'}, p.quoi), p.note ? h('p', {class: 'aide'}, 'ℹ️ ' + p.note) : null, msg,
      h('div', {class: 'actions'},
        statut !== 'inscrit' ? h('a', {class: 'bouton bouton-petit bouton-plein', href: p.inscrire, target: '_blank', rel: 'noopener'}, '📝 S’inscrire') : null,
        h('a', {class: 'bouton bouton-petit bouton-indigo', href: p.espace, target: '_blank', rel: 'noopener'}, '🔑 Mon espace'),
        statut !== 'inscrit' ? h('button', {class: 'bouton bouton-petit', type: 'button', onclick: marquer}, '✅ Je suis inscrit') : null),
      p.code === 'cj-dropshipping' && statut === 'inscrit' ? h('a', {class: 'bouton bouton-plein', href: '#prive/cj'}, iconePro('boutique'), 'Choisir des produits CJ') : statut === 'inscrit' && e.partenaire_id ? h('details', {class: 'ajout-lien'}, h('summary', {}, '➕ Ajouter un produit à commission'), p.code === 'temu' ? formTemu() : p.code === 'awin' ? h('div', {class: 'pile'}, formAwin(), h('details', {}, h('summary', {}, 'Ajouter un seul lien'), formLien())) : formLien()) : null);
  }
  charger();
  // Toutes les portes de revenus d'un coup d'œil : ce qui est dû et ce qui est encaissé, chaque monnaie à part
  const portes = h('div', {class: 'portes-revenus'});
  const montants = o => { const e = Object.entries(o || {}).filter(([, v]) => +v > 0); return e.length ? e.map(([d, v]) => argent(v, d)).join(' + ') : '—'; };
  const ALLER = {ventes: 'argent', abonnements: 'argent', apport: 'negociateur', boutiques: 'boutiques', plateformes: 'revenus'};
  sb.rpc('portes_revenus').then(({data}) => {
    if (!data) return;
    portes.replaceChildren(h('h3', {class: 'titre-groupe'}, 'Vos portes de revenus'),
      ...data.map(p => h('a', {class: 'porte-revenu', href: '#prive/' + ALLER[p.code]},
        h('span', {class: 'porte-ico'}, icone(p.ico)),
        h('span', {class: 'porte-txt'}, h('strong', {}, p.titre), h('span', {class: 'meta'}, p.code === 'plateformes' ? 'Programme(s) rejoint(s) · les plateformes vous paient directement' :
          'Dû : ' + montants(p.du) + ' · Encaissé : ' + montants(p.encaisse))),
        h('span', {class: 'porte-nb'}, String(p.nombre)))),
      h('p', {class: 'meta'}, 'Seulement des montants réels, tirés des factures et des ventes déclarées. Rien n’est estimé.'));
  });
  return h('div', {class: 'pile'}, portes, h('details', {class: 'explication'}, h('summary', {}, 'Comment ça marche ?'),
    h('p', {}, 'Vous rejoignez les programmes officiels des grandes boutiques. Vous ne gardez aucun stock : le client achète directement chez la boutique ou le fournisseur, par votre lien, et la boutique vous verse votre commission. Chaque produit que vous ajoutez est publié dans le catalogue MAKCISS (marqué du nom de la boutique) et l’usine en fait une vidéo publicitaire. Vos mots de passe restent chez chaque boutique : MAKCISS ne les demande jamais. Chaque programme a ses règles (pays acceptés, nombre d’abonnés) : elles sont sur son site.')), zone);
}

// Emails de prospection : montée progressive (30 → 45 → 60 par jour) et pause automatique si trop de désinscriptions
function blocEnvoiEmails() {
  const carte = h('div', {class: 'carte pile budget-ia'});
  const ETATS = {monte: ['Montée normale', 'cours'], stable: ['Freiné : désinscriptions un peu hautes', 'cours'], pause: ['En pause automatique', ''], arrete: ['Arrêté', '']};
  const pct = t => String(t).replace('.', ',') + ' %';
  async function charger() {
    const {data: q, error} = await sb.rpc('quota_envoi_fondateur');
    if (error || !q) return carte.replaceChildren(alerte(error ? erreurLisible(error) : 'Indisponible'));
    const ligne = (titre, x, n) => { const [lib, cl] = ETATS[x.etat] || [x.etat, '']; return h('li', {},
      h('span', {}, h('strong', {}, titre), h('br'), h('small', {class: 'meta'}, x.envoyes + ' envoyé(s) en 14 jours · ' + x.desinscriptions + ' désinscription(s) · ' + pct(x.taux))),
      h('span', {class: 'puce-etat ' + cl}, lib), h('strong', {}, n + '/jour')); };
    carte.replaceChildren(
      h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('courrier'), 'Emails de prospection'), h('span', {class: 'pastille-resume'}, q.total + ' par jour aujourd’hui')),
      h('ul', {class: 'budget-travaux'}, ligne('Invitations aux fournisseurs (marchés publics)', q.inv, q.invitations), ligne('Propositions aux boutiques', q.par, q.partenaires)),
      h('p', {class: 'meta'}, 'Montée prévue : 30, puis 45, puis 60 emails par jour au plus (palier actuel : ' + q.palier + '). Chaque type est mesuré à part : au-dessus de 2 % de désinscriptions il ne monte plus, au-dessus de 5 % il se met en pause, pour protéger votre domaine.'),
      ['pause', 'partiel'].includes(q.etat) ? h('div', {class: 'pile'},
        h('p', {class: 'meta'}, 'Le message des invitations a été raccourci (une seule langue, un seul lien) le 22/12. Pour le tester, reprenez : la mesure repart de zéro, à 30 emails par jour.'),
        h('button', {class: 'bouton', type: 'button', onclick: async () => {
          if (!confirm('Reprendre l’envoi automatique à 30 emails par jour ? Chaque type se remettra en pause tout seul au-delà de 5 % de désinscriptions.')) return;
          const {error: e2} = await sb.rpc('envoi_reprendre');
          if (e2) return carte.append(alerte(erreurLisible(e2)));
          toast('Envoi repris à 30 par jour'); charger();
        }}, iconePro('actualiser'), 'Reprendre l’envoi')) : null);
  }
  charger();
  return carte;
}
// IA gratuite du jour : budget estimé (10 000 neurones par jour) et état des travaux automatiques du moteur
function blocBudgetIA() {
  const carte = h('div', {class: 'carte pile budget-ia', hidden: true});
  const NOMS = {videos: 'Vidéos', actualites: 'Actualités', galerie: 'Galerie d’images', musique: 'Musiques'};
  fetch(MOTEUR_IA.replace('/api/ia', '/api/usine-etat'), {cache: 'no-store'}).then(r => r.json()).then(e => {
    const b = e.budget || {}; const u = Number(b.utilise_estime) || 0, total = b.total_gratuit || 10000, fond = b.limite_fond || 5000;
    const pctU = Math.min(100, Math.round(u / total * 100)), pctF = Math.round(fond / total * 100);
    const etat = n => { const x = e[n]; if (!x) return null; const err = /erreur/.test(x.resultat || ''); const pause = /budget de fond/.test(x.resultat || '');
      return h('li', {}, h('span', {}, NOMS[n] || n), h('span', {class: 'puce-etat' + (err && !pause ? '' : ' cours')}, pause ? 'En pause : IA gardée pour les membres' : err ? (/4006/.test(x.resultat) ? 'Quota du jour épuisé' : 'Erreur') : 'OK'),
        h('time', {class: 'meta'}, heure(x.le))); };
    carte.hidden = false;
    carte.replaceChildren(
      h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('etincelle'), 'IA gratuite aujourd’hui'), h('span', {class: 'pastille-resume'}, u.toLocaleString(LOC) + ' / ' + total.toLocaleString(LOC))),
      h('div', {class: 'budget-barre', role: 'img', 'aria-label': pctU + ' % utilisés'}, h('span', {style: 'width:' + pctU + '%'}), h('i', {style: 'left:' + pctF + '%'})),
      h('p', {class: 'meta'}, 'Estimation. Les travaux automatiques s’arrêtent à ' + fond.toLocaleString(LOC) + ' (le trait) ; le reste est gardé pour les membres : assistant, traduction, aide à la vente. Remise à zéro chaque nuit à 1 h.'),
      h('ul', {class: 'budget-travaux'}, ['videos', 'actualites', 'galerie', 'musique'].map(etat)));
  }).catch(() => {});
  return carte;
}
// Une partie sans données : message calme, et cachée du Tableau pour ne pas empiler des cartes vides
function marquerVide(z) {
  const cacher = () => {
    const sect = z.closest && z.closest('[data-onglet]');
    if (!sect) return false;
    // Dans le Tableau principal, on cache seulement la carte du bloc ; ailleurs, la partie entière du Tableau
    const cible = sect.classList.contains('tableau-prive') ? z.closest('.carte') : sect;
    if (cible && cible !== sect.closest('.tableau-prive')) cible.classList.add('sect-vide');
    return true;
  };
  if (!cacher()) requestAnimationFrame(cacher);
  z.replaceChildren(vide('Rien à afficher pour l’instant', 'Les données arrivent dès que l’agent a travaillé.'));
}
// ---------- Espace privé rangé comme les réglages d'un téléphone : 5 menus, des groupes, et chaque ligne ouvre une seule page ----------
const PAGES_PRIVE = [
  ['Accueil', 'accueil', [
    ['aujourdhui', 'Bonjour', 'Voici votre entreprise en ce moment.', []],
    ['mon-ia', 'Mon IA', 'Demandez, commandez, faites développer.', []],
    ['controle', 'Tableau de contrôle', 'Toute votre entreprise sur un seul écran.', []],
    ['suivi', 'Suivi du marché', 'Où vous en êtes, en chiffres.', ['Vue d’ensemble du marché', 'Vers le premier revenu', 'À refaire chaque jour', 'Porte des revenus', 'Tableau du marché', 'Mission 1020 ventes']],
    ['decider', 'Vos décisions', 'Ce que les membres envoient. Vous dites oui ou non.', ['Identités à contrôler', 'Entreprises à vérifier', 'Produits à valider', 'Publicités à valider', 'Vidéos MAKCISS TV à valider', 'Signalements', 'Comptes à effacer', 'Confiance des comptes', 'Comité : les agents décident']]]],
  ['Produits', 'boutique', [
    ['menu-produits', 'Produits', '', []],
    ['mes-produits', 'Mes produits', 'Les produits de vos boutiques partenaires.', ['Ma vitrine TikTok sur le site', 'Produits CJ (vente sans stock)', 'Boutiques partenaires (vente sans stock)', 'Matériel confié : trouver l’acheteur']],
    ['connexions', 'Connexions', 'Les boutiques et les réseaux reliés à votre site.', ['Centre des revenus (sans stock)', 'Mes réseaux : Facebook et Instagram', 'Mes plateformes']],
    ['publications', 'Publier', 'Vos vidéos et annonces, prêtes à poster.', ['TikTok automatique', 'Vidéos et affiches de l’IA', 'Textes prêts à poster', 'Ventes et publicités']],
    ['createurs-regles', 'Créateurs et règles', 'Les créateurs, la monétisation et les actualités.', ['Créateurs : produits et vidéos', 'Règles et monétisation', 'Actualités']]]],
  ['Clients', 'accord', [
    ['menu-clients', 'Clients', '', []],
    ['mes-clients', 'Mes clients', 'Numéros, adresses, notes, et ce que chacun doit.', []],
    ['membres', 'Membres', 'Ceux qui ont un compte. Vous contrôlez leur accès.', ['Surveillance des membres', 'Centre de contrôle']],
    ['acheteurs', 'Acheteurs', 'Ceux qui cherchent un produit.', ['Mes appels', 'Affaires du Négociateur', 'Recherches des acheteurs', 'Ce que les gens cherchent', 'Radar privé', 'Radars VIP']],
    ['vendeurs', 'Vendeurs', 'Les commerces, usines, livreurs et partenaires à faire venir.', ['Prospection : commerces et livraison', 'Ma tournée des commerces', 'Partenariats', 'Ambassadeurs (qui fait venir du monde)']],
    ['questions', 'Questions', 'Les messages qui attendent une réponse.', ['Assistance : questions des membres', 'Aides demandées']]]],
  ['Argent', 'billet', [
    ['menu-argent', 'Argent', '', []],
    ['gains', 'Gains', 'L’argent reçu et ce qui est en attente.', ['Mes finances', 'Caisse : tout ce qui passe']],
    ['recevoir', 'Recevoir', 'Vos moyens de paiement.', ['Carte, Apple Pay et Google Pay', 'Argent']],
    ['papiers', 'Entreprise', 'Vos documents, pour la banque et l’administration.', ['Mon entreprise', 'D’où vient l’argent (pour la banque)']]]],
  ['Agents', 'robot', [
    ['menu-agents', 'Agents', '', []],
    ['les-agents', 'État des agents', 'Qui travaille, qui a fini, qui a un problème.', ['Mes 1000 agents', 'École des agents', 'Résultats des agents', 'Agents']],
    ['travail-agents', 'Leur travail', 'Ce qu’ils font en ce moment : missions, équipe, chaîne et occasions.', ['Missions des agents aujourd’hui', 'L’équipe au travail', 'La chaîne des agents', 'Radars, Académie, Exécution']],


    ['les-reglages', 'Réglages', 'L’IA, les envois et le savoir des agents.', ['Envois et budget de l’IA', 'IA générative', 'Académie', 'Atelier de construction']]]],
  ['Sécurité', 'bouclier', [
    ['menu-securite', 'Sécurité', '', []],
    ['protection', 'Protection des données', 'Les informations de vos clients restent chez vous.', ['Journal des actions sensibles', 'Sauvegarde de mon compte']],
    ['securite', 'Portes et bouclier', 'Qui peut entrer, et qui est coupé.', ['Mes portes', 'Bouclier contre les attaques', 'Gardien : sécurité des commandes', 'Alertes des agents']]]]];
// Les écrans qui existent hors de l'espace privé gardent aussi une place fixe
const ECRANS_PRIVE = {'mes-produits': [['Voir le marché', 'catalogue', 'sac'], ['Prix du marché', 'catalogue/infos', 'etiquette'], ['Mon stock', 'stock', 'boite'], ['Ma boutique', 'vendeur', 'boutique']], publications: [['MAKCISS TV', 'tv', 'ecran']], questions: [['Messages', 'messages', 'bulle']],
  gains: [['Commandes', 'commandes', 'colis'], ['Portefeuille', 'portefeuille', 'billet']], 'les-reglages': [['Aperçu des espaces', 'apercu', 'oeil'], ['Mon profil', 'profil', 'personne'], ['Mes outils', 'outils', 'engrenage']]};
// Les mots que l'on tape quand on ne connaît pas le nom exact de la rubrique
const MOTS_RUBRIQUES = {'Bouclier contre les attaques': 'sécurité pirate attaque couper bloquer niveau protection', 'Surveillance des membres': 'points suspendre installer faute compte potentiel', 'École des agents': 'élèves apprendre examen note niveau', 'Mes portes': 'fermer ouvrir inscription accueillir membres fermeture', 'Mon entreprise': 'facture devis société document logo', 'Mes finances': 'gagné revenu commission bilan', 'Caisse : tout ce qui passe': 'commande paiement encaisser facture', 'Carte, Apple Pay et Google Pay': 'stripe bancaire paiement', 'Argent': 'iban paypal bizum commission paiement',
  'Centre des revenus (sans stock)': 'awin temu tradedoubler travelpayouts printful amazon aliexpress ebay affiliation catalogue', 'Mes plateformes': 'awin temu tradedoubler amazon affiliation', 'Mes réseaux : Facebook et Instagram': 'telegram réseau page', 'Ma vitrine TikTok sur le site': 'lien produit boutique',
  'Produits CJ (vente sans stock)': 'dropshipping fournisseur', 'Mes 1000 agents': 'arrêter urgence stop robot', 'Agents': 'robot', 'Assistance : questions des membres': 'message réponse aide client', 'Prospection : commerces et livraison': 'email entreprise livreur usine fournisseur vendeur',
  'Envois et budget de l’IA': 'email mail coût', 'Sauvegarde de mon compte': 'télécharger données copie', 'Comptes à effacer': 'supprimer suppression', 'Identités à contrôler': 'passeport pièce selfie', 'D’où vient l’argent (pour la banque)': 'justificatif relevé', 'Ventes et publicités': 'réservation annonce whatsapp', 'Journal des actions sensibles': 'historique sécurité'};
const NOM_COURT = {'Vue d’ensemble du marché': 'Vue d’ensemble', 'Vers le premier revenu': 'Premier revenu', 'À refaire chaque jour': 'Chaque jour', 'Porte des revenus': 'Sources de revenus', 'Tableau du marché': 'Classement', 'Mission 1020 ventes': 'Objectif de ventes',
  'Identités à contrôler': 'Identités', 'Entreprises à vérifier': 'Entreprises', 'Produits à valider': 'Produits', 'Publicités à valider': 'Publicités', 'Vidéos MAKCISS TV à valider': 'Vidéos', 'Comité : les agents décident': 'Avis des agents',
  'Ma vitrine TikTok sur le site': 'Vitrine TikTok', 'Produits CJ (vente sans stock)': 'CJ Dropshipping', 'Boutiques partenaires (vente sans stock)': 'Boutiques partenaires', 'Matériel confié : trouver l’acheteur': 'Matériel confié', 'Centre des revenus (sans stock)': 'Awin et programmes', 'Mes réseaux : Facebook et Instagram': 'Facebook et Instagram',
  'Vidéos et affiches de l’IA': 'Vidéos et affiches', 'Créateurs : produits et vidéos': 'Créateurs', 'Règles et monétisation': 'Règles', 'Affaires du Négociateur': 'Négociations', 'Recherches des acheteurs': 'Demandes d’achat', 'Ce que les gens cherchent': 'Recherches sur le site',
  'Prospection : commerces et livraison': 'Entreprises à contacter', 'Ma tournée des commerces': 'Ma tournée', 'Ambassadeurs (qui fait venir du monde)': 'Ambassadeurs', 'Assistance : questions des membres': 'Assistance', 'Caisse : tout ce qui passe': 'Caisse', 'Argent': 'IBAN et commissions', 'Carte, Apple Pay et Google Pay': 'Carte et Apple Pay', 'D’où vient l’argent (pour la banque)': 'Papiers pour la banque',
  'Mes 1000 agents': 'Tous les agents', 'Résultats des agents': 'Résultats', 'Missions des agents aujourd’hui': 'Missions du jour', 'L’équipe au travail': 'Travail en cours', 'La chaîne des agents': 'Chaîne de travail', 'Radars, Académie, Exécution': 'Occasions trouvées', 'Agents': 'État des agents', 'Alertes des agents': 'Alertes', 'Gardien : sécurité des commandes': 'Sécurité des commandes', 'Journal des actions sensibles': 'Historique', 'Sauvegarde de mon compte': 'Sauvegarde', 'Envois et budget de l’IA': 'Envois et budget', 'IA générative': 'Intelligence artificielle', 'Atelier de construction': 'Atelier'};
const nomCourt = t => NOM_COURT[t] || t;
// Les pages qui ont leur propre contenu, en plus de leurs rubriques
const LIGNE_PAGE = {'mes-produits': ['Tous mes produits', 'sac'], connexions: ['État des connexions', 'lien'], 'les-agents': ['Tous les agents, en direct', 'robot'], 'mon-ia': ['Parler à mon IA', 'etincelle'], 'mes-clients': ['Mes fiches clients', 'personne'], membres: ['Tous les membres', 'bouclier'], protection: ['État de la protection', 'cadenas']};
const COMPTEUR_LIGNE = {'Prospection : commerces et livraison': 'vendeurs', 'Affaires du Négociateur': 'acheteurs', 'Assistance : questions des membres': 'questions'};
const toutesPagesPrive = () => PAGES_PRIVE.flatMap(([menu, , pages]) => pages.map(p => ({menu, cle: p[0], nom: p[1], phrase: p[2], rubriques: p[3]})));
const pageDeRubrique = titre => (toutesPagesPrive().find(p => p.rubriques.includes(titre)) || {cle: 'aujourdhui'}).cle;
const ancreRubrique = titre => '#prive/r-' + idSection(titre).slice(5);
const rubriqueDe = cible => SECTION_COURTE[cible] || (/^r-/.test(cible || '') ? toutesPagesPrive().flatMap(p => p.rubriques).find(t => ancreRubrique(t) === '#prive/' + cible) : null);
const ecranPrive = e => '#' + (e === 'vendeur' ? 'vendeur/' + moi.id : e);
function navPrive() {
  return h('nav', {class: 'app-nav nav-prive', 'aria-label': 'Navigation de l’application'}, h('a', {class: 'marque-prive', href: '#prive/aujourdhui'}, h('img', {src: 'assets/logo.svg', alt: ''}), 'MAKCISS CAPITAL'), h('div', {class: 'menu-prive', 'data-menu': 'Marché'}, h('a', {href: '#catalogue'}, icone('catalogue'), h('span', {}, 'Marché'))), PAGES_PRIVE.map(([menu, ico, pages]) => h('div', {class: 'menu-prive', 'data-menu': menu},
    h('a', {href: '#prive/' + pages[0][0]}, iconePro(menu === 'Accueil' ? 'cadenas' : ico), h('span', {}, menu === 'Accueil' ? 'Privé' : menu)))), h('div', {class: 'menu-prive', 'data-menu': 'TV'}, h('a', {href: '#tv'}, iconePro('ecran'), h('span', {}, 'TV'))));
}
function marquerNavPrive(cle) {
  const p = toutesPagesPrive().find(x => x.cle === cle), dire = (a, oui) => oui ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  document.querySelectorAll('.menu-prive').forEach(m => { const ici = !!p && m.dataset.menu === p.menu; m.classList.toggle('ouvert', ici); dire(m.firstElementChild, ici); m.querySelectorAll('.sous-prive a').forEach(a => dire(a, a.dataset.k === cle)); });
}
const badgePrive = (cle, n) => document.querySelectorAll('[data-k="' + cle + '"] .onglet-nb').forEach(b => { const t = (+b.dataset.n || 0) + n; b.dataset.n = t; b.textContent = t > 99 ? '99+' : t; b.hidden = !t; });
// Une seule recherche : pages, rubriques, écrans et produits
function chercherPrive() {
  const plat = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const tout = toutesPagesPrive().flatMap(p => [{t: p.nom, ou: p.menu, lien: '#prive/' + p.cle, page: true}, ...p.rubriques.map(r => ({t: nomCourt(r), mots: r + ' ' + (MOTS_RUBRIQUES[r] || ''), ou: p.menu + ' › ' + p.nom, lien: ancreRubrique(r)})), ...(ECRANS_PRIVE[p.cle] || []).map(e => ({t: e[0], ou: p.menu + ' › ' + p.nom, lien: ecranPrive(e[1])}))]);
  const q = h('input', {type: 'search', placeholder: 'Exemple : caméra, facture, Facebook', 'aria-label': 'Chercher une page ou un produit', autocomplete: 'off'}), res = h('div', {class: 'recherche-res'});
  const d = h('dialog', {class: 'recherche-prive', 'aria-label': 'Recherche', onclick: e => { if (e.target === d) d.close(); }}, h('form', {class: 'recherche-tete', onsubmit: e => { e.preventDefault(); const l = res.querySelector('a'); if (l) l.click(); }}, q, h('button', {type: 'button', class: 'bouton', onclick: () => d.close()}, 'Fermer')), res);
  const lister = () => { const m = plat(q.value.trim()), l = tout.filter(x => m ? (plat(x.t).includes(m) || plat(x.mots || '').includes(m)) : x.page).slice(0, 30);
    res.replaceChildren(...(l.length ? l.map(x => h('a', {href: x.lien, onclick: () => { d.close(); d.remove(); if (location.hash === x.lien && priveMonte && priveMonte.zone.isConnected) priveMonte.aller(x.lien.split('/')[1]); }}, h('strong', {}, x.t), h('span', {class: 'meta'}, x.ou))) : [h('p', {class: 'meta'}, 'Rien avec ce mot. Essayez un mot plus court.')])); };
  q.addEventListener('input', lister); d.addEventListener('close', () => d.remove()); document.body.append(d); lister(); d.showModal(); q.focus();
  sb.from('produits_partenaires').select('titre').eq('statut', 'publie').limit(500).then(({data}) => { tout.push(...(data || []).map(p => ({t: p.titre, ou: 'Produits › Mes produits', lien: '#prive/mes-produits'}))); if (d.open) lister(); });
}
const lignePrive = (ico, titre, texte, bout, attrs) => h(attrs && attrs.href ? 'a' : attrs && attrs.onclick ? 'button' : 'div', {class: 'ligne-prive', ...(attrs && attrs.onclick ? {type: 'button'} : {}), ...attrs}, h('span', {class: 'sect-ico'}, iconePro(ico)), h('span', {class: 'ligne-prive-texte'}, h('strong', {}, titre), texte ? h('span', {class: 'meta'}, texte) : null), bout === undefined ? h('span', {class: 'chevron', 'aria-hidden': 'true'}, '›') : bout);
// L'état réel de chaque connexion. Une réponse qui manque est dite « pas lue », jamais devinée.
async function etatConnexions() {
  const lire = async p => { try { const {data, error} = await p; return error ? undefined : data; } catch (e) { return undefined; } };
  const [tt, aw, fb, pl, pr, cj, auto] = await Promise.all([lire(sb.rpc('vitrine_tiktok_tableau')), lire(sb.rpc('affiliation_etat')), lire(sb.rpc('diffuseur_fondateur')), lire(sb.from('plateformes_revenus').select('code, statut')),
    lire(sb.from('produits_partenaires').select('id, titre, prix, devise, image, partenaire_nom').eq('statut', 'publie').order('titre').limit(500)), lire(sb.rpc('cj_fondateur')), lire(sb.rpc('tiktok_auto'))]);
  const en = tt && (tt.produits || []).filter(x => x.statut === 'publie'), sans = en && en.filter(x => !x.direct).length, inscrit = new Set((pl || []).filter(x => x.statut === 'inscrit').map(x => x.code)), nb = nom => (pr || []).filter(x => (x.partenaire_nom || '').startsWith(nom)).length;
  const s = n => n > 1 ? 's' : '', l = [], pasLu = {etat: 'inconnu', texte: 'État pas lu. Rouvrez la page.'};
  if (fb && fb.relie_le) fb.dernieres = (fb.dernieres || []).filter(x => new Date(x.le) > new Date(fb.relie_le));
  l.push({nom: 'TikTok', ico: 'musique', rub: 'Ma vitrine TikTok sur le site', ...(!en ? pasLu : en.length && sans && !tt.general ? {etat: 'attente', texte: sans + ' produit' + s(sans) + ' mène' + (sans > 1 ? 'nt' : '') + ' encore à votre profil. Un seul lien de vitrine suffit.', bouton: 'Ouvrir'} : {etat: 'ok', texte: en.length + ' produit' + s(en.length) + ' sur le site.'})});
  l.push({nom: 'Awin', ico: 'globe', rub: 'Centre des revenus (sans stock)', ...(!aw ? pasLu : aw.flux ? {etat: 'ok', texte: (aw.enligne || 0) + ' produit' + s(aw.enligne || 0) + ' de marques en ligne.'} : {etat: 'attente', texte: 'Dès qu’une marque vous accepte, copiez ici l’adresse. Ensuite, l’agent publie seul.', faire: 'Donnez l’adresse du catalogue Awin', bouton: 'Relier Awin'})});
  l.push({nom: 'Facebook et Instagram', ico: 'pouce', rub: 'Mes réseaux : Facebook et Instagram', ...(!fb ? pasLu : !fb.page ? {etat: 'attente', texte: 'Aucune page reliée.', faire: 'Reliez votre page Facebook', bouton: 'Relier Facebook'} : (fb.dernieres || []).length && fb.dernieres.filter(x => x.reseau !== 'telegram').slice(0, 3).length && fb.dernieres.filter(x => x.reseau !== 'telegram').slice(0, 3).every(x => x.statut === 'refusee') ? {etat: 'attente', texte: 'Les dernières publications sont refusées. Reliez la page encore une fois.', faire: 'Reconnectez Facebook', bouton: 'Reconnecter'} : {etat: 'ok', texte: 'Page ' + fb.page.nom + (fb.auto ? '. Publication automatique.' : '. Publication en pause.')})});
  if (fb && fb.telegram) l.push({nom: 'Telegram', ico: 'partage', rub: 'Mes réseaux : Facebook et Instagram', etat: fb.telegram.etat === 'ok' ? 'ok' : 'attente', texte: 'Canal ' + fb.telegram.canal, bouton: 'Vérifier'});
  l.push({nom: 'CJ Dropshipping', ico: 'colis', rub: 'Produits CJ (vente sans stock)', ...(!cj ? pasLu : cj.cle ? {etat: 'ok', texte: (n => n ? n + ' produit' + s(n) + ' en vente.' : 'Aucun produit en vente.')((cj.produits || []).filter(x => x.statut === 'publie').length)} : {etat: 'attente', texte: 'Il manque la clé CJ.', bouton: 'Relier CJ'})});
  const faits = ['tiktok-shop', 'awin', 'cj-dropshipping'];
  if (pl) PROGRAMMES.filter(p => !faits.includes(p.code) && inscrit.has(p.code)).forEach(p => { const n = pr ? nb(p.nom.replace(/ \(.*\)$/, '')) : null; l.push({nom: p.nom.replace(/ \(.*\)$/, ''), ico: 'lien', rub: 'Centre des revenus (sans stock)', etat: n ? 'ok' : 'vide', texte: n === null ? 'Compte inscrit.' : n ? n + ' lien' + s(n) + ' sur le site.' : 'Compte inscrit. Aucun produit sur le site.'}); });
  return {liste: l, rejoindre: pl ? PROGRAMMES.filter(p => !faits.includes(p.code) && !inscrit.has(p.code)) : [], produits: pr, vitrine: en, auto};
}
// Quinze métiers. L'ordre compte : le premier qui reconnaît le nom prend l'agent, le dernier prend le reste.
const METIERS_AGENTS = [
  ['Mémoire des revenus', 'billet', 'Retient ce qui a rapporté et le fait répéter', /^(Mémoire|Répétiteur|Agent (Mesureur|des Ventes))/],
  ['Connaissance', 'livre', 'Apprend chaque jour et enseigne aux autres', /^(Académie|Professeur|Apprentissage|Analyste$|Veille)/],
  ['Innovation', 'etincelle', 'Cherche de nouvelles façons de gagner', /^(Visionnaire|Chercheur de solutions|Grand Cerveau|Agent (Éclaireur|Occasions))/],
  ['Développement', 'engrenage', 'Répare, teste et améliore la plateforme', /^(Chef testeur|Agent (Réparateur|Surveillant|Gardien des connexions))/],
  ['Marchés', 'boussole', 'Lit les achats publics, dans chaque pays', /^(Radar|Chef des Radars|Agent Marchés)/],
  ['Acheteurs', 'loupe', 'Trouve ceux qui veulent acheter', /^(Chercheur d’acheteurs|Guetteur|Apporteur|Courtier|Agent Besoins)/],
  ['Vendeurs et fournisseurs', 'usine', 'Trouve ceux qui peuvent vendre ou fabriquer', /^(Chasseur|Prospecteur|Chercheur|Analyste d’entreprises|Agent Tournée)/],
  ['Produits', 'colis', 'Choisit, contrôle et met en vente les produits', /^(Sélectionneur|Agent (CJ|Juge|Publieur|Affiliation|Contrôleur Partenaires|Fiches|Vitrines))/],
  ['Rédaction', 'stylo', 'Écrit les fiches, les annonces et les actualités', /^(Rédacteur|Journaliste|Annonceur|Agent Publicitaire)/],
  ['Réseaux et vidéos', 'film', 'Publie sur les réseaux et les moteurs de recherche', /^Agent (Diffuseur|TikTok|Vitrine TikTok|Créateurs|Indexeur)/],
  ['Négociation', 'accord', 'Propose, relance et suit les accords', /^(Négociateur|Envoyeur|Facteur|Suivi des accords|Stratège)/],
  ['Commandes', 'sac', 'Suit chaque commande jusqu’au client', /^(Suivi$|Agent (Caissier|Panier|Paiements))/],
  ['Finances', 'carte', 'Compte l’argent gagné et dépensé', /^(Trésorier|Directeur financier|Comptable)/],
  ['Sécurité', 'bouclier', 'Surveille les comptes, les avis et les chiffres', /^(Agent Bouclier|Vérificateur|Contrôleur|Sentinelle|Auditeur|Traceur|Gouverneur|Agent (Contrôleur|Gardien|Détecteur|Comité))/],
  ['Direction', 'immeuble', 'Donne le travail et vérifie qu’il est fait', /./]];
const metierDe = nom => METIERS_AGENTS.find(m => m[3].test(nom))[0];
// Tableau de contrôle : toute l'entreprise sur un seul écran. Chaque chiffre est lu dans la base ; ce qui ne répond pas est dit « pas lu ».
const CLASSE_DU_METIER = {'Mémoire des revenus': [11], Connaissance: [12], Innovation: [7, 10], 'Développement': [13], 'Marchés': [14], Acheteurs: [8], 'Vendeurs et fournisseurs': [5], Produits: [4, 6], 'Rédaction': [3], 'Réseaux et vidéos': [9], 'Négociation': [15], Commandes: [1], Finances: [2], 'Sécurité': [16], Direction: [17]};
function tableauControle(z, aller) {
  const nb = v => v == null ? '—' : Number(v).toLocaleString(LOC), pc = v => v == null ? '—' : v + ' %', s = n => n > 1 ? 's' : '';
  const lire = async p => { try { const {data, error} = await p; return error ? undefined : data; } catch (e) { return undefined; } };
  const etat = (e, t) => h('span', {class: 'tc-etat ' + e}, iconePro(e === 'bien' ? 'ok' : e === 'voir' ? 'alerte' : 'liste'), t), inconnu = () => etat('neutre', 'Pas lu');
  const bloc = (cle, ico, titre, droite, ...corps) => h('section', {class: 'tc-bloc tc-' + cle, id: 'tc-' + cle, 'aria-label': titre}, h('header', {}, h('h2', {}, iconePro(ico), titre), droite || null), ...corps);
  const heure = h('span', {class: 'meta', 'aria-live': 'off'}), tuiles = h('div', {class: 'tc-tuiles'}), corps = h('div', {class: 'tc-grille'}), mot = h('div', {'aria-live': 'polite'});
  const frais = h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => charger()}, iconePro('actualiser'), 'Actualiser');
  // Les agents écrivent « 3 message(s) » : ici on lit « 3 messages ». Un refus de Facebook est dit en français.
  const clair = texteAgent;
  let mots = '', filtre = 'tous', occupe = false;
  const listeMembres = h('div', {class: 'tc-lignes'}), cherche = h('input', {type: 'search', placeholder: 'Chercher un nom ou un pays', 'aria-label': 'Chercher un membre', maxlength: 60, oninput: () => { mots = cherche.value; membres(); }}), filtres = h('div', {class: 'filtres-prive'});
  let D = {};
  const interrupteur = (oui, nom, texte, faire) => { const b = h('button', {type: 'button', class: 'porte', role: 'switch', 'aria-checked': String(oui), 'aria-label': nom, onclick: async () => { b.disabled = true; await faire(); b.disabled = false; }}, h('span', {}, texte), h('i', {'aria-hidden': 'true'})); return b; };
  const METIER = Object.fromEntries(PORTES.map(([k, , n]) => [k, n.slice(0, -1)]));
  // Les membres : ouvrir la ligne montre les faits, l'interrupteur active ou désactive le compte
  const activer = async m => { const arret = m.statut !== 'suspendu'; if (!confirm(arret ? 'Désactiver ' + m.nom + ' ? Ses produits seront retirés du marché et cette personne sera prévenue.' : 'Réactiver ' + m.nom + ' ? Cette personne sera prévenue.')) return;
    const {error} = await sb.rpc('changer_statut_membre', {p_id: m.id, p_statut: arret ? 'suspendu' : 'actif'}); mot.replaceChildren(error ? alerte(erreurLisible(error)) : alerte(m.nom + (arret ? ' : compte désactivé.' : ' : compte réactivé.'), 'ok')); charger(); };
  const membres = () => { const M = (D.membres || {}).membres; if (!M) return listeMembres.replaceChildren(h('p', {class: 'tc-vide'}, 'Les membres ne se chargent pas. Touchez Actualiser.'));
    const F = [['tous', 'Tous', () => true], ['client', 'Acheteurs', m => m.metier === 'client'], ['vente', 'Vendeurs', m => ['vendeur', 'fournisseur', 'usine', 'partenaire'].includes(m.metier)], ['livreur', 'Livreurs', m => m.metier === 'livreur'], ['doute', 'À vérifier', m => m.doutes || m.statut === 'a_verifier'], ['arret', 'Désactivés', m => m.statut === 'suspendu']];
    filtres.replaceChildren(...F.map(([k, t, f]) => h('button', {type: 'button', 'aria-pressed': String(filtre === k), onclick: () => { filtre = k; membres(); }}, t + ' (' + M.filter(f).length + ')')));
    const plat = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), l = M.filter(F.find(f => f[0] === filtre)[2]).filter(m => plat(m.nom + ' ' + m.pays).includes(plat(mots.trim())));
    listeMembres.replaceChildren(...(l.length ? l.slice(0, 60).map(m => h('div', {class: 'tc-membre'}, h('details', {}, h('summary', {}, h('strong', {'data-langue-fixe': ''}, m.nom), h('span', {class: 'meta'}, [METIER[m.metier] || m.metier, m.pays].filter(Boolean).join(' · ')), h('span', {class: 'meta'}, m.vu ? 'Vu ' + quandCourt(m.vu) : 'Jamais revenu')),
        h('dl', {class: 'fiche-faits'}, ...[['Confiance', m.note + ' / 100'], ['Inscription', quandCourt(m.inscrit)], ['Produits en ligne', nb(m.produits)], ['Commandes', nb(m.commandes)], ['Application installée', m.installee == null ? 'Pas encore vu' : m.installee ? 'Oui' : 'Non'], ['Doutes à vérifier', nb(m.doutes)]].flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]))),
      interrupteur(m.statut !== 'suspendu', 'Compte de ' + m.nom, m.statut === 'suspendu' ? 'Désactivé' : m.statut === 'a_verifier' ? 'À vérifier' : 'Actif', () => activer(m)))) : [h('p', {class: 'tc-vide'}, M.length ? 'Personne avec ce choix.' : 'Aucun membre inscrit pour le moment.')])); };
  function dessiner() {
    const {membres: MB, T, F, C, E, B, A, P, G, portes, arret, acad, mem, conn, Q, L} = D, pretes = Q && Q.taches ? Q.taches.length : 0, aLire = L ? L.a_lire || 0 : 0, ouvertes = (portes || []).filter(p => p.ouverte).length;
    const mal = (A || []).filter(a => a.statut !== 'ok'), points = B ? B.controles.reduce((n, c) => n + (c.ok ? c.poids : 0), 0) : null, doutes = MB ? MB.membres.filter(m => m.doutes).length : null, classe = Object.fromEntries(((E || {}).branches || []).map(b => [b.id, b]));
    const tuile = (ico, nom, val, sous, e, t, cible) => h('button', {type: 'button', class: 'tc-tuile', onclick: () => { const x = document.getElementById('tc-' + cible); if (x) x.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start'}); }}, h('span', {class: 'tc-nom'}, iconePro(ico), nom), h('strong', {}, val), h('span', {class: 'meta'}, sous), val === '—' ? inconnu() : etat(e, t));
    tuiles.replaceChildren(
      tuile('personne', 'Membres', nb(MB && MB.membres.length), 'inscrits, sans vous', doutes ? 'voir' : 'bien', doutes ? doutes + ' à vérifier' : 'Rien à vérifier', 'membres'),
      tuile('billet', 'Ventes payées', nb(F && F.ventes.total), 'depuis le début', F && F.ventes.total ? 'bien' : 'neutre', F && F.commandes.attente ? F.commandes.attente + ' commande' + s(F.commandes.attente) + ' à payer' : F && F.ventes.total ? 'En marche' : 'Pas encore de vente', 'app'),
      tuile('robot', 'Agents', nb(G ? G.compte.actif : A && A.length), 'au travail', arret ? 'voir' : mal.length ? 'voir' : 'bien', arret ? 'À l’arrêt' : mal.length ? mal.length + ' à voir' : 'Tous à l’heure', 'agents'),
      tuile('livre', 'École', pc(E && E.moyenne), 'note moyenne', E && E.jour ? 'bien' : 'neutre', E ? nb(E.jour) + ' examens en 24 h' : '', 'ecole'),
      tuile('bouclier', 'Sécurité', points == null ? '—' : points + ' / 100', 'points', points >= 90 ? 'bien' : 'voir', B && B.coupes.length ? B.coupes.length + ' accès coupé' + s(B.coupes.length) : B && !B.allume ? 'Bouclier éteint' : 'Bouclier allumé', 'commandes'));
    const voir = [...(pretes ? [['partage', pretes + ' annonce' + s(pretes) + ' à partager', 'Les agents ont fini. Il manque votre geste.', 'L’équipe au travail']] : []), ...(aLire ? [['bulle', aLire + ' message' + s(aLire) + ' à valider', 'Le Négociateur attend votre oui pour écrire.', 'Affaires du Négociateur']] : []), ...(arret ? [['cadenas', 'Les agents sont à l’arrêt', 'Remettez-les au travail quand vous voulez.', 'Mes 1000 agents']] : []), ...mal.map(a => ['robot', a.nom, clair(a.resultat || 'Pas de résultat', 130), 'Agents']), ...(B ? B.controles.filter(c => !c.ok).map(c => ['bouclier', c.t, 'Pas encore en place.', 'Bouclier contre les attaques']) : []),
      ...(doutes ? [['personne', doutes + ' membre' + s(doutes) + ' à vérifier', 'Vous seul décidez.', 'Surveillance des membres']] : []), ...(T && T.a_verifier ? [['main', T.a_verifier + ' identité' + s(T.a_verifier) + ' à contrôler', 'La pièce est arrivée.', 'Identités à contrôler']] : []), ...(T && T.signalements ? [['alerte', T.signalements + ' signalement' + s(T.signalements), 'À lire.', 'Signalements']] : []), ...(T && T.videos_attente ? [['film', T.videos_attente + ' vidéo' + s(T.videos_attente) + ' à valider', 'MAKCISS TV attend votre réponse.', 'Vidéos MAKCISS TV à valider']] : [])];
    // Quinze métiers : ce qu'ils font, ce qu'ils viennent de faire, et la classe où leur métier s'apprend
    const mission = Object.fromEntries((P || []).map(p => [p.nom, p]));
    const metiers = METIERS_AGENTS.map(([nom, ico, quoi]) => { const g = (A || []).filter(a => metierDe(a.nom) === nom).sort((a, b) => String(b.dernier_passage).localeCompare(String(a.dernier_passage))), m = g.filter(a => a.statut !== 'ok').length, cl = CLASSE_DU_METIER[nom].map(i => classe[i]).filter(Boolean), dernier = g[0];
      return h('details', {class: 'tc-metier'}, h('summary', {}, h('span', {class: 'sect-ico'}, iconePro(ico)), h('span', {class: 'tc-texte'}, h('strong', {}, nom), h('span', {class: 'meta'}, quoi)), h('span', {class: 'tc-nombre'}, h('b', {}, String(g.length)), ' agent' + s(g.length)), m ? etat('voir', m + ' à voir') : g.length ? etat('bien', 'À l’heure') : etat('neutre', 'En attente')),
        h('p', {class: 'tc-appris'}, h('strong', {}, 'Apprend : '), cl.length ? cl.map(b => b.nom + (b.note == null ? ', premier examen à venir' : ', ' + b.note + ' %')).join(' · ') : 'classe pas encore lue'),
        ...g.map(a => h('div', {class: 'tc-agent'}, h('strong', {}, a.nom), h('span', {}, (mission[a.nom] || {}).mission || quoi), h('span', {class: 'tc-geste'}, h('b', {}, 'Dernier geste : '), clair(a.resultat || 'pas encore de résultat', 220)), h('span', {class: 'meta'}, [quandCourt(a.dernier_passage), (mission[a.nom] || {}).frequence].filter(Boolean).join(' · '))))); });
    const gestes = [...(A || [])].filter(a => a.dernier_passage).sort((a, b) => b.dernier_passage.localeCompare(a.dernier_passage)).slice(0, 8);
    // Les parties de l'application : trois niveaux seulement, chacun fondé sur un fait
    const N3 = {marche: ['bien', 'Fonctionne'], vide: ['neutre', 'Prêt, pas encore utilisé'], regler: ['voir', 'À régler']}, cx = nom => (conn || []).find(c => c.nom === nom), enLigne = T ? (T.produits_publies || 0) + (D.part || 0) : null;
    const partie = (ico, nom, niv, comment, maintenant, lien) => h('a', {class: 'tc-partie', href: lien}, h('span', {class: 'sect-ico'}, iconePro(ico)), h('span', {class: 'tc-texte'}, h('strong', {}, nom), h('span', {}, comment), h('span', {class: 'tc-geste'}, h('b', {}, 'Maintenant : '), maintenant)), niv ? etat(...N3[niv]) : inconnu());
    const fb = cx('Facebook et Instagram'), tk = cx('TikTok');
    const parties = [
      partie('sac', 'Marché', enLigne == null ? null : enLigne ? 'marche' : 'vide', 'L’acheteur cherche, compare et choisit un produit.', enLigne == null ? 'pas lu' : nb(enLigne) + ' produits en ligne, ' + nb(T.vues_7j) + ' visites de produits en 7 jours.', '#catalogue'),
      partie('ecran', 'MAKCISS TV', D.videos == null ? null : D.videos ? 'marche' : 'vide', 'Chacun publie des vidéos. On aime, on commente, on achète.', D.videos == null ? 'pas lu' : nb(D.videos) + ' vidéo' + s(D.videos) + ' de membre' + s(D.videos) + ' en ligne.', '#tv'),
      partie('colis', 'Commandes', !C ? null : F && F.ventes.total ? 'marche' : 'vide', 'Le client paie le vendeur. Le vendeur envoie. Le client confirme.', !C ? 'pas lu' : nb(C.commandes) + ' commande' + s(C.commandes) + ' en cours.', '#commandes'),
      partie('repere', 'Livraison', !C ? null : C.livreurs ? 'marche' : 'vide', 'Un livreur vérifié prend le colis et photographie la remise.', !C ? 'pas lu' : C.livreurs ? nb(C.livreurs) + ' livreur' + s(C.livreurs) + ' inscrit' + s(C.livreurs) + '.' : 'aucun livreur inscrit.', '#prive/vendeurs'),
      partie('boussole', 'Achats publics', !C ? null : C.opportunites ? 'marche' : 'vide', 'Les Radars lisent les journaux officiels et cherchent qui peut vendre.', !C ? 'pas lu' : nb(C.opportunites) + ' achats ouverts, ' + nb(C.fournisseurs) + ' fournisseurs connus.', ancreRubrique('Radar privé')),
      partie('musique', 'Lien avec TikTok', !tk || tk.etat === 'inconnu' ? null : tk.etat === 'ok' ? 'marche' : 'regler', 'Les produits de votre vitrine TikTok arrivent sur le site.', tk ? tk.texte : 'pas lu', ancreRubrique('Ma vitrine TikTok sur le site')),
      partie('pouce', 'Facebook et Instagram', !fb || fb.etat === 'inconnu' ? null : fb.etat === 'ok' ? 'marche' : 'regler', 'Le Diffuseur publie un produit et son lien.', fb ? fb.texte : 'pas lu', ancreRubrique('Mes réseaux : Facebook et Instagram')),
      partie('cadenas', 'Inscriptions', !portes ? null : ouvertes ? 'marche' : 'regler', 'Chaque métier a sa porte. Vous l’ouvrez ou vous la fermez.', !portes ? 'pas lu' : ouvertes + ' porte' + s(ouvertes) + ' ouverte' + s(ouvertes) + ' sur ' + portes.length + '.', ancreRubrique('Mes portes'))];
    const V = {continuer: 0, tester: 0, changer: 0}; (mem || []).forEach(m => { if (m.verdict in V) V[m.verdict]++; });
    const blocMetiers = bloc('agents', 'robot', 'Les quinze métiers', h('a', {href: ancreRubrique('Mes 1000 agents')}, 'Tous les agents'), A ? h('div', {class: 'tc-lignes'}, metiers) : h('p', {class: 'tc-vide'}, 'Les agents ne se chargent pas. Touchez Actualiser.')),
      blocGestes = bloc('gestes', 'actualiser', 'Derniers gestes', null, gestes.length ? h('ol', {class: 'tc-fil'}, gestes.map(a => h('li', {}, h('time', {}, new Date(a.dernier_passage).toLocaleTimeString(LOC, {hour: '2-digit', minute: '2-digit'})), h('span', {class: 'tc-texte'}, h('strong', {}, a.nom), h('span', {}, clair(a.resultat, 120)))))) : h('p', {class: 'tc-vide'}, 'Aucun geste lu.')),
      blocClasses = bloc('ecole', 'livre', 'École des agents', h('a', {href: ancreRubrique('École des agents')}, 'Ouvrir l’école'), !E ? h('p', {class: 'tc-vide'}, 'L’école ne se charge pas. Touchez Actualiser.') : h('div', {class: 'tc-corps'},
        h('p', {class: 'tc-phrase'}, h('b', {}, nb(E.eleves)), ' élèves dans ', h('b', {}, String((E.branches || []).length)), ' classes. Ils ne font rien d’autre : ils apprennent, passent un examen et révisent.'),
        h('ol', {class: 'tc-niveaux'}, [['Recrue', 'attend son premier examen'], ['Élève', 'a passé un examen'], ['Confirmé', '80 % ou plus'], ['Prêt', 'trois réussites de suite']].map(([n, t]) => h('li', {}, h('b', {}, nb((E.niveaux || {})[n] || 0)), h('strong', {}, n), h('span', {class: 'meta'}, t)))),
        h('div', {class: 'tc-classes', role: 'table', 'aria-label': 'Les classes'}, (E.branches || []).map(b => h('div', {role: 'row'}, h('span', {class: 'tc-texte', role: 'cell'}, h('strong', {}, b.nom), h('span', {class: 'meta'}, 'Sujet : ' + b.sujet)), h('span', {class: 'meta', role: 'cell'}, b.eleves + ' élèves · ' + b.lecons + ' leçon' + s(b.lecons) + (b.note != null && b.lecons < 3 ? ' : note encore fragile' : '')), h('span', {class: 'tc-note', role: 'cell'}, h('b', {}, b.note == null ? 'À venir' : b.note + ' %'), jauge(b.note, 'Moyenne'))))))),
      blocSouvenirs = bloc('memoire', 'disquette', 'La grande mémoire', null, h('div', {class: 'tc-corps'}, h('dl', {class: 'tc-comptes'}, ...[['Textes gardés par l’Académie', acad && acad.length], ['Leçons préparées pour l’école', E && E.lecons], ['Examens corrigés', E && E.examens], ['Pistes de revenus mesurées', mem && mem.length]].flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, nb(b))])),
        mem && mem.length ? h('p', {class: 'tc-phrase'}, 'Ce qu’elle conseille : continuer ', h('b', {}, String(V.continuer)), ' pistes, en tester ', h('b', {}, String(V.tester)), ', en changer ', h('b', {}, String(V.changer)), '.') : null,
        acad && acad.length ? h('div', {class: 'tc-souvenirs'}, h('h3', {}, 'Derniers textes appris'), ...acad.slice(0, 3).map(a => h('p', {}, h('strong', {}, a.titre), h('span', {class: 'meta'}, a.theme + ' · ' + quandCourt(a.cree_le))))) : null));
    const cles = new Set([...corps.querySelectorAll('details[open]')].map(d => (d.querySelector('summary strong') || {}).textContent)), foyer = document.activeElement === cherche;
    corps.replaceChildren(
      h('div', {class: 'tc-cote'}, bloc('membres', 'personne', 'Clients et membres', h('a', {href: ancreRubrique('Surveillance des membres')}, 'Tout voir'), h('div', {class: 'tc-outils'}, cherche, filtres), listeMembres), blocMetiers, blocClasses),
      h('div', {class: 'tc-cote'},
        bloc('commandes', 'cadenas', 'Commandes de l’entreprise', null, h('div', {class: 'tc-lignes'},
          h('div', {class: 'tc-regle'}, h('span', {class: 'tc-texte'}, h('strong', {}, 'Tous les agents'), h('span', {class: 'meta'}, 'L’arrêt demande votre mot de passe.')), arret === undefined ? inconnu() : interrupteur(!arret, 'Tous les agents', arret ? 'À l’arrêt' : 'Au travail', async () => {
            if (!arret) { if (await demanderVerrou('Arrêter les agents', 'Les recherches, les emails, les publicités et les vidéos s’arrêtent. La sécurité, les paiements et le contrôle du site continuent.', 'Tout arrêter', p_mdp => sb.rpc('agents_arreter', {p_arret: true, p_mdp}))) toast('Fait'); }
            else if (confirm('Remettre les agents au travail ?')) { const {error} = await sb.rpc('agents_arreter', {p_arret: false}); toast(error ? erreurLisible(error) : 'Fait'); } await charger(); })),
          h('div', {class: 'tc-regle'}, h('span', {class: 'tc-texte'}, h('strong', {}, 'Nouvelles inscriptions'), h('span', {class: 'meta'}, portes ? ouvertes + ' porte' + s(ouvertes) + ' ouverte' + s(ouvertes) + ' sur ' + portes.length : '')), !portes ? inconnu() : interrupteur(ouvertes > 0, 'Nouvelles inscriptions', ouvertes ? 'Ouvertes' : 'Fermées', async () => {
            if (ouvertes) await demanderVerrou('Fermer toutes les portes', 'Plus personne ne pourra s’inscrire. Vos membres gardent leur accès.', 'Fermer', p_mdp => sb.rpc('porte_regler', {p_cle: 'toutes', p_ouverte: false, p_mdp}));
            else if (confirm('Ouvrir toutes les portes ? Tout le monde pourra s’inscrire.')) { const {error} = await sb.rpc('porte_regler', {p_cle: 'toutes', p_ouverte: true}); if (error) toast(erreurLisible(error)); } await charger(); })))),
        bloc('voir', 'alerte', 'À voir maintenant', h('span', {class: 'tc-compte'}, String(voir.length)), voir.length ? h('div', {class: 'tc-lignes'}, voir.map(([i, t, x, r]) => h('button', {type: 'button', class: 'tc-alerte', onclick: () => aller(r)}, h('span', {class: 'tc-texte'}, h('strong', {}, t), h('span', {class: 'meta'}, x)), h('span', {class: 'chevron', 'aria-hidden': 'true'}, '›')))) : h('p', {class: 'tc-vide'}, 'Rien à voir. Tout est calme.')), blocGestes, blocSouvenirs),
      bloc('app', 'boutique', 'Les parties de l’application', null, h('div', {class: 'tc-lignes tc-parties'}, parties)));    corps.querySelectorAll('details').forEach(d => { if (cles.has((d.querySelector('summary strong') || {}).textContent)) d.open = true; });
    membres(); if (foyer) cherche.focus();
  }
  async function charger() {
    if (occupe) return; occupe = true; frais.disabled = true;
    const [Q, L, m, T, F, C, E, B, A, P, G, portes, acad, mem, conn, v, part] = await Promise.all([lire(sb.rpc('equipe_fondateur')), lire(sb.rpc('equipe_salon')), lire(sb.rpc('membres_surveillance')), lire(sb.rpc('tableau_fondateur')), lire(sb.rpc('finances_fondateur')), lire(sb.rpc('centre_controle', {p_onglet: 'compteurs'})), lire(sb.rpc('ecole_tableau')), lire(sb.rpc('bouclier_tableau')), lire(sb.from('prive_agents').select('nom, statut, resultat, dernier_passage')), lire(sb.from('prive_postes').select('nom, mission, frequence')), lire(sb.rpc('organisation_fondateur')),
      lire(sb.rpc('portes_fondateur')), lire(sb.from('prive_academie').select('titre, theme, cree_le').order('cree_le', {ascending: false}).limit(1000)), lire(sb.from('memoire_revenus').select('libelle, verdict').limit(1000)), etatConnexions().then(x => x.liste, () => null), sb.from('videos').select('id', {count: 'exact', head: true}).eq('statut', 'publie').then(r => r.error ? null : r.count, () => null), sb.from('produits_partenaires').select('id', {count: 'exact', head: true}).eq('statut', 'publie').then(r => r.count, () => null)]);
    D = {Q, L, membres: m, T, F, C, E, B, A, P, G: G && G.compte ? G : null, portes, arret: G ? !!G.arret : undefined, acad, mem, conn, videos: v, part};
    dessiner(); heure.textContent = 'Mis à jour à ' + new Date().toLocaleTimeString(LOC, {hour: '2-digit', minute: '2-digit'}); occupe = false; frais.disabled = false;
  }
  z.replaceChildren(h('div', {class: 'tc-tete'}, h('span', {class: 'tc-direct'}, 'Lecture chaque minute'), heure, frais), mot, tuiles, corps);
  corps.replaceChildren(h('p', {class: 'meta'}, 'Chargement…')); charger();
  // Relu chaque minute, seulement si la page est regardée et si rien n'est en train d'être écrit
  const tour = setInterval(() => { if (!z.isConnected) return clearInterval(tour); if (!document.hidden && z.offsetParent && document.activeElement !== cherche && !document.querySelector('dialog[open]')) charger(); }, 60000);
}
// ---------- Mes clients : fiches, notes et comptes. Chacun voit seulement les siennes (règle dans la base). ----------
// data-langue-fixe : un nom, un numéro ou une note ne part jamais vers le traducteur.
const GENRES_CLIENT = {client: ['Client', 'personne'], fournisseur: ['Fournisseur', 'usine'], partenaire: ['Partenaire', 'accord'], livreur: ['Livreur', 'scooter'], autre: ['Autre', 'liste']};
const SUIVIS_CLIENT = {nouveau: ['Nouveau', 'neutre'], regulier: ['Régulier', 'bien'], important: ['Important', 'fort'], a_surveiller: ['À surveiller', 'voir']};
const SOURCES_CLIENT = {makciss: 'MAKCISS CAPITAL', whatsapp: 'WhatsApp', telephone: 'Téléphone', boutique: 'En boutique', reseaux: 'Réseaux sociaux', recommande: 'Recommandé par quelqu’un', autre: 'Autre'};
const prive = (t, tag = 'span') => h(tag, {'data-langue-fixe': ''}, t);
const rondNom = (nom, photo) => h('span', {class: 'ge-rond', 'aria-hidden': 'true', 'data-langue-fixe': ''}, photo ? h('img', {src: photoProfil(photo), alt: ''}) : String(nom || '?').trim().split(/\s+/).slice(0, 2).map(m => m[0]).join('').toUpperCase());
const etatGe = (type, texte, ico) => h('span', {class: 'tc-etat ' + type}, ico ? iconePro(ico) : null, texte);
const faitsGe = l => h('dl', {class: 'ge-faits'}, l.filter(x => x && x[1] != null && x[1] !== '' && x[1] !== false).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))));
const blocGe = (ico, titre, droite, ...corps) => h('section', {class: 'tc-bloc'}, h('header', {}, h('h2', {}, iconePro(ico), titre), droite || null), h('div', {class: 'tc-corps'}, ...corps));
const boutonGe = (ico, texte, faire, classe) => h('button', {type: 'button', class: 'bouton bouton-petit ' + (classe || ''), onclick: faire}, ico ? iconePro(ico) : null, texte);
const lienGe = (ico, texte, href, dehors) => h('a', {class: 'bouton bouton-petit', href, ...(dehors ? {target: '_blank', rel: 'noopener'} : {})}, iconePro(ico), texte);
const chiffresTel = t => String(t || '').replace(/^\+/, '00').replace(/\D/g, '').replace(/^00/, '');
const sommesGe = l => { const s = {}; l.forEach(x => { s[x.devise] = (s[x.devise] || 0) + Number(x.montant); }); return Object.entries(s).filter(([, m]) => m).map(([d, m]) => argent(m, d).replace(/ /g, '\u00a0')).join(' + '); };
const resteDu = x => ({devise: x.devise, montant: Number(x.montant) - Number(x.verse || 0)});
const tuileGe = (ico, nom, val, sous, attrs) => h(attrs && attrs.href ? 'a' : 'div', {class: 'tc-tuile', ...attrs}, h('span', {class: 'tc-nom'}, iconePro(ico), nom), h('strong', {}, val), sous ? (typeof sous === 'string' ? h('span', {class: 'meta'}, sous) : sous) : null);
const platGe = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Une fenêtre avec un formulaire. « faire » rend un texte d'erreur, ou rien quand c'est réussi.
function fenetreGe(titre, champs, bouton, faire) {
  return new Promise(fin => { let fait = false; const m = h('div', {'aria-live': 'polite'}), ok = h('button', {class: 'bouton bouton-indigo', type: 'submit'}, bouton);
    const d = h('dialog', {class: 'carte ge-fenetre', 'aria-label': titre, onclose: () => { d.remove(); fin(fait); }}, h('form', {class: 'pile', onsubmit: async e => { e.preventDefault(); ok.disabled = true; m.replaceChildren(); const err = await faire(new FormData(e.currentTarget)); ok.disabled = false; if (err) return m.replaceChildren(alerte(err)); fait = true; d.close(); }},
      h('h2', {}, titre), h('div', {class: 'ge-champs'}, ...champs), m, h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton', onclick: () => d.close()}, 'Annuler'), ok)));
    document.body.append(d); d.showModal(); });
}
const champGe = (nom, titre, attrs, large) => h('label', {class: large ? 'large' : ''}, titre, h('input', {name: nom, ...attrs}));
const choixGe = (nom, titre, options, valeur) => h('label', {}, titre, h('select', {name: nom}, options.map(([v, t]) => h('option', {value: v, ...(v === valeur ? {selected: true} : {})}, t))));
const DEVISES_GE = [['EUR', 'Euro (€)'], ['XOF', 'Franc CFA (XOF)'], ['XAF', 'Franc CFA (XAF)'], ['USD', 'Dollar (USD)'], ['GBP', 'Livre (GBP)'], ['MAD', 'Dirham (MAD)'], ['GNF', 'Franc guinéen (GNF)']];
async function blocClients(z, voulu) {
  let F = [], K = [], choisi = voulu || null, mot = '', filtre = 'tous', combien = 60;
  z.replaceChildren(h('p', {class: 'meta'}, 'Chargement…'));
  const tuiles = h('div', {class: 'tc-tuiles ge-quatre'}), filtres = h('div', {class: 'filtres-prive'}), liste = h('div', {class: 'tc-lignes ge-liste'}), droite = h('div', {class: 'ge-fiche'}), dire = h('div', {'aria-live': 'polite'});
  const cherche = h('input', {type: 'search', placeholder: 'Nom, numéro, email ou ville', 'aria-label': 'Chercher un client', maxlength: 60, oninput: () => { mot = cherche.value; combien = 60; lister(); }});
  const duo = h('div', {class: 'ge-duo'}, h('div', {class: 'tc-bloc ge-gauche'}, h('div', {class: 'tc-outils'}, cherche, filtres), liste), droite);
  const ouverts = (id, genre) => K.filter(k => k.client_id === id && k.genre === genre && !k.regle_le), retard = k => k.echeance && new Date(k.echeance + 'T23:59:59') < new Date();
  const FILTRES = [['tous', 'Tous', f => !f.archive_le], ['doit', 'Me doivent', f => !f.archive_le && ouverts(f.id, 'credit').length], ['dois', 'Je leur dois', f => !f.archive_le && ouverts(f.id, 'dette').length], ['surveiller', 'À surveiller', f => !f.archive_le && f.suivi === 'a_surveiller'], ['ranges', 'Rangés', f => !!f.archive_le]];
  const lire = async () => {
    const [a, b] = await Promise.all([sb.from('clients_fiches').select('*').order('nom').limit(5000), sb.from('carnet').select('id, client_id, genre, montant, verse, devise, motif, echeance, regle_le, cree_le').not('client_id', 'is', null).in('genre', ['credit', 'dette']).order('cree_le', {ascending: false}).limit(5000)]);
    if (a.error || b.error) { z.replaceChildren(alerte(erreurLisible(a.error || b.error))); return false; }
    F = a.data || []; K = b.data || []; return true; };
  const refaire = async (texte, type) => { if (!await lire()) return; if (!duo.isConnected) z.replaceChildren(tete, dire, tuiles, duo); dire.replaceChildren(...(texte ? [alerte(texte, type || 'ok')] : [])); compter(); lister(); fiche(); };
  const compter = () => { const viv = K.filter(k => !k.regle_le), t = viv.filter(retard);
    tuiles.replaceChildren(tuileGe('personne', 'Mes fiches', F.filter(f => !f.archive_le).length.toLocaleString(LOC), 'clients et contacts'), tuileGe('billet', 'On me doit', sommesGe(viv.filter(k => k.genre === 'credit').map(resteDu)) || '0', 'à recevoir'), tuileGe('main', 'Je dois', sommesGe(viv.filter(k => k.genre === 'dette').map(resteDu)) || '0', 'à payer'),
      tuileGe('sablier', 'En retard', String(t.length), t.length ? etatGe('voir', 'À relancer', 'alerte') : etatGe('bien', 'Rien en retard', 'ok'))); };
  const lister = () => { filtres.replaceChildren(...FILTRES.map(([k, t, g]) => h('button', {type: 'button', 'aria-pressed': String(filtre === k), onclick: () => { filtre = k; lister(); }}, t, ' (' + F.filter(g).length + ')')));
    const m = platGe(mot.trim()), n = m.replace(/\D/g, ''), l = F.filter(FILTRES.find(x => x[0] === filtre)[2]).filter(f => !m || platGe([f.nom, f.email, f.ville, f.pays, f.telephone].join(' ')).includes(m) || (n.length > 3 && chiffresTel(f.telephone).includes(n)));
    liste.replaceChildren(...(l.length ? l.slice(0, combien).map(f => { const c = ouverts(f.id, 'credit'), d = ouverts(f.id, 'dette');
      return h('button', {type: 'button', class: 'ge-ligne', 'aria-current': choisi === f.id ? 'true' : null, onclick: () => { choisi = f.id; lister(); fiche(true); }}, rondNom(f.nom), h('span', {class: 'tc-texte'}, prive(f.nom, 'strong'), h('span', {class: 'meta'}, GENRES_CLIENT[f.genre][0], f.ville || f.pays ? prive(' · ' + (f.ville || f.pays)) : null)),
        c.length || d.length ? h('span', {class: 'ge-solde'}, c.length ? h('b', {}, '+ ' + sommesGe(c.map(resteDu))) : null, d.length ? h('b', {class: 'moins'}, '− ' + sommesGe(d.map(resteDu))) : null) : null); }) : [h('p', {class: 'tc-vide'}, F.length ? 'Personne avec ce choix.' : 'Vos clients seront rangés ici.')]),
      ...(l.length > combien ? [h('button', {type: 'button', class: 'bouton bouton-ligne', onclick: () => { combien += 60; lister(); }}, 'Voir plus')] : [])); };
  const ecrire = f => fenetreGe(f ? 'Modifier la fiche' : 'Nouvelle fiche', [champGe('nom', 'Nom', {required: true, maxlength: 80, value: f ? f.nom : '', autocomplete: 'off'}, true),
      choixGe('genre', 'C’est un', Object.entries(GENRES_CLIENT).map(([k, v]) => [k, v[0]]), f && f.genre), choixGe('suivi', 'Suivi', Object.entries(SUIVIS_CLIENT).map(([k, v]) => [k, v[0]]), f && f.suivi),
      champGe('telephone', 'Téléphone', {type: 'tel', maxlength: 30, value: (f && f.telephone) || '', placeholder: '+34 600 00 00 00', autocomplete: 'off'}), champGe('email', 'Email', {type: 'email', maxlength: 120, value: (f && f.email) || '', autocomplete: 'off'}),
      champGe('adresse', 'Adresse', {maxlength: 200, value: (f && f.adresse) || '', autocomplete: 'off'}, true), champGe('ville', 'Ville', {maxlength: 80, value: (f && f.ville) || '', autocomplete: 'off'}), champGe('pays', 'Pays', {maxlength: 60, value: (f && f.pays) || '', autocomplete: 'off'}),
      choixGe('source', 'Comment vous vous connaissez', Object.entries(SOURCES_CLIENT), f ? f.source : 'telephone')], 'Enregistrer', async d => {
      const v = Object.fromEntries(['nom', 'genre', 'suivi', 'telephone', 'email', 'adresse', 'ville', 'pays', 'source'].map(k => [k, String(d.get(k) || '').trim() || null])); if (!v.nom) return 'Écrivez un nom.';
      const r = f ? await sb.from('clients_fiches').update(v).eq('id', f.id).select('id') : await sb.from('clients_fiches').insert(v).select('id'); if (r.error) return erreurLisible(r.error); if (!r.data || !r.data.length) return 'Rien n’a été enregistré. Rouvrez la page.'; choisi = r.data[0].id; }).then(ok => { if (ok) refaire('Fiche enregistrée.').then(() => fiche(true)); });
  const importer = async e => { const b = e.currentTarget; b.disabled = true; const {data, error} = await sb.rpc('clients_importer'); b.disabled = false; refaire(error ? erreurLisible(error) : data ? data + (data > 1 ? ' acheteurs ajoutés.' : ' acheteur ajouté.') : 'Aucun nouvel acheteur. Ils arrivent ici après une commande acceptée.', error ? 'erreur' : data ? 'ok' : 'info'); };
  const compte = (f, genre) => fenetreGe(genre === 'credit' ? 'Il me doit' : 'Je lui dois', [champGe('montant', 'Montant', {required: true, inputmode: 'decimal', autocomplete: 'off'}), choixGe('devise', 'Monnaie', DEVISES_GE, 'EUR'), champGe('motif', 'Pour quoi ?', {maxlength: 120, placeholder: '2 sacs de riz', autocomplete: 'off'}, true), champGe('echeance', 'À payer avant le', {type: 'date'})], 'Noter', async d => {
      const m = Number(String(d.get('montant')).replace(/\s/g, '').replace(',', '.')); if (!(m > 0)) return 'Écrivez un montant.';
      const {error} = await sb.from('carnet').insert({genre, montant: m, devise: d.get('devise'), libelle: f.nom, telephone: f.telephone, motif: String(d.get('motif')).trim() || null, echeance: d.get('echeance') || null, client_id: f.id}); return error ? erreurLisible(error) : null; }).then(ok => { if (ok) refaire('Compte noté.'); });
  const payer = (k, tout) => { const {montant, devise} = resteDu(k), envoi = async m => { const {error} = await sb.rpc('carnet_verser', {p_id: k.id, p_montant: m}); return error ? erreurLisible(error) : null; };
    if (tout) { if (!confirm('Tout est payé : ' + argent(montant, devise) + ' ?')) return; return envoi(montant).then(e => refaire(e || 'Compte réglé.', e ? 'erreur' : 'ok')); }
    return fenetreGe('Une partie est payée', [champGe('montant', 'Montant reçu ou payé', {required: true, inputmode: 'decimal', autocomplete: 'off'})], 'Noter', d => { const m = Number(String(d.get('montant')).replace(/\s/g, '').replace(',', '.')); return m > 0 ? envoi(m) : Promise.resolve('Écrivez un montant.'); }).then(ok => { if (ok) refaire('Versement noté.'); }); };
  const ligneCompte = k => h('div', {class: 'ge-compte' + (k.regle_le ? ' regle' : '')}, h('span', {class: 'tc-texte'}, h('strong', {}, k.genre === 'credit' ? 'Il me doit ' : 'Je lui dois ', argent(k.regle_le ? k.montant : resteDu(k).montant, k.devise)), k.motif ? prive(k.motif) : null,
      h('span', {class: 'meta'}, new Date(k.cree_le).toLocaleDateString(LOC), Number(k.verse) && !k.regle_le ? ' · ' : null, Number(k.verse) && !k.regle_le ? 'déjà versé' : null, Number(k.verse) && !k.regle_le ? ' ' + argent(k.verse, k.devise) : null)), k.regle_le ? etatGe('bien', 'Réglé', 'ok') : retard(k) ? etatGe('voir', 'En retard', 'sablier') : k.echeance ? etatGe('neutre', ['Avant le', ' ' + new Date(k.echeance + 'T12:00:00').toLocaleDateString(LOC)]) : null,
    k.regle_le ? null : h('span', {class: 'ge-actes'}, boutonGe('ok', 'Tout payé', () => payer(k, true)), boutonGe('plus', 'Une partie', () => payer(k))));
  async function fiche(monter) {
    const f = F.find(x => x.id === choisi); duo.classList.toggle('ouvert', !!f);
    if (!f) return droite.replaceChildren(h('div', {class: 'tc-bloc ge-vide'}, h('span', {class: 'ge-vide-ico'}, iconePro('personne')), h('strong', {}, F.length ? 'Choisissez une fiche' : 'Ajoutez votre premier client'), h('p', {class: 'meta'}, 'Son numéro, son adresse, vos notes et ce que chacun doit : tout est au même endroit. Vous seul les voyez.'), F.length ? null : boutonGe('plus', 'Ajouter un client', () => ecrire(), 'bouton-indigo')));
    const L = K.filter(k => k.client_id === f.id), c = L.filter(k => k.genre === 'credit' && !k.regle_le), d = L.filter(k => k.genre === 'dette' && !k.regle_le), num = chiffresTel(f.telephone), S = SUIVIS_CLIENT[f.suivi];
    const note = h('textarea', {rows: 4, maxlength: 2000, 'aria-label': 'Mes notes', placeholder: 'Ce qu’il aime, ce qu’il a demandé, quand le rappeler…'}, f.note || ''), achats = h('div');
    const ranger = async () => { const {error} = await sb.from('clients_fiches').update({archive_le: f.archive_le ? null : new Date().toISOString()}).eq('id', f.id); refaire(error ? erreurLisible(error) : f.archive_le ? 'Fiche remise dans la liste.' : 'Fiche rangée. Elle est dans « Rangés ».', error ? 'erreur' : 'ok'); };
    const effacer = async () => { if (c.length || d.length) return dire.replaceChildren(alerte('Il reste un compte ouvert avec cette personne. Réglez-le d’abord.')); if (!confirm('Effacer cette fiche et ses notes pour toujours ?')) return; const {error} = await sb.from('clients_fiches').delete().eq('id', f.id); choisi = null; refaire(error ? erreurLisible(error) : 'Fiche effacée.', error ? 'erreur' : 'ok'); };
    droite.replaceChildren(h('button', {type: 'button', class: 'ge-retour', onclick: () => { choisi = null; lister(); fiche(); }}, h('span', {'aria-hidden': 'true'}, '‹'), 'Toutes les fiches'),
      h('section', {class: 'tc-bloc ge-tete'}, h('div', {class: 'ge-identite'}, rondNom(f.nom), h('div', {class: 'tc-texte'}, h('h2', {'data-langue-fixe': ''}, f.nom), h('span', {class: 'ge-badges'}, etatGe('neutre', GENRES_CLIENT[f.genre][0], GENRES_CLIENT[f.genre][1]), etatGe(S[1], S[0]))), boutonGe('stylo', 'Modifier', () => ecrire(f))),
        num || f.email ? h('div', {class: 'ge-actes'}, num ? lienGe('appel', 'Appeler', 'tel:+' + num) : null, num ? lienGe('bulle', 'WhatsApp', 'https://wa.me/' + num, true) : null, f.email ? lienGe('courrier', 'Email', 'mailto:' + f.email) : null) : null,
        faitsGe([['Téléphone', f.telephone && prive(f.telephone)], ['Email', f.email && prive(f.email)], ['Adresse', f.adresse && prive(f.adresse)], ['Ville', [f.ville, f.pays].some(Boolean) && prive([f.ville, f.pays].filter(Boolean).join(', '))], ['Connu par', SOURCES_CLIENT[f.source]], ['Fiche créée', new Date(f.cree_le).toLocaleDateString(LOC)]])),
      blocGe('billet', 'Nos comptes', null, h('div', {class: 'ge-comptes'}, h('div', {}, h('span', {}, 'Il me doit'), h('strong', {}, sommesGe(c.map(resteDu)) || '0')), h('div', {}, h('span', {}, 'Je lui dois'), h('strong', {}, sommesGe(d.map(resteDu)) || '0'))),
        h('div', {class: 'ge-actes'}, boutonGe('plus', 'Il me doit', () => compte(f, 'credit')), boutonGe('plus', 'Je lui dois', () => compte(f, 'dette'))), L.length ? h('div', {class: 'ge-lignes'}, [...c, ...d, ...L.filter(k => k.regle_le).slice(0, 10)].map(ligneCompte)) : null),
      blocGe('stylo', 'Mes notes', null, note, h('div', {class: 'ge-actes'}, boutonGe('ok', 'Enregistrer la note', async e => { const b = e.currentTarget; b.disabled = true; const {error} = await sb.from('clients_fiches').update({note: note.value.trim() || null}).eq('id', f.id); b.disabled = false; if (error) return toast(erreurLisible(error)); f.note = note.value.trim(); toast('Note enregistrée'); }))),
      achats, h('div', {class: 'ge-actes ge-bas'}, moi.role === 'fondateur' && f.profil_id ? lienGe('bouclier', 'Son compte membre', '#prive/membres/' + f.profil_id) : null, boutonGe('dossier', f.archive_le ? 'Remettre dans la liste' : 'Ranger la fiche', ranger), boutonGe('corbeille', 'Effacer', effacer, 'bouton-danger')));
    if (monter && innerWidth < 960) droite.scrollIntoView({block: 'start'});
    if (f.profil_id) { const {data} = await sb.from('commandes').select('id, numero, quantite, prix_unitaire, devise, statut, cree_le, produit:produits(titre)').eq('vendeur_id', moi.id).eq('client_id', f.profil_id).order('cree_le', {ascending: false}).limit(10);
      if (data && data.length && choisi === f.id) achats.replaceChildren(blocGe('colis', 'Ses commandes', null, h('div', {class: 'ge-lignes'}, data.map(o => h('div', {class: 'ge-compte'}, h('span', {class: 'tc-texte'}, h('strong', {}, (o.produit || {}).titre || 'Produit'), h('span', {class: 'meta'}, 'N° ' + o.numero + ' · ' + new Date(o.cree_le).toLocaleDateString(LOC))), h('b', {}, argent(o.quantite * o.prix_unitaire, o.devise)), etatGe(o.statut === 'livree' ? 'bien' : 'neutre', STATUT_CMD[o.statut] || o.statut)))))); }
  }
  const tete = h('div', {class: 'ge-barre'}, h('div', {class: 'ge-actes'}, boutonGe('plus', 'Ajouter un client', () => ecrire(), 'bouton-indigo'), boutonGe('actualiser', 'Ajouter mes acheteurs', importer), moi.role === 'fondateur' ? null : lienGe('carte', 'Mon carnet', '#outils/carnet')));
  await refaire();
}
const ongletsClients = ici => ['vendeur', 'fournisseur', 'usine', 'partenaire'].includes(espace()) ? h('nav', {class: 'liens-onglets', 'aria-label': 'Clients'}, h('a', {href: '#messages', 'aria-current': ici === 'messages' ? 'page' : null}, 'Messages'), h('a', {href: '#clients', 'aria-current': ici === 'clients' ? 'page' : null}, 'Mes fiches')) : null;
function vueClients(id) { if (moi.role === 'fondateur') { location.replace('#prive/mes-clients'); return; } const z = h('div', {class: 'pile'}); coque('clients', [h('div', {class: 'titre-vue'}, h('h1', {}, 'Mes clients')), ongletsClients('clients'), z]); blocClients(z, id); }

// ---------- Le fondateur : les membres et leur accès ----------
const appareilClair = t => { t = String(t || ''); const s = /iPhone/.test(t) ? 'iPhone' : /iPad/.test(t) ? 'iPad' : /Android/.test(t) ? 'Android' : /Windows/.test(t) ? 'Windows' : /Mac OS/.test(t) ? 'Mac' : /Linux/.test(t) ? 'Linux' : 'Appareil inconnu', n = /Edg\//.test(t) ? 'Edge' : /OPR\//.test(t) ? 'Opera' : /Firefox|FxiOS/.test(t) ? 'Firefox' : /Chrome|CriOS/.test(t) ? 'Chrome' : /Safari/.test(t) ? 'Safari' : ''; return n ? s + ' · ' + n : s; };
const PORTEES = [['messages', 'Les messages'], ['achats', 'Les achats'], ['boutique', 'La boutique'], ['tv', 'MAKCISS TV'], ['collaborations', 'Les collaborations'], ['tout', 'Tout le site (bannir)']], DUREES = [['1', '1 jour'], ['7', '7 jours'], ['30', '30 jours'], ['toujours', 'Sans date de fin']];
const CONSEILS = {bannir: ['voir', 'Plusieurs attaques : bannir est conseillé'], couper: ['voir', 'Une attaque a été coupée'], verifier: ['voir', 'Des doutes à vérifier'], rien: ['bien', 'Rien à signaler']};
async function blocMembres(z, voulu) {
  let D = null, S = {}, choisi = voulu || null, mot = '', filtre = 'tous'; const METIER = {...Object.fromEntries(PORTES.map(([k, , n]) => [k, n.slice(0, -1)])), fondateur: 'Fondateur'};
  z.replaceChildren(h('p', {class: 'meta'}, 'Chargement…'));
  const tuiles = h('div', {class: 'tc-tuiles ge-quatre'}), filtres = h('div', {class: 'filtres-prive'}), liste = h('div', {class: 'tc-lignes ge-liste'}), droite = h('div', {class: 'ge-fiche'}), dire = h('div', {'aria-live': 'polite'}), cherche = h('input', {type: 'search', placeholder: 'Nom ou pays', 'aria-label': 'Chercher un membre', maxlength: 60, oninput: () => { mot = cherche.value; lister(); }});
  const duo = h('div', {class: 'ge-duo'}, h('div', {class: 'tc-bloc ge-gauche'}, h('div', {class: 'tc-outils'}, cherche, filtres), liste), droite);
  const FILTRES = [['tous', 'Tous', () => true], ['ligne', 'En ligne', p => p.en_ligne], ['achat', 'Acheteurs', p => p.metier === 'client'], ['vente', 'Professionnels', p => !['client', 'fondateur'].includes(p.metier)], ['verifier', 'À vérifier', p => p.statut === 'a_verifier' || (S[p.id] || {}).doutes], ['limite', 'Limités', p => p.statut === 'suspendu' || (p.limites || []).length]];
  const refaire = async (texte, type) => { const [a, b] = await Promise.all([sb.rpc('personnes_connexions'), sb.rpc('membres_surveillance')]); if (a.error || !a.data) return z.replaceChildren(alerte(a.error ? erreurLisible(a.error) : 'Les membres ne se chargent pas. Rouvrez la page.'));
    D = a.data; S = Object.fromEntries((((b.data || {}).membres) || []).map(m => [m.id, m])); if (!duo.isConnected) z.replaceChildren(dire, tuiles, duo); dire.replaceChildren(...(texte ? [alerte(texte, type || 'ok')] : []));
    const P = D.personnes, v = P.filter(FILTRES[4][2]).length, l = P.filter(FILTRES[5][2]).length;
    tuiles.replaceChildren(tuileGe('personne', 'Membres', String(P.length), 'comptes ouverts'), tuileGe('globe', 'En ligne', String(P.filter(p => p.en_ligne).length), D.visiteurs + (D.visiteurs > 1 ? ' visiteurs en ce moment' : ' visiteur en ce moment')), tuileGe('oeil', 'À vérifier', String(v), v ? etatGe('voir', 'À regarder', 'alerte') : etatGe('bien', 'Rien à vérifier', 'ok')), tuileGe('cadenas', 'Accès limités', String(l), l ? 'par votre décision' : 'personne')); lister(); fiche(); };
  const lister = () => { const P = D.personnes; filtres.replaceChildren(...FILTRES.map(([k, t, g]) => h('button', {type: 'button', 'aria-pressed': String(filtre === k), onclick: () => { filtre = k; lister(); }}, t, ' (' + P.filter(g).length + ')')));
    const l = P.filter(FILTRES.find(f => f[0] === filtre)[2]).filter(p => platGe(p.nom + ' ' + p.pays).includes(platGe(mot.trim())));
    liste.replaceChildren(...(l.length ? l.slice(0, 200).map(p => h('button', {type: 'button', class: 'ge-ligne', 'aria-current': choisi === p.id ? 'true' : null, onclick: () => { choisi = p.id; lister(); fiche(true); }}, h('span', {class: 'ge-presence' + (p.en_ligne ? ' oui' : '')}, rondNom(p.nom)), h('span', {class: 'tc-texte'}, prive(p.nom, 'strong'), h('span', {class: 'meta'}, METIER[p.metier] || p.metier, ' · ', p.en_ligne ? 'En ligne' : p.vu ? 'Vu ' + quandCourt(p.vu) : 'Jamais revenu')),
      p.statut === 'suspendu' ? etatGe('stop', 'Désactivé') : (p.limites || []).length ? etatGe('voir', 'Limité') : p.statut === 'a_verifier' ? etatGe('neutre', 'À vérifier') : null)) : [h('p', {class: 'tc-vide'}, 'Personne avec ce choix.')])); };
  async function fiche(monter) {
    duo.classList.toggle('ouvert', !!choisi); if (!choisi) return droite.replaceChildren(h('div', {class: 'tc-bloc ge-vide'}, h('span', {class: 'ge-vide-ico'}, iconePro('personne')), h('strong', {}, 'Choisissez un membre'), h('p', {class: 'meta'}, 'Vous verrez son contact, ses connexions, son argent et vos boutons de contrôle. Chaque ouverture est notée dans votre journal.')));
    const id = choisi; droite.replaceChildren(h('p', {class: 'meta'}, 'Chargement…')); const {data: m, error} = await sb.rpc('membre_dossier', {p_profil: id}); if (choisi !== id) return; if (error || !m) return droite.replaceChildren(alerte(error ? erreurLisible(error) : 'Dossier introuvable.'));
    const s = S[id] || {}, num = chiffresTel(m.telephone), L = m.liens || {}, actives = (m.limites || []).filter(l => l.active), arret = m.statut === 'suspendu', libre = !m.fondateur && !m.moi, C = CONSEILS[m.conseil] || CONSEILS.rien, cache = (v, court) => { const t = prive(court); return h('span', {class: 'ge-cache'}, t, h('button', {type: 'button', class: 'ge-voir', onclick: e => { t.textContent = v; e.currentTarget.remove(); }}, iconePro('oeil'), 'Montrer')); };
    const fait = (r, texte) => refaire(r.error ? erreurLisible(r.error) : texte, r.error ? 'erreur' : 'ok');
    const limiter = () => fenetreGe('Limiter son accès', [choixGe('portee', 'Ce qui est bloqué', PORTEES, 'messages'), choixGe('duree', 'Pendant', DUREES, '7'), champGe('motif', 'La raison (cette personne la lira)', {required: true, minlength: 5, maxlength: 200}, true)], 'Continuer', async d => { const p = {p_profil: id, p_portee: d.get('portee'), p_duree: d.get('duree'), p_motif: d.get('motif')};
      if (p.p_portee === 'tout') { const ok = await demanderVerrou('Bannir cette personne', 'Elle est déconnectée tout de suite et ne peut plus entrer. Ses produits et ses vidéos sont retirés.', 'Bannir', p_mdp => sb.rpc('personne_limiter', {...p, p_mdp})); return ok ? null : 'Rien n’a changé.'; } const {error: e} = await sb.rpc('personne_limiter', p); return e ? erreurLisible(e) : null; }).then(ok => { if (ok) refaire('Accès limité. La personne est prévenue.'); });
    droite.replaceChildren(h('button', {type: 'button', class: 'ge-retour', onclick: () => { choisi = null; lister(); fiche(); }}, h('span', {'aria-hidden': 'true'}, '‹'), 'Tous les membres'),
      h('section', {class: 'tc-bloc ge-tete'}, h('div', {class: 'ge-identite'}, rondNom(m.nom, m.photo), h('div', {class: 'tc-texte'}, h('h2', {'data-langue-fixe': ''}, m.nom), h('span', {class: 'ge-badges'}, etatGe('neutre', METIER[m.metier] || m.metier), etatGe(arret ? 'stop' : m.statut === 'actif' ? 'bien' : 'voir', STATUT_CPT[m.statut] || m.statut), s.note != null ? etatGe(s.note >= 60 ? 'bien' : 'voir', 'Confiance ' + s.note + ' / 100') : null))),
        num || m.email ? h('div', {class: 'ge-actes'}, num ? lienGe('appel', 'Appeler', 'tel:+' + num) : null, num ? lienGe('bulle', 'WhatsApp', 'https://wa.me/' + num, true) : null, m.email ? lienGe('courrier', 'Email', 'mailto:' + m.email) : null) : null,
        faitsGe([['Personne', m.personne && m.personne !== m.nom && prive(m.personne)], ['Téléphone', m.telephone && cache(m.telephone, '•••• ' + num.slice(-2))], ['Email', m.email && cache(m.email, m.email.slice(0, 2) + '••••@' + m.email.split('@')[1])], ['Vit à', [m.ville, m.pays].some(Boolean) && prive([m.ville, m.pays].filter(Boolean).join(', '))], ['Inscription', quandCourt(m.inscrit)], ['Invité par', m.invite_par && prive(m.invite_par)], ['Pièce d’identité', {validee: 'Contrôlée', refusee: 'Refusée', en_attente: 'À contrôler'}[m.identite] || 'Pas envoyée']])),
      blocGe('billet', 'Argent', null, faitsGe([['A acheté', sommesGe(m.achete || []) || '0'], ['A vendu', sommesGe(m.vendu || []) || '0'], ['Doit à MAKCISS', sommesGe(m.doit || []) || '0']]), h('div', {class: 'ge-actes'}, m.moi ? null : m.fiche ? lienGe('personne', 'Sa fiche dans Mes clients', '#prive/mes-clients/' + m.fiche) : boutonGe('plus', 'Ajouter à Mes clients', async () => { const {data, error: e} = await sb.from('clients_fiches').insert({profil_id: id, nom: String(m.nom).slice(0, 80), telephone: m.telephone ? String(m.telephone).slice(0, 30) : null, email: m.email, ville: m.ville, pays: m.pays, source: 'makciss', genre: {fournisseur: 'fournisseur', usine: 'fournisseur', partenaire: 'partenaire', livreur: 'livreur'}[m.metier] || 'client'}).select('id'); if (e || !data) return toast(e ? erreurLisible(e) : 'Réessayez'); location.hash = 'prive/mes-clients/' + data[0].id; }))),
      blocGe('ecran', 'Connexions', libre && m.connexions.length ? boutonGe('sortie', 'Tout déconnecter', async () => { if (confirm('Déconnecter cette personne partout ? Elle pourra se reconnecter.')) fait(await sb.rpc('personne_deconnecter', {p_profil: id}), 'Personne déconnectée partout.'); }) : null,
        faitsGe([['Entre avec', {email: 'Email et mot de passe', google: 'Google', apple: 'Apple', facebook: 'Facebook'}[m.par] || 'Email et mot de passe'], ['Email confirmé', m.email_confirme ? 'Oui' : 'Non'], ['Double protection', m.double ? 'Oui' : 'Non'], ['Même connexion que', (m.voisins || []).length ? prive(m.voisins.join(', ')) : null]]),
        m.connexions.length ? h('div', {class: 'ge-lignes'}, m.connexions.slice(0, 12).map(x => h('div', {class: 'ge-compte'}, h('span', {class: 'tc-texte'}, h('strong', {}, appareilClair(x.appareil)), h('span', {class: 'meta'}, 'Vu ' + quandCourt(x.vu), x.adresse ? prive(' · ' + x.adresse) : null)), x.ici ? etatGe('bien', 'Cet appareil', 'ok') : boutonGe('sortie', 'Déconnecter', async () => fait(await sb.rpc('personne_deconnecter', {p_profil: id, p_session: x.id}), 'Appareil déconnecté.'))))) : h('p', {class: 'meta'}, 'Aucun appareil connecté.')),
      blocGe('liste', 'Activité', null, faitsGe([['Produits en ligne', L.produits], ['Ventes', L.ventes], ['Achats', L.achats], ['Livraisons', L.livraisons], ['Vidéos', L.videos], ['Abonnés', L.abonnes], ['Messages envoyés', L.messages]].map(([a, b]) => [a, String(b || 0)]))),
      libre ? blocGe('bouclier', 'Contrôle', etatGe(C[0], C[1]), (m.constats || []).length ? h('div', {class: 'ge-lignes'}, m.constats.slice(0, 8).map(k => h('div', {class: 'ge-compte'}, h('span', {class: 'tc-texte'}, h('strong', {}, k.texte), h('span', {class: 'meta'}, quandCourt(k.le))), etatGe(k.statut === 'confirme' ? 'stop' : 'voir', k.statut === 'confirme' ? 'Faute confirmée' : 'À vérifier')))) : null,
        actives.length ? h('div', {class: 'ge-lignes'}, actives.map(l => h('div', {class: 'ge-compte'}, h('span', {class: 'tc-texte'}, h('strong', {}, 'Bloqué : ' + (PORTEES.find(p => p[0] === l.portee) || [])[1]), prive(l.motif), h('span', {class: 'meta'}, l.jusqua ? 'Jusqu’au ' + quandCourt(l.jusqua) : 'Sans date de fin')), boutonGe('cadenas-ouvert', 'Rétablir', async () => fait(await sb.rpc('personne_lever', {p_limite: l.id}), 'Accès rétabli.'))))) : null,
        h('div', {class: 'ge-actes'}, boutonGe('cadenas', 'Limiter son accès', limiter), boutonGe(arret ? 'ok' : 'alerte', arret ? 'Réactiver le compte' : 'Désactiver le compte', async () => { if (confirm(arret ? 'Réactiver ce compte ? La personne sera prévenue.' : 'Désactiver ce compte ? Ses produits quittent le marché et la personne est prévenue.')) fait(await sb.rpc('changer_statut_membre', {p_id: id, p_statut: arret ? 'actif' : 'suspendu'}), arret ? 'Compte réactivé.' : 'Compte désactivé.'); }, arret ? 'bouton-indigo' : 'bouton-danger')),
        h('p', {class: 'meta'}, 'Une limite prend fin toute seule à sa date. Bannir demande votre mot de passe.')) : null);
    if (monter && innerWidth < 960) droite.scrollIntoView({block: 'start'});
  }
  await refaire();
}

// ---------- Le fondateur : ce que fait chaque agent, maintenant ----------
const ETATS_AGENTS = {probleme: ['Problème', 'alerte', 'voir', 'Il a besoin d’aide'], travaille: ['Au travail', 'actualiser', 'bien', 'Passé il y a moins de 15 minutes'], fini: ['Travail fait', 'ok', 'fait', 'A fini, attend son prochain tour'], attend: ['En attente', 'sablier', 'neutre', 'Rien à faire pour le moment'], arrete: ['Arrêtés', 'cadenas', 'stop', 'Par votre décision']};
// Les agents écrivent « 3 message(s) » : ici on lit « 3 messages »
const texteAgent = (t, max) => { t = String(t || '').replace(/\s+/g, ' ').trim(); if (/pages_(read|manage)_/.test(t)) return 'Facebook refuse de publier : il manque une autorisation sur votre page.'; t = t.replace(/(\d+)([^·\d]*)/g, (m, n, r) => n + r.replace(/\((s|x)\)/g, (_, f) => n > 1 ? f : '')); return t.length > max ? t.slice(0, max).replace(/\s+\S*$/, '') + '…' : t; };
const icoMetier = nom => (METIERS_AGENTS.find(m => m[0] === nom) || [])[1] || 'robot';
function blocAgentsEtat(z, aller) {
  let D = null, filtre = '', metier = '', mot = '', occupe = false; const ordre = Object.keys(ETATS_AGENTS);
  const tuiles = h('div', {class: 'tc-tuiles'}), grille = h('div', {class: 'ge-agents'}), heure = h('span', {class: 'meta'}), maitre = h('div', {class: 'tc-bloc'}), dire = h('div', {'aria-live': 'polite'});
  const cherche = h('input', {type: 'search', placeholder: 'Chercher un agent', 'aria-label': 'Chercher un agent', maxlength: 60, oninput: () => { mot = cherche.value; montrer(); }}), choix = h('select', {'aria-label': 'Métier', onchange: () => { metier = choix.value; montrer(); }}, h('option', {value: ''}, 'Tous les métiers'), METIERS_AGENTS.map(m => h('option', {value: m[0]}, m[0])));
  const frais = boutonGe('actualiser', 'Actualiser', () => charger());
  const quand = p => { if (!p) return 'Jamais passé'; const m = Math.max(0, Math.round((Date.now() - new Date(p)) / 6e4)); return m < 2 ? 'À l’instant' : m < 60 ? 'Il y a ' + m + ' min' : m < 1440 ? 'Il y a ' + Math.round(m / 60) + ' h' : quandCourt(p); };
  const agir = async (a, arreter, b) => { if (arreter && !confirm('Mettre « ' + a.nom + ' » en pause ? Il ne travaille plus jusqu’à votre retour.')) return; b.disabled = true; const {error} = await sb.rpc('agent_commander', {p_id: a.id, p_action: arreter ? 'suspendre' : 'activer'}); dire.replaceChildren(alerte(error ? erreurLisible(error) : arreter ? 'Agent en pause.' : 'Agent remis au travail.', error ? 'erreur' : 'ok')); await charger(); };
  const tous = async oui => { if (oui) { if (!confirm('Remettre tous les agents au travail ?')) return; const {error} = await sb.rpc('agents_arreter', {p_arret: false}); if (error) toast(erreurLisible(error)); } else await demanderVerrou('Arrêter les agents', 'Les recherches, les emails, les publicités et les vidéos s’arrêtent. La sécurité, les paiements et le contrôle du site continuent.', 'Tout arrêter', p_mdp => sb.rpc('agents_arreter', {p_arret: true, p_mdp})); charger(); };
  const montrer = () => { const A = D.agents.map(a => ({...a, metier: metierDe(a.nom)}));
    tuiles.replaceChildren(...ordre.map(k => { const [nom, ico, ton, sous] = ETATS_AGENTS[k], n = A.filter(a => a.etat === k).length; return h('button', {type: 'button', class: 'tc-tuile ge-etat ' + ton, 'aria-pressed': String(filtre === k), onclick: () => { filtre = filtre === k ? '' : k; montrer(); }}, h('span', {class: 'ge-etat-ico'}, iconePro(ico)), h('strong', {}, String(n)), h('span', {class: 'ge-etat-nom'}, nom), h('span', {class: 'meta'}, sous)); }));
    const l = A.filter(a => (!filtre || a.etat === filtre) && (!metier || a.metier === metier) && platGe(a.nom + ' ' + a.mission).includes(platGe(mot.trim()))).sort((a, b) => ordre.indexOf(a.etat) - ordre.indexOf(b.etat) || String(b.passage).localeCompare(String(a.passage)));
    grille.replaceChildren(...(l.length ? l.map(a => { const E = ETATS_AGENTS[a.etat]; return h('article', {class: 'ge-agent ' + E[2]}, h('header', {}, h('span', {class: 'sect-ico'}, iconePro(icoMetier(a.metier))), h('span', {class: 'tc-texte'}, h('strong', {}, a.nom), h('span', {class: 'meta'}, a.metier)), etatGe(E[2], a.etat === 'arrete' ? 'Arrêté' : E[0], E[1])),
      h('p', {}, a.retard ? 'Il aurait dû passer. Le Réparateur le relance.' : texteAgent(a.resultat || a.mission || 'Pas encore de résultat', 150)), h('footer', {}, h('span', {class: 'meta'}, quand(a.passage) + (a.frequence ? ' · ' + a.frequence : '')), D.arret ? null : a.pause ? boutonGe(a.etat === 'arrete' ? 'ok' : 'cadenas', a.etat === 'arrete' ? 'Reprendre' : 'Pause', e => agir(a, a.etat !== 'arrete', e.currentTarget)) : null)); }) : [h('p', {class: 'tc-vide'}, 'Aucun agent avec ce choix.')]));
    maitre.replaceChildren(h('div', {class: 'tc-regle'}, h('span', {class: 'sect-ico'}, iconePro('robot')), h('span', {class: 'tc-texte'}, h('strong', {}, D.arret ? 'Les agents sont à l’arrêt' : 'Les agents travaillent'), h('span', {class: 'meta'}, 'Arrêter tout demande votre mot de passe. La sécurité et les paiements ne s’arrêtent jamais.')), h('button', {type: 'button', class: 'porte', role: 'switch', 'aria-checked': String(!D.arret), 'aria-label': 'Tous les agents', onclick: () => tous(D.arret)}, h('span', {}, D.arret ? 'À l’arrêt' : 'En marche'), h('i', {'aria-hidden': 'true'})))); };
  async function charger() { if (occupe) return; occupe = true; frais.disabled = true; const {data, error} = await sb.rpc('agents_tableau'); occupe = false; frais.disabled = false; if (error || !data) return dire.replaceChildren(alerte(error ? erreurLisible(error) : 'Les agents ne se chargent pas. Touchez Actualiser.')); D = data; montrer(); heure.textContent = 'Mis à jour à ' + new Date().toLocaleTimeString(LOC, {hour: '2-digit', minute: '2-digit'}); }
  z.replaceChildren(h('div', {class: 'tc-tete'}, h('span', {class: 'tc-direct'}, 'Lecture chaque minute'), heure, frais), dire, maitre, tuiles, h('div', {class: 'ge-outils'}, cherche, choix), grille,
    h('div', {class: 'ge-actes'}, boutonGe('liste', 'Les 1000 agents par service', () => aller('Mes 1000 agents')), boutonGe('livre', 'École des agents', () => aller('École des agents')), boutonGe('billet', 'Leurs résultats', () => aller('Résultats des agents'))));
  charger(); const tour = setInterval(() => { if (!z.isConnected) return clearInterval(tour); if (!document.hidden && z.offsetParent && document.activeElement !== cherche && !document.querySelector('dialog[open]')) charger(); }, 60000);
}

// ---------- Le fondateur : les données des clients sont-elles bien fermées ? ----------
async function telechargerSauvegarde() {
  let recu = null; const ok = await demanderVerrou('Télécharger toutes les données', 'Ce fichier contient les noms, numéros et emails de vos clients. Gardez-le pour vous, jamais sur WhatsApp ni par email.', 'Télécharger', async p_mdp => { const {data, error} = await sb.rpc('sauvegarde_ouvrir', {p_mdp}); if (data && data.etat === 'ok') recu = data.donnees; return {data: data && data.etat, error}; });
  if (!ok || !recu) return; const a = h('a', {href: URL.createObjectURL(new Blob([JSON.stringify(recu, null, 1)], {type: 'application/json'})), download: 'sauvegarde-makciss-' + new Date().toISOString().slice(0, 10) + '.json'}); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function blocProtection(z, aller) {
  z.replaceChildren(h('p', {class: 'meta'}, 'Chargement…')); const {data: d, error} = await sb.rpc('protection_tableau'); if (error || !d) return z.replaceChildren(alerte(error ? erreurLisible(error) : 'La protection ne se charge pas. Rouvrez la page.'));
  const bons = d.controles.filter(c => c.ok).length, tout = d.controles.length, act = (d.attaques || []).filter(a => a.active).length;
  z.replaceChildren(h('section', {class: 'ge-etat-general ' + (bons === tout ? 'bien' : 'voir')}, h('span', {class: 'ge-etat-ico'}, iconePro('bouclier')), h('div', {class: 'tc-texte'}, h('h2', {}, bons === tout ? 'Les données de vos clients sont protégées' : (tout - bons) + (tout - bons > 1 ? ' protections à finir' : ' protection à finir')), h('span', {}, bons + ' protections sur ' + tout + ' vérifiées à l’instant dans la base.'))),
    h('div', {class: 'tc-tuiles ge-quatre'}, tuileGe('cadenas', 'Listes fermées', String(d.tables), 'chacune a son verrou'), tuileGe('cle', 'Double protection', d.doubles + ' / ' + d.membres, 'comptes protégés deux fois'), tuileGe('alerte', 'Accès coupés', String(act), act ? 'attaquants dehors en ce moment' : 'aucune attaque en cours'), tuileGe('ecran', 'Vos connexions', String(d.mes_connexions), 'appareils ouverts sur votre compte', {href: '#profil/securite'})),
    h('div', {class: 'ge-deux'}, blocGe('ok', 'Ce qui protège vos clients', null, h('ul', {class: 'ge-controles'}, d.controles.map(c => h('li', {}, etatGe(c.ok ? 'bien' : 'voir', c.ok ? 'En place' : 'À faire', c.ok ? 'ok' : 'alerte'), h('span', {}, c.t))))),
      h('div', {class: 'pile'}, blocGe('oeil', 'Qui a ouvert des données', null, d.acces.length ? h('div', {class: 'ge-lignes'}, d.acces.slice(0, 8).map(a => h('div', {class: 'ge-compte'}, h('span', {class: 'tc-texte'}, h('strong', {}, a.action), prive(a.cible)), h('span', {class: 'meta'}, quandCourt(a.le))))) : h('p', {class: 'meta'}, 'Aucun dossier ouvert pour le moment. Chaque ouverture sera notée ici.')),
        blocGe('alerte', 'Attaques', null, (d.attaques || []).length ? h('div', {class: 'ge-lignes'}, d.attaques.slice(0, 6).map(a => h('div', {class: 'ge-compte'}, h('span', {class: 'tc-texte'}, h('strong', {}, a.motif), h('span', {class: 'meta'}, prive(a.qui), ' · ' + quandCourt(a.le))), etatGe(a.active ? 'stop' : 'neutre', a.active ? 'Coupé' : 'Terminé')))) : h('p', {class: 'meta'}, 'Aucune attaque. Le bouclier regarde chaque minute.')))),
    blocGe('disquette', 'Sauvegarde', null, h('p', {}, 'Une copie de vos membres, commandes, clients et factures. Elle demande votre mot de passe, et chaque téléchargement est noté.'), h('div', {class: 'ge-actes'}, boutonGe('disquette', 'Télécharger ma sauvegarde', telechargerSauvegarde, 'bouton-indigo'), boutonGe('bouclier', 'Régler le bouclier', () => aller('Bouclier contre les attaques')), boutonGe('cadenas', 'Ouvrir ou fermer les inscriptions', () => aller('Mes portes')))));
}

// ---------- L'accueil du fondateur : toute l'entreprise en six chiffres ----------
function blocPilotage(z) {
  const lire = async p => { try { const {data, error} = await p; return error ? null : data; } catch (e) { return null; } }, nb = v => v == null ? '—' : Number(v).toLocaleString(LOC);
  const dessiner = ({t, f, a, b, p} = {}) => { const A = a && a.agents, pb = A ? A.filter(x => x.etat === 'probleme').length : 0, pts = b ? b.controles.reduce((n, c) => n + (c.ok ? c.poids : 0), 0) : null, att = f && f.commandes ? f.commandes.attente : 0;
    z.replaceChildren(tuileGe('personne', 'Membres', nb(t && t.membres), t ? (t.a_verifier ? etatGe('voir', t.a_verifier + ' à vérifier', 'alerte') : etatGe('bien', '+' + nb(t.membres_7j) + ' en 7 jours', 'ok')) : ' ', {href: '#prive/membres'}),
      tuileGe('billet', 'Ventes payées', nb(f && f.ventes && f.ventes.semaine), 'cette semaine', {href: ancreRubrique('Mes finances')}), tuileGe('colis', 'Commandes', nb(f && att), f ? (att ? etatGe('voir', 'À payer', 'sablier') : etatGe('bien', 'Rien en attente', 'ok')) : ' ', {href: '#commandes'}),
      tuileGe('etiquette', 'Produits en ligne', nb(t && (t.produits_publies || 0) + (p || 0)), t ? nb(t.vues_7j) + ' visites en 7 jours' : ' ', {href: '#prive/mes-produits'}),
      tuileGe('robot', 'Agents', A ? nb(A.length) : '—', a ? (a.arret ? etatGe('stop', 'À l’arrêt', 'cadenas') : pb ? etatGe('voir', pb + (pb > 1 ? ' problèmes' : ' problème'), 'alerte') : etatGe('bien', 'Tous à l’heure', 'ok')) : ' ', {href: '#prive/les-agents'}),
      tuileGe('bouclier', 'Sécurité', pts == null ? '—' : pts + ' / 100', b ? etatGe(pts >= 90 ? 'bien' : 'voir', b.coupes.length ? b.coupes.length + ' accès coupés' : 'Rien à signaler', pts >= 90 ? 'ok' : 'alerte') : ' ', {href: '#prive/protection'})); };
  dessiner(); Promise.all([lire(sb.rpc('tableau_fondateur')), lire(sb.rpc('finances_fondateur')), lire(sb.rpc('agents_tableau')), lire(sb.rpc('bouclier_tableau')), sb.from('produits_partenaires').select('id', {count: 'exact', head: true}).eq('statut', 'publie').then(r => r.count, () => null)]).then(([t, f, a, b, p]) => dessiner({t, f, a, b, p}));
}
// ---------- Mon IA : le fondateur parle, l'IA répond et agit, Claude prend les travaux ----------
// Chaque action passe par les mêmes commandes que les boutons, avec les mêmes contrôles de la base. Ce qui se défait d'un geste part seul ; le reste attend « Faire ».
const AUTO_PILOTE = ['agent_pause', 'agent_reprendre', 'reseaux_automatiques', 'tiktok_automatique', 'client_ajouter', 'publier'];
const SUGGESTIONS_PILOTE = [['graphique', 'Fais-moi le point de la journée'], ['robot', 'Quels agents ont un problème ?'], ['billet', 'Où en sont les ventes ?'], ['porte-voix', 'Mets les publications Facebook et Instagram en pause'], ['personne', 'Note un nouveau client'], ['film', 'Publie une vidéo maintenant sur TikTok'], ['loupe', 'Cherche sur internet'], ['engrenage', 'Je veux modifier quelque chose dans l’application']];
async function trouverPilote(quoi, nom) {
  const {data, error} = await sb.rpc('pilote_chercher', {p_quoi: quoi, p_mot: nom}); if (error) throw error; const l = data || [], n = platGe(nom), juste = l.filter(x => platGe(x.nom) === n), un = juste.length === 1 ? juste[0] : l.length === 1 ? l[0] : null;
  if (un) return un; throw new Error(l.length ? 'Plusieurs noms ressemblent : ' + l.slice(0, 5).map(x => x.nom).join(', ') + '. Écrivez le nom complet.' : 'Je ne trouve pas « ' + nom + ' ».');
}
const okPilote = r => { if (r.error) throw r.error; return r.data; };
const statutProduit = async (nom, statut) => { const p = await trouverPilote('produits', nom); if (!confirm((statut === 'retire' ? 'Retirer du marché : ' : 'Remettre sur le marché : ') + p.nom + ' ?')) return null; const d = okPilote(await sb.from(p.genre === 'partenaire' ? 'produits_partenaires' : 'produits').update({statut}).eq('id', p.id).select('id')); if (!d.length) throw new Error('Rien n’a changé. Ouvrez la page des produits.'); return p.nom; };
const statutMembre = async (nom, p_statut) => { const m = await trouverPilote('membres', nom); if (!confirm((p_statut === 'suspendu' ? 'Désactiver le compte de ' : 'Réactiver le compte de ') + m.nom + ' ? La personne sera prévenue.')) return null; okPilote(await sb.rpc('changer_statut_membre', {p_id: m.id, p_statut})); return m.nom; };
const agentPilote = async (nom, p_action) => { const a = await trouverPilote('agents', nom); if (a.id == null || !a.pause) throw new Error('« ' + a.nom + ' » ne s’arrête pas seul : il protège le site ou partage son travail.'); okPilote(await sb.rpc('agent_commander', {p_id: a.id, p_action})); return a.nom; };
const autoPilote = (oui, quoi) => (oui ? 'Mettre en marche : ' : 'Mettre en pause : ') + quoi;
// Pour chaque action : icône, phrase claire, exécution. L'exécution rend null si le fondateur annule.
const ACTIONS_PILOTE = {
  agent_pause: ['cadenas', a => ['Mettre en pause l’agent', a.nom], a => agentPilote(a.nom, 'suspendre')],
  agent_reprendre: ['robot', a => ['Remettre au travail l’agent', a.nom], a => agentPilote(a.nom, 'activer')],
  agents_arreter: ['alerte', () => ['Arrêter tous les agents', 'Votre mot de passe est demandé'], async () => await demanderVerrou('Arrêter les agents', 'Les recherches, les emails, les publicités et les vidéos s’arrêtent. La sécurité, les paiements et le contrôle du site continuent.', 'Tout arrêter', p_mdp => sb.rpc('agents_arreter', {p_arret: true, p_mdp})) ? 'Tous les agents sont à l’arrêt' : null],
  agents_relancer: ['robot', () => ['Remettre tous les agents au travail'], async () => { okPilote(await sb.rpc('agents_arreter', {p_arret: false})); return 'Les agents reprennent'; }],
  membre_desactiver: ['alerte', a => ['Désactiver le compte de', a.nom], a => statutMembre(a.nom, 'suspendu')],
  membre_reactiver: ['ok', a => ['Réactiver le compte de', a.nom], a => statutMembre(a.nom, 'actif')],
  membre_ecrire: ['courrier', a => ['Écrire à ' + a.nom, a.texte], async a => { const m = await trouverPilote('membres', a.nom); if (!confirm('Envoyer ce message à ' + m.nom + ' ?\n\n' + a.texte)) return null; okPilote(await sb.rpc('assistance_repondre_fondateur', {p_profil: m.id, p_texte: a.texte})); return 'Message envoyé à ' + m.nom; }],
  client_ajouter: ['personne', a => ['Ajouter à Mes clients', [a.nom, a.telephone, a.email, a.ville, a.note].filter(Boolean).join(' · ')], async a => { okPilote(await sb.from('clients_fiches').insert({nom: a.nom, telephone: a.telephone, email: a.email, ville: a.ville, note: a.note})); return a.nom; }],
  compte_noter: ['billet', a => [a.sens === 'je_dois' ? 'Noter : je dois ' + argent(a.montant, a.devise) + ' à' : 'Noter ' + argent(a.montant, a.devise) + ' que me doit', a.nom + (a.motif ? ' · ' + a.motif : '')], async a => { const c = await trouverPilote('clients', a.nom); okPilote(await sb.from('carnet').insert({genre: a.sens === 'je_dois' ? 'dette' : 'credit', montant: a.montant, devise: a.devise, libelle: c.nom, motif: a.motif, client_id: c.id})); return c.nom; }],
  produit_retirer: ['boutique', a => ['Retirer du marché', a.nom], a => statutProduit(a.nom, 'retire')],
  produit_remettre: ['boutique', a => ['Remettre sur le marché', a.nom], a => statutProduit(a.nom, 'publie')],
  reseaux_automatiques: ['porte-voix', a => [autoPilote(a.marche, 'Facebook et Instagram')], async a => { okPilote(await sb.rpc('diffuseur_regler', {p_action: a.marche ? 'marche' : 'pause'})); return a.marche ? 'En marche' : 'En pause'; }],
  tiktok_automatique: ['porte-voix', a => [autoPilote(a.marche, 'TikTok')], async a => { okPilote(await sb.rpc('buffer_regler', {p_action: a.marche ? 'marche' : 'pause'})); return a.marche ? 'En marche' : 'En pause'; }],
  emails_automatiques: ['courrier', a => [autoPilote(a.marche, 'les emails aux entreprises')], async a => { const e = okPilote(await sb.rpc('lire_envoi_auto')); okPilote(await sb.rpc('regler_envoi_auto', {p_actif: a.marche, p_quota: e.quota})); return a.marche ? 'En marche' : 'En pause'; }],
  ouvrir: ['fleche', () => ['Ouvrir la page'], async a => { location.hash = a.lien; return 'Page ouverte'; }],
  publier: ['porte-voix', a => ['Publier maintenant : ' + ({tiktok: 'TikTok', facebook: 'Facebook', instagram: 'Instagram', partout: 'TikTok, Facebook et Instagram'})[a.reseau], a.nom], async a => okPilote(await sb.rpc('pilote_publier', {p_reseau: a.reseau, p_mot: a.nom})) || 'Rien à publier'],
  modif: ['engrenage', a => ['Modifier le site', a.titre], async a => { const d = okPilote(await sb.from('pilote_modifs').update({statut: 'approuve', approuve_le: new Date().toISOString()}).eq('id', a.id).select('id')); if (!d.length) throw new Error('Cette modification est déjà décidée.'); return 'Approuvé : en ligne dans 10 à 30 minutes'; }],
  image: ['etincelle', a => ['Créer une image', a.description], async a => { const {data: {session}} = await sb.auth.getSession(); const r = await fetch(MOTEUR_IA.replace('/api/ia', '/api/pilote'), {method: 'POST', headers: {Authorization: 'Bearer ' + ((session || {}).access_token || ''), 'Content-Type': 'application/json'}, body: JSON.stringify({image: a.description})}), d = await r.json().catch(() => ({})); if (!r.ok || !d.image) throw new Error(d.erreur || 'Image impossible. Réessayez.');
    const src = 'data:image/jpeg;base64,' + d.image; fenetreImage(src); return null; }],
  travail: ['engrenage', a => [a.titre, a.demande], async a => { okPilote(await sb.from('pilote_travaux').insert({titre: a.titre, demande: a.demande, conversation: sessionStorage.getItem('mk-pilote')})); return 'Confié à Claude'; }],
};
const fenetreImage = src => { const f = h('dialog', {class: 'pi-image'}, h('img', {src, alt: 'Image créée par l’IA'}), h('div', {class: 'ge-actes'}, h('a', {class: 'bouton bouton-indigo', href: src, download: 'makciss-image.jpg'}, 'Télécharger'), h('button', {type: 'button', class: 'bouton bouton-ligne', onclick: () => f.close()}, 'Fermer'))); f.addEventListener('close', () => f.remove()); document.body.append(f); f.showModal(); };
// Les IA que le fondateur peut brancher (true : payante). Les clés partent dans le coffre et ne reviennent jamais ici.
const CERVEAUX = {gemini: ['Google Gemini', 'Réfléchir, écrire, lire de longs textes', 'https://aistudio.google.com/apikey'], groq: ['Groq', 'Très rapide', 'https://console.groq.com/keys'], openrouter: ['OpenRouter', 'Des centaines d’IA avec une seule clé, dont des gratuites', 'https://openrouter.ai/keys'], mistral: ['Mistral', 'Code et français', 'https://console.mistral.ai/api-keys'], cerebras: ['Cerebras', 'Très rapide, réflexion', 'https://cloud.cerebras.ai'], huggingface: ['Hugging Face', 'Des IA libres, dont des IA de code', 'https://huggingface.co/settings/tokens'], tavily: ['Recherche internet (Tavily)', 'Chercher sur le web, comme avec Google', 'https://app.tavily.com'], openai: ['ChatGPT (OpenAI)', 'Réflexion et code', 'https://platform.openai.com/api-keys', true], anthropic: ['Claude (Anthropic)', 'Réflexion et code', 'https://platform.claude.com/settings/keys', true], xai: ['Grok (xAI)', 'Réflexion', 'https://console.x.ai', true], deepseek: ['DeepSeek', 'Code, petit prix', 'https://platform.deepseek.com/api_keys', true], perplexity: ['Perplexity', 'Répond avec internet', 'https://www.perplexity.ai/settings/api', true], together: ['Together', 'Beaucoup d’IA libres', 'https://api.together.ai/settings/api-keys', true]};
// Celles qui se connectent sans clé, et le bouton à toucher sur le site des autres
const SANS_CLE = {gemini: 'google/', openai: 'openai/', anthropic: 'anthropic/', xai: 'x-ai/', deepseek: 'deepseek/', mistral: 'mistralai/', perplexity: 'perplexity/'}, BOUTON_CLE = {gemini: 'Create API key', groq: 'Create API Key', openrouter: 'Create Key', mistral: 'Create new key', cerebras: 'API Keys', huggingface: 'Create new token', tavily: 'API Keys', openai: 'Create new secret key', anthropic: 'Create Key', xai: 'Create API key', deepseek: 'Create new API key', perplexity: 'API Keys', together: 'Create API key'};
const fenetreIA = u => window.open(u, 'mk-ia', 'popup,width=520,height=760,left=' + Math.max(0, screen.availWidth - 560) + ',top=60');
const appelLien = async corps => { const {data: {session}} = await sb.auth.getSession(); try { const r = await fetch(CFG.supabaseUrl + '/functions/v1/cerveau-lien', {method: 'POST', headers: {apikey: CFG.supabaseAnonKey, Authorization: 'Bearer ' + ((session || {}).access_token || ''), 'Content-Type': 'application/json'}, body: JSON.stringify(corps)}), d = await r.json().catch(() => ({})); return r.ok ? d : {echec: true, erreur: d.erreur || 'Branchement impossible. Réessayez.'}; } catch (x) { return {echec: true, erreur: 'Branchement impossible. Réessayez.'}; } };
// Les IA qui tournent dans notre site : rien à ouvrir, rien à brancher
const DEDANS = {'': ['Automatique', 'La meilleure disponible, et une autre prend le relais'], gptoss: ['GPT-OSS', 'Créée par OpenAI : réfléchir et coder'], qwen: ['Qwen', 'Rapide, consomme peu'], codeur: ['Qwen Codeur', 'Spécialisée dans le code'], llama: ['Llama', 'Créée par Meta : écrire et traduire']};
const iaDuSite = () => { const k = localStorage.getItem('mk-ia-site') || ''; return DEDANS[k] ? k : ''; };
async function vueCerveaux(z) {
  const {data, error} = await sb.rpc('cerveaux_lister'); if (error) return z.replaceChildren(alerte(erreurLisible(error))); const relire = () => vueCerveaux(z), l = data || [];
  const regler = async (id, p_action, p_modele) => { const {error: x} = await sb.rpc('cerveau_regler', {p_id: id, p_action, p_modele: p_modele || null}); if (x) toast(erreurLisible(x)); relire(); };
  const ligne = k => { const [nom, quoi, lien, payant] = CERVEAUX[k], c = l.find(x => x.fournisseur === k), routeur = l.find(x => x.fournisseur === 'openrouter' && x.actif), par = !c && routeur && SANS_CLE[k] && routeur.modele.startsWith(SANS_CLE[k]), dire = h('div', {'aria-live': 'polite'}), cle = h('input', {type: 'password', autocomplete: 'off', 'aria-label': 'Clé ' + nom, placeholder: 'Collez la clé ici'});
    const brancher = async e => { const b = e.currentTarget; if (!cle.value.trim()) return cle.focus(); b.disabled = true; dire.replaceChildren(h('p', {class: 'meta'}, 'Essai en cours…')); const {data: {session}} = await sb.auth.getSession();
      try { const r = await fetch(CFG.supabaseUrl + '/functions/v1/cerveaux', {method: 'POST', headers: {apikey: CFG.supabaseAnonKey, Authorization: 'Bearer ' + ((session || {}).access_token || ''), 'Content-Type': 'application/json'}, body: JSON.stringify({action: 'brancher', fournisseur: k, cle: cle.value})}), d = await r.json().catch(() => ({})); cle.value = ''; if (!r.ok) throw new Error(d.erreur || 'Branchement impossible. Réessayez.'); toast(d.erreur ? 'Branché, mais : ' + d.erreur : nom + ' est branché'); relire(); } catch (x) { b.disabled = false; dire.replaceChildren(alerte(erreurLisible(x))); } };
    return h('details', {class: 'pi-travail'}, h('summary', {}, h('span', {class: 'tc-texte'}, h('strong', {'data-langue-fixe': ''}, nom), h('span', {class: 'meta'}, quoi)), c ? etatGe(c.erreur ? 'attend' : c.actif ? 'bien' : 'neutre', c.erreur ? 'À voir' : !c.actif ? 'En pause' : c.principal ? 'Principal' : 'Branché') : par ? etatGe('bien', 'Branché') : etatGe('neutre', 'À brancher')),
      c ? h('div', {class: 'pi-cerveau'}, c.erreur ? alerte(c.erreur) : null, h('label', {}, 'Appels permis par jour (' + c.appels + ' aujourd’hui)', h('input', {type: 'number', min: 1, max: 2000, value: c.max_jour, onchange: e => regler(c.id, 'limite', String(parseInt(e.currentTarget.value, 10) || 1))})), k === 'tavily' ? null : h('label', {}, 'Modèle', h('select', {onchange: e => regler(c.id, 'modele', e.currentTarget.value)}, c.modeles.map(m => h('option', {value: m, selected: m === c.modele}, m)))), h('div', {class: 'ge-actes'}, c.principal || k === 'tavily' ? null : boutonGe('etincelle', 'Mettre en premier', () => regler(c.id, 'principal')), boutonGe(null, c.actif ? 'Mettre en pause' : 'Remettre en marche', () => regler(c.id, c.actif ? 'pause' : 'marche')), boutonGe('croix', 'Débrancher', () => { if (confirm('Débrancher ' + nom + ' ? La clé sera effacée.')) regler(c.id, 'retirer'); })))
        : h('div', {class: 'pi-cerveau'}, SANS_CLE[k] ? h('div', {class: 'pi-voie'}, boutonGe('etincelle', routeur ? 'Utiliser ' + nom : 'Se connecter à ' + nom, e => routeur ? choisir(k, e.currentTarget) : connecter(k), 'bouton-indigo'), h('p', {class: 'meta'}, 'Sans clé, par OpenRouter : entrez avec votre compte, touchez « Authorize », et vous revenez ici.')) : null,
          h('details', {class: 'pi-voie', open: !SANS_CLE[k]}, h('summary', {}, SANS_CLE[k] ? 'Ou avec une clé' : 'Comment se connecter'), h('ol', {class: 'pi-etapes'},
            h('li', {}, h('span', {}, 'Ouvrez ' + nom + ' et entrez avec votre compte.'), h('a', {class: 'bouton bouton-ligne', href: lien, target: '_blank', rel: 'noopener', onclick: e => { if (matchMedia('(min-width:60rem) and (pointer:fine)').matches && fenetreIA(lien)) e.preventDefault(); }}, 'Ouvrir ' + nom)),
            h('li', {}, h('span', {}, 'Là-bas, touchez ce bouton, puis copiez la clé.'), h('span', {class: 'pi-la-bas', 'data-langue-fixe': ''}, BOUTON_CLE[k])),
            h('li', {}, h('span', {}, 'Revenez ici et collez la clé.'), h('div', {class: 'pi-coller'}, cle, navigator.clipboard && navigator.clipboard.readText ? boutonGe(null, 'Coller', async () => { try { cle.value = (await navigator.clipboard.readText()).trim(); } catch (x) { cle.focus(); toast('Touchez longtemps le champ, puis Coller'); } }) : null))),
            payant ? h('p', {class: 'meta'}, 'Payant : vous payez cette entreprise directement, selon l’usage. Votre abonnement ChatGPT ou Claude ne compte pas ici. Fixez aussi une limite d’argent sur leur site.') : null, boutonGe('ok', 'Brancher', brancher, 'bouton-indigo'), dire))); };
  // Connexion sans clé : on part chez OpenRouter avec une empreinte, le secret reste dans ce navigateur
  // Sur ordinateur : une petite fenêtre, l'application reste derrière. Sur téléphone : la même page, puis retour ici.
  const connecter = async ia => { const grand = matchMedia('(min-width:60rem) and (pointer:fine)').matches, f = grand ? fenetreIA('about:blank') : null, o = crypto.getRandomValues(new Uint8Array(48)), b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), secret = b64(o), empreinte = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))));
    localStorage.setItem('mk-lien-ia', JSON.stringify({secret, ia, fenetre: !!f, le: Date.now()})); const u = 'https://openrouter.ai/auth?' + new URLSearchParams({callback_url: location.origin + location.pathname + '?cerveau=openrouter', code_challenge: empreinte, code_challenge_method: 'S256'}); if (f) f.location.href = u; else location.href = u; };
  const choisir = async (ia, b) => { b.disabled = true; const d = await appelLien({action: 'choisir', ia}); toast(d.erreur || CERVEAUX[ia][0] + ' est choisi' + (d.gratuit === false ? '. Ce modèle demande du crédit chez OpenRouter.' : '')); relire(); };
  const relie = l.some(x => x.fournisseur === 'openrouter' && x.actif), direct = h('section', {class: 'pi-direct'}, h('div', {class: 'tc-texte'}, h('strong', {}, relie ? 'Connexion faite' : 'Connexion sans clé'), h('span', {class: 'meta'}, relie ? 'Vos IA passent par OpenRouter. Choisissez le modèle plus bas.' : 'Entrez avec votre compte Google, acceptez, et c’est branché : Gemini, ChatGPT, Claude, DeepSeek et des IA gratuites.')), relie ? etatGe('bien', 'Branché', 'ok') : boutonGe('etincelle', 'Se connecter', () => connecter(''), 'bouton-indigo'));
  const choix = h('div', {class: 'ge-lignes', role: 'radiogroup', 'aria-label': 'IA du site'}), peindre = () => choix.replaceChildren(...Object.keys(DEDANS).map(k => h('button', {type: 'button', role: 'radio', 'aria-checked': String(iaDuSite() === k), class: 'pi-travail pi-integre pi-choix', onclick: () => { localStorage.setItem('mk-ia-site', k); peindre(); toast(DEDANS[k][0] + ' est prête'); }}, h('span', {class: 'tc-texte'}, h('strong', {'data-langue-fixe': k ? '' : null}, DEDANS[k][0]), h('span', {class: 'meta'}, DEDANS[k][1])), iaDuSite() === k ? etatGe('bien', 'Utilisée', 'ok') : etatGe('neutre', 'Choisir')))); peindre();
  z.replaceChildren(h('h3', {}, 'Dans notre site'), h('p', {class: 'meta'}, 'Déjà connectées. Ni compte, ni clé, rien à ouvrir. Touchez celle que vous voulez.'), choix,
    h('details', {class: 'pi-dehors', open: l.length > 0 || null}, h('summary', {}, 'Ajouter une IA de l’extérieur'), direct, h('div', {class: 'ge-lignes'}, h('div', {class: 'pi-travail pi-integre'}, h('span', {class: 'tc-texte'}, h('strong', {}, 'Claude'), h('span', {class: 'meta'}, 'Gros travaux, avec votre abonnement')), etatGe('bien', 'Travaux')), h('h3', {}, 'Offre gratuite'), Object.keys(CERVEAUX).filter(k => !CERVEAUX[k][3]).map(ligne), h('h3', {}, 'Payantes'), Object.keys(CERVEAUX).filter(k => CERVEAUX[k][3]).map(ligne))),
    h('p', {class: 'meta'}, 'Une IA en panne ou sans ration laisse la place à la suivante. Les offres gratuites peuvent lire ce que vous écrivez : pas de secret, ni de numéro de client.'));
}
const ETATS_TRAVAUX = {nouveau: ['neutre', 'Envoyé'], en_cours: ['fait', 'En cours'], fini: ['bien', 'Fini'], refuse: ['stop', 'Pas possible'], annule: ['neutre', 'Annulé']};
function blocPilote(z) {
  let conv = sessionStorage.getItem('mk-pilote'), envoi = false, onglet = 'parler', auto = false, vu = ''; const neuf = () => { conv = crypto.randomUUID(); sessionStorage.setItem('mk-pilote', conv); };
  const fil = h('div', {class: 'pi-fil', 'aria-live': 'polite'}), etat = h('div', {'aria-live': 'polite'}), travaux = h('div', {class: 'pi-travaux', hidden: true}), cerveaux = h('div', {class: 'pi-travaux', hidden: true}), zoneCerveaux = h('div');
  const texte = h('textarea', {rows: 1, maxlength: 3000, class: 'assist-saisie', placeholder: 'Demandez ou commandez…', 'aria-label': 'Votre demande à l’IA'}), bouton = h('button', {class: 'assist-envoyer', type: 'submit', 'aria-label': 'Envoyer', title: 'Envoyer'}, iconePro('fleche'));
  const ajuster = () => { texte.style.height = 'auto'; texte.style.height = Math.min(texte.scrollHeight, 160) + 'px'; }; texte.addEventListener('input', ajuster);
  texte.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); forme.requestSubmit(); } });
  const avatar = () => h('span', {class: 'assist-avatar', 'aria-hidden': 'true'}, iconePro('etincelle')), enBas = () => requestAnimationFrame(() => fil.scrollTo({top: fil.scrollHeight}));
  const carte = (m, i) => { const a = m.actions[i], D = ACTIONS_PILOTE[a.nom]; if (!D) return null; const [titre, detail] = D[1](a.args), dire = h('div', {'aria-live': 'polite'});
    const noter = async (e, info) => { m.actions[i] = {...a, etat: e, info: info ? String(info).slice(0, 160) : null}; const {error} = await sb.from('pilote_messages').update({actions: m.actions}).eq('id', m.id); c.replaceWith(carte(m, i)); if (error) toast(erreurLisible(error)); };
    const faire = async e => { const b = e.currentTarget; b.disabled = true; dire.replaceChildren(); try { const r = await D[2](a.args); if (r == null) { b.disabled = false; return; } await noter('fait', r); } catch (x) { b.disabled = false; dire.replaceChildren(alerte(erreurLisible(x))); } };
    const c = h('div', {class: 'pi-action' + (a.etat ? ' ' + a.etat : '')}, h('span', {class: 'sect-ico'}, iconePro(D[0])), h('div', {class: 'tc-texte'}, h('strong', {}, titre), detail ? prive(detail) : null, a.nom === 'publier' && a.info ? prive(a.info) : null),
      a.etat ? etatGe(a.etat === 'fait' ? 'bien' : 'neutre', a.etat === 'fait' ? (a.nom === 'travail' ? 'Chez Claude' : a.nom === 'modif' ? 'Approuvé' : a.nom === 'publier' ? 'Envoyé' : 'Fait') : 'Annulé', a.etat === 'fait' ? 'ok' : null) : h('div', {class: 'ge-actes'}, boutonGe('ok', a.nom === 'travail' ? 'Confier à Claude' : a.nom === 'ouvrir' ? 'Ouvrir' : a.nom === 'modif' ? 'Mettre en ligne' : 'Faire', faire, 'bouton-indigo'), boutonGe(null, 'Non', () => noter('annule'))), dire); if (auto && !a.etat && AUTO_PILOTE.includes(a.nom)) setTimeout(() => c.querySelector('.bouton-indigo')?.click(), 0); return c; };
  const bulle = m => h('div', {class: 'assist-ligne de-' + (m.de === 'ia' ? 'ia' : 'membre')}, m.de === 'ia' ? avatar() : null, h('div', {class: 'pi-corps'}, h('div', {class: 'assist-bulle'}, prive(m.texte, 'p'), h('div', {class: 'assist-pied'}, h('time', {}, heure(m.cree_le)), m.de === 'ia' ? boutonLire(m.texte) : null)), (m.actions || []).map((_, i) => carte(m, i))));
  const accueil = () => h('div', {class: 'assist-accueil'}, h('span', {class: 'assist-avatar grand', 'aria-hidden': 'true'}, iconePro('etincelle')), h('h2', {}, 'Que voulez-vous faire ?'), h('p', {class: 'meta'}, 'Je connais votre entreprise. Je réponds, j’agis, et Claude s’occupe des recherches et du code.'),
    h('div', {class: 'assist-suggestions'}, SUGGESTIONS_PILOTE.map(([i, t]) => h('button', {type: 'button', class: 'assist-suggestion', onclick: () => { texte.value = t; if (/^(Note|Je veux|Cherche)/.test(t)) { texte.value += ' : '; texte.focus(); ajuster(); } else forme.requestSubmit(); }}, iconePro(i === 'graphique' ? 'barres' : i), h('span', {}, t)))));
  const charger = async muet => { if (!conv) { const {data, error} = await sb.from('pilote_messages').select('conversation').order('id', {ascending: false}).limit(1); if (error) return fil.replaceChildren(alerte(erreurLisible(error))); if (data && data.length) { conv = data[0].conversation; sessionStorage.setItem('mk-pilote', conv); } else neuf(); }
    const {data, error} = await sb.from('pilote_messages').select('id, de, texte, actions, cree_le').eq('conversation', conv).order('id', {ascending: false}).limit(80); if (error) return fil.replaceChildren(alerte(erreurLisible(error)));
    const {data: W} = await sb.from('pilote_travaux').select('id, titre, statut').eq('conversation', conv).in('statut', ['nouveau', 'en_cours']).order('id'), enCours = W || [];
    const l = (data || []).reverse(), signe = JSON.stringify([conv, envoi, l.map(m => m.id), enCours]); if (muet && signe === vu) return; vu = signe; fil.replaceChildren(...(l.length ? l.map(bulle) : [accueil()])); auto = false;
    if (!envoi && l.length && l[l.length - 1].de === 'fondateur') fil.append(h('div', {class: 'pi-attente'}, h('span', {}, 'Pas encore de réponse.'), boutonGe('actualiser', 'Réessayer', demander)));
    if (!envoi) fil.append(...enCours.map(w => h('div', {class: 'pi-attente'}, h('span', {class: 'assist-points', 'aria-hidden': 'true'}, h('i'), h('i'), h('i')), h('span', {}, w.statut === 'nouveau' ? 'En attente de Claude : ' : 'Claude travaille sur : ', prive(w.titre))))); if (envoi) fil.append(h('div', {class: 'assist-ligne de-ia'}, avatar(), h('div', {class: 'assist-bulle'}, h('span', {class: 'assist-points', 'aria-label': 'L’IA réfléchit'}, h('i'), h('i'), h('i'))))); if (l.length) enBas(); };
  const envoyer = async e => { e.preventDefault(); const t = texte.value.trim(); if (!t || envoi) return; envoi = true; bouton.disabled = true; etat.replaceChildren(); if (!conv) neuf();
    try { okPilote(await sb.from('pilote_messages').insert({conversation: conv, de: 'fondateur', texte: t})); texte.value = ''; ajuster(); envoi = false; } catch (x) { etat.replaceChildren(alerte(erreurLisible(x))); envoi = false; bouton.disabled = false; return; } await demander(); };
  const demander = async () => { if (envoi) return; envoi = true; bouton.disabled = true; etat.replaceChildren(); try { await charger(); const {data: {session}} = await sb.auth.getSession();
      const r = await fetch(MOTEUR_IA.replace('/api/ia', '/api/pilote'), {method: 'POST', headers: {Authorization: 'Bearer ' + ((session || {}).access_token || ''), 'Content-Type': 'application/json'}, body: JSON.stringify({conversation: conv, cerveau: iaDuSite()})}), d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.erreur || 'L’IA ne répond pas. Réessayez dans un instant.');
    } catch (x) { etat.replaceChildren(alerte(erreurLisible(x))); }
    envoi = false; bouton.disabled = false; auto = true; await charger(); if (matchMedia('(pointer:fine)').matches) texte.focus({preventScroll: true}); };
  const forme = h('form', {class: 'assist-composer', onsubmit: envoyer}, texte, bouton);
  // La liaison avec Claude : il part au travail tout de suite. Sans elle, il passe à heure fixe.
  const liaison = h('div', {}); const voirLiaison = async () => { const {data: ok, error} = await sb.rpc('pilote_liaison'); if (error) return liaison.replaceChildren(); const url = h('input', {type: 'url', autocomplete: 'off', placeholder: 'https://api.anthropic.com/…/fire'}), jeton = h('input', {type: 'password', autocomplete: 'off', placeholder: 'sk-ant-…'}), dire = h('div', {'aria-live': 'polite'});
    const relier = async (u, j) => { dire.replaceChildren(); const {error: x} = await sb.rpc('pilote_relier', {p_url: u, p_jeton: j}); jeton.value = ''; if (x) return dire.replaceChildren(alerte(erreurLisible(x))); toast(u ? 'Claude est relié' : 'Liaison coupée'); voirLiaison(); };
    liaison.replaceChildren(ok ? h('div', {class: 'pi-liaison'}, etatGe('bien', 'Claude est réveillé tout de suite', 'ok'), boutonGe(null, 'Couper', () => relier('', ''))) : h('details', {class: 'pi-liaison'}, h('summary', {}, 'Réveiller Claude tout de suite'), h('p', {class: 'meta'}, 'Sans cette liaison, vos demandes attendent le prochain passage de Claude.'),
      h('ol', {}, h('li', {}, 'Ouvrez claude.ai/code/routines et touchez « Mon IA MAKCISS ».'), h('li', {}, 'Modifier, puis Déclencheur, puis +, puis API.'), h('li', {}, 'Touchez « Generate token ». Copiez l’adresse et le jeton ici.')),
      h('label', {}, 'Adresse', url), h('label', {}, 'Jeton', jeton), boutonGe('ok', 'Relier', () => relier(url.value, jeton.value), 'bouton-indigo'), dire)); };
  // Ce que l'IA a retenu : le fondateur le voit et l'efface
  const memoire = h('div', {}); const voirMemoire = async () => { const {data} = await sb.from('pilote_memoire').select('id, texte').order('id', {ascending: false}).limit(60); memoire.replaceChildren(h('details', {class: 'pi-liaison'}, h('summary', {}, 'Ce que l’IA retient (' + (data || []).length + ')'), (data || []).length ? data.map(m => h('div', {class: 'pi-souvenir'}, prive(m.texte), boutonGe('croix', 'Oublier', async () => { const {error} = await sb.from('pilote_memoire').delete().eq('id', m.id); if (error) toast(erreurLisible(error)); voirMemoire(); }))) : h('p', {class: 'meta'}, 'Dites « retiens que… » dans la discussion.'))); };
  const souvenir = h('input', {maxlength: 400, placeholder: 'Une chose à retenir toujours', 'aria-label': 'Une chose à retenir'}); cerveaux.append(zoneCerveaux, memoire, h('form', {class: 'pi-ajout', onsubmit: async e => { e.preventDefault(); const t = souvenir.value.trim(); if (t.length < 3) return; const {error} = await sb.from('pilote_memoire').insert({texte: t}); if (error) return toast(erreurLisible(error)); souvenir.value = ''; voirMemoire(); }}, souvenir, h('button', {class: 'bouton bouton-ligne', type: 'submit'}, 'Retenir')));
  // Les modifications du site écrites par l'IA, et le retour en arrière
  const versions = h('div', {}); const voirVersions = async () => { const [{data}, suivi] = await Promise.all([sb.from('pilote_modifs').select('id, titre, changements, statut, cree_le').neq('statut', 'annule').order('id', {ascending: false}).limit(20), fetch('data/modifs.json', {cache: 'no-store'}).then(r => r.ok ? r.json() : []).catch(() => [])]), l = data || []; if (!l.length) return versions.replaceChildren();
    versions.replaceChildren(h('details', {class: 'pi-liaison'}, h('summary', {}, 'Mises à jour du site (' + l.length + ')'), l.map(m => { const s = suivi.find(x => x.id === m.id), dire = s && s.raison ? h('span', {class: 'meta'}, s.raison) : null; return h('div', {class: 'pi-souvenir'}, h('span', {class: 'tc-texte'}, prive(m.titre, 'strong'), dire), s && s.etat === 'publie' ? boutonGe('actualiser', 'Revenir en arrière', async () => { if (!confirm('Annuler cette mise à jour ?')) return;
      const {data: n, error} = await sb.from('pilote_modifs').insert({titre: ('Retour : ' + m.titre).slice(0, 120), changements: m.changements.slice().reverse().map(c => ({fichier: c.fichier, ancien: c.nouveau, nouveau: c.ancien}))}).select('id'); if (error) return toast(erreurLisible(error)); const {error: x} = await sb.from('pilote_modifs').update({statut: 'approuve', approuve_le: new Date().toISOString()}).eq('id', n[0].id); toast(x ? erreurLisible(x) : 'Retour demandé'); voirVersions(); }) : etatGe(s ? 'stop' : 'attend', s ? 'Refusé par les essais' : m.statut === 'approuve' ? 'Essais en cours' : 'À décider')); }))); };
  const voirTravaux = async () => { const {data, error} = await sb.from('pilote_travaux').select('*').order('id', {ascending: false}).limit(50); if (error) return travaux.replaceChildren(alerte(erreurLisible(error))); const l = data || [];
    voirLiaison(); voirVersions(); travaux.replaceChildren(versions, liaison, l.length ? h('div', {class: 'ge-lignes'}, l.map(w => { const E = ETATS_TRAVAUX[w.statut]; return h('details', {class: 'pi-travail'}, h('summary', {}, h('span', {class: 'tc-texte'}, prive(w.titre, 'strong'), h('span', {class: 'meta'}, quandCourt(w.cree_le))), etatGe(E[0], E[1])), prive(w.demande, 'p'), w.reponse ? h('div', {class: 'pi-reponse'}, h('strong', {}, 'Réponse de Claude'), prive(w.reponse, 'p')) : null,
      h('div', {class: 'ge-actes'}, boutonGe('partage', 'Copier la demande', async () => { try { await navigator.clipboard.writeText(w.titre + '\n\n' + w.demande); toast('Demande copiée'); } catch (x) { toast('Copie impossible sur cet appareil'); } }), w.statut === 'nouveau' ? boutonGe('croix', 'Annuler', async () => { const {error: x} = await sb.from('pilote_travaux').update({statut: 'annule', maj_le: new Date().toISOString()}).eq('id', w.id); if (x) toast(erreurLisible(x)); voirTravaux(); }) : null)); }))
      : h('div', {class: 'ge-vide'}, h('span', {class: 'ge-vide-ico'}, iconePro('engrenage')), h('strong', {}, 'Aucun travail envoyé'), h('p', {class: 'meta'}, 'Demandez une recherche ou un changement dans la discussion. Claude le prend, et vous suivez l’avancement ici.'))); };
  const O = [['parler', 'Discussion'], ['travaux', 'Travaux'], ['cerveaux', 'Cerveaux']].map(([k, t]) => h('button', {type: 'button', 'aria-pressed': String(k === onglet), onclick: () => { onglet = k; O.forEach((b, i) => b.setAttribute('aria-pressed', String(['parler', 'travaux', 'cerveaux'][i] === k))); fil.hidden = forme.hidden = etat.hidden = k !== 'parler'; travaux.hidden = k !== 'travaux'; cerveaux.hidden = k !== 'cerveaux'; if (k === 'cerveaux') { voirMemoire(); vueCerveaux(zoneCerveaux); } if (k === 'travaux') voirTravaux(); }}, t));
  z.replaceChildren(h('section', {class: 'tc-bloc pi'}, h('header', {class: 'pi-tete'}, h('div', {class: 'filtres-prive'}, O), boutonGe('plus', 'Nouvelle', () => { neuf(); O[0].click(); charger(); texte.focus(); })), fil, travaux, cerveaux, etat, forme), h('p', {class: 'meta pi-note'}, iconePro('cadenas'), h('span', {}, 'Vous seul voyez cette page. N’écrivez jamais de mot de passe ici.')));
  const finirLien = async () => { const code = sessionStorage.getItem('mk-lien-code') || localStorage.getItem('mk-lien-code'); if (!code) return; sessionStorage.removeItem('mk-lien-code'); localStorage.removeItem('mk-lien-code'); let g = null; try { g = JSON.parse(localStorage.getItem('mk-lien-ia')); } catch (e) {} localStorage.removeItem('mk-lien-ia');
    O[2].click(); if (!g || Date.now() - g.le > 9e5) return toast('Connexion expirée. Recommencez.'); toast('Branchement en cours…'); const d = await appelLien({code, secret: g.secret, ia: g.ia || ''}); toast(d.echec ? d.erreur : (g.ia && CERVEAUX[g.ia] ? CERVEAUX[g.ia][0] + ' est branché' : 'C’est branché') + (d.gratuit === false ? '. Ce modèle demande du crédit chez OpenRouter.' : d.erreur ? ', mais : ' + d.erreur : '')); vueCerveaux(zoneCerveaux); };
  finirLien(); addEventListener('storage', function suite(e) { if (!z.isConnected) return removeEventListener('storage', suite); if (e.key === 'mk-lien-code' && e.newValue) finirLien(); }); charger(); const veille = setInterval(() => { if (!z.isConnected) return clearInterval(veille); if (!envoi && !document.hidden && z.offsetParent && onglet === 'parler') charger(true); }, 15000);
}

let priveMonte = null, pageOuverte = null;
// Après une décision, les listes sont relues et on reste sur la même page
const relirePrive = () => { priveMonte = null; vuePrive(pageOuverte); };
async function vuePrive(cible) {
  if (moi.role !== 'fondateur') return vueCatalogue();
  // Changer de page ne recharge pas tout l'espace (sauf après 5 minutes, pour des chiffres frais)
  if (priveMonte && priveMonte.zone.isConnected && Date.now() - priveMonte.le < 3e5) return priveMonte.aller(cible);
  const identites = h('div', {class: 'pile'}), publicites = h('div', {class: 'pile'}), signaux = h('div', {class: 'pile'}), produits = h('div', {class: 'pile'}), academie = h('div', {class: 'pile'}), radar = h('div', {class: 'pile'}), agentsBloc = h('div', {class: 'pile'}), actus = h('div', {class: 'pile'}), alertes = h('div', {class: 'pile'}), brouillons = h('div', {class: 'pile'}), journal = h('div', {class: 'pile'}), rechercheBloc = h('div', {class: 'pile'}), partenaires = h('div', {class: 'pile'}), argentBloc = h('div', {class: 'pile'}), videosBloc = h('div', {class: 'pile'}), ambassadeurs = h('div', {class: 'pile'}), createursBloc = h('div', {class: 'pile'});
  // Chaque partie est une ligne repliée (icône + titre) : on l'ouvre d'un toucher, rien ne se mélange.
  const ICO_SECTION = {'Bouclier contre les attaques': 'bouclier', 'Mes portes': 'cadenas', 'Surveillance des membres': 'bouclier', 'École des agents': 'livre', 'Porte des revenus': 'billet', 'Comptes à effacer': 'personne', 'Comité : les agents décident': 'robot', 'Ma vitrine TikTok sur le site': 'boutique', 'Tableau du marché': 'trophee', 'Radars, Académie, Exécution': 'boussole', 'La chaîne des agents': 'actualiser', 'Missions des agents aujourd’hui': 'liste', 'Mes 1000 agents': 'robot', 'Résultats des agents': 'trophee', 'Mission 1020 ventes': 'trophee', 'L’équipe au travail': 'robot', 'Envois et budget de l’IA': 'courrier', 'Mes finances': 'billet', 'Carte, Apple Pay et Google Pay': 'carte', 'D’où vient l’argent (pour la banque)': 'bouclier', 'Caisse : tout ce qui passe': 'recu', 'Mon entreprise': 'usine', 'Vers le premier revenu': 'boussole', 'Mes plateformes': 'globe', 'À refaire chaque jour': 'actualiser', 'Vue d’ensemble du marché': 'liste', 'Mes réseaux : Facebook et Instagram': 'pouce', 'Ventes et publicités': 'porte-voix', 'Produits CJ (vente sans stock)': 'colis', 'Ma tournée des commerces': 'repere', 'Radars VIP': 'boussole', 'Ce que les gens cherchent': 'loupe', 'Aides demandées': 'main', 'Matériel confié : trouver l’acheteur': 'loupe', 'Prospection : commerces et livraison': 'courrier', 'Boutiques partenaires (vente sans stock)': 'boutique', 'Mes appels': 'appel', 'Affaires du Négociateur': 'bulle', 'Recherches des acheteurs': 'loupe', 'Radar privé': 'boussole',
    'Centre de contrôle': 'personne', 'Sauvegarde de mon compte': 'disquette', 'Alertes des agents': 'alerte', 'Agents': 'robot', 'Journal des actions sensibles': 'liste', 'IA générative': 'etincelle', 'Atelier de construction': 'engrenage',
    'Créateurs : produits et vidéos': 'film', 'TikTok automatique': 'musique', 'Règles et monétisation': 'bouclier', 'Vidéos et affiches de l’IA': 'film', 'Textes prêts à poster': 'stylo', 'Académie': 'livre', 'Partenariats': 'accord', 'Ambassadeurs (qui fait venir du monde)': 'porte-voix', 'Actualités': 'globe',
    'Centre des revenus (sans stock)': 'billet', 'Argent': 'carte', 'Identités à contrôler': 'bouclier', 'Confiance des comptes': 'bouclier', 'Entreprises à vérifier': 'usine', 'Assistance : questions des membres': 'bouee', 'Signalements': 'alerte', 'Produits à valider': 'colis', 'Publicités à valider': 'porte-voix', 'Vidéos MAKCISS TV à valider': 'ecran'};
  // Une rubrique se charge seulement quand on l'ouvre : l'espace s'affiche tout de suite, même avec 62 rubriques.
  const section = (titre, ic0, bloc) => {
    const corps = h('div', {class: 'sect-corps'}); let pret = typeof bloc !== 'function';
    if (pret && bloc) { if (bloc.id === idSection(titre)) bloc.removeAttribute('id'); corps.append(bloc); }
    const d = h('details', {class: 'sect-prive sect-repliable', id: idSection(titre), 'data-titre': titre, 'data-onglet': pageDeRubrique(titre)},
      h('summary', {onclick: e => { e.preventDefault(); allerSection(titre); }}, h('span', {class: 'sect-ico'}, icone(ICO_SECTION[titre] || ic0)), h('h2', {class: 'titre-section-prive'}, nomCourt(titre)), h('span', {class: 'chevron', 'aria-hidden': 'true'}, '›')), corps);
    d.preparer = () => { if (pret) return; pret = true; const z = bloc(); if (z.id === idSection(titre)) z.removeAttribute('id'); corps.replaceChildren(z); };
    d.addEventListener('toggle', () => { if (d.open) d.preparer(); });
    return [d];
  };
  const retour = h('a', {class: 'retour-prive'}), titrePage = h('h1', {}), phrasePage = h('p', {class: 'intro-onglet'}), pagesPrive = h('div', {class: 'pages-prive'}), hauts = {};
  // Le haut de chaque page est préparé à sa première ouverture
  const prepares = new Set();
  // Une page, ou une seule rubrique de cette page : jamais les deux mélangées
  const montrerPage = (cle, titre) => {
    const p = toutesPagesPrive().find(x => x.cle === cle) || toutesPagesPrive()[0], racineMenu = toutesPagesPrive().find(x => x.menu === p.menu);
    const avant = titre && p.menu === 'Accueil' ? p : racineMenu, zone = pagesPrive.querySelector('[data-page="' + p.cle + '"]');
    titrePage.textContent = titre ? nomCourt(titre) : p.nom; phrasePage.textContent = titre ? '' : p.phrase; phrasePage.hidden = !phrasePage.textContent;
    retour.hidden = !titre && p.cle === racineMenu.cle; retour.href = '#prive/' + avant.cle; retour.replaceChildren(h('span', {'aria-hidden': 'true'}, '‹'), avant.cle === 'aujourdhui' ? 'Accueil' : avant.nom);
    [...pagesPrive.children].forEach(x => { x.hidden = x !== zone; });
    zone.classList.toggle('seul', !!titre); pagesPrive.closest('.contenu')?.classList.toggle('large-controle', ['controle', 'aujourdhui', 'mon-ia', 'mes-clients', 'membres', 'les-agents', 'protection'].includes(p.cle) && !titre);
    zone.querySelectorAll('details.sect-prive').forEach(d => { const vue = d.dataset.titre === titre; d.classList.toggle('vue', vue); d.open = vue; });
    marquerNavPrive(p.cle); pageOuverte = titre ? ancreRubrique(titre).slice(7) : p.cle;
    if (!titre && (!prepares.has(p.cle) || sousAdresse())) { prepares.add(p.cle); if (hauts[p.cle]) hauts[p.cle](zone.querySelector('.haut-page')); }
    const haut = () => window.scrollTo({top: 0, behavior: 'instant'}); haut(); requestAnimationFrame(haut);
  };
  const ouvrirRubrique = titre => { montrerPage(pageDeRubrique(titre), titre); const el = document.getElementById(idSection(titre)); if (el) el.preparer(); };
  const allerCible = c => { const r = rubriqueDe(c); if (r) ouvrirRubrique(r); else montrerPage(c); };
  // Chaque rubrique a son adresse : le bouton Retour du téléphone revient à la page d'avant
  const allerSection = titre => { const a = ancreRubrique(titre); if (location.hash === a) ouvrirRubrique(titre); else location.hash = a; };
  let connexions = null; const lireConnexions = () => connexions || (connexions = etatConnexions());
  const ETAT_CX = {ok: ['Reliée', 'ok'], attente: ['À relier', 'attente'], vide: ['Aucun produit', ''], inconnu: ['Pas lu', '']}, etatCx = e => h('span', {class: 'etat-cx ' + ETAT_CX[e][1]}, ETAT_CX[e][0]);
  const attente = z => z.replaceChildren(h('p', {class: 'meta'}, 'Chargement…'));
  // Aujourd'hui : une seule chose en premier, le reste dessous
  const prochaine = h('div', {class: 'pile'}), autresGestes = h('div', {class: 'liste-prive', hidden: true});
  hauts.aujourdhui = async () => { const {liste} = await lireConnexions(), l = liste.filter(x => x.faire); if (!l.length) return;
    const [a, ...suite] = l; prochaine.replaceChildren(h('section', {class: 'une-prive'}, h('div', {}, h('h2', {}, a.faire), h('p', {}, a.texte)), h('button', {type: 'button', class: 'bouton', onclick: () => allerSection(a.rub)}, a.bouton))); autresGestes.hidden = !suite.length; autresGestes.replaceChildren(...suite.map(x => lignePrive(x.ico, x.faire, x.texte, undefined, {onclick: () => allerSection(x.rub)}))); };
  hauts.controle = z => tableauControle(z, allerSection);
  const sousAdresse = () => location.hash.split('/')[2];
  hauts['mon-ia'] = z => blocPilote(z);
  hauts['mes-clients'] = z => blocClients(z, sousAdresse()); hauts.membres = z => blocMembres(z, sousAdresse()); hauts['les-agents'] = z => blocAgentsEtat(z, allerSection); hauts.protection = z => blocProtection(z, allerSection);
  hauts.connexions = async z => { attente(z); const {liste, rejoindre} = await lireConnexions();
    z.replaceChildren(...[h('div', {class: 'liste-prive'}, liste.map(x => lignePrive(x.ico, x.nom, x.texte, x.etat === 'attente' ? h('button', {type: 'button', class: 'bouton bouton-petit bouton-ligne', onclick: () => allerSection(x.rub)}, x.bouton || 'Ouvrir') : etatCx(x.etat)))),
      rejoindre.length ? h('details', {class: 'carte'}, h('summary', {}, 'Autres programmes à rejoindre (' + rejoindre.length + ')'), h('p', {class: 'aide'}, 'Vous devez vous inscrire sur le site officiel pour être payé.'), h('div', {class: 'liste-prive'}, rejoindre.map(p => lignePrive('lien', p.nom, p.quoi, undefined, {href: p.inscrire, target: '_blank', rel: 'noopener'})))) : null].filter(Boolean)); };
  hauts['mes-produits'] = async z => { attente(z); const {produits: l, vitrine} = await lireConnexions(); if (!l) return z.replaceChildren(alerte('Les produits ne se chargent pas. Rouvrez la page.'));
    const de = new Map((vitrine || []).map(v => [v.id, v])), tous = l.map(p => ({...p, ...(v => v ? {commission: v.commission, stock: v.stock, clics: v.clics, direct: v.direct, tiktok: true} : {})(de.get(p.id))})).sort((a, b) => (b.clics || 0) - (a.clics || 0));
    const FILTRES = [['Tous', () => true], ['Cliqués', p => p.clics > 0], ['Lien à donner', p => p.tiktok && !p.direct], ['Autres boutiques', p => !p.tiktok]]; let choix = 0, entier = false;
    const dessiner = () => { const g = tous.filter(FILTRES[choix][1]), vus = entier ? g : g.slice(0, 12);
      z.replaceChildren(...[h('div', {class: 'filtres-prive'}, FILTRES.map((f, i) => h('button', {type: 'button', 'aria-pressed': String(i === choix), onclick: () => { choix = i; entier = false; dessiner(); }}, f[0] + ' (' + tous.filter(f[1]).length + ')'))),
        g.length ? h('div', {class: 'liste-prive'}, vus.map(p => h('div', {class: 'ligne-prive'}, p.image ? h('img', {src: p.image, alt: '', loading: 'lazy'}) : h('span', {class: 'sect-ico'}, iconePro('sac')), h('span', {class: 'ligne-prive-texte'}, h('strong', {}, p.titre), h('span', {class: 'meta'}, [p.tiktok ? 'TikTok' : p.partenaire_nom, p.clics ? p.clics + ' clic' + (p.clics > 1 ? 's' : '') + ' en 30 jours' : null, p.stock != null ? Number(p.stock).toLocaleString(LOC) + ' en stock' : null].filter(Boolean).join(' · '))),
          p.prix ? h('span', {class: 'prix-prive'}, h('strong', {}, argent(p.prix, p.devise || 'EUR')), h('span', {class: 'meta'}, p.commission != null ? 'estimé ' + argent(p.commission, 'EUR') : '')) : null))) : h('p', {class: 'meta'}, 'Aucun produit ici.'),
        g.length > vus.length ? h('button', {type: 'button', class: 'bouton bouton-ligne', onclick: () => { entier = true; dessiner(); }}, 'Voir les ' + g.length + ' produits') : null].filter(Boolean)); };
    dessiner(); };
  // « À faire maintenant » : ce qui attend une décision, avec un bouton qui y mène directement.
  const aFaire = h('div', {class: 'carte pile a-faire', hidden: true});
  Promise.all([
    sb.from('prospects_partenaires').select('id', {count: 'exact', head: true}).eq('statut', 'brouillon').eq('canal', 'email'),
    sb.from('prospects_partenaires').select('id', {count: 'exact', head: true}).eq('statut', 'brouillon').neq('canal', 'email'),
    sb.from('prospects_partenaires').select('id', {count: 'exact', head: true}).eq('statut', 'repondu').eq('reponse_avis', 'oui'),
    sb.rpc('affaires_fondateur', {p_filtre: 'a_valider'}),
    sb.rpc('tableau_fondateur').then(({data: t}) => t ? (t.a_verifier || 0) + (t.produits_attente || 0) + (t.videos_attente || 0) + (t.signalements || 0) : 0).catch(() => 0),
    sb.rpc('assistance_fils').then(({data}) => (data || []).filter(f => f.a_traiter).length).catch(() => 0)
  ]).then(([pe, pm, pr, af, nVi, nAs]) => {
    const nPe = pe.count || 0, nPm = pm.count || 0, nPr = pr.count || 0, nAf = (af.data || []).filter(a => (a.analyse_ia || {}).decision !== 'bloquee').length;
    const lignes = [
      [nPe, 'courrier', 'message(s) à des entreprises, prêts à valider', 'Prospection : commerces et livraison'],
      [nPm, 'appel', 'entreprise(s) à contacter à la main (site, appel, WhatsApp)', 'Prospection : commerces et livraison'],
      [nPr, 'main', 'entreprise(s) intéressée(s) : prochaine étape à faire', 'Prospection : commerces et livraison'],
      [nAf, 'bulle', 'message(s) du Négociateur à valider', 'Affaires du Négociateur'],
      [nAs, 'bouee', 'membre(s) attendent votre réponse à l’Assistance', 'Assistance : questions des membres']].filter(l => l[0] > 0);
    badgePrive('vendeurs', nPe + nPr); badgePrive('acheteurs', nAf); badgePrive('questions', nAs);
    if (!lignes.length) { aFaire.hidden = false; return aFaire.replaceChildren(h('p', {class: 'rien-a-faire'}, iconePro('ok'), 'Aucune demande de membre en attente.')); }
    aFaire.hidden = false;
    aFaire.replaceChildren(h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('cloche'), 'À valider')),
      ...lignes.map(([n, ico, txt, titre]) => h('button', {type: 'button', class: 'ligne-a-faire', onclick: () => { if (titre[0] === '#') location.hash = titre; else allerSection(titre); }}, h('span', {class: 'ico-a-faire', 'aria-hidden': 'true'}, iconePro(ico)), h('strong', {}, String(n)), h('span', {}, txt), h('span', {class: 'fleche-a-faire', 'aria-hidden': 'true'}, '›'))));
  });
  // Missions du jour : chaque agent a un objectif chiffré ; le Chef des missions relance ceux qui sont en retard
  const missionsJour = h('div', {class: 'carte pile missions-jour', hidden: true});
  sb.rpc('missions_du_jour').then(({data}) => {
    const l = data || []; if (!l.length) return;
    const ICO = {analyser: 'loupe', inviter: 'courrier', envoyer: 'partage', relier: 'accord', prospecter: 'boutique', relancer: 'actualiser', apprendre: 'livre', vendre: 'billet', visiteurs: 'oeil', trouver: 'colis', juger: 'bouclier', publier: 'boutique', diffuser: 'porte-voix', stock: 'liste', pages: 'globe'};
    missionsJour.hidden = false;
    const actives = l.filter(m => m.objectif > 0), atteintes = actives.filter(m => m.fait >= m.objectif).length;
    const fmt = n => Number(n).toLocaleString(LOC);
    missionsJour.replaceChildren(
      h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('robot'), 'Missions des agents aujourd’hui'),
        h('span', {class: 'pastille-resume' + (atteintes === actives.length ? ' ok' : '')}, atteintes + ' sur ' + actives.length + ' atteintes')),
      h('div', {class: 'missions-grille'}, ...l.map(m => {
        const etat = m.objectif <= 0 ? 'repos' : m.fait >= m.objectif ? 'atteinte' : 'cours';
        const pct = m.objectif > 0 ? Math.min(100, Math.round(m.fait / m.objectif * 100)) : 0;
        return h('div', {class: 'mission2 m-' + etat},
          h('span', {class: 'mission-ico'}, icone(ICO[m.code] || 'robot')),
          h('div', {class: 'mission2-corps'},
            h('strong', {}, m.titre),
            h('span', {class: 'meta'}, m.agent + (m.relances ? ' · relancé ' + m.relances + ' fois' : '')),
            etat === 'cours' ? h('div', {class: 'mission-barre'}, h('span', {style: 'width:' + pct + '%'})) : null),
          h('div', {class: 'mission2-etat'},
            etat === 'repos' ? h('span', {class: 'puce-etat'}, 'Rien à faire')
              : etat === 'atteinte' ? h('span', {class: 'puce-etat ok'}, iconePro('ok'), 'Atteinte')
              : h('span', {class: 'puce-etat cours'}, pct + ' %'),
            m.objectif > 0 ? h('small', {}, fmt(m.fait) + ' / ' + fmt(m.objectif)) : null));
      })),
      h('p', {class: 'meta note-bas'}, 'Vérifié toutes les heures. Les agents ne touchent jamais à l’argent et ne signent rien : prix, accords et commissions restent votre décision.'));
  });
  const vueEnsemble = h('div');
  sb.rpc('tableau_fondateur').then(({data: t}) => {
    if (!t) return;
    const aValider = (t.a_verifier || 0) + (t.produits_attente || 0) + (t.videos_attente || 0) + (t.signalements || 0);
    badgePrive('decider', aValider);
    const c = (chiffre, libelle, lien, alerteSi) => h(lien ? 'a' : 'div', {class: 'stat' + (alerteSi ? ' stat-alerte' : ''), href: lien || null}, h('strong', {}, String(chiffre ?? 0)), h('span', {}, libelle));
    vueEnsemble.replaceChildren(h('div', {class: 'carte tableau-bord tableau-fondateur'},
      h('div', {class: 'bloc-tete'}, h('h2', {}, iconePro('liste'), 'Vue d’ensemble du marché')),
      h('div', {class: 'stats'},
        c(t.membres, 'membres (+' + t.membres_7j + ' en 7 j)'), c(t.vendeurs, 'vendeurs'), c(t.clients, 'clients'), c(t.livreurs, 'livreurs'),
        c(t.a_verifier, 'identités à vérifier', null, t.a_verifier > 0), c(t.produits_attente, 'produits à valider', null, t.produits_attente > 0),
        c(t.produits_publies, 'produits en ligne'), c(t.commandes_7j, 'commandes (7 j)'), c(t.livrees_30j, 'livrées (30 j)'),
        c(t.vues_7j, 'visites produits (7 j)'), c(t.videos_attente, 'vidéos à valider', null, t.videos_attente > 0), c(t.signalements, 'signalements ouverts', null, t.signalements > 0),
        c(t.opportunites, 'opportunités radar'), c(t.invites, 'membres invités'), c(t.agents_ok + '/' + t.agents_total, 'agents à l’heure', null, t.agents_ok < t.agents_total)),
      h('p', {class: 'meta'}, 'Ventes livrées (30 j) : ' + (t.volume_30j || 'aucune') + ' · Commissions à recevoir : ' + (t.commissions_dues || 'aucune') + ' · Encaissé ce mois : ' + (t.encaisse_mois || '0'))));
  });
  const bout = k => h('span', {class: 'bout-prive'}, h('b', {class: 'onglet-nb', hidden: true}), h('span', {class: 'chevron', 'aria-hidden': 'true'}, '›'));
  const pilotage = h('div', {class: 'tc-tuiles ge-trois'}), groupeAccueil = (nom, l) => h('section', {class: 'groupe-reglages'}, h('h2', {class: 'titre-liste-prive'}, nom), h('div', {class: 'liste-prive'}, l));
  const fixes = {aujourdhui: () => { blocPilotage(pilotage); return [h('a', {class: 'tc-entree', href: '#prive/mon-ia'}, iconePro('etincelle'), h('span', {}, h('strong', {}, 'Mon IA'), h('span', {}, 'Posez une question ou donnez un ordre')), h('span', {class: 'chevron', 'aria-hidden': 'true'}, '›')), pilotage, prochaine, h('div', {class: 'ge-deux'},
      groupeAccueil('À faire', [lignePrive('ok', 'Vos décisions', 'Identités, produits et vidéos à valider', bout(), {href: '#prive/decider', 'data-k': 'decider'}), lignePrive('bouee', 'Questions des membres', 'Ils attendent votre réponse', bout(), {href: ancreRubrique('Assistance : questions des membres'), 'data-k': 'questions'}), lignePrive('appel', 'Mes appels', 'La prochaine entreprise à appeler, et quoi dire', null, {href: ancreRubrique('Mes appels')}), lignePrive('accord', 'Négociations', 'Messages à valider avant envoi', bout(), {href: ancreRubrique('Affaires du Négociateur'), 'data-k': 'acheteurs'}), lignePrive('courrier', 'Entreprises à contacter', 'Prêtes, il manque votre oui', bout(), {href: ancreRubrique('Prospection : commerces et livraison'), 'data-k': 'vendeurs'})]),
      groupeAccueil('Diriger', [lignePrive('personne', 'Mes clients', 'Numéros, notes, et ce que chacun doit', undefined, {href: '#prive/mes-clients'}), lignePrive('bouclier', 'Membres', 'Voir, limiter ou désactiver un compte', undefined, {href: '#prive/membres'}), lignePrive('robot', 'État des agents', 'Qui travaille, qui a un problème', undefined, {href: '#prive/les-agents'}), lignePrive('ecran', 'Tableau de contrôle', 'Toute l’entreprise sur un seul écran', undefined, {href: '#prive/controle'}), lignePrive('boussole', 'Suivi du marché', 'Visites, ventes et progrès', undefined, {href: '#prive/suivi'})]))]; },
    decider: () => [autresGestes, aFaire, blocDossiers(t => allerSection(t)), blocPush(), h('h2', {class: 'titre-liste-prive'}, 'Demandes des membres')]};
  // La page d'un menu : des groupes de lignes, une ligne par rubrique
  const groupes = menu => toutesPagesPrive().filter(p => p.menu === menu).slice(1).map(p => h('section', {class: 'groupe-reglages'}, h('h2', {class: 'titre-liste-prive'}, p.nom), h('div', {class: 'liste-prive'},
    LIGNE_PAGE[p.cle] ? lignePrive(LIGNE_PAGE[p.cle][1], LIGNE_PAGE[p.cle][0], null, undefined, {href: '#prive/' + p.cle}) : null,
    p.rubriques.map(t => lignePrive(ICO_SECTION[t] || 'liste', nomCourt(t), null, COMPTEUR_LIGNE[t] ? bout() : undefined, {href: ancreRubrique(t), ...(COMPTEUR_LIGNE[t] ? {'data-k': COMPTEUR_LIGNE[t]} : {})})),
    (ECRANS_PRIVE[p.cle] || []).map(([nom, e, ico]) => lignePrive(ico, nom, null, undefined, {href: ecranPrive(e)})))));
  const sections = [
    ...section('Vue d’ensemble du marché', 'journal', vueEnsemble),
    ...section('Mes 1000 agents', 'agents', () => blocAgents(t => allerSection(t))),
    ...section('Tableau du marché', 'agents', () => blocMarche(t => allerSection(t))),
    ...section('Gardien : sécurité des commandes', 'agents', () => blocGardien()),
    ...section('Radars, Académie, Exécution', 'agents', () => blocOccasions()),
    ...section('La chaîne des agents', 'agents', () => blocChaine(t => allerSection(t))),
    ...section('Missions des agents aujourd’hui', 'agents', missionsJour),
    ...section('Résultats des agents', 'agents', () => blocPerformances()),
    ...section('Mission 1020 ventes', 'agents', () => blocMission(t => allerSection(t))),
    ...section('L’équipe au travail', 'agents', () => blocEquipe()),
    ...section('Envois et budget de l’IA', 'agents', () => h('div', {class: 'pile'}, blocEnvoiEmails(), blocBudgetIA())),
    ...section('Mes finances', 'argent', () => blocFinances()),
    ...section('Carte, Apple Pay et Google Pay', 'argent', () => blocCarte()),
    ...section('D’où vient l’argent (pour la banque)', 'argent', () => blocOrigine()),
    ...section('Caisse : tout ce qui passe', 'argent', () => blocCaisse()),
    ...section('Mon entreprise', 'argent', () => blocEntreprise(t => allerSection(t))),
    ...section('Porte des revenus', 'argent', () => blocPorteRevenus()),
    ...section('Vers le premier revenu', 'argent', () => blocChemin(t => allerSection(t))),
    ...section('Mes plateformes', 'argent', () => blocPlateformes(() => allerSection('Centre des revenus (sans stock)'))),
    ...section('À refaire chaque jour', 'chercher', () => blocPlan(t => allerSection(t))),
    ...section('Centre de contrôle', 'agents', () => centreControle()),
    ...section('Matériel confié : trouver l’acheteur', 'chercher', () => blocMateriel()),
    ...section('Ma tournée des commerces', 'chercher', () => blocTournee()),
    ...section('Radars VIP', 'chercher', () => blocRadars()),
    ...section('Ce que les gens cherchent', 'chercher', () => blocBesoins()),
    ...section('Aides demandées', 'chercher', () => blocAides()),
    ...section('Prospection : commerces et livraison', 'chercher', () => blocProspection()),
    ...section('Boutiques partenaires (vente sans stock)', 'argent', () => blocBoutiquesPartenaires()),
    ...section('Mes appels', 'chercher', () => blocAppels()),
    ...section('Affaires du Négociateur', 'chercher', () => blocAffairesFondateur()),
    ...section('Sauvegarde de mon compte', 'journal', h('div', {class: 'carte pile'}, h('p', {class: 'meta'}, 'Téléchargez toutes vos données (membres, produits, commandes, affaires, factures, fournisseurs, Académie, journal) dans un fichier à garder en lieu sûr.'),
      h('button', {class: 'bouton bouton-indigo', onclick: telechargerSauvegarde}, 'Télécharger ma sauvegarde'))),
    ...section('Mes portes', 'alerte', () => blocPortes()),
    ...section('Bouclier contre les attaques', 'alerte', () => blocBouclier()),
    ...section('Surveillance des membres', 'alerte', () => blocSurveillance()),
    ...section('École des agents', 'agents', () => blocEcole()),
    ...section('Alertes des agents', 'alerte', alertes),
    ...section('Mes réseaux : Facebook et Instagram', 'argent', () => blocReseaux()),
    ...section('Ventes et publicités', 'argent', () => blocVentes()),
    ...section('Ma vitrine TikTok sur le site', 'argent', () => blocVitrineTikTok()),
    ...section('Produits CJ (vente sans stock)', 'argent', () => blocCJ()),
    ...section('Centre des revenus (sans stock)', 'argent', () => blocRevenus()),
    ...section('Argent', 'argent', argentBloc),
    ...section('TikTok automatique', 'tv', () => blocTikTokAuto()),
    ...section('Règles et monétisation', 'tv', () => blocRegles()),
    ...section('Vidéos et affiches de l’IA', 'tv', () => blocVideosIA()),
    ...section('Vidéos MAKCISS TV à valider', 'tv', videosBloc),
    ...section('Comité : les agents décident', 'agents', () => blocComite()),
    ...section('Identités à contrôler', 'verification', identites),
    ...section('Comptes à effacer', 'verification', () => blocEffacements()),
    ...section('Confiance des comptes', 'verification', () => blocConfiance()),
    ...section('Entreprises à vérifier', 'verification', () => blocEntreprisesFondateur()),
    ...section('Assistance : questions des membres', 'aide', () => blocAssistanceFondateur()),
    ...section('Signalements', 'alerte', signaux),
    ...section('Produits à valider', 'vendre', produits),
    ...section('Publicités à valider', 'pub', publicites),
    ...section('Textes prêts à poster', 'pub', brouillons),
    ...section('Académie', 'academie', academie),
    ...section('Créateurs : produits et vidéos', 'pub', createursBloc),
    ...section('Partenariats', 'pub', partenaires),
    ...section('Ambassadeurs (qui fait venir du monde)', 'profil', ambassadeurs),
    ...section('Recherches des acheteurs', 'chercher', rechercheBloc),
    ...section('Radar privé', 'catalogue', radar),
    ...section('Actualités', 'journal', actus),
    ...section('Agents', 'agents', agentsBloc),
    ...section('Journal des actions sensibles', 'journal', journal),
    ...section('IA générative', 'agents', (() => {
      const z = h('div', {class: 'carte pile'}, h('p', {class: 'meta'}, 'Vérification…'));
      iaStatut().then(st => z.replaceChildren(
        h('p', {}, (st.texte ? '🟢' : '⚪') + ' Textes et messages (IA gratuite) : ' + (st.texte ? 'branché' : 'pas encore branché')),
        h('p', {}, (st.image ? '🟢' : '⚪') + ' Images (IA gratuite) : ' + (st.image ? 'branché' : 'pas encore branché')),
        st.texte && st.image ? h('p', {class: 'meta'}, 'Gratuit : moteur IA MAKCISS dans votre compte Cloudflare (sans clé). Des limites par jour gardent l’usage dans la partie gratuite (par vendeur : 5 textes et 3 images).') : h('p', {class: 'meta'}, 'Pour brancher (gratuit, sans carte) : créez un compte sur dash.cloudflare.com, puis une clé « Workers AI ». Dans Supabase > Edge Functions > Secrets, ajoutez CLOUDFLARE_ACCOUNT_ID et CLOUDFLARE_API_TOKEN. Ne donnez jamais une clé dans une conversation.')));
      return z;
    })()),
    ...section('Atelier de construction', 'agents', () => atelier())];
  pagesPrive.replaceChildren(...toutesPagesPrive().map(p => { const l = p.rubriques.map(t => sections.find(x => x.dataset.titre === t)).filter(Boolean);
    if (/^menu-/.test(p.cle)) return h('div', {class: 'page-prive', 'data-page': p.cle, hidden: true}, groupes(p.menu));
    return h('div', {class: 'page-prive' + (LIGNE_PAGE[p.cle] ? ' sans-liste' : ''), 'data-page': p.cle, hidden: true}, h('div', {class: 'fixe-page'}, fixes[p.cle] ? fixes[p.cle]() : null), h('div', {class: 'haut-page'}),
      h('div', {class: 'liste-prive liste-page'}, l, (ECRANS_PRIVE[p.cle] || []).map(([nom, e, ico]) => lignePrive(ico, nom, null, undefined, {href: ecranPrive(e)})))); }));
  coque('prive', [h('div', {class: 'tete-prive'}, retour, titrePage, phrasePage), pagesPrive]);
  priveMonte = {zone: pagesPrive, le: Date.now(), aller: allerCible};
  allerCible(cible);

  blocArgentFondateur(argentBloc); blocVideosFondateur(videosBloc); blocCreateursFondateur(createursBloc);
  sb.rpc('meilleurs_ambassadeurs').then(({data, error}) => ambassadeurs.replaceChildren(error ? alerte(error.message) : !data || !data.length
    ? h('p', {class: 'meta'}, 'Personne n’a encore fait venir de membre avec son lien. Chaque membre trouve son lien dans Profil > Inviter.')
    : h('div', {class: 'carte defile'}, h('table', {class: 'tableau'}, h('thead', {}, h('tr', {}, ['Membre', 'Rôle', 'Invités', 'Vérifiés'].map(t => h('th', {}, t)))),
        h('tbody', {}, data.map(a => h('tr', {}, h('td', {}, a.nom || '—'), h('td', {}, libelleRole(a)), h('td', {}, a.invites), h('td', {}, a.verifies))))))));
  // Identités
  const [{data: vs, error: ev}, {data: sans}] = await Promise.all([
    sb.from('verifications').select('*, profil:profils!verifications_profil_id_fkey(nom, role, telephone, pays, ville, entreprise)').eq('statut', 'en_attente').order('cree_le'),
    sb.from('profils').select('id', {count: 'exact', head: false}).eq('statut', 'a_verifier')]);
  if (ev) identites.replaceChildren(alerte(ev.message));
  else {
    const chemins = (vs || []).flatMap(v => [v.recto, v.verso, v.selfie].filter(Boolean));
    const urls = {};
    if (chemins.length) {
      const {data: signes} = await sb.storage.from('identites').createSignedUrls(chemins, 900);
      (signes || []).forEach(s => { if (s.signedUrl) urls[s.path] = s.signedUrl; });
    }
    const {data: nes} = vs && vs.length ? await sb.rpc('naissances_a_controler') : {data: {}};
    const attente = (sans || []).length - (vs || []).length;
    identites.replaceChildren(...(vs && vs.length ? vs.map(v => {
      const zone = h('div');
      async function decider(valider) {
        let motif = null;
        if (!valider) { motif = prompt('Motif du refus (le membre le verra) :', 'Photo floue ou pièce illisible'); if (!motif) return; }
        const {error} = await sb.rpc('decider_verification', {p_id: v.id, p_valider: valider, p_motif: motif});
        if (error) return zone.replaceChildren(alerte(error.message));
        relirePrive();
      }
      return h('article', {class: 'carte'},
        h('div', {class: 'ligne'}, h('h3', {}, v.profil.nom || 'Sans nom'), h('span', {class: 'etat etat-construction'}, libelleRole(v.profil))),
        h('p', {class: 'meta'}, NOM_DOC[v.type_document] + ' · ' + v.pays + ' · nom sur la pièce : ' + v.nom_document + (nes && nes[v.profil_id] ? ' · né(e) le ' + new Date(nes[v.profil_id]).toLocaleDateString(LOC) : '')),
        h('p', {class: 'meta'}, [v.profil.telephone, v.profil.ville, v.profil.pays, v.profil.entreprise].filter(Boolean).join(' · ') + ' · envoyé le ' + date(v.cree_le)),
        h('div', {class: 'photos-controle'}, [['recto', 'Devant'], ['verso', 'Dos'], ['selfie', 'Selfie']].filter(([k]) => v[k]).map(([k, l]) =>
          h('a', {href: urls[v[k]] || '#', target: '_blank', rel: 'noopener'}, h('img', {src: urls[v[k]] || '', alt: l}), h('span', {}, l)))),
        h('p', {class: 'aide'}, 'Contrôlez : même visage sur la pièce et le selfie, nom et date de naissance identiques, pièce non expirée, aucune retouche visible.'),
        zone,
        h('div', {class: 'actions'},
          h('button', {class: 'bouton bouton-petit bouton-indigo', onclick: () => decider(true)}, 'Valider l’identité'),
          h('button', {class: 'bouton bouton-petit bouton-danger', onclick: () => decider(false)}, 'Refuser')));
    }) : [vide('Aucune pièce à contrôler', attente > 0 ? attente + ' compte(s) inscrit(s) n’ont pas encore envoyé leur pièce.' : 'Les pièces envoyées par les nouveaux membres apparaîtront ici.')]));
  }

  // Produits
  const {data: ps} = await sb.from('produits').select('*').eq('statut', 'en_verification').order('cree_le');
  produits.replaceChildren(...(ps && ps.length ? ps.map(p => h('article', {class: 'carte'},
    h('div', {class: 'ligne'}, h('h3', {}, p.titre), h('span', {class: 'meta'}, p.vendeur_affiche || '')),
    p.photos.length ? h('div', {class: 'galerie', style: 'margin:.6rem 0'}, p.photos.map(c => h('img', {src: photoPublique(c), alt: ''}))) : null,
    h('p', {class: 'meta'}, argent(p.prix, p.devise) + ' / ' + p.unite + ' · ' + p.categorie), h('p', {style: 'white-space:pre-line'}, p.description),
    h('div', {class: 'actions'},
      h('button', {class: 'bouton bouton-petit bouton-indigo', onclick: async () => { await sb.from('produits').update({statut: 'publie'}).eq('id', p.id); relirePrive(); }}, 'Publier'),
      h('button', {class: 'bouton bouton-petit bouton-danger', onclick: async () => { await sb.from('produits').update({statut: 'retire'}).eq('id', p.id); relirePrive(); }}, 'Refuser')))) : [vide('Rien à valider', 'Les produits envoyés par les vendeurs apparaîtront ici.')]));

  // Signalements
  const {data: ss, error: es} = await sb.from('signalements').select('*, auteur:profils!signalements_auteur_id_fkey(nom), cible:profils!signalements_cible_profil_fkey(id, nom, entreprise, statut), produit:produits(titre)').eq('statut', 'ouvert').order('cree_le');
  signaux.replaceChildren(...(es ? [alerte(es.message)] : ss.length ? ss.map(x => h('article', {class: 'carte'},
    h('div', {class: 'ligne'}, h('h3', {}, MOTIFS[x.motif]), h('span', {class: 'meta'}, date(x.cree_le))),
    h('p', {class: 'meta'}, 'Par ' + (x.auteur ? x.auteur.nom : '?') + ' · contre ' + (x.cible ? (x.cible.entreprise || x.cible.nom) : '?') + (x.produit ? ' · produit « ' + x.produit.titre + ' »' : '')),
    x.details ? h('p', {style: 'white-space:pre-line'}, x.details) : null,
    h('div', {class: 'actions'},
      x.cible && x.cible.statut !== 'suspendu' ? h('button', {class: 'bouton bouton-petit bouton-danger', onclick: async () => {
        if (!confirm('Suspendre ' + (x.cible.entreprise || x.cible.nom) + ' ? Il ne pourra plus rien faire sur le marché.')) return;
        await sb.from('profils').update({statut: 'suspendu'}).eq('id', x.cible.id);
        if (x.cible_produit) await sb.from('produits').update({statut: 'retire'}).eq('id', x.cible_produit);
        await sb.from('signalements').update({statut: 'traite'}).eq('id', x.id); relirePrive();
      }}, 'Suspendre le compte') : null,
      h('button', {class: 'bouton bouton-petit bouton-indigo', onclick: async () => { await sb.from('signalements').update({statut: 'traite'}).eq('id', x.id); relirePrive(); }}, 'Classer')))) :
    [vide('Aucun signalement', 'Les membres peuvent signaler une arnaque depuis une fiche produit.')]));

  // Publicités
  const {data: as} = await sb.from('annonces').select('*').eq('statut', 'en_verification').order('cree_le');
  publicites.replaceChildren(...(as && as.length ? as.map(a => h('article', {class: 'carte carte-pub'},
    h('img', {src: pubPublique(a.image), alt: ''}),
    h('div', {}, h('h3', {}, a.titre), h('p', {class: 'meta'}, a.vendeur_affiche + (a.texte ? ' · ' + a.texte : '')),
      h('div', {class: 'actions'},
        h('button', {class: 'bouton bouton-petit bouton-indigo', onclick: async () => { await sb.from('annonces').update({statut: 'publie'}).eq('id', a.id); relirePrive(); }}, 'Publier 30 jours'),
        h('button', {class: 'bouton bouton-petit bouton-danger', onclick: async () => { await sb.from('annonces').update({statut: 'retire'}).eq('id', a.id); relirePrive(); }}, 'Refuser'))))) :
    [vide('Aucune publicité à valider', 'Les publicités créées par les vendeurs apparaîtront ici.')]));

  // Académie
  const msgA = h('div');
  const formA = h('form', {class: 'form', style: 'margin-top:.8rem', onsubmit: async e => {
    e.preventDefault(); const f = new FormData(formA);
    const {error} = await sb.from('prive_academie').insert({theme: f.get('theme') || 'Général', titre: f.get('titre'), contenu: f.get('contenu'), source: f.get('source') || null});
    if (error) return msgA.replaceChildren(alerte(error.message));
    formA.reset(); chargerAcademie();
  }}, msgA,
    h('label', {}, 'Thème', h('input', {name: 'theme', placeholder: 'Ex. Négociation, Douane, Marketing'})),
    h('label', {}, 'Titre', h('input', {name: 'titre', required: true, minlength: 2})),
    h('label', {}, 'Leçon', h('textarea', {name: 'contenu', rows: 4, required: true})),
    h('label', {}, 'Source (lien, livre, personne)', h('input', {name: 'source'})),
    h('button', {class: 'bouton bouton-indigo', type: 'submit'}, 'Enregistrer la leçon'));
  const listeA = h('div', {class: 'pile'});
  async function chargerAcademie() {
    const {data: ls, error} = await sb.from('prive_academie').select('*').order('cree_le', {ascending: false}).limit(100);
    if (error) return listeA.replaceChildren(alerte(error.message));
    listeA.replaceChildren(...(ls.length ? ls.map(l => h('details', {class: 'carte lecon'},
      h('summary', {}, h('strong', {}, l.titre), h('span', {class: 'meta'}, ' · ' + l.theme + (l.auteur === 'agent' ? ' · écrit par un agent' : ''))),
      h('div', {class: 'ligne-lire'}, boutonLire(l.titre + '. ' + l.contenu), h('span', {class: 'meta'}, 'Écouter la leçon')),
      h('p', {style: 'white-space:pre-line;margin-top:.6rem'}, l.contenu),
      l.source ? h('p', {class: 'meta'}, 'Source : ' + l.source) : null,
      h('button', {class: 'bouton bouton-petit bouton-danger', onclick: async () => { if (!confirm('Supprimer cette leçon ?')) return; await sb.from('prive_academie').delete().eq('id', l.id); chargerAcademie(); }}, 'Supprimer'))) :
      [vide('Académie vide', 'Notez ici ce que vous apprenez : négociation, douane, fournisseurs, erreurs à éviter.')]));
  }
  academie.replaceChildren(h('details', {class: 'carte lecon'}, h('summary', {}, h('strong', {}, '+ Ajouter une leçon')), formA), listeA);
  chargerAcademie();

  blocAcheteurs(rechercheBloc);

  // Partenariats proposés depuis la page « Collaborer »
  const TYPES_P = {plateforme: 'Plateforme', fournisseur: 'Usine / fournisseur', marque: 'Marque / grossiste', transport: 'Transport', paiement: 'Paiement', publicite: 'Publicité / médias', autre: 'Autre'};
  const ETATS_P = {nouvelle: ['Nouvelle', 'etat-construction'], en_discussion: ['En discussion', 'etat-construction'], acceptee: ['Acceptée', 'etat-service'], refusee: ['Refusée', 'etat-reserve']};
  async function chargerPartenaires() {
    const {data: ps, error} = await sb.from('partenariats').select('*').order('cree_le', {ascending: false}).limit(50);
    if (error) return partenaires.replaceChildren(alerte(error.message));
    const maj = async (id, statut) => { await sb.from('partenariats').update({statut}).eq('id', id); chargerPartenaires(); };
    partenaires.replaceChildren(h('p', {class: 'meta'}, 'Page publique : makcisscapital.com/partenaires.html · Flux catalogue ouvert aux plateformes (JSON et CSV).'),
      ...(ps.length ? ps.map(x => h('article', {class: 'carte'},
        h('div', {class: 'ligne'}, h('h3', {}, x.organisation), h('span', {class: 'etat ' + ETATS_P[x.statut][1]}, ETATS_P[x.statut][0])),
        h('p', {class: 'meta'}, [TYPES_P[x.type], x.pays, x.contact_nom, date(x.cree_le)].filter(Boolean).join(' · ')),
        h('p', {style: 'white-space:pre-line'}, x.message),
        h('div', {class: 'actions'},
          h('a', {class: 'bouton bouton-petit bouton-indigo', href: 'mailto:' + x.email + '?subject=' + encodeURIComponent('MAKCISS CAPITAL : votre proposition de partenariat'), onclick: () => x.statut === 'nouvelle' && maj(x.id, 'en_discussion')}, 'Répondre par email'),
          x.telephone ? h('a', {class: 'bouton bouton-petit', href: 'tel:' + x.telephone}, 'Appeler') : null,
          x.site ? h('a', {class: 'bouton bouton-petit', href: /^https?:/.test(x.site) ? x.site : 'https://' + x.site, target: '_blank', rel: 'noopener noreferrer'}, 'Voir le site') : null,
          x.statut !== 'acceptee' ? h('button', {class: 'bouton bouton-petit', onclick: () => maj(x.id, 'acceptee')}, 'Accepter') : null,
          x.statut !== 'refusee' ? h('button', {class: 'bouton bouton-petit bouton-danger', onclick: () => maj(x.id, 'refusee')}, 'Refuser') : null))) :
        [vide('Aucune proposition pour le moment', 'Les plateformes, usines, transporteurs et marques peuvent vous écrire depuis la page « Collaborer ».')]));
  }
  chargerPartenaires();

  // Journal (personne ne peut le modifier depuis l'application)
  sb.from('prive_journal').select('*').order('quand', {ascending: false}).limit(40).then(({data: js, error}) => {
    journal.replaceChildren(...(error ? [alerte(error.message)] : js.length ? [h('p', {class: 'meta'}, 'Chaque décision importante est notée ici. Personne ne peut la modifier ni l’effacer depuis l’application, pas même vous.'),
      h('div', {class: 'carte journal'}, js.map(j => h('div', {class: 'ligne-journal'}, h('span', {class: 'meta'}, date(j.quand)),
        h('span', {}, h('strong', {}, j.action), ' · ', j.cible, j.avant || j.apres ? h('span', {class: 'meta'}, ' (' + (j.avant || '—') + ' → ' + (j.apres || '—') + ')') : null, h('span', {class: 'meta'}, ' par ' + (j.acteur_nom || '?'))))))] :
      [vide('Journal vide', 'Les décisions importantes (comptes, produits, identités, clés) seront notées ici.')]));
  });
  sb.auth.mfa.listFactors().then(({data}) => {
    if (data && !(data.totp || []).some(x => x.status === 'verified')) alertes.before(h('div', {class: 'carte bloc-securite'}, h('strong', {}, '🛡 Protégez votre espace privé'),
      h('p', {class: 'meta'}, 'Activez la double protection (code à 6 chiffres) dans votre Profil : sans elle, un mot de passe volé suffirait pour entrer ici.'),
      h('a', {class: 'bouton bouton-petit bouton-indigo', href: '#profil/securite'}, 'Activer maintenant')));
  });

  // Alertes des agents
  const GRAVITE = {urgent: ['Urgent', 'etat-reserve'], attention: ['Attention', 'etat-construction'], info: ['À savoir', 'etat-service']};
  async function chargerAlertes() {
    const {data: als, error} = await sb.from('prive_alertes').select('*').eq('statut', 'ouverte').order('cree_le', {ascending: false}).limit(50);
    if (error) return alertes.replaceChildren(alerte(error.message));
    const ordre = {urgent: 0, attention: 1, info: 2};
    alertes.replaceChildren(...(als.length ? als.sort((a, b) => ordre[a.gravite] - ordre[b.gravite]).map(x => h('article', {class: 'carte alerte-agent alerte-' + x.gravite},
      h('div', {class: 'ligne'}, h('h3', {}, x.titre), h('span', {class: 'etat ' + GRAVITE[x.gravite][1]}, GRAVITE[x.gravite][0])),
      h('p', {}, x.detail),
      h('p', {class: 'meta'}, 'Agent ' + x.agent + ' · ' + date(x.cree_le)),
      h('div', {class: 'actions'},
        x.cible_type === 'produit' ? h('a', {class: 'bouton bouton-petit bouton-indigo', href: '#produit/' + x.cible_id}, 'Voir le produit') : null,
        x.cible_type === 'commande' ? h('a', {class: 'bouton bouton-petit bouton-indigo', href: '#commandes'}, 'Voir les commandes') : null,
        h('button', {class: 'bouton bouton-petit', onclick: async () => { await sb.from('prive_alertes').update({statut: 'traitee'}).eq('id', x.id); chargerAlertes(); }}, 'C’est traité')))) :
      [vide('Aucune alerte', 'Les agents surveillent le marché jour et nuit. Leurs alertes arrivent ici.')]));
  }
  chargerAlertes();

  // Textes de publicité préparés par l'Annonceur
  async function chargerBrouillons() {
    const {data: bs, error} = await sb.from('prive_brouillons_pub').select('*, produit:produits(titre, photos)').eq('statut', 'a_publier').order('cree_le', {ascending: false}).limit(30);
    if (error) return brouillons.replaceChildren(alerte(error.message));
    brouillons.replaceChildren(...(bs.length ? bs.map(b => h('details', {class: 'carte lecon'},
      h('summary', {}, h('strong', {}, b.plateforme), h('span', {class: 'meta'}, ' · ' + (b.produit ? b.produit.titre : ''))),
      h('pre', {class: 'texte-pub'}, b.texte),
      h('div', {class: 'actions'},
        h('button', {class: 'bouton bouton-petit bouton-indigo', onclick: async e => { try { await navigator.clipboard.writeText(b.texte); e.target.textContent = 'Copié'; } catch (x) {} }}, 'Copier'),
        b.produit && b.produit.photos[0] ? h('a', {class: 'bouton bouton-petit', href: photoPublique(b.produit.photos[0]), target: '_blank', rel: 'noopener'}, 'Photo') : null,
        h('button', {class: 'bouton bouton-petit', onclick: async () => { await sb.from('prive_brouillons_pub').update({statut: 'publie'}).eq('id', b.id); chargerBrouillons(); }}, 'Je l’ai posté'),
        h('button', {class: 'bouton bouton-petit bouton-danger', onclick: async () => { await sb.from('prive_brouillons_pub').update({statut: 'ignore'}).eq('id', b.id); chargerBrouillons(); }}, 'Ignorer')))) :
      [vide('Rien à poster pour le moment', 'Dès qu’un produit est publié, l’agent Annonceur prépare ici ses textes pour TikTok, Instagram, Facebook et WhatsApp.')]));
  }
  chargerBrouillons();

  // Agents : postes, état et clés
  async function chargerAgents() {
    const [{data: ags}, {data: cles}, {data: postes}] = await Promise.all([
      sb.from('prive_agents').select('*').order('nom'),
      sb.from('prive_cles_agents').select('*').order('cree_le', {ascending: false}),
      sb.from('prive_postes').select('*').order('ordre')]);
    const etat = Object.fromEntries((ags || []).map(a => [a.nom, a]));
    const zoneCle = h('div'), MISSIONS = {radar: 'Radar des achats', actualites: 'Actualités', academie: 'Académie'};
    const zoneMissions = h('div', {class: 'actions', role: 'group', 'aria-label': 'Missions permises à la clé'}, ...Object.entries(MISSIONS).map(([k, t]) => h('label', {}, h('input', {type: 'checkbox', value: k}), ' ' + t)));
    const creer = h('button', {class: 'bouton bouton-indigo', onclick: async () => {
      const nom = prompt('Nom de cette clé (où vont tourner les agents) :', 'Ordinateur du bureau'); if (!nom) return;
      const missions = [...zoneMissions.querySelectorAll('input:checked')].map(i => i.value); if (!missions.length) return toast('Choisissez au moins une mission');
      const octets = crypto.getRandomValues(new Uint8Array(32));
      const cle = 'mk_agent_' + [...octets].map(b => b.toString(16).padStart(2, '0')).join('');
      const emp = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cle)))].map(b => b.toString(16).padStart(2, '0')).join('');
      const {error} = await sb.from('prive_cles_agents').insert({nom: nom.trim(), empreinte: emp, missions});
      if (error) return zoneCle.replaceChildren(alerte(error.message));
      const champ = h('input', {value: cle, readonly: true, onfocus: e => e.target.select()});
      zoneCle.replaceChildren(h('div', {class: 'carte cle-agent'},
        h('strong', {}, 'Votre clé agent (affichée une seule fois)'),
        h('p', {class: 'meta'}, 'Copiez-la dans le fichier agents/cle.txt de l’ordinateur, ou dans le secret GitHub MAKCISS_CLE_AGENT. Ne l’envoyez à personne.'),
        champ,
        h('button', {class: 'bouton bouton-petit bouton-indigo', onclick: async (e) => {
          try { await navigator.clipboard.writeText(cle); e.target.textContent = 'Copiée'; } catch (x) { champ.select(); }
        }}, 'Copier la clé'),
        h('button', {class: 'bouton bouton-petit', onclick: () => chargerAgents()}, 'J’ai copié la clé')));
    }}, '+ Créer une clé agent');
    agentsBloc.replaceChildren(
      h('p', {class: 'meta'}, 'Niveau 1 pour tous : ils cherchent, contrôlent et préparent. Vous seul décidez.'),
      ...(postes || []).map(p => {
        const a = etat[p.nom];
        const ok = a && a.statut === 'ok', attendu = p.lieu === 'ordinateur' && !a;
        return h('article', {class: 'carte poste-agent'},
          h('div', {class: 'ligne'}, h('div', {}, h('h3', {}, p.nom), h('p', {class: 'meta'}, p.poste + ' · ' + p.frequence + ' · ' + (p.lieu === 'base' ? 'tourne dans la base, 24 h/24' : 'tourne sur votre ordinateur'))),
            h('span', {class: 'etat ' + (ok ? 'etat-service' : 'etat-construction')}, ok ? 'En service' : attendu ? 'En attente de l’ordinateur' : (a ? a.statut : 'Pas encore passé'))),
          h('p', {}, p.mission),
          h('p', {class: 'interdits'}, h('strong', {}, 'Interdit : '), p.interdits.join(' · ')),
          a ? h('p', {class: 'meta'}, (a.resultat || '') + (a.dernier_passage ? ' · dernier passage ' + date(a.dernier_passage) : '')) : null);
      }),
      h('h3', {style: 'margin-top:1rem'}, 'Clés des agents de l’ordinateur'),
      h('p', {class: 'meta'}, 'Une clé peut seulement déposer, dans les missions cochées, pendant 90 jours.'), zoneMissions, creer, zoneCle,
      ...(cles || []).map(k => h('div', {class: 'ligne carte'},
        h('div', {}, h('strong', {}, k.nom + (k.revoquee ? ' (révoquée)' : '')), h('p', {class: 'meta'}, 'Créée le ' + date(k.cree_le) + (k.derniere_utilisation ? ' · utilisée le ' + date(k.derniere_utilisation) : ' · jamais utilisée') + ' · ' + ((k.missions || []).map(m => MISSIONS[m]).join(', ') || 'aucun droit') + ' · finit le ' + date(k.expire_le))),
        k.revoquee ? null : h('button', {class: 'bouton bouton-petit bouton-danger', onclick: async () => {
          if (!confirm('Révoquer « ' + k.nom + ' » ? Les agents qui l’utilisent ne pourront plus rien déposer.')) return;
          await sb.from('prive_cles_agents').update({revoquee: true}).eq('id', k.id); chargerAgents();
        }}, 'Révoquer'))));
  }
  chargerAgents();

  // Actualités
  const {data: ns} = await sb.from('prive_actualites').select('*').order('publie', {ascending: false, nullsFirst: false}).limit(30);
  actus.replaceChildren(...(ns && ns.length ? ns.map(n => h('article', {class: 'carte'}, h('a', {href: n.lien, target: '_blank', rel: 'noopener'}, h('strong', {}, n.titre)),
    h('p', {class: 'meta'}, n.source + (n.publie ? ' · ' + date(n.publie) : '')))) : [vide('Pas encore d’actualités', 'Les agents déposeront ici les actualités économiques à chaque passage.')]));

  // Radar : des acheteurs qui veulent acheter des marchandises, classés par secteur du marché
  const aujourd = new Date().toISOString().slice(0, 10);
  const [{data: rs}, {data: vps}] = await Promise.all([
    sb.from('prive_radar').select('*').not('secteur', 'is', null).or('date_limite.gte.' + aujourd + ',date_limite.is.null').order('date_limite', {ascending: true, nullsFirst: false}).limit(80),
    sb.rpc('vendeurs_par_secteur')]);
  const nbV = Object.fromEntries((vps || []).map(v => [v.secteur, v.vendeurs]));
  const filtreR = h('select', {'aria-label': 'Secteur'}, h('option', {value: ''}, 'Tous les secteurs'), CATEGORIES.map(c => h('option', {}, c)));
  const listeR = h('div', {class: 'pile'});
  const dessinerR = () => {
    const l = (rs || []).filter(r => !filtreR.value || r.secteur === filtreR.value);
    listeR.replaceChildren(...(l.length ? l.map(r => h('article', {class: 'carte opportunite'},
      h('div', {class: 'ligne'}, h('span', {class: 'etat etat-construction'}, r.secteur), h('span', {class: 'meta'}, r.date_limite ? 'Date limite : ' + new Date(r.date_limite).toLocaleDateString(LOC) : 'Sans date limite')),
      h('a', {href: r.lien, target: '_blank', rel: 'noopener'}, h('strong', {}, r.titre)),
      h('p', {class: 'meta'}, 'Acheteur : ' + [r.acheteur, r.pays, r.zone === 'Europe' ? 'achat public européen' : 'projet Banque mondiale'].filter(Boolean).join(' · ')),
      h('p', {class: nbV[r.secteur] ? 'opp-vendeurs ok' : 'opp-vendeurs'}, nbV[r.secteur] ? nbV[r.secteur] + ' vendeur(s) MAKCISS peuvent répondre : ils sont prévenus par l’Apporteur d’affaires.' : 'Aucun vendeur MAKCISS dans ce secteur pour l’instant : une piste pour recruter.'),
      boutonDossier(r))) : [h('p', {class: 'meta'}, 'Aucune opportunité ouverte dans ce secteur.')]));
  };
  filtreR.addEventListener('change', dessinerR);
  radar.replaceChildren(h('p', {class: 'aide'}, (rs || []).length + ' acheteurs cherchent des marchandises de nos secteurs. Les radars passent toutes les 3 heures.'), filtreR, listeR);
  dessinerR();
}

// ---------- Profil ----------
const photoProfil = chemin => sb.storage.from('avatars').getPublicUrl(chemin).data.publicUrl;
async function changerPhoto(f) {
  const bitmap = await createImageBitmap(f);
  const c = Math.min(bitmap.width, bitmap.height), cv = document.createElement('canvas'); cv.width = cv.height = 800;
  cv.getContext('2d').drawImage(bitmap, (bitmap.width - c) / 2, (bitmap.height - c) / 2, c, c, 0, 0, 800, 800);
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', .9));
  const chemin = moi.id + '/photo-' + Date.now() + '.jpg';
  const {error: eu} = await sb.storage.from('avatars').upload(chemin, blob, {contentType: 'image/jpeg', upsert: true});
  if (eu) throw eu;
  const ancienne = moi.photo;
  const {error} = await sb.from('profils').update({photo: chemin}).eq('id', moi.id);
  if (error) throw error;
  if (ancienne) sb.storage.from('avatars').remove([ancienne]);
  moi.photo = chemin;
}
// ---------- Mon profil : ma photo, mes chiffres et mes vidéos. Les paramètres sont derrière ☰, une page par sujet ----------
const METIER_PUBLIC = m => m === 'fondateur' ? 'Fondateur' : Object.fromEntries(PORTES.map(([k, , n]) => [k, n.slice(0, -1)]))[m] || m;
const grilleVideos = (l, auteur) => h('div', {class: 'tv-grille'}, l.map(v => h('a', {href: '#tv/' + (auteur ? v.auteur_id : 'aimees') + '/' + v.id, 'aria-label': v.titre}, h('video', {src: videoPublique(v.chemin) + '#t=0.5', muted: true, playsinline: true, preload: 'metadata', tabindex: '-1'}), h('span', {}, v.statut === 'publie' ? compteTV(v.nb_vues) + ' vues' : v.statut === 'retire' ? 'Cachée' : 'En vérification'))));
async function partagerProfil(id, nom) {
  const lien = location.origin + location.pathname + '#tv/' + id;
  try { if (navigator.share) await navigator.share({title: nom, text: nom + ' — sur MAKCISS TV', url: lien}); else { await navigator.clipboard.writeText(lien); toast('Lien copié'); } } catch (e) {}
}
// En haut du profil : à gauche les notifications de ce côté (TV ou boutique), à droite les trois barres
const TYPES_BOUTIQUE = ['commande', 'livraison', 'produit', 'argent', 'message', 'suivi'];
const notifsCote = (q, cote) => cote === 'tv' ? q.or('type.in.(video,invitation),lien.like.#tv*,titre.like.*MAKCISS TV*') : q.in('type', TYPES_BOUTIQUE).not('lien', 'like', '#tv%');
function barreProfil(nom, aMoi, cote) {
  if (!aMoi) return h('div', {class: 'profil-barre'}, h('span'), h('strong', {}, nom), h('span'));
  const nb = h('span', {class: 'cloche-nb cote-nb', hidden: true}), t = cote === 'boutique' ? 'Notifications de la boutique' : 'Notifications de la TV';
  notifsCote(sb.from('notifications').select('id', {count: 'exact', head: true}).eq('lu', false), cote).then(({count}) => { if (count) { nb.textContent = count > 99 ? '99+' : count; nb.hidden = false; } });
  return h('div', {class: 'profil-barre'}, h('a', {class: 'profil-rond', href: '#notifications/' + cote, 'aria-label': t, title: t}, iconePro('cloche'), nb), h('strong', {}, nom), h('a', {class: 'profil-rond', href: '#profil/parametres', 'aria-label': 'Paramètres', title: 'Paramètres'}, iconePro('barres')));
}
async function vuePageMembre(id, onglet) {
  const aMoi = id === moi.id, ici = onglet || 'videos', zone = h('div', {class: 'profil-zone'}, h('p', {class: 'meta'}, 'Chargement…')), tete = h('section', {class: 'profil-tv'}), signal = h('div');
  coque(aMoi ? 'profil' : 'tv', [barreProfil(aMoi ? 'Mon profil' : 'Profil', aMoi, 'tv'), tete, signal,
    h('nav', {class: 'profil-onglets', 'aria-label': 'Contenus du profil'}, [['', 'videos', 'film', 'Vidéos'], ['/republiees', 'republiees', 'actualiser', 'Republiées'], ...(aMoi ? [['/aimees', 'aimees', 'coeur', 'J’aime'], ['/favoris', 'favoris', 'etiquette', 'Favoris'], ['/privees', 'privees', 'cadenas', 'Privées']] : [])].map(([a, k, ico, t]) => h('a', {href: (aMoi ? '#profil' : '#tv/' + id) + a, 'aria-current': ici === k ? 'page' : null}, iconePro(ico), t))), zone]);
  if (!/^[0-9a-z-]{2,40}$/i.test(id)) return zone.replaceChildren(vide('Page introuvable', 'Ce membre n’est plus là.'));
  const [{data: c}, {data: suivis}] = await Promise.all([sb.rpc('tv_createur', {p_id: id}), sb.from('tv_abonnements').select('auteur_id').eq('abonne_id', moi.id)]); SUIVIS_TV = new Set((suivis || []).map(s => s.auteur_id));
  if (!c) { if (aMoi) tete.replaceChildren(photoMoi(), h('h1', {}, moi.entreprise || moi.nom || 'Mon profil')); return zone.replaceChildren(vide(aMoi ? 'Profil indisponible' : 'Page introuvable', aMoi ? 'Rechargez dans un instant. Vos paramètres restent ouverts.' : 'Ce membre n’est plus là.', aMoi ? h('a', {class: 'bouton', href: '#profil/parametres'}, 'Paramètres') : null)); }
  const nombre = n => Number(n || 0).toLocaleString(LOC), abonnes = h('strong', {}, nombre(c.abonnes)), vend = aMoi ? A_BOUTIQUE() : c.boutique, peut = moi.role === 'fondateur' || moi.statut === 'actif';
  const stat = (n, t, href) => h(href ? 'a' : 'span', {href: href || null}, n instanceof Node ? n : h('strong', {}, n), t);
  tete.replaceChildren(...[aMoi ? h('a', {href: '#profil/infos', 'aria-label': 'Changer ma photo'}, photoMoi()) : avecPlus(id, h('span', {class: 'tv-portrait', 'aria-hidden': 'true'}, c.photo || c.metier === 'fondateur' ? h('img', {src: c.photo ? photoProfil(c.photo) : LOGO_ROND, alt: ''}) : String(c.nom).trim().charAt(0).toUpperCase()), n => { abonnes.textContent = nombre(n); }),
    h('h1', {}, c.nom), c.pseudo ? h('p', {class: 'profil-pseudo'}, '@' + c.pseudo) : aMoi ? h('a', {class: 'profil-ajout', href: '#profil/infos'}, 'Choisir mon @nom') : null, h('p', {class: 'meta'}, [c.metier && METIER_PUBLIC(c.metier), c.lieu].filter(Boolean).join(' · ')), vend ? cotesProfil(id, 'tv') : null, aMoi && moi.statut !== 'actif' ? h('a', {class: 'profil-etat', href: '#verification'}, moi.statut === 'a_verifier' ? 'Identité en vérification' : 'Compte suspendu') : null,
    h('div', {class: 'profil-chiffres'}, stat(nombre(c.suivis), 'Suivis', aMoi ? '#profil/suivis' : null), stat(abonnes, 'Abonnés', aMoi ? '#profil/abonnes' : null), stat(nombre(c.jaime), 'J’aime')),
    h('div', {class: 'profil-actions'}, aMoi ? [h('a', {class: 'bouton', href: '#profil/infos'}, 'Modifier le profil'), h('button', {type: 'button', class: 'bouton', onclick: () => partagerProfil(id, c.nom)}, 'Partager'), h('a', {class: 'bouton bouton-plein', href: peut ? '#tv/publier' : '#verification'}, 'Publier')]
      : [boutonSuivre(id, n => { abonnes.textContent = nombre(n); }), h('button', {type: 'button', class: 'bouton', onclick: () => partagerProfil(id, c.nom)}, 'Partager'), boutonSignaler({cible_profil: id}, signal)]),
    (aMoi ? moi.bio : c.bio) ? h('p', {class: 'tv-bio'}, aMoi ? moi.bio : c.bio) : aMoi ? h('a', {class: 'profil-ajout', href: '#profil/infos'}, '+ Ajouter une présentation') : null].filter(Boolean));
  if (ici === 'favoris') {
    const {data} = await sb.from('favoris').select('produit:produits(id, titre, prix, devise, unite, statut)').eq('profil_id', moi.id).order('cree_le', {ascending: false}).limit(50), l = (data || []).map(f => f.produit).filter(x => x && x.statut === 'publie');
    return zone.replaceChildren(l.length ? h('div', {class: 'liste-suivi'}, l.map(x => h('a', {class: 'tv-reglage', href: '#produit/' + x.id}, h('strong', {}, x.titre), h('span', {}, argent(x.prix, x.devise))))) : vide('Pas encore de favori', 'Touchez ♡ sur un produit pour le retrouver ici.', h('a', {class: 'bouton', href: '#catalogue'}, 'Voir le marché')));
  }
  let q = sb.from('videos').select('*').order('cree_le', {ascending: false}).limit(200);
  if (ici === 'aimees') { const {data: a} = await sb.from('videos_jaime').select('video_id').eq('profil_id', moi.id); q = q.eq('statut', 'publie').in('id', (a || []).map(x => x.video_id)); } else if (ici === 'republiees') { const {data: a} = await sb.from('tv_republications').select('video_id').eq('profil_id', id); q = q.eq('statut', 'publie').in('id', (a || []).map(x => x.video_id)); } else if (ici === 'privees') q = q.eq('auteur_id', id).eq('statut', 'retire');
  else { const {data: a} = await sb.from('tv_collaborations').select('video_id').eq('invite_id', id).eq('statut', 'accepte'), duo = (a || []).map(x => x.video_id); q = duo.length ? q.or('auteur_id.eq.' + id + ',id.in.(' + duo.join(',') + ')') : q.eq('auteur_id', id); q = aMoi ? q.neq('statut', 'retire') : q.eq('statut', 'publie'); }
  const {data, error} = await q; if (error) return zone.replaceChildren(alerte(erreurLisible(error)));
  // Une vidéo envoyée se voit tout de suite sur son propre profil, même si elle attend encore
  const l = (data || []).filter(v => !/\/ia-/.test(v.chemin) && (v.statut === 'publie' || v.auteur_id === moi.id)), attente = aMoi && ici === 'videos' ? l.filter(v => v.statut === 'en_verification') : [], publier = t => h('a', {class: 'bouton bouton-plein', href: peut ? '#tv/publier' : '#verification'}, t);
  zone.replaceChildren(...attente.map(v => h('div', {class: 'video-attente'}, h('span', {}, h('strong', {}, v.titre), h('small', {}, moi.role === 'fondateur' ? 'Pas encore en ligne' : 'En vérification : vous seul la voyez')), moi.role === 'fondateur' ? h('button', {type: 'button', class: 'bouton bouton-plein bouton-petit', onclick: async e => { const b = e.currentTarget; b.disabled = true; const {error} = await sb.from('videos').update({statut: 'publie'}).eq('id', v.id); if (error) { b.disabled = false; return toast(erreurLisible(error)); } toast('Vidéo en ligne'); vuePageMembre(id); }}, 'Mettre en ligne') : null)), l.length ? grilleVideos(l, ici === 'aimees' ? null : id) : !aMoi && ici === 'republiees' ? vide('Rien de republié', 'Ce membre n’a pas republié de vidéo.') : !aMoi ? vide('Pas encore de vidéo', 'Suivez ce membre pour voir la première.') : ici === 'aimees' ? vide('Pas encore de vidéo aimée', 'Touchez le cœur sur une vidéo pour la retrouver ici.') : ici === 'republiees' ? vide('Rien de republié', 'Sur une vidéo, touchez Partager, puis Republier.') : ici === 'privees' ? vide('Rien de privé', 'Vos vidéos cachées sont ici. Vous seul les voyez.')
    : vide('Votre première vidéo', 'Racontez votre métier, montrez un produit ou un moment de votre journée.', publier('Publier ma première vidéo')));
}
// ---------- Ensemble : listes de membres, @noms, republier, publier à deux ----------
const rondMembre = m => h('span', {class: 'tv-portrait petit', 'aria-hidden': 'true'}, m.photo ? h('img', {src: photoProfil(m.photo), alt: ''}) : String(m.nom || 'M').trim().charAt(0).toUpperCase());
const ligneMembre = (m, droite) => h('div', {class: 'ligne-membre', 'data-mots': ((m.nom || '') + ' ' + (m.pseudo || '')).toLowerCase()}, h('a', {href: '#tv/' + m.id}, rondMembre(m), h('span', {}, h('strong', {}, m.nom), m.pseudo ? h('small', {}, '@' + m.pseudo) : null)), droite || null);
// Un texte où @nom ouvre le profil et #mot les vidéos du même sujet
const texteRiche = t => String(t || '').split(/(#[\p{L}\p{N}_]+|(?<![\p{L}\p{N}_.@])@[A-Za-z0-9_][A-Za-z0-9_.]{1,22}[A-Za-z0-9_])/u).filter(Boolean).map(m => /^#./.test(m) ? h('a', {href: '#tv/mot-' + encodeURIComponent(m.slice(1).toLowerCase())}, m) : /^@[A-Za-z0-9_]/.test(m) ? h('a', {href: '#tv/' + m.toLowerCase()}, m) : m);
async function vueLiens(sens) {
  const z = h('div', {class: 'pile tv-reglages'}, h('p', {class: 'meta'}, 'Chargement…'));
  coque('profil', [hautTV(sens === 'suivis' ? 'Suivis' : 'Abonnés', '#profil'), h('nav', {class: 'liens-onglets', 'aria-label': 'Mes liens'}, [['suivis', 'Suivis'], ['abonnes', 'Abonnés']].map(([k, t]) => h('a', {href: '#profil/' + k, 'aria-current': k === sens ? 'page' : null}, t))), z]);
  const [{data, error}, {data: s}] = await Promise.all([sb.rpc('tv_mes_liens', {p_sens: sens}), sb.from('tv_abonnements').select('auteur_id').eq('abonne_id', moi.id)]);
  if (error) return z.replaceChildren(alerte(erreurLisible(error))); SUIVIS_TV = new Set((s || []).map(x => x.auteur_id)); const l = data || [], trouver = sens === 'suivis' ? trouverMembre() : '';
  if (!l.length) return z.replaceChildren(trouver,vide(sens === 'suivis' ? 'Vous ne suivez personne' : 'Pas encore d’abonné', sens === 'suivis' ? 'Les membres que vous suivez seront ici.' : 'Publiez et partagez votre profil : vos abonnés seront ici.', h('a', {class: 'bouton', href: sens === 'suivis' ? '#tv' : '#tv/publier'}, sens === 'suivis' ? 'Découvrir des vidéos' : 'Publier une vidéo')));
  const liste = h('div', {class: 'liste-suivi'}, l.map(m => ligneMembre(m, boutonSuivre(m.id))));
  const q = h('input', {type: 'search', placeholder: 'Chercher un nom', 'aria-label': 'Chercher un nom', oninput: () => { const x = q.value.trim().toLowerCase().replace(/^@/, ''); [...liste.children].forEach(e => { e.hidden = !e.dataset.mots.includes(x); }); }});
  z.replaceChildren(trouver, l.length > 8 ? q : '', liste);
}
// Chercher une boutique ou un créateur, puis s'abonner sans quitter la page
function trouverMembre() {
  const res = h('div', {class: 'liste-suivi', hidden: true}); let minuteur;
  const q = h('input', {type: 'search', placeholder: 'Chercher une boutique ou un @nom', 'aria-label': 'Chercher un membre', autocomplete: 'off', oninput: () => { clearTimeout(minuteur); minuteur = setTimeout(async () => { const t = q.value.trim(); res.hidden = t.replace('@', '').length < 2; if (res.hidden) return res.replaceChildren(); const {data, error} = await sb.rpc('tv_chercher', {p_q: t});
    res.replaceChildren(...(error ? [alerte(erreurLisible(error))] : (data || []).length ? data.map(m => ligneMembre(m, boutonSuivre(m.id))) : [h('p', {class: 'tv-reglage meta'}, 'Personne avec ce nom')])); }, 250); }});
  return h('div', {class: 'pile'}, q, res);
}
// Quand on écrit @, les membres trouvés sont proposés sous le champ
function aideMention(champ) {
  const z = h('div', {class: 'mention-liste', role: 'listbox', 'aria-label': 'Membres'}); let minuteur;
  champ.addEventListener('input', () => { clearTimeout(minuteur); const avant = champ.value.slice(0, champ.selectionStart), m = /(?:^|[^A-Za-z0-9_.@])@([A-Za-z0-9_.]{2,24})$/.exec(avant); if (!m) return z.replaceChildren();
    minuteur = setTimeout(async () => { const {data} = await sb.rpc('tv_chercher', {p_q: m[1]});
      z.replaceChildren(...(data || []).map(x => h('button', {type: 'button', role: 'option', onclick: () => { const debut = avant.length - m[1].length, fin = champ.selectionStart; champ.value = (champ.value.slice(0, debut) + x.pseudo + ' ' + champ.value.slice(Math.max(fin, avant.length))).slice(0, champ.maxLength > 0 ? champ.maxLength : 1000); z.replaceChildren(); champ.focus(); champ.dispatchEvent(new Event('change')); }}, rondMembre(x), h('span', {}, h('strong', {}, x.nom), h('small', {}, '@' + x.pseudo))))); }, 250); });
  return z;
}
// Choisir un membre par son @nom
function choisirMembre(faire) {
  const res = h('div', {class: 'liste-suivi'}); let minuteur;
  const q = h('input', {type: 'search', placeholder: 'Nom ou @nom', 'aria-label': 'Chercher un membre', autocomplete: 'off', oninput: () => { clearTimeout(minuteur); minuteur = setTimeout(async () => { const t = q.value.trim(); if (t.replace('@', '').length < 2) return res.replaceChildren(); const {data, error} = await sb.rpc('tv_chercher', {p_q: t});
    res.replaceChildren(...(error ? [alerte(erreurLisible(error))] : (data || []).length ? data.map(m => ligneMembre(m, h('button', {type: 'button', class: 'bouton bouton-petit', onclick: e => faire(m, e.currentTarget)}, 'Inviter'))) : [h('p', {class: 'tv-reglage meta'}, 'Aucun membre avec ce @nom')])); }, 250); }});
  return h('div', {class: 'pile'}, q, res);
}
const feuille = (nom, ...corps) => { const d = h('dialog', {class: 'carte feuille-achat', 'aria-label': nom, onclose: () => d.remove(), onclick: e => { if (e.target === d) d.close(); }}, h('div', {class: 'pile'}, h('div', {class: 'feuille-titre'}, h('h2', {}, nom), h('button', {type: 'button', class: 'guide-fermer', 'aria-label': 'Fermer', onclick: () => d.close()}, '✕')), corps)); document.body.append(d); d.showModal(); return d; };
async function gererCollab(v) {
  const l = h('div', {class: 'liste-suivi'}), charger = async () => { const {data} = await sb.from('tv_collaborations').select('*').eq('video_id', v.id); const noms = await Promise.all((data || []).map(c => sb.rpc('tv_createur', {p_id: c.invite_id}).then(r => r.data || {id: c.invite_id, nom: 'Membre'})));
    l.replaceChildren(...noms.map((m, i) => ligneMembre(m, h('span', {class: 'collab-etat'}, h('small', {}, {invite: 'Invité', accepte: 'Accepté', refuse: 'Refusé'}[data[i].statut]), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async () => { const {error} = await sb.rpc('tv_retirer_collab', {p_video: v.id, p_profil: m.id}); if (error) return toast(erreurLisible(error)); charger(); }}, 'Retirer'))))); };
  feuille('Collaborer', h('p', {class: 'meta'}, 'La vidéo s’affiche sur les deux profils quand le membre accepte. Trois invitations au maximum.'), l, choisirMembre(async (m, b) => { b.disabled = true; const {error} = await sb.rpc('tv_inviter', {p_video: v.id, p_profil: m.id}); if (error) { b.disabled = false; return toast(erreurLisible(error)); } b.textContent = 'Invité'; charger(); })); charger();
}
async function vueCollaborations() {
  const z = pageRegl('Collaborations', h('p', {class: 'meta'}, 'Chargement…')), {data, error} = await sb.rpc('tv_mes_invitations'); if (error) return z.replaceChildren(alerte(erreurLisible(error)));
  const rep = async (c, oui) => { const {error} = await sb.rpc('tv_repondre', {p_video: c.video_id, p_oui: oui}); if (error) return toast(erreurLisible(error)); toast(oui ? 'La vidéo est sur votre profil' : 'C’est retiré'); vueCollaborations(); };
  const carte = c => h('div', {class: 'tv-gerer'}, h('a', {href: '#tv/' + c.auteur_id + '/' + c.video_id, 'aria-label': 'Voir : ' + c.titre}, h('video', {src: videoPublique(c.chemin) + '#t=0.5', muted: true, playsinline: true, preload: 'metadata', tabindex: '-1'})), h('div', {}, h('strong', {}, c.titre), h('span', {class: 'meta'}, 'Avec ' + c.auteur_affiche)),
    h('div', {class: 'actions'}, c.statut === 'invite' ? [h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: () => rep(c, true)}, 'Accepter'), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => rep(c, false)}, 'Refuser')] : h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => rep(c, false)}, 'Retirer de mon profil')));
  const a = (data || []).filter(c => c.statut === 'invite'), b = (data || []).filter(c => c.statut === 'accepte');
  z.replaceChildren(...(a.length || b.length ? [groupeRegl('À répondre', a.map(carte)), groupeRegl('Sur mon profil', b.map(carte))].filter(Boolean) : [vide('Aucune invitation', 'Quand un membre vous propose une vidéo à deux, elle arrive ici. Pour inviter quelqu’un, ouvrez Gérer mes vidéos.', h('a', {class: 'bouton', href: '#profil/videos'}, 'Gérer mes vidéos'))]));
}
// Le fondateur contrôle toute la télé : vidéos, commentaires et comptes. La base vérifie que c'est bien lui.
async function vueControleTV() {
  if (moi.role !== 'fondateur') { location.replace('#profil'); return; }
  let ici = 'en_verification', cherche = ''; const nb = h('div', {class: 'controle-chiffres'}), liste = h('div', {class: 'pile'}), nav = h('nav', {class: 'liens-onglets controle', 'aria-label': 'Contrôle'});
  pageRegl('Contrôle de la TV', nb, h('div', {class: 'actions'}, h('a', {class: 'bouton bouton-plein', href: '#tv/publier'}, iconePro('plus'), 'Publier une vidéo'), h('a', {class: 'bouton', href: '#profil/videos'}, 'Mes vidéos')), nav, h('input', {type: 'search', placeholder: 'Chercher un titre ou un membre', 'aria-label': 'Chercher', oninput: e => { cherche = e.currentTarget.value.trim().toLowerCase(); peindre(); }}), liste, h('a', {class: 'bouton', href: ancreRubrique('Surveillance des membres')}, 'Tous les comptes des membres'));
  let vids = [], coms = [], robots = [], cachees = new Set();
  // Les vidéos faites toutes seules (journal, produits, publicités) : le fondateur les cache ou les remet
  const cacherRobot = async (v, oui) => { const {error} = oui ? await sb.from('tv_ia_cachees').insert({video: v.id}) : await sb.from('tv_ia_cachees').delete().eq('video', v.id); if (error) return toast(erreurLisible(error)); oui ? cachees.add(v.id) : cachees.delete(v.id); toast(oui ? 'Vidéo cachée' : 'Vidéo en ligne'); peindre(); };
  const GENRES_ROBOT = {journal: 'Journal', maison: 'Notre publicité', produit: 'Produit', affilie: 'Produit partenaire'};
  const carteRobot = v => h('div', {class: 'tv-gerer'}, h('video', {src: v.video, poster: v.image, controls: true, playsinline: true, preload: 'none'}), h('div', {}, h('strong', {}, v.titre), h('span', {class: 'meta'}, (GENRES_ROBOT[v.type] || 'Vidéo') + ' · ' + String(v.langue || '').toUpperCase() + ' · ' + date(v.cree)), h('span', {class: 'meta'}, cachees.has(v.id) ? 'Cachée' : 'En ligne')),
    h('div', {class: 'actions'}, h('button', {type: 'button', class: 'bouton bouton-petit' + (cachees.has(v.id) ? ' bouton-plein' : ''), onclick: () => cacherRobot(v, !cachees.has(v.id))}, cachees.has(v.id) ? 'Remettre en ligne' : 'Cacher')));
  const changer = async (v, statut) => { const {error} = await sb.from('videos').update({statut}).eq('id', v.id); if (error) return toast(erreurLisible(error)); v.statut = statut; toast(statut === 'publie' ? 'Vidéo en ligne' : 'Vidéo cachée'); peindre(); };
  const carte = v => h('div', {class: 'tv-gerer'}, h('video', {src: videoPublique(v.chemin) + '#t=0.5', controls: v.statut !== 'publie', playsinline: true, preload: 'metadata'}), h('div', {}, h('strong', {}, v.titre), h('a', {class: 'meta', href: '#tv/' + v.auteur_id}, v.auteur_affiche || 'Membre'), h('span', {class: 'meta'}, date(v.cree_le) + ' · ' + compteTV(v.nb_vues) + ' vues'), v.legende ? h('p', {}, v.legende) : null),
    h('div', {class: 'actions'}, v.statut !== 'publie' ? h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: () => changer(v, 'publie')}, v.statut === 'retire' ? 'Remettre en ligne' : 'Publier') : null, v.statut !== 'retire' ? h('button', {type: 'button', class: 'bouton bouton-petit', onclick: () => changer(v, 'retire')}, v.statut === 'publie' ? 'Cacher' : 'Refuser') : null, v.auteur_id !== moi.id ? h('button', {type: 'button', class: 'bouton bouton-petit tv-danger', onclick: () => suspendreMembre(v.auteur_id, v.auteur_affiche)}, 'Suspendre le compte') : null));
  const ligneCom = c => h('div', {class: 'tv-reglage'}, h('span', {}, h('strong', {}, c.auteur_affiche || 'Membre'), h('small', {}, date(c.cree_le)), h('span', {}, c.texte)), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async () => { const {error} = await sb.from('commentaires').delete().eq('id', c.id); if (error) return toast(erreurLisible(error)); coms = coms.filter(x => x !== c); toast('Commentaire effacé'); peindre(); }}, 'Effacer'));
  function peindre() {
    const n = s => vids.filter(v => v.statut === s).length, L = [['en_verification', 'À vérifier', n('en_verification')], ['publie', 'En ligne', n('publie')], ['retire', 'Cachées', n('retire')], ['robots', 'Vidéos des robots', robots.length], ['commentaires', 'Commentaires', coms.length]];
    nav.replaceChildren(...L.map(([k, t, x]) => h('button', {type: 'button', 'aria-pressed': String(k === ici), onclick: () => { ici = k; peindre(); }}, t, ' ', h('b', {}, x))));
    const ok = x => !cherche || ((x.titre || '') + ' ' + (x.texte || '') + ' ' + (x.auteur_affiche || '')).toLowerCase().includes(cherche), l = ici === 'commentaires' ? coms.filter(ok) : ici === 'robots' ? robots.filter(ok) : vids.filter(v => v.statut === ici && ok(v));
    liste.replaceChildren(...(l.length ? ici === 'commentaires' ? [h('div', {class: 'liste-suivi'}, l.map(ligneCom))] : l.map(ici === 'robots' ? carteRobot : carte) : [vide('Rien ici', cherche ? 'Essayez un autre mot.' : ici === 'en_verification' ? 'Aucune vidéo n’attend votre accord.' : 'La liste est vide.')]));
  }
  const [a, b, r, m] = await Promise.all([sb.from('videos').select('*').order('cree_le', {ascending: false}).limit(300), sb.from('commentaires').select('*').order('cree_le', {ascending: false}).limit(100), videosIA(), sb.from('tv_ia_cachees').select('video')]);
  robots = r.filter(e => e.voix); cachees = new Set((m.data || []).map(x => x.video));
  if (a.error || b.error) return liste.replaceChildren(alerte(erreurLisible(a.error || b.error))); vids = a.data || []; coms = (b.data || []).filter(c => c.video_id); peindre();
}
async function suspendreMembre(id, nom) {
  if (!confirm('Suspendre ' + (nom || 'ce membre') + ' ? Ses vidéos et ses produits disparaissent, et cette personne est prévenue.')) return;
  const {error} = await sb.rpc('changer_statut_membre', {p_id: id, p_statut: 'suspendu'}); toast(error ? erreurLisible(error) : 'Compte suspendu');
}
// Partager : sur mon profil, par lien ou dans une autre application
function partagerVideo(v, info, maj) {
  const lien = v.robot ? location.origin + '/tv.html?v=' + encodeURIComponent(v.id) : location.origin + location.pathname + '#tv/' + v.auteur_id + '/' + v.id, ligne = (ico, t, faire) => h('button', {type: 'button', class: 'tv-option', onclick: () => { d.close(); faire(); }}, iconePro(ico), h('span', {}, t));
  const copier = async () => { try { await navigator.clipboard.writeText(lien); toast('Lien copié'); } catch (e) { toast('Copie impossible sur cet appareil'); } };
  const d = feuille('Partager', v.robot || v.auteur_id === moi.id ? null : ligne('actualiser', info.moi ? 'Ne plus republier' : 'Republier sur mon profil', async () => { const {data, error} = await sb.rpc('tv_republier', {p_video: v.id, p_oui: !info.moi}); if (error) return toast(erreurLisible(error)); info.moi = !info.moi; info.nb = data; maj(); toast(info.moi ? 'Republiée sur votre profil' : 'Retirée de votre profil'); }),
    ligne('lien', 'Copier le lien', copier), navigator.share ? ligne('partage', 'Envoyer avec une autre application', async () => { try { await navigator.share({title: v.titre, text: v.titre + ' — sur MAKCISS TV', url: lien}); } catch (e) {} }) : null);
}
// Lignes et groupes de paramètres : un titre, une ligne par sujet
const groupeRegl = (titre, ...l) => { const x = l.flat().filter(Boolean); return x.length ? h('section', {}, titre ? h('h2', {}, titre) : null, h('div', {class: 'liste-suivi'}, x)) : null; };
// ---------- Paramètres : des rubriques à gauche, le contenu à droite, une recherche partout (comme sur un ordinateur) ----------
const PARENT_REGL = {infos: 'compte', boutique: 'compte', entreprise: 'compte', supprimer: 'compte', videos: 'mestv', collaborations: 'mestv', lecture: 'mestv', aide: 'mestv', controle: 'administration', inviter: 'soutien'};
const TAILLES = [['93.75', 'Petite'], ['100', 'Normale'], ['112.5', 'Grande'], ['125', 'Très grande']];
const affichage = () => { try { return {taille: '100', calme: false, ...JSON.parse(localStorage.getItem('mk-affichage') || '{}')}; } catch (e) { return {taille: '100', calme: false}; } };
function appliquerAffichage() { const a = affichage(), r = document.documentElement; r.style.fontSize = TAILLES.some(t => t[0] === a.taille) && a.taille !== '100' ? a.taille + '%' : ''; r.classList.toggle('sans-mouvement', !!a.calme); }
appliquerAffichage();
const nomLangue = () => ({fr: 'Français', es: 'Español', en: 'English'})[(window.MakLangue && window.MakLangue.langue) || 'fr'];
// Toutes les rubriques et toutes les lignes sont ici, une seule fois : le menu, les pages et la recherche lisent cette liste
function rubriquesRegl() {
  const F = moi.role === 'fondateur', V = moi.role === 'vendeur', es = espace(), livreur = es === 'livreur', client = es === 'acheteur', actif = F || moi.statut === 'actif', interdit = (PAS_ICI[es] || []).concat(F || actif ? [] : ['commandes', 'portefeuille', 'affaires', 'createurs', 'messages', 'assistance']);
  const l = (ico, nom, aide, href, mots) => interdit.includes(href.slice(1).split('/')[0]) ? null : {ico, nom, aide, href, mots}, g = (ico, nom, aide, faire, mots) => ({ico, nom, aide, faire, mots});
  const R = [
    {cle: 'compte', ico: 'personne', nom: 'Compte', phrase: 'Votre photo, votre nom et vos coordonnées', groupes: [
      ['Mon identité', l('personne', 'Mes informations', 'Photo, nom, @nom, téléphone, ville', '#profil/infos', 'photo présentation bio email pays adresse pseudo modifier'), l('oeil', 'Voir mon profil public', 'Ce que les autres voient', '#profil', 'page abonnés'),
        F ? null : l('bouclier', 'Vérification d’identité', moi.statut === 'actif' ? 'Votre identité est vérifiée' : moi.statut === 'a_verifier' ? 'En attente' : 'Compte suspendu', moi.statut === 'actif' ? '#piece' : '#verification', 'passeport pièce selfie')],
      ['Mon activité', A_BOUTIQUE() ? l('boutique', 'Modifier la boutique', 'La présentation vue par les clients', '#profil/boutique', 'magasin présentation') : null, TYPE_COMPTE[moi.type_compte] ? l('immeuble', 'Mon entreprise', 'Vos preuves d’entreprise', '#profil/entreprise', 'usine fournisseur registre') : null],
      ['Quitter', g('sortie', 'Se déconnecter', 'Sur cet appareil seulement', seDeconnecter, 'sortir fermer session'), F ? null : l('corbeille', 'Supprimer mon compte', 'Effacer mes données', '#profil/supprimer', 'effacer fermer')]]},
    {cle: 'securite', ico: 'cadenas', nom: 'Sécurité', phrase: 'Mot de passe, double protection, appareils', mots: 'mot de passe code double protection changer pirate appareils déconnecter partout'},
    {cle: 'confidentialite', ico: 'bouclier', nom: 'Confidentialité et données', phrase: 'Qui peut vous écrire, membres bloqués, copie de vos données', mots: 'commentaires mentions bloquer débloquer membre télécharger mes données copie'},
    {cle: 'notifications', ico: 'cloche', nom: 'Notifications', phrase: 'Ce qui sonne sur votre téléphone', mots: 'sonner alerte nuit silence messages commandes argent push'},
    {cle: 'affichage', ico: 'palette', nom: 'Affichage et langue', phrase: 'Langue, taille du texte, animations', mots: 'français espagnol anglais langue grand petit texte lire lettres animations'},
    {cle: 'mestv', ico: 'ecran', nom: 'Vidéos et TV', phrase: 'Publier, gérer et regarder', groupes: [
      ['Mes vidéos', l('plus', 'Publier une vidéo', 'Filmer ou choisir dans la galerie', '#tv/publier', 'film ajouter'), l('film', 'Gérer mes vidéos', 'Modifier, cacher ou supprimer', '#profil/videos', 'effacer'), l('accord', 'Collaborations', 'Publier à deux', '#profil/collaborations', 'invitation'), l('trophee', 'Créateurs : filmer et gagner', 'Une commission par vente', '#createurs', 'gains argent')],
      ['Regarder', l('ecran', 'Lecture et son', 'Lecture automatique, son au démarrage', '#profil/lecture', 'muet volume'), l('question', 'Comment publier une vidéo', 'Les étapes', '#profil/aide', 'aide')]]},
    {cle: 'travail', ico: F ? 'boutique' : livreur ? 'scooter' : client ? 'sac' : 'boutique', nom: F ? 'Mon entreprise' : livreur ? 'Mes livraisons' : client ? 'Mes achats' : 'Mon commerce', phrase: F ? 'Commandes, argent et produits' : livreur ? 'Vos courses et vos gains' : client ? 'Vos commandes et vos paiements' : 'Ventes, produits, stock et argent', groupes: [
      ['Suivre', l('colis', F || VEND_EN_GROS() ? 'Commandes' : V ? 'Mes ventes' : livreur ? 'Mes courses' : 'Mes commandes', 'Où en est chaque commande', '#commandes', 'colis suivi livraison'), l('billet', 'Mon argent et mes reçus', 'Paiements et factures', '#portefeuille', 'payer iban facture'), F ? l('billet', 'Centre des revenus', 'Awin, eSIM et autres programmes', '#prive/revenus', 'affiliation') : null, V ? l('billet', 'Ma formule et mes moyens de paiement', 'Comment vos clients vous paient', '#argent', 'abonnement commission bizum être payé encaisser virement') : null],
      ['Vendre', V ? l('etiquette', 'Mes produits', 'Prix, photos, promotions', '#vendre', 'ajouter article') : null, A_BOUTIQUE() ? l('boite', 'Mon stock', 'Quantités restantes', '#stock', 'quantité') : null, A_BOUTIQUE() ? l('boutique', 'Ma boutique', 'Comme la voient les clients', '#vendeur/' + moi.id) : null, V ? l('etincelle', 'Studio IA', 'Créer mes publicités', '#studio', 'publicité image') : null],
      ['Développer', F ? l('accord', 'Affaires du Négociateur', 'Messages à valider', '#prive/negociateur') : livreur ? null : l('accord', 'Mes affaires MAKCISS', 'Les personnes que MAKCISS vous présente', '#affaires', 'partenaires'), livreur || client ? null : l('boussole', 'Mes opportunités', 'Qui achète ce que je vends', '#outils/opportunites'), l('briques', 'Mes outils', 'Convertir, calculer, faire un reçu', '#outils', 'carnet bénéfice devise')]]},
    {cle: 'appareil', ico: 'mobile', nom: 'Cet appareil', phrase: 'Installation, autorisations, mémoire, version', mots: 'installer application micro caméra autorisation vider cache mémoire mise à jour version connexion internet'},
    {cle: 'soutien', ico: 'bouee', nom: 'Aide et règles', phrase: 'Trouver une réponse, inviter, lire les règles', groupes: [
      ['Aide', g('livre', 'Comment ça marche', 'Le guide de votre espace', () => ouvrirGuide(PARCOURS_ROLE[moi.role]), 'tutoriel'), F ? l('bouee', 'Questions des membres', 'Répondre', '#prive/assistance') : l('bouee', 'Assistance', 'Une réponse tout de suite', '#assistance', 'problème contact aide'), l('partage', 'Inviter des gens', 'Votre lien personnel', '#profil/inviter', 'parrainer ami')],
      ['Règles', {ico: 'dossier', nom: 'Règles et conditions', aide: 'Ce qui est permis sur MAKCISS', href: 'conditions.html'}, {ico: 'bouclier', nom: 'Vie privée', aide: 'Comment vos données sont protégées', href: 'confidentialite.html'}]]}];
  if (F) R.push({cle: 'administration', ico: 'couronne', nom: 'Administration', phrase: 'Réservé au fondateur', groupes: [
    ['Diriger', l('ecran', 'Tableau de contrôle', 'Membres, agents et sécurité', '#prive/controle', 'chiffres'), l('valide', 'Vos décisions', 'Ce que les membres envoient', '#prive/decider', 'valider produits identités'), l('film', 'Contrôle de la TV', 'Vidéos et commentaires', '#profil/controle', 'cacher vidéo')],
    ['Membres et agents', l('personne', 'Comptes des membres', 'Points, suspension', ancreRubrique('Surveillance des membres'), 'suspendre'), l('robot', 'Les agents', 'Leur état et l’arrêt d’urgence', '#prive/les-agents', 'robot ia'), l('oeil', 'Aperçu des espaces', 'Voir l’application comme chaque métier', '#apercu', 'vendeur acheteur livreur')],
    ['Système', l('lien', 'Connexions', 'Boutiques et réseaux reliés', '#prive/connexions', 'tiktok facebook instagram awin'), l('etincelle', 'Envois et budget de l’IA', 'Emails et dépenses', ancreRubrique('Envois et budget de l’IA')), l('disquette', 'Sauvegarde', 'Télécharger toutes les données', ancreRubrique('Sauvegarde de mon compte'), 'copie'), l('liste', 'Historique', 'Les actions sensibles', ancreRubrique('Journal des actions sensibles'), 'journal')]]});
  R.forEach(r => { r.href = '#profil/' + r.cle; if (r.groupes) r.groupes = r.groupes.map(([t, ...x]) => [t, ...x.filter(Boolean)]).filter(x => x.length > 1); });
  return R;
}
const ligneRegl = x => h(x.href ? 'a' : 'button', {class: 'ligne-regl', href: x.href || null, type: x.href ? null : 'button', onclick: x.faire || null}, h('span', {class: 'ico-regl'}, iconePro(x.ico)), h('span', {class: 'texte-regl'}, h('strong', {}, x.nom), x.aide || x.phrase ? h('small', {}, x.aide || x.phrase) : null), x.valeur ? h('span', {class: 'valeur-regl'}, x.valeur) : null, h('span', {class: 'fleche-regl', 'aria-hidden': 'true'}, '›'));
const motsNus = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');
// La recherche lit les noms, les phrases et les mots de tous les jours, dans les trois langues
function chercheRegl(R, normal) {
  const res = h('div', {class: 'pile', hidden: true, 'aria-live': 'polite'}), dit = t => t && (window.MakLangue && window.MakLangue.t && window.MakLangue.t(t)) || t;
  const tout = R.flatMap(r => [{...r, ou: ''}, ...(r.groupes || []).flatMap(([, ...l]) => l.map(x => ({...x, phrase: r.nom})))]).map(x => ({...x, sac: motsNus([x.nom, dit(x.nom), x.aide, dit(x.aide), x.phrase, dit(x.phrase), x.mots].join(' '))}));
  const c = h('input', {type: 'search', class: 'cherche-regl', placeholder: 'Rechercher un paramètre', 'aria-label': 'Rechercher un paramètre', autocomplete: 'off', oninput: () => {
    const m = motsNus(c.value).split(/\s+/).filter(Boolean); res.hidden = !m.length; normal.hidden = !!m.length; if (!m.length) return;
    const l = tout.filter(x => m.every(k => x.sac.includes(k))).slice(0, 12);
    res.replaceChildren(l.length ? h('div', {class: 'liste-suivi'}, l.map(x => ligneRegl({...x, aide: x.phrase}))) : vide('Rien trouvé', 'Essayez un autre mot, par exemple « langue » ou « photo ».')); }});
  return [c, res];
}
// Le cadre commun : menu à gauche sur grand écran, chemin en haut de la page
function cadreRegl(titre, corps, cle) {
  const R = rubriquesRegl(), page = cle || location.hash.slice(1).split('/')[1] || 'parametres', mere = PARENT_REGL[page] || page, rub = R.find(r => r.cle === mere), accueil = page === 'parametres', grand = window.innerWidth >= 960;
  const [champ, res] = chercheRegl(R, corps), entree = (href, ico, nom, ici) => h('a', {href, 'aria-current': ici ? 'page' : null}, iconePro(ico), h('span', {}, nom));
  const chemin = accueil ? null : h('nav', {class: 'chemin-regl', 'aria-label': 'Vous êtes ici'}, h('a', {href: '#profil/parametres'}, 'Paramètres'), rub && mere !== page ? [h('span', {'aria-hidden': 'true'}, '›'), h('a', {href: rub.href}, rub.nom)] : null);
  coque('profil', h('div', {class: 'regl' + (accueil ? ' regl-accueil' : '')},
    h('aside', {class: 'regl-menu'}, h('a', {class: 'regl-moi', href: '#profil'}, photoMoi('petit'), h('span', {}, h('strong', {}, moi.entreprise || moi.nom || 'Mon profil'), h('small', {}, libelleRole(moi)))), grand ? champ : null,
      h('nav', {'aria-label': 'Rubriques des paramètres'}, entree('#profil/parametres', 'accueil', 'Accueil', accueil), R.map(r => entree(r.href, r.ico, r.nom, r.cle === mere)))),
    h('div', {class: 'regl-page'}, chemin, h('h1', {}, titre), accueil && !grand ? champ : null, res, corps)));
}
const pageRegl = (titre, ...corps) => { const z = h('div', {class: 'pile tv-reglages'}, corps); cadreRegl(titre, z); return z; };
function vueRubrique(cle) { const r = rubriquesRegl().find(x => x.cle === cle); if (!r) return vueParametres(); pageRegl(r.nom, ...r.groupes.map(([t, ...l]) => groupeRegl(t, l.map(ligneRegl)))); }
function vueParametres() {
  const R = rubriquesRegl(), courriel = h('small', {}, ''), etat = h('section', {class: 'etat-regl', hidden: true}), z = h('div', {class: 'pile tv-reglages'});
  z.append(h('a', {class: 'carte-moi', href: '#profil/infos'}, photoMoi(), h('span', {class: 'texte-regl'}, h('strong', {}, moi.entreprise || moi.nom || 'Mon profil'), h('small', {}, libelleRole(moi)), courriel), h('span', {class: 'bouton bouton-petit'}, 'Modifier')), etat,
    h('div', {class: 'liste-suivi rubriques-regl'}, R.map(ligneRegl)));
  cadreRegl('Paramètres', z, 'parametres'); etatCompte(etat, courriel);
}
// L'état réel du compte : ce qui est fait, et la seule chose utile à faire ensuite
async function etatCompte(z, courriel) {
  const [s, f, n] = await Promise.all([sb.auth.getSession().catch(() => ({})), sb.auth.mfa.listFactors().catch(() => ({error: 1})), monAppareil().catch(() => null)]);
  courriel.textContent = (s.data && s.data.session && s.data.session.user.email) || '';
  const E = [['Photo de profil', !!moi.photo || moi.role === 'fondateur', '#profil/infos', 'Ajoutez votre photo', 'On fait plus confiance à un vrai visage ou à un logo.'], ['Présentation', !!moi.bio, '#profil/infos', 'Présentez-vous en une phrase', 'Les visiteurs comprennent tout de suite ce que vous faites.'], ['Téléphone', !!moi.telephone, '#profil/infos', 'Ajoutez votre téléphone', 'Utile pour les commandes et les livraisons.']];
  if (!f.error) E.unshift(['Double protection', ((f.data && f.data.totp) || []).some(x => x.status === 'verified'), '#profil/securite', 'Activez la double protection', 'Sans votre téléphone, personne ne peut entrer dans votre compte.']);
  if (pushPossible()) E.push(['Notifications', Notification.permission === 'granted' && !!(n && n.abo), '#profil/notifications', 'Activez les notifications', 'Soyez prévenu d’un message ou d’une commande.']);
  const fait = E.filter(x => x[1]).length, suite = E.find(x => !x[1]); z.hidden = false;
  z.replaceChildren(h('div', {class: 'etat-regl-tete'}, h('h2', {}, suite ? 'Votre compte est prêt à ' + Math.round(fait / E.length * 100) + ' %' : 'Votre compte est complet'), h('progress', {max: E.length, value: fait, 'aria-label': 'Compte complété'})),
    h('ul', {}, E.map(([t, oui, href]) => h('li', {class: oui ? 'fait' : ''}, h('a', {href}, iconePro(oui ? 'ok' : 'point'), h('span', {}, t))))),
    suite ? h('div', {class: 'etat-regl-suite'}, h('span', {}, h('strong', {}, suite[3]), h('small', {}, suite[4])), h('a', {class: 'bouton bouton-plein bouton-petit', href: suite[2]}, 'Continuer')) : null);
}
const interrupteur = (titre, aide, val, faire) => h('label', {class: 'tv-reglage'}, h('span', {}, h('strong', {}, titre), aide ? h('small', {}, aide) : null), h('input', {type: 'checkbox', role: 'switch', class: 'bascule-tv', checked: val, onchange: async e => { const c = e.currentTarget; if (!await faire(c.checked)) c.checked = !c.checked; }}));
const choixRegl = (titre, aide, l, val, faire) => { const s = h('select', {'aria-label': titre, onchange: () => faire(s.value)}, l.map(([v, t]) => h('option', {value: v, selected: v === val}, t))); return h('label', {class: 'tv-reglage'}, h('span', {}, h('strong', {}, titre), aide ? h('small', {}, aide) : null), s); };
function vueAffichage() {
  const A = affichage(), garder = (k, v) => { A[k] = v; try { localStorage.setItem('mk-affichage', JSON.stringify(A)); } catch (e) { toast('Ce téléphone ne garde pas les réglages.'); } appliquerAffichage(); return true; }, L = window.MakLangue;
  const langue = choixRegl('Langue', 'Toute l’application change de langue', [['fr', 'Français'], ['es', 'Español'], ['en', 'English']], L ? L.langue : 'fr', v => L.choisir(v)); langue.querySelector('select').setAttribute('translate', 'no');
  pageRegl('Affichage et langue', groupeRegl('Langue', langue),
    groupeRegl('Texte', choixRegl('Taille du texte', 'Le changement se voit tout de suite', TAILLES, A.taille, v => garder('taille', v)), h('div', {class: 'exemple-texte'}, h('strong', {}, 'Exemple'), h('p', {}, 'Voici la taille des textes dans toute l’application.'))),
    groupeRegl('Mouvement', interrupteur('Réduire les animations', 'Moins de mouvements à l’écran', A.calme, v => garder('calme', v))), h('p', {class: 'meta'}, 'Ces choix restent sur cet appareil.'));
}
// Cet appareil : seulement des informations lues à l'instant
async function vueAppareil() {
  const z = pageRegl('Cet appareil', h('p', {class: 'meta'}, 'Lecture de l’appareil…')), U = navigator.userAgent, info = (nom, val, ton) => h('div', {class: 'tv-reglage'}, h('strong', {}, nom), h('span', {class: 'etat-info ' + (ton || '')}, val));
  const permis = async n => { try { return (await navigator.permissions.query({name: n})).state; } catch (e) { return null; } }, DIT = {granted: ['Autorisé', 'bien'], denied: ['Bloqué', 'voir'], prompt: ['Pas encore demandé', '']};
  const [cam, mic, mem] = await Promise.all([permis('camera'), permis('microphone'), navigator.storage && navigator.storage.estimate ? navigator.storage.estimate().catch(() => null) : null]);
  const notif = 'Notification' in window ? {granted: 'granted', denied: 'denied', default: 'prompt'}[Notification.permission] : null, version = (document.querySelector('script[src*="/app."]') || {src: ''}).src.split('app.')[1] || '', taille = o => o < 1e6 ? 'moins de 1 Mo' : Math.round(o / 1e6).toLocaleString(LOC) + ' Mo';
  const marque = estIOS() ? 'iPhone ou iPad' : /Android/.test(U) ? 'Téléphone ou tablette Android' : /Windows/.test(U) ? 'Ordinateur Windows' : /Mac/.test(U) ? 'Mac' : 'Ordinateur', nav = /Edg\//.test(U) ? 'Edge' : /OPR\//.test(U) ? 'Opera' : /Firefox|FxiOS/.test(U) ? 'Firefox' : /Chrome|CriOS/.test(U) ? 'Chrome' : /Safari/.test(U) ? 'Safari' : '—';
  const vider = async e => { const b = e.currentTarget; b.disabled = true; try { await Promise.all((await caches.keys()).map(k => caches.delete(k))); Object.keys(localStorage).filter(k => k.startsWith('mk-tr')).forEach(k => localStorage.removeItem(k)); toast('Mémoire vidée'); vueAppareil(); } catch (x) { b.disabled = false; toast('Impossible sur cet appareil'); } };
  const maj = async e => { const b = e.currentTarget; b.disabled = true; try { const t = await (await fetch('app.html?maj=' + Date.now(), {cache: 'no-store'})).text(), m = t.match(/min\/app\.([0-9a-f]+)\.js/); if (m && version && !version.startsWith(m[1])) { toast('Nouvelle version : l’application se recharge'); setTimeout(() => location.reload(), 900); return; } toast(m ? 'Vous avez la dernière version' : 'Vérification impossible'); } catch (x) { toast('Pas de connexion internet'); } b.disabled = false; };
  const invite = window.MakInstaller;
  if (!z.isConnected) return;
  z.replaceChildren(...[groupeRegl('Informations', info('Appareil', marque), info('Navigateur', nav), info('Connexion internet', navigator.onLine ? 'Connecté' : 'Hors connexion', navigator.onLine ? 'bien' : 'voir')),
    groupeRegl('Application', info('Installation', estInstallee() ? 'Installée' : 'Ouverte dans le navigateur', estInstallee() ? 'bien' : ''),
      estInstallee() ? null : invite ? h('div', {class: 'tv-reglage'}, h('span', {}, h('strong', {}, 'Installer MAKCISS'), h('small', {}, 'Une icône sur votre écran, comme les autres applications')), h('button', {type: 'button', class: 'bouton bouton-petit bouton-plein', onclick: async () => { invite.prompt(); await invite.userChoice; window.MakInstaller = null; vueAppareil(); }}, 'Installer')) : h('p', {class: 'tv-reglage meta'}, estIOS() ? 'Pour l’installer : dans Safari, touchez Partager, puis « Sur l’écran d’accueil ».' : 'Pour l’installer : ouvrez le menu du navigateur, puis « Installer l’application ».'),
      h('div', {class: 'tv-reglage'}, h('span', {}, h('strong', {}, 'Mise à jour'), h('small', {'data-langue-fixe': ''}, version.split('.')[0].slice(0, 8))), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: maj}, 'Vérifier'))),
    groupeRegl('Autorisations', ...[['Notifications', notif], ['Caméra', cam], ['Micro', mic]].map(([t, s]) => DIT[s] ? info(t, DIT[s][0], DIT[s][1]) : null), h('p', {class: 'tv-reglage meta'}, 'Pour changer une autorisation, touchez le cadenas à côté de l’adresse du site, ou ouvrez les réglages du téléphone.')),
    groupeRegl('Mémoire', h('div', {class: 'tv-reglage'}, h('span', {}, h('strong', {}, 'Mémoire utilisée'), h('small', {}, mem && mem.usage != null ? taille(mem.usage) : 'Pas indiquée par cet appareil')), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: vider}, 'Vider')), h('p', {class: 'tv-reglage meta'}, 'Vos commandes, vos messages et votre compte ne sont pas effacés.'))].filter(Boolean));
}
// Une copie de ce que le membre a donné et créé, lue avec ses propres droits
async function copierMesDonnees(b) {
  b.disabled = true;
  const lire = (t, col, champs) => sb.from(t).select(champs || '*').eq(col, moi.id).limit(1000), D = {profil: ['profils', 'id'], reglages: ['tv_reglages', 'profil_id'], achats: ['commandes', 'client_id'], ventes: ['commandes', 'vendeur_id'], produits: ['produits', 'vendeur_id'], factures: ['factures', 'vendeur_id'], videos: ['videos', 'auteur_id'], favoris: ['favoris', 'profil_id'], notifications: ['notifications', 'profil_id']};
  const l = await Promise.all(Object.entries(D).map(async ([k, [t, c]]) => [k, await lire(t, c)])), rate = l.filter(([, r]) => r.error).map(([k]) => k); b.disabled = false;
  if (rate.length) return toast('La copie n’est pas complète. Réessayez dans un instant.');
  const a = h('a', {href: URL.createObjectURL(new Blob([JSON.stringify({date: new Date().toISOString(), ...Object.fromEntries(l.map(([k, r]) => [k, r.data]))}, null, 1)], {type: 'application/json'})), download: 'mes-donnees-makciss-' + new Date().toISOString().slice(0, 10) + '.json'});
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Fichier téléchargé');
}
// Les réglages gardés sur le compte : qui peut commenter, être prévenu
async function reglagesCompte() {
  const {data} = await sb.from('tv_reglages').select('*').eq('profil_id', moi.id).maybeSingle(), R = {commentaires: 'tous', mentions: 'tous', prevenir: true, lieu: 'rien', montrer_metier: null, ...(data || {})};
  R.garder = async (k, val, muet) => { const c = typeof k === 'string' ? {[k]: val} : k, {error} = await sb.from('tv_reglages').upsert({profil_id: moi.id, commentaires: R.commentaires, mentions: R.mentions, prevenir: R.prevenir, lieu: R.lieu, montrer_metier: R.montrer_metier, ...c}); if (error) { toast(erreurLisible(error)); return false; } Object.assign(R, c); if (!muet) toast('Réglage enregistré'); return true; };
  return R;
}
async function vueConfidentialite() {
  const z = pageRegl('Confidentialité et données', h('p', {class: 'meta'}, 'Chargement…')), [R, {data: bloques}] = await Promise.all([reglagesCompte(), sb.from('blocages_membres').select('bloque_id').eq('bloqueur_id', moi.id)]);
  const noms = await Promise.all((bloques || []).map(b => sb.rpc('tv_createur', {p_id: b.bloque_id}).then(x => [b.bloque_id, (x.data && x.data.nom) || 'Membre'])));
  const choix = (k, nom) => { const s = h('select', {'aria-label': nom, onchange: async () => { if (!await R.garder(k, s.value)) s.value = R[k]; }}, COMMENTAIRES_TV.map(([v, t]) => h('option', {value: v, selected: v === R[k]}, t))); return h('label', {class: 'tv-reglage'}, h('span', {}, h('strong', {}, nom)), s); };
  z.replaceChildren(groupeRegl('Commentaires et mentions', choix('commentaires', 'Qui peut commenter mes vidéos'), choix('mentions', 'Qui peut me mentionner ou m’inviter')),
    groupeRegl('Membres bloqués', noms.length ? noms.map(([id, nom]) => h('div', {class: 'tv-reglage'}, h('strong', {}, nom), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: async e => { const l = e.currentTarget.parentNode, {error} = await sb.from('blocages_membres').delete().eq('bloque_id', id); if (error) return toast(erreurLisible(error)); l.replaceChildren(nom + ' : débloqué'); }}, 'Débloquer'))) : h('p', {class: 'tv-reglage meta'}, 'Aucun membre bloqué')),
    groupeRegl('Mes données', h('div', {class: 'tv-reglage'}, h('span', {}, h('strong', {}, 'Copie de mes données'), h('small', {}, 'Profil, commandes, produits, vidéos, factures')), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: e => copierMesDonnees(e.currentTarget)}, 'Télécharger')), ligneRegl({ico: 'personne', nom: 'Ce qui se voit sur mon profil', aide: 'Lieu, métier et présentation', href: '#profil/infos'}), moi.role === 'fondateur' ? null : ligneRegl({ico: 'corbeille', nom: 'Supprimer mon compte', aide: 'Effacer mes données', href: '#profil/supprimer'})));
}
function vueLecture() {
  const L = regTV(), local = (k, val) => { L[k] = val; localStorage.setItem('mk-tv', JSON.stringify(L)); if (k === 'son') sonTV = val; return true; };
  pageRegl('Lecture et son', groupeRegl('Sur cet appareil', interrupteur('Lecture automatique', 'La vidéo démarre quand elle est à l’écran', L.auto, v => local('auto', v)), interrupteur('Son au démarrage', null, L.son, v => local('son', v))));
}
// Ce qui sonne sur le téléphone : la base applique ces choix (pousser_notification). La sécurité du compte sonne toujours.
const FAMILLES_PUSH = [['Messages et appels', 'Clients, vendeurs, assistance', ['message', 'appel', 'assistance']], ['Commandes et livraisons', 'Chaque étape de vos commandes', ['commande', 'livraison', 'produit', 'validation']], ['Argent', 'Paiements, factures, rappels du carnet', ['argent', 'carnet', 'carnet_bilan', 'carnet_retard']], ['MAKCISS TV', 'Vidéos, abonnés, collaborations', ['video', 'invitation']], ['Occasions et affaires', 'Acheteurs et partenaires trouvés pour vous', ['opportunite', 'affaire', 'radar', 'detecteur', 'demande', 'publicite', 'suivi', 'rappel', 'equipe']]];
async function vueReglNotifications() {
  const z = pageRegl('Notifications', h('p', {class: 'meta'}, 'Chargement…')), [R, app] = await Promise.all([reglagesCompte(), monAppareil().catch(() => null)]); if (!z.isConnected) return;
  const muets = new Set(R.push_muet || []), msg = h('div'), relie = !!(app && app.abo) && Notification.permission === 'granted';
  const famille = ([t, aide, types]) => interrupteur(t, aide, !types.every(x => muets.has(x)), async oui => { const avant = [...muets]; types.forEach(x => oui ? muets.delete(x) : muets.add(x)); if (await R.garder('push_muet', [...muets])) return true; muets.clear(); avant.forEach(x => muets.add(x)); return false; });
  const couper = async e => { const b = e.currentTarget; b.disabled = true; const {error} = await sb.rpc('oublier_appareil', {p_endpoint: app.abo.endpoint}); if (error) { b.disabled = false; return toast(erreurLisible(error)); } await app.abo.unsubscribe().catch(() => {}); toast('Notifications coupées sur cet appareil'); vueReglNotifications(); };
  const activer = async e => { const b = e.currentTarget; b.disabled = true; await activerPush(msg); b.disabled = false; if (Notification.permission === 'granted' && msg.querySelector('.alerte-ok')) vueReglNotifications(); };
  z.replaceChildren(groupeRegl('Sur cet appareil', pushPossible() ? h('div', {class: 'tv-reglage'}, h('span', {}, h('strong', {}, relie ? 'Notifications activées' : 'Notifications coupées'), h('small', {}, relie ? 'Elles arrivent même quand l’application est fermée' : Notification.permission === 'denied' ? 'Bloquées par le navigateur : touchez le cadenas à côté de l’adresse pour les autoriser' : 'Vous les voyez seulement en ouvrant l’application')), h('button', {type: 'button', class: 'bouton bouton-petit' + (relie ? '' : ' bouton-plein'), onclick: relie ? couper : activer}, relie ? 'Couper' : 'Activer')) : h('p', {class: 'tv-reglage meta'}, estIOS() && !estInstallee() ? 'Sur iPhone : touchez Partager dans Safari, puis « Sur l’écran d’accueil ». Ouvrez MAKCISS depuis l’icône, puis revenez ici.' : 'Cet appareil ne permet pas les notifications.')), msg,
    groupeRegl('Ce qui sonne', FAMILLES_PUSH.map(famille)),
    groupeRegl('La nuit', interrupteur('Silence de 22 h à 8 h', 'Rien ne sonne, vous lisez tout le matin', !!R.nuit_calme, v => R.garder({nuit_calme: v, fuseau: Intl.DateTimeFormat().resolvedOptions().timeZone || null}))),
    groupeRegl('MAKCISS TV', interrupteur('Nouvelles vidéos', 'Quand un membre que je suis publie', R.prevenir, v => R.garder('prevenir', v))),
    h('p', {class: 'meta'}, 'La sécurité de votre compte sonne toujours. Tout reste lisible dans l’application.'), h('a', {class: 'bouton', href: '#notifications'}, 'Voir mes notifications'));
}
async function vueSecurite() {
  const msg = h('div'), f = h('form', {class: 'form carte', onsubmit: async e => { e.preventDefault(); const x = new FormData(f); if (x.get('a') !== x.get('b')) return msg.replaceChildren(alerte('Les deux mots de passe sont différents.')); const {error} = await sb.auth.updateUser({password: x.get('a')}); if (!error) f.reset(); msg.replaceChildren(error ? alerte(erreurLisible(error)) : alerte('Mot de passe changé', 'ok')); }},
    h('label', {}, 'Nouveau mot de passe', h('input', {name: 'a', type: 'password', required: true, minlength: MIN_MDP, autocomplete: 'new-password'})), h('label', {}, 'Le même, encore une fois', h('input', {name: 'b', type: 'password', required: true, minlength: MIN_MDP, autocomplete: 'new-password'})), msg, h('button', {type: 'submit', class: 'bouton bouton-plein'}, 'Changer mon mot de passe'));
  const double = h('div', {}, h('p', {class: 'meta'}, 'Chargement…'));
  const partout = async e => { const b = e.currentTarget; if (!confirm('Fermer votre compte sur tous les autres appareils ? Celui-ci reste ouvert.')) return; b.disabled = true; const {error} = await sb.auth.signOut({scope: 'others'}); b.disabled = false; toast(error ? erreurLisible(error) : 'Les autres appareils sont déconnectés'); };
  pageRegl('Sécurité', h('section', {}, h('h2', {}, 'Double protection'), double), h('section', {}, h('h2', {}, 'Mot de passe'), f),
    groupeRegl('Mes appareils', h('div', {class: 'tv-reglage'}, h('span', {}, h('strong', {}, 'Déconnecter les autres appareils'), h('small', {}, 'Téléphone perdu, ordinateur d’un ami…')), h('button', {type: 'button', class: 'bouton bouton-petit', onclick: partout}, 'Déconnecter')))); double.replaceChildren(await blocDoubleProtection());
}
function vuePublierTV() {
  if (moi.role !== 'fondateur' && moi.statut !== 'actif') { location.replace('#verification'); return; }
  const msg = h('div'); coque('tv', [hautTV('Publier une vidéo', '#profil'), h('div', {class: 'pile tv-reglages tv-publier'}, msg, formVideo(msg), h('a', {href: '#profil/aide'}, 'Comment publier une vidéo'))]);
}
function vueProfil(page) {
  window.scrollTo(0, 0);
  const inviter = () => { const b = h('div'); pageRegl('Inviter des gens', b); blocInviter(b); };
  const P = {parametres: vueParametres, infos: vueCompteTV, boutique: vueReglBoutique, securite: vueSecurite, confidentialite: vueConfidentialite, videos: vueGererTV, lecture: vueLecture, notifications: vueReglNotifications, affichage: vueAffichage, appareil: vueAppareil, ...Object.fromEntries(['compte', 'mestv', 'travail', 'soutien', 'administration'].map(c => [c, () => vueRubrique(c)])), aide: vueAideTV, collaborations: vueCollaborations, controle: vueControleTV, suivis: () => vueLiens('suivis'), abonnes: () => vueLiens('abonnes'), inviter, entreprise: () => pageRegl('Mon entreprise', blocPreuveEntreprise()), supprimer: () => pageRegl('Supprimer mon compte', moi.role === 'fondateur' ? h('p', {}, 'Le compte du fondateur ne se supprime pas ici.') : blocSuppression())};
  return P[page] ? P[page]() : vuePageMembre(moi.id, ['privees', 'favoris', 'aimees', 'republiees'].includes(page) ? page : null);
}
