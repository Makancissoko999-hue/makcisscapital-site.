// Guide illustré MAKCISS CAPITAL : chaque étape = une image de téléphone + une phrase lue à voix haute.
// Utilisé par la page publique « Comment faire » et par l'application (bouton « ? »).
(function () {
  var C = {nuit: '#0E1638', indigo: '#15204B', safran: '#1B2150', clair: '#EEF0F6', papier: '#F5F6FA', baobab: '#3A4473', gris: '#9AA3BF', ligne: '#D9DDEA', blanc: '#FFFFFF', rouge: '#C0392B'};

  // ---------- Petits dessins ----------
  function tel(contenu, titre) {
    return '<svg viewBox="0 0 240 380" role="img" xmlns="http://www.w3.org/2000/svg"><title>' + (titre || '') + '</title>' +
      '<rect x="22" y="6" width="196" height="368" rx="30" fill="' + C.nuit + '"/>' +
      '<rect x="32" y="18" width="176" height="344" rx="22" fill="' + C.papier + '"/>' +
      '<rect x="32" y="18" width="176" height="40" rx="22" fill="' + C.indigo + '"/><rect x="32" y="40" width="176" height="18" fill="' + C.indigo + '"/>' +
      '<rect x="44" y="30" width="16" height="16" rx="4" fill="' + C.safran + '"/><rect x="66" y="35" width="60" height="6" rx="3" fill="#fff" opacity=".85"/>' +
      contenu + '</svg>';
  }
  function doigt(x, y) {
    return '<g class="g-doigt"><circle cx="' + x + '" cy="' + y + '" r="16" fill="' + C.safran + '" opacity=".35"><animate attributeName="r" values="10;20;10" dur="1.6s" repeatCount="indefinite"/></circle>' +
      '<path transform="translate(' + (x - 6) + ',' + (y - 2) + ')" d="M6 0c2 0 3 1 3 3v9l2-1c2-1 4 0 4 2l1 9c0 4-3 7-7 7H6c-3 0-5-2-6-4l-3-7c-1-2 1-4 3-3l3 2V3c0-2 1-3 3-3z" fill="#fff" stroke="' + C.nuit + '" stroke-width="2"/></g>';
  }
  function carte(x, y, w, h, fond, bord) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="10" fill="' + (fond || '#fff') + '" stroke="' + (bord || C.ligne) + '" stroke-width="' + (bord ? 3 : 1.5) + '"/>'; }
  function barre(x, y, w, c, h) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + (h || 6) + '" rx="3" fill="' + (c || C.ligne) + '"/>'; }
  function bouton(x, y, w, c, txt) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="30" rx="9" fill="' + c + '"/>' + (txt ? '<text x="' + (x + w / 2) + '" y="' + (y + 20) + '" text-anchor="middle" font-family="system-ui,sans-serif" font-size="12" font-weight="700" fill="' + (c === C.safran ? C.nuit : '#fff') + '">' + txt + '</text>' : ''); }
  function texte(x, y, t, taille, couleur, poids) { return '<text x="' + x + '" y="' + y + '" font-family="system-ui,sans-serif" font-size="' + (taille || 12) + '" font-weight="' + (poids || 700) + '" fill="' + (couleur || C.indigo) + '">' + t + '</text>'; }
  function sac(x, y, s) { s = s || 1; return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')"><path d="M4 10h32l-3 26H7z" fill="' + C.safran + '"/><path d="M12 10V7a8 8 0 0 1 16 0v3" fill="none" stroke="' + C.nuit + '" stroke-width="3"/></g>'; }
  function riz(x, y, s) { s = s || 1; return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')"><path d="M8 4h24l4 34H4z" fill="#EADCB8" stroke="#B9A06A" stroke-width="2"/><rect x="12" y="16" width="16" height="10" rx="2" fill="' + C.baobab + '"/></g>'; }
  function camion(x, y, s) { s = s || 1; return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')"><rect x="0" y="6" width="30" height="20" rx="3" fill="' + C.indigo + '"/><path d="M30 12h10l6 7v7H30z" fill="' + C.safran + '"/><circle cx="9" cy="28" r="5" fill="' + C.nuit + '"/><circle cx="38" cy="28" r="5" fill="' + C.nuit + '"/></g>'; }
  function personne(x, y, c, s) { s = s || 1; return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')"><circle cx="16" cy="10" r="9" fill="' + (c || C.safran) + '"/><path d="M0 40a16 16 0 0 1 32 0z" fill="' + C.indigo + '"/></g>'; }
  function piece(x, y, s) { s = s || 1; return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')"><rect width="70" height="44" rx="6" fill="#fff" stroke="' + C.indigo + '" stroke-width="2.5"/><circle cx="20" cy="20" r="8" fill="' + C.gris + '"/><path d="M8 38a12 12 0 0 1 24 0z" fill="' + C.gris + '"/><rect x="38" y="12" width="24" height="4" rx="2" fill="' + C.indigo + '"/><rect x="38" y="22" width="18" height="4" rx="2" fill="' + C.ligne + '"/><rect x="38" y="31" width="22" height="4" rx="2" fill="' + C.ligne + '"/></g>'; }
  function coche(x, y) { return '<g transform="translate(' + x + ',' + y + ')"><circle r="16" fill="' + C.baobab + '"/><path d="M-7 0l5 5 9-10" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></g>'; }
  function etiquette(x, y) { return '<g transform="translate(' + x + ',' + y + ')"><rect x="-26" y="-11" width="52" height="20" rx="10" fill="' + C.safran + '"/><text x="0" y="4" text-anchor="middle" font-family="system-ui,sans-serif" font-size="10" font-weight="800" fill="' + C.nuit + '">EXEMPLE</text></g>'; }

  // ---------- Scènes ----------
  var S = {
    roles: function (choix) {
      var y = 74, items = [['J’achète', sac], ['Je vends', function (x, yy) { return '<g transform="translate(' + x + ',' + yy + ')"><path d="M2 14h36l-4-10H6z" fill="' + C.safran + '"/><rect x="5" y="14" width="30" height="22" fill="#fff" stroke="' + C.indigo + '" stroke-width="2.5"/><rect x="16" y="24" width="8" height="12" fill="' + C.indigo + '"/></g>'; }], ['Je livre', camion]];
      return tel(items.map(function (it, i) {
        var actif = i === choix, yy = y + i * 90;
        return carte(46, yy, 148, 78, actif ? C.clair : '#fff', actif ? C.safran : null) + it[1](98, yy + 10, 1) + texte(120, yy + 66, it[0], 13).replace('<text', '<text text-anchor="middle"');
      }).join('') + doigt(150, y + choix * 90 + 50), 'Choisir son rôle');
    },
    compte: function () {
      return tel(texte(46, 84, 'Créer mon compte', 14) +
        [104, 150, 196].map(function (y, i) { return barre(46, y - 12, [40, 30, 60][i], C.gris, 5) + carte(46, y - 2, 148, 30); }).join('') +
        texte(54, 117, 'Awa Traoré', 11, C.nuit, 500) + texte(54, 163, 'awa@exemple.com', 11, C.nuit, 500) + texte(54, 209, '••••••••', 13, C.nuit, 500) +
        bouton(46, 250, 148, C.indigo, 'Créer mon compte') + doigt(150, 266) + etiquette(170, 330), 'Créer un compte');
    },
    email: function () {
      return '<svg viewBox="0 0 240 380" role="img" xmlns="http://www.w3.org/2000/svg"><title>Confirmer son email</title>' +
        '<rect x="30" y="90" width="180" height="120" rx="12" fill="#fff" stroke="' + C.indigo + '" stroke-width="3"/><path d="M30 100l90 60 90-60" fill="none" stroke="' + C.indigo + '" stroke-width="3"/>' +
        '<circle cx="196" cy="96" r="18" fill="' + C.safran + '"/><text x="196" y="102" text-anchor="middle" font-family="system-ui" font-size="18" font-weight="800" fill="' + C.nuit + '">1</text>' +
        bouton(60, 236, 120, C.baobab, 'Confirmer') + doigt(150, 252) + '</svg>';
    },
    identite: function () {
      return tel(texte(46, 84, 'Ma pièce', 14) + piece(46, 98, 1) + piece(124, 98, .9).replace('<circle cx="20"', '<circle opacity=".3" cx="20"') +
        '<g transform="translate(70,170)"><rect width="100" height="120" rx="12" fill="#fff" stroke="' + C.ligne + '" stroke-width="1.5"/></g>' + personne(98, 186, C.safran, 1.4) + piece(112, 236, .55) +
        bouton(46, 304, 148, C.safran, 'Envoyer') + doigt(150, 320), 'Montrer sa pièce d’identité');
    },
    attente: function () {
      return tel('<g transform="translate(120,150)"><circle r="44" fill="' + C.safran + '"/><path d="M-16 -24h32M-16 24h32" stroke="' + C.nuit + '" stroke-width="4" stroke-linecap="round"/><path d="M-12 -22h24L0 0zM0 0l12 22h-24z" fill="#fff" stroke="' + C.nuit + '" stroke-width="3" stroke-linejoin="round"/><path d="M-6 18h12L0 8z" fill="' + C.nuit + '"/></g>' +
        texte(120, 230, 'Vérification…', 14).replace('<text', '<text text-anchor="middle"') + coche(120, 290) + texte(120, 334, 'Compte ouvert', 12, C.baobab).replace('<text', '<text text-anchor="middle"'), 'Attendre la vérification');
    },
    categories: function () {
      var cases = '';
      for (var i = 0; i < 6; i++) { var x = 46 + (i % 2) * 76, y = 74 + Math.floor(i / 2) * 76; cases += carte(x, y, 70, 68, i === 0 ? C.clair : '#fff', i === 0 ? C.safran : null); }
      return tel(cases + riz(64, 84, .9) + '<path d="M140 92h16l-2 30h-12z" fill="' + C.safran + '"/>' + '<rect x="72" y="166" width="20" height="34" rx="4" fill="' + C.indigo + '"/>' +
        '<path d="M140 176l10-6h12l10 6-4 8h-4v18h-16v-18h-4z" fill="' + C.safran + '"/>' + '<path d="M64 250l18-14 18 14v18H64z" fill="' + C.indigo + '"/>' + '<rect x="140" y="242" width="36" height="24" rx="4" fill="' + C.safran + '"/>' +
        doigt(96, 120), 'Choisir une catégorie');
    },
    produit: function () {
      return tel(carte(46, 70, 148, 110, '#fff') + riz(96, 86, 1.6) + texte(46, 200, 'Riz parfumé 25 kg', 13) + texte(46, 220, '30 € / sac', 13, C.baobab) +
        '<text x="46" y="240" font-size="13" fill="' + C.safran + '">★★★★★</text>' + texte(118, 240, 'Vendeur vérifié', 9, C.gris, 600) +
        bouton(46, 258, 148, C.safran, 'Commander') + bouton(46, 296, 148, C.indigo, 'Écrire au vendeur') + doigt(150, 274) + etiquette(170, 92), 'Choisir un produit');
    },
    commander: function () {
      return tel(texte(46, 84, 'Commander', 14) + barre(46, 96, 50, C.gris, 5) + carte(46, 106, 148, 28) + texte(56, 125, '2 sacs', 11, C.nuit, 600) +
        barre(46, 146, 70, C.gris, 5) + carte(46, 156, 148, 40) + texte(56, 175, 'Hamdallaye ACI 2000', 10, C.nuit, 500) + texte(56, 188, 'Bamako', 10, C.nuit, 500) +
        '<g transform="translate(46,210)"><rect width="148" height="40" rx="8" fill="' + C.clair + '"/><text x="10" y="17" font-family="system-ui" font-size="9.5" font-weight="700" fill="' + C.nuit + '">Payer avant l’envoi</text><text x="10" y="31" font-family="system-ui" font-size="9" fill="' + C.nuit + '">MAKCISS ne garde jamais l’argent</text></g>' +
        bouton(46, 266, 148, C.safran, 'Envoyer la commande') + doigt(150, 282), 'Passer la commande');
    },
    discuter: function () {
      return tel('<rect x="46" y="74" width="110" height="34" rx="12" fill="#fff" stroke="' + C.ligne + '"/>' + texte(56, 95, 'Bonjour, livré quand ?', 10, C.nuit, 500) +
        '<rect x="84" y="118" width="110" height="34" rx="12" fill="' + C.indigo + '"/>' + texte(94, 139, 'Demain matin 👍', 10, '#fff', 500) +
        '<rect x="46" y="162" width="96" height="70" rx="12" fill="#fff" stroke="' + C.ligne + '"/>' + riz(76, 170, 1.2) +
        '<rect x="84" y="242" width="110" height="30" rx="15" fill="' + C.indigo + '"/><path d="M98 257h70" stroke="#fff" stroke-width="2" stroke-dasharray="3 3"/><circle cx="96" cy="257" r="6" fill="' + C.safran + '"/>' +
        '<rect x="46" y="300" width="112" height="30" rx="15" fill="#fff" stroke="' + C.ligne + '"/><circle cx="182" cy="315" r="16" fill="' + C.safran + '"/><path d="M182 306a4 4 0 0 1 4 4v6a4 4 0 0 1-8 0v-6a4 4 0 0 1 4-4zM175 315a7 7 0 0 0 14 0" fill="none" stroke="' + C.nuit + '" stroke-width="2"/>' +
        doigt(182, 315), 'Parler au vendeur');
    },
    appel: function () {
      return tel('<rect x="32" y="58" width="176" height="304" fill="' + C.nuit + '"/>' + personne(96, 120, C.safran, 1.6) + texte(120, 214, 'Bakary', 14, '#fff').replace('<text', '<text text-anchor="middle"') +
        texte(120, 234, 'Appel vidéo', 10, '#C9CFE6', 500).replace('<text', '<text text-anchor="middle"') + '<rect x="150" y="70" width="46" height="60" rx="8" fill="#26305C" stroke="#fff"/>' + personne(157, 80, '#E8B7A0', .9) +
        '<circle cx="90" cy="310" r="20" fill="' + C.baobab + '"/><circle cx="150" cy="310" r="20" fill="' + C.rouge + '"/>' + doigt(90, 310), 'Appeler');
    },
    livraison: function () {
      return tel(carte(46, 70, 148, 72, '#fff') + camion(70, 88, 1.6) + '<path d="M150 108h30" stroke="' + C.safran + '" stroke-width="3" stroke-dasharray="4 4"/>' +
        texte(46, 166, 'En livraison', 13, C.safran) + carte(46, 178, 148, 92, '#fff') + riz(72, 192, 1.1) + personne(130, 196, C.safran, 1.1) +
        texte(46, 290, 'Photo de livraison', 11, C.baobab) + coche(178, 290), 'Recevoir la livraison');
    },
    noter: function () {
      return tel(texte(46, 90, 'Notez le vendeur', 14) + '<text x="120" y="150" text-anchor="middle" font-size="34" fill="' + C.safran + '">★★★★☆</text>' +
        carte(46, 176, 148, 40) + texte(56, 200, 'Bon riz, merci !', 11, C.nuit, 500) + bouton(46, 236, 148, C.indigo, 'Envoyer mon avis') + doigt(156, 140), 'Noter le vendeur');
    },
    photoProduit: function () {
      return tel('<rect x="46" y="70" width="148" height="150" rx="12" fill="' + C.nuit + '"/>' + riz(96, 104, 1.8) + '<rect x="58" y="82" width="124" height="126" rx="6" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="6 5"/>' +
        '<circle cx="120" cy="252" r="22" fill="#fff" stroke="' + C.safran + '" stroke-width="5"/>' + texte(46, 300, 'Photos claires,', 11, C.indigo, 600) + texte(46, 316, 'produit en entier', 11, C.indigo, 600) + doigt(120, 252), 'Photographier le produit');
    },
    prix: function () {
      return tel(texte(46, 84, 'Ajouter un produit', 13) + carte(46, 96, 148, 28) + texte(56, 115, 'Riz parfumé 25 kg', 11, C.nuit, 500) +
        carte(46, 134, 70, 28) + texte(56, 153, '30', 12, C.nuit, 700) + carte(124, 134, 70, 28) + texte(134, 153, 'EUR', 11, C.nuit, 600) +
        carte(46, 172, 148, 28) + texte(56, 191, 'Mali, Sénégal', 11, C.nuit, 500) + '<g transform="translate(46,212)">' + [0, 1, 2].map(function (i) { return '<rect x="' + i * 50 + '" width="44" height="44" rx="6" fill="' + C.clair + '" stroke="' + C.safran + '"/>'; }).join('') + '</g>' +
        bouton(46, 276, 148, C.safran, 'Envoyer pour vérification') + doigt(150, 292), 'Mettre le prix');
    },
    valide: function () {
      return tel(carte(46, 74, 148, 70, '#fff') + riz(60, 86, 1.1) + texte(110, 102, 'Riz parfumé', 11) + '<rect x="110" y="112" width="60" height="18" rx="9" fill="#E3F1EA"/>' + texte(117, 125, 'Publié', 10, C.baobab) +
        '<g transform="translate(46,166)"><rect width="148" height="96" rx="10" fill="' + C.indigo + '"/></g>' + riz(60, 178, 1.2) + texte(110, 196, 'À la une', 10, C.safran) + texte(110, 214, 'Riz : livré', 11, '#fff') + texte(110, 230, 'en 48 h', 11, '#fff') +
        coche(178, 74) + etiquette(120, 300), 'Produit publié');
    },
    nouvelleCommande: function () {
      return tel(texte(46, 84, 'Nouvelle commande', 13) + carte(46, 96, 148, 120, '#fff') + riz(58, 108, 1) + texte(104, 122, '2 sacs', 12) + texte(104, 140, '60 €', 12, C.baobab) +
        personne(58, 160, C.safran, .8) + texte(92, 182, 'Awa, Bamako', 10, C.nuit, 500) + bouton(46, 230, 70, C.indigo, 'Accepter') + bouton(124, 230, 70, '#E9C4C4', '') + texte(140, 250, 'Refuser', 11, '#7A1F1F') + doigt(80, 246), 'Accepter une commande');
    },
    colis: function () {
      return tel(texte(46, 84, 'Livraison MK-26…', 12) + carte(46, 96, 148, 86, '#fff') + riz(60, 108, 1.1) + texte(106, 124, 'Récupérer chez', 10, C.gris, 600) + texte(106, 140, 'Bakary', 12) + texte(106, 160, 'Livrer à Awa', 10, C.nuit, 600) +
        camion(86, 200, 1.4) + bouton(46, 262, 148, C.indigo, 'Colis récupéré') + doigt(150, 278), 'Récupérer le colis');
    },
    preuve: function () {
      return tel('<rect x="46" y="70" width="148" height="150" rx="12" fill="' + C.nuit + '"/>' + personne(88, 100, C.safran, 1.4) + riz(132, 140, 1) +
        '<circle cx="120" cy="252" r="22" fill="#fff" stroke="' + C.safran + '" stroke-width="5"/>' + bouton(46, 290, 148, C.safran, 'Confirmer la livraison') + doigt(120, 252), 'Photo de livraison');
    },
    signaler: function () {
      return tel(carte(46, 74, 148, 100, '#fff') + riz(96, 86, 1.4) + '<rect x="46" y="190" width="100" height="30" rx="9" fill="#FBEAEA"/>' + texte(58, 210, '⚠ Signaler', 12, '#9B2C2C') +
        carte(46, 232, 148, 98, '#fff') + ['Arnaque', 'Faux produit', 'Comportement'].map(function (t, i) { return '<circle cx="60" cy="' + (254 + i * 26) + '" r="6" fill="' + (i === 0 ? C.rouge : '#fff') + '" stroke="' + C.gris + '"/>' + texte(74, 258 + i * 26, t, 11, C.nuit, 600); }).join('') + doigt(96, 205), 'Signaler une arnaque');
    }
  };

  // ---------- Parcours ----------
  var PARCOURS = {
    acheter: {titre: 'Acheter', etapes: [
      ['roles', 'Touchez « J’achète ».', 0], ['compte', 'Écrivez votre nom, votre email et un mot de passe. Touchez « Créer mon compte ».'],
      ['email', 'Ouvrez votre email et touchez le bouton pour confirmer.'], ['identite', 'Prenez en photo votre pièce d’identité, puis un selfie avec la pièce.'],
      ['attente', 'MAKCISS vérifie votre pièce. Ensuite votre compte s’ouvre.'], ['categories', 'Touchez l’image de ce que vous cherchez.'],
      ['categories', 'Vous ne trouvez pas ? Touchez « Je cherche » et écrivez ce que vous voulez : MAKCISS vous présente les vendeurs.'],
      ['produit', 'Regardez le produit, le prix et les avis du vendeur. Touchez « + Panier » : vous pouvez ajouter plusieurs produits.'], ['commander', 'Ouvrez le panier et touchez « Commander tout ». Écrivez votre adresse, puis payez le vendeur. Il confirme l’argent et envoie le colis.'],
      ['discuter', 'Parlez au vendeur : écrivez, envoyez une photo ou un message vocal. Chaque message peut être lu à voix haute.'], ['appel', 'Vous pouvez aussi l’appeler, avec ou sans vidéo.'],
      ['livraison', 'Le livreur apporte la commande. Il prend une photo comme preuve.'], ['noter', 'Donnez des étoiles au vendeur.'],
      ['signaler', 'Un problème ou une arnaque ? Touchez « Signaler ». MAKCISS s’en occupe.']]},
    vendre: {titre: 'Vendre', etapes: [
      ['roles', 'Touchez « Je vends ».', 1], ['compte', 'Créez votre compte avec votre nom, votre email et un mot de passe.'],
      ['identite', 'Montrez votre pièce d’identité et faites un selfie avec elle.'], ['attente', 'MAKCISS vérifie. Ensuite vous pouvez vendre.'],
      ['photoProduit', 'Prenez votre produit en photo, bien éclairé et en entier.'], ['prix', 'Écrivez le nom, le prix et les pays où vous livrez. Touchez « Publier mon produit ».'],
      ['valide', 'Quand MAKCISS valide, votre produit apparaît au marché et sur votre page boutique. Publiez aussi une vidéo sur MAKCISS TV.'],
      ['nouvelleCommande', 'Quand un acheteur cherche ce que vous vendez, MAKCISS vous le présente : vous recevez une notification.'],
      ['nouvelleCommande', 'Le client vous a payé : regardez votre compte, puis touchez « J’ai bien reçu ».'], ['discuter', 'Parlez au client pour préparer la livraison.'],
      ['livraison', 'Envoyez le colis et touchez « J’ai envoyé le colis ».']]},
    livrer: {titre: 'Livrer', etapes: [
      ['roles', 'Touchez « Je livre ».', 2], ['compte', 'Créez votre compte.'], ['identite', 'Montrez votre pièce d’identité et faites un selfie avec elle.'],
      ['attente', 'MAKCISS vérifie. Ensuite vous recevez des livraisons.'], ['colis', 'Allez chercher le colis chez le vendeur. Touchez « Colis récupéré ».'],
      ['discuter', 'Parlez au client et au vendeur dans la discussion de la commande.'], ['preuve', 'Chez le client, prenez une photo de la livraison et confirmez.']]}
  };

  // ---------- Voix ----------
  var voixActive = true;
  try { voixActive = localStorage.getItem('mk-voix') !== 'non'; } catch (e) {}
  function parler(t) {
    return;
    if (!('speechSynthesis' in window) || !voixActive) return;
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(t.replace(/«|»/g, '')); u.lang = 'fr-FR'; u.rate = 0.92;
    var v = speechSynthesis.getVoices().filter(function (x) { return /^fr/i.test(x.lang); })[0]; if (v) u.voice = v;
    speechSynthesis.speak(u);
  }
  function taire() { if ('speechSynthesis' in window) speechSynthesis.cancel(); }

  // ---------- Lecteur ----------
  function lecteur(cle, options) {
    options = options || {};
    var p = PARCOURS[cle], i = Math.max(0, Math.min(options.debut || 0, PARCOURS[cle].etapes.length - 1));
    var racine = document.createElement('div'); racine.className = 'guide';
    racine.innerHTML = '<div class="guide-image" aria-live="polite"></div>' +
      '<div class="guide-bas"><p class="guide-num"></p><p class="guide-texte"></p>' +
      '<div class="guide-points" aria-hidden="true"></div>' +
      '<div class="guide-boutons"><button type="button" class="guide-prec" aria-label="Étape précédente">‹</button>' +
      '<button type="button" class="guide-lecture" aria-label="Pause">❚❚</button>' +
      '<button type="button" class="guide-suiv" aria-label="Étape suivante">›</button></div></div>';
    var img = racine.querySelector('.guide-image'), txt = racine.querySelector('.guide-texte'), num = racine.querySelector('.guide-num'), points = racine.querySelector('.guide-points');
    points.innerHTML = p.etapes.map(function () { return '<span></span>'; }).join('');
    function montrer(parle) {
      var e = p.etapes[i];
      img.innerHTML = S[e[0]](e[2]);
      txt.textContent = e[1];
      num.textContent = (i + 1) + ' / ' + p.etapes.length;
      [].forEach.call(points.children, function (s, k) { s.className = k === i ? 'actif' : ''; });
      racine.querySelector('.guide-prec').disabled = i === 0;
      var suiv = racine.querySelector('.guide-suiv');
      suiv.textContent = i === p.etapes.length - 1 ? '✓' : '›';
      suiv.setAttribute('aria-label', i === p.etapes.length - 1 ? 'Terminer' : 'Étape suivante');
      img.firstChild && img.firstChild.classList && img.firstChild.classList.add('guide-entree');
    }
    racine.querySelector('.guide-prec').onclick = function () { if (i > 0) { i--; montrer(true); } };
    racine.querySelector('.guide-suiv').onclick = function () { if (i < p.etapes.length - 1) { i++; montrer(true); } else { taire(); if (options.fin) options.fin(); else { i = 0; montrer(false); } } };
    // Lecture automatique : l'exemple se joue tout seul, étape après étape, comme une vidéo.
    var lecture = !window.matchMedia('(prefers-reduced-motion: reduce)').matches, minuterie = null;
    var btn = racine.querySelector('.guide-lecture');
    function planifier() {
      clearTimeout(minuterie);
      btn.textContent = lecture ? '❚❚' : '▶'; btn.setAttribute('aria-label', lecture ? 'Pause' : 'Lecture');
      racine.classList.toggle('en-lecture', lecture);
      if (!lecture) return;
      minuterie = setTimeout(function () {
        if (!document.body.contains(racine)) return;
        i = i < p.etapes.length - 1 ? i + 1 : 0; montrer(false); planifier();
      }, 3600);
    }
    btn.onclick = function () { lecture = !lecture; planifier(); };
    ['.guide-prec', '.guide-suiv'].forEach(function (sel) { racine.querySelector(sel).addEventListener('click', function () { lecture = false; planifier(); }); });
    setTimeout(planifier, 0);
    var x0 = null;
    img.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, {passive: true});
    img.addEventListener('touchend', function (e) { if (x0 === null) return; var d = e.changedTouches[0].clientX - x0; x0 = null;
      if (d < -40) racine.querySelector('.guide-suiv').click(); else if (d > 40) racine.querySelector('.guide-prec').click(); });
    montrer(!!options.parlerDebut);
    return racine;
  }

  // Lire à voix haute le texte principal d'une page (titres, boutons, phrases visibles).
  function lirePage(zone) {
    zone = zone || document.querySelector('main') || document.body;
    var morceaux = [], vus = new Set();
    zone.querySelectorAll('h1, h2, h3, p, label, button, a.bouton, .tuile, .bouton-geant, .carte-produit h3, .prix').forEach(function (n) {
      if (n.closest('[hidden], .guide, script, nav, footer') || !n.offsetParent) return;
      var t = (n.getAttribute('aria-label') && n.tagName === 'BUTTON' && !n.textContent.trim() ? n.getAttribute('aria-label') : n.textContent).replace(/\s+/g, ' ').trim();
      if (t && t.length > 1 && !vus.has(t)) { vus.add(t); morceaux.push(t); }
    });
    voixActive = true;
    parler(morceaux.slice(0, 40).join('. '));
  }

  window.MakGuide = {lecteur: lecteur, parcours: PARCOURS, parler: parler, taire: taire, lirePage: lirePage};
})();
