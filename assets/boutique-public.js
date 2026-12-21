(function () {
  'use strict';

  var boutique = document.getElementById('boutique');
  if (!boutique || boutique.dataset.publicEnrichment === 'ready') return;
  if (!window.supabase || !window.MAKCISS_CONFIG) return;

  var vendeurId = new URLSearchParams(window.location.search).get('v');
  if (!vendeurId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(vendeurId)) return;

  var client = window.supabase.createClient(
    window.MAKCISS_CONFIG.supabaseUrl,
    window.MAKCISS_CONFIG.supabaseAnonKey,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
  );

  function node(tag, className, value) {
    var item = document.createElement(tag);
    if (className) item.className = className;
    if (value !== undefined && value !== null) item.textContent = String(value);
    return item;
  }

  function photoUrl(path) {
    if (typeof path !== 'string') return null;
    var clean = path.trim();
    if (!clean || clean.indexOf(vendeurId + '/') !== 0 || clean.indexOf('..') !== -1 ||
        /[?#\\]/.test(clean)) return null;
    var result = client.storage.from('avatars').getPublicUrl(clean);
    return result && result.data ? result.data.publicUrl : null;
  }

  function renderHeader(profile) {
    var previous = boutique.querySelector('.boutique-tete');
    var share = previous ? previous.querySelector('.partage') : null;
    var header = node('header', 'boutique-tete boutique-tete-enrichie');
    var avatar = node('div', 'boutique-avatar');
    var initials = (profile.vendeur_affiche || 'M').trim().slice(0, 1).toUpperCase() || 'M';
    var url = photoUrl(profile.vendeur_photo);

    if (url) {
      var image = node('img');
      image.src = url;
      image.alt = 'Photo de ' + (profile.vendeur_affiche || 'ce vendeur');
      image.loading = 'lazy';
      image.decoding = 'async';
      image.referrerPolicy = 'no-referrer';
      image.onerror = function () { avatar.replaceChildren(); avatar.textContent = initials; };
      avatar.appendChild(image);
    } else {
      avatar.textContent = initials;
    }

    var info = node('div', 'boutique-identite');
    info.appendChild(node('h1', '', profile.vendeur_affiche || 'Boutique MAKCISS'));
    var stats = ['✓ Vendeur vérifié'];
    if (profile.vendeur_pays) stats.push(profile.vendeur_pays);
    var note = Number(profile.vendeur_note);
    var count = Number(profile.vendeur_nb_avis) || 0;
    if (count > 0 && Number.isFinite(note)) stats.push('★ ' + note.toFixed(1) + ' (' + count + ' avis vérifiés)');
    else stats.push('Aucun avis vérifié pour le moment');
    var total = Number(profile.produits_publies) || 0;
    stats.push(total + ' produit' + (total > 1 ? 's' : ''));
    info.appendChild(node('p', 'meta boutique-statistiques', stats.join(' · ')));

    if (profile.vendeur_bio) {
      info.appendChild(node('p', 'boutique-bio', String(profile.vendeur_bio).slice(0, 600)));
    }
    if (share) info.appendChild(share);
    header.append(avatar, info);

    if (previous) {
      previous.replaceWith(header);
    } else {
      boutique.insertBefore(header, boutique.firstChild);
    }
  }

  function renderReviews(reviews, error) {
    var old = boutique.querySelector('.boutique-avis');
    if (old) old.remove();

    var section = node('section', 'boutique-avis');
    section.setAttribute('aria-labelledby', 'boutique-avis-titre');
    section.appendChild(node('h2', '', 'Avis vérifiés'));
    section.appendChild(node('p', 'boutique-avis-intro', 'Ces évaluations sont liées à des commandes confirmées comme livrées. Les acheteurs restent anonymes.'));

    if (error) {
      section.appendChild(node('p', 'boutique-avis-vide', 'Les avis ne peuvent pas être chargés pour le moment.'));
    } else if (!reviews.length) {
      section.appendChild(node('p', 'boutique-avis-vide', 'Aucun avis vérifié pour le moment.'));
    } else {
      var list = node('div', 'boutique-avis-liste');
      reviews.forEach(function (review) {
        var card = node('article', 'boutique-avis-carte');
        var top = node('div', 'boutique-avis-haut');
        var stars = node('span', 'boutique-etoiles', '★'.repeat(Math.max(0, Math.min(5, Number(review.note) || 0))));
        stars.setAttribute('aria-label', (Number(review.note) || 0) + ' sur 5');
        top.appendChild(stars);
        var date = new Date(review.cree_le);
        if (!Number.isNaN(date.getTime())) {
          var time = node('time', 'boutique-avis-date', date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }));
          time.dateTime = date.toISOString();
          top.appendChild(time);
        }
        card.appendChild(top);
        card.appendChild(node('p', 'boutique-avis-verification', '✓ Acheteur vérifié · commande livrée'));
        if (review.commentaire_public) {
          card.appendChild(node('p', 'boutique-avis-commentaire', String(review.commentaire_public).slice(0, 500)));
        }
        list.appendChild(card);
      });
      section.appendChild(list);
    }
    boutique.appendChild(section);
  }

  function start() {
    var profile = null;
    var observer = new MutationObserver(function () {
      if (!profile) return;
      var header = boutique.querySelector('.boutique-tete');
      var emptyMessage = Array.prototype.some.call(
        boutique.querySelectorAll('.radar-etat'),
        function (item) { return /Cette boutique n’a pas de produit/i.test(item.textContent); }
      );
      if (!header && !emptyMessage) return;
      renderHeader(profile);
      boutique.dataset.publicEnrichment = 'ready';
      observer.disconnect();
    });
    observer.observe(boutique, { childList: true, subtree: true });

    Promise.all([
      client.rpc('boutique_publique', { p_vendeur: vendeurId }),
      client.rpc('avis_boutique_publics', { p_vendeur: vendeurId, p_limite: 10 })
    ]).then(function (results) {
      var profileResult = results[0];
      var reviewsResult = results[1];
      if (profileResult.error) {
        console.warn('Vitrine publique indisponible:', profileResult.error.message);
        observer.disconnect();
        return;
      }
      var rows = Array.isArray(profileResult.data) ? profileResult.data : (profileResult.data ? [profileResult.data] : []);
      if (!rows.length) {
        observer.disconnect();
        boutique.replaceChildren(node('p', 'radar-etat', 'Cette boutique est indisponible ou le compte vendeur n’est pas actif.'));
        var grid = document.getElementById('boutique-grille');
        if (grid) grid.replaceChildren();
        return;
      }
      profile = rows[0];
      var headerNow = boutique.querySelector('.boutique-tete');
      var emptyNow = Array.prototype.some.call(
        boutique.querySelectorAll('.radar-etat'),
        function (item) { return /Cette boutique n’a pas de produit/i.test(item.textContent); }
      );
      if (headerNow || emptyNow) {
        renderHeader(profile);
        boutique.dataset.publicEnrichment = 'ready';
        observer.disconnect();
      }
      renderReviews(
        Array.isArray(reviewsResult.data) ? reviewsResult.data : [],
        Boolean(reviewsResult.error)
      );
    }).catch(function (error) {
      console.warn('Chargement de la vitrine publique impossible:', error);
      observer.disconnect();
    });
  }

  start();
})();
