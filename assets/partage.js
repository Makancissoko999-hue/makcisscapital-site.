// Partager : une seule feuille pour tout le site (vidéo, produit, boutique, profil, son). Un rond et un dessin par chemin, comme sur un téléphone.
(function () {
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  var T = ' fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"', P = ' fill="currentColor"';
  var D = {
    whatsapp: '<path' + T + ' d="M3.900 20.100l1.100-4A8.400 8.400 0 1 1 8.100 19z"/><path' + P + ' d="M9.200 7.700c-.6 0-1.500.7-1.500 1.900 0 2.600 3.900 6.700 6.900 6.700 1.200 0 1.900-.8 1.900-1.500 0-.4-1.900-1.400-2.300-1.400s-.7 1-1.100 1c-.7 0-2.800-1.900-2.800-2.700 0-.4.8-.7.8-1.200s-.8-2.800-1.900-2.800z"/>',
    lien: '<path' + T + ' d="M10 14a4.200 4.200 0 0 0 6 0l3-3a4.240 4.240 0 0 0-6-6l-1.200 1.200M14 10a4.200 4.200 0 0 0-6 0l-3 3a4.240 4.240 0 0 0 6 6l1.200-1.200"/>',
    message: '<path' + T + ' d="M12 4c5 0 9 3.100 9 7s-4 7-9 7c-.9 0-1.800-.1-2.600-.3L5 20l.9-3.600C4.100 15.100 3 13.200 3 11c0-3.900 4-7 9-7z"/><g' + P + '><circle cx="8.300" cy="11" r="1.200"/><circle cx="12" cy="11" r="1.200"/><circle cx="15.700" cy="11" r="1.200"/></g>',
    telegram: '<path' + P + ' d="M21.300 3.600 2.900 10.900c-.9.400-.9 1.300 0 1.600l4.700 1.500 1.800 5.400c.2.700 1 .8 1.500.3l2.600-2.500 4.700 3.400c.6.400 1.300.1 1.500-.6L22.700 4.700c.2-.9-.6-1.400-1.400-1.100zM9.800 14.500l8.300-7.400-6.700 8.300-.3 2.800z"/>',
    facebook: '<path' + P + ' d="M13.700 21.500v-8h2.700l.4-3.200h-3.100V8.300c0-.9.300-1.500 1.600-1.500h1.700V3.900c-.3 0-1.300-.1-2.500-.1-2.500 0-4.100 1.500-4.100 4.200v2.300H7.600v3.200h2.800v8z"/>',
    email: '<rect' + T + ' x="3" y="5" width="18" height="14" rx="2.500"/><path' + T + ' d="M3.800 7.200 12 13l8.200-5.800"/>',
    photo: '<rect' + T + ' x="3" y="5" width="18" height="14" rx="2.500"/><circle' + P + ' cx="8.500" cy="10" r="1.600"/><path' + T + ' d="M4 17.500l5-4.500 3.500 3 3.500-3.500 4 4"/>',
    autres: '<path' + T + ' d="M4 13v5.500A1.500 1.500 0 0 0 5.500 20h13a1.500 1.500 0 0 0 1.500-1.500V13M12 15V3.500M7.500 8 12 3.500 16.500 8"/>'
  };
  function dessin(nom) { var s = el('span', 'mp-' + nom); s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + D[nom] + '</svg>'; return s; }
  function dire(t) { var d = el('div', 'mp-dit', t), z = document.querySelector('dialog[open]') || document.body; d.setAttribute('role', 'status'); z.appendChild(d); setTimeout(function () { d.remove(); }, 1800); }
  function copier(lien) { var rate = function () { prompt('Copiez ce lien', lien); }; if (navigator.clipboard) return navigator.clipboard.writeText(lien).then(function () { dire('Lien copié'); }, rate); rate(); }
  // o : {titre, lien, texte, plus}. plus : d'autres gestes [{nom, mot, faire}]. fermer : referme la feuille une fois le chemin choisi
  function rangee(o, fermer) {
    var t = o.texte || o.titre || '', tout = encodeURIComponent((t ? t + ' ' : '') + o.lien), u = encodeURIComponent(o.lien), z = el('div', 'mp-rangee');
    function rond(nom, mot, faire) {
      var a = el(typeof faire === 'string' ? 'a' : 'button', 'mp-rond'); a.appendChild(dessin(nom)); a.appendChild(document.createTextNode(mot));
      if (typeof faire === 'string') { a.href = faire; if (/^https/.test(faire)) { a.target = '_blank'; a.rel = 'noopener'; } a.addEventListener('click', function () { setTimeout(fermer, 50); }); }
      else { a.type = 'button'; a.addEventListener('click', faire); }
      z.appendChild(a);
    }
    rond('whatsapp', 'WhatsApp', 'https://wa.me/?text=' + tout);
    rond('lien', 'Copier le lien', function () { fermer(); copier(o.lien); });
    if (window.matchMedia('(pointer:coarse)').matches) rond('message', 'Message', 'sms:?&body=' + tout);
    rond('facebook', 'Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + u);
    rond('telegram', 'Telegram', 'https://t.me/share/url?url=' + u + '&text=' + encodeURIComponent(t));
    rond('email', 'Email', 'mailto:?subject=' + encodeURIComponent(o.titre || t) + '&body=' + tout);
    (o.plus || []).forEach(function (x) { rond(x.nom, x.mot, function () { fermer(); x.faire(); }); });
    if (navigator.share) rond('autres', 'Autres', function () { fermer(); navigator.share({title: o.titre || t, text: t, url: o.lien}).catch(function () {}); });
    return z;
  }
  // La feuille entière. o.image : la petite photo de ce qu'on envoie. o.suite : d'autres lignes à ajouter dessous
  function ouvrir(o) {
    var d = el('dialog', 'mp-feuille'), c = el('div', 'mp-corps'), x = el('button', 'mp-x'), fermer = function () { if (d.open) d.close(); }, tete = el('header'), quoi = el('div', 'mp-quoi');
    x.type = 'button'; x.setAttribute('aria-label', 'Fermer'); x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path' + T + ' d="M6 6l12 12M18 6 6 18"/></svg>'; x.onclick = fermer;
    var h2 = el('h2', null, 'Partager'); h2.id = 'mp-titre'; d.setAttribute('aria-labelledby', 'mp-titre'); tete.appendChild(h2); tete.appendChild(x);
    if (o.image) { var i = el('img'); i.src = o.image; i.alt = ''; quoi.appendChild(i); } quoi.appendChild(el('p', null, o.titre || o.texte || ''));
    c.appendChild(el('span', 'mp-poignee')); c.appendChild(tete); c.appendChild(quoi); c.appendChild(rangee(o, fermer)); (o.suite || []).forEach(function (n) { c.appendChild(n); });
    d.appendChild(c); d.onclose = function () { d.remove(); }; d.onclick = function (e) { if (e.target === d) fermer(); }; document.body.appendChild(d); d.showModal(); return d;
  }
  var css = '.mp-feuille{width:100%;max-width:34rem;max-height:none;margin:auto auto 0;padding:0;border:0;background:none;color:#0E1638;overflow:visible}.mp-feuille::backdrop{background:rgba(6,9,25,.5)}.mp-feuille[open]{animation:mp .22s ease-out}@keyframes mp{from{transform:translateY(40%);opacity:.4}}'
    + '.mp-corps{display:flex;flex-direction:column;border-radius:22px 22px 0 0;background:#fff;padding-bottom:calc(1rem + env(safe-area-inset-bottom,0px))}.mp-poignee{width:40px;height:4px;margin:.55rem auto 0;border-radius:4px;background:#D3D7E5}'
    + '.mp-corps header{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;align-items:center;padding:.15rem .6rem .3rem}.mp-corps h2{grid-column:2;margin:0;text-align:center;font-size:1.1rem;line-height:1.3;color:#0E1638}.mp-x{display:grid;place-items:center;width:44px;height:44px;border:0;border-radius:50%;background:none;color:#0E1638;cursor:pointer}.mp-x svg{width:20px;height:20px}'
    + '.mp-quoi{display:flex;align-items:center;gap:.75rem;margin:0 1rem .3rem;padding:.6rem .75rem;border-radius:14px;background:#F5F6FA}.mp-quoi img{flex:none;width:44px;height:44px;border-radius:10px;object-fit:cover}.mp-quoi p{margin:0;font-size:1rem;font-weight:600;line-height:1.35;color:#0E1638;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}'
    + '.mp-rangee{display:flex;gap:.3rem;overflow-x:auto;scrollbar-width:none;padding:.8rem .8rem .7rem}.mp-rangee::-webkit-scrollbar{display:none}.mp-rond{flex:0 0 78px;display:grid;justify-items:center;align-content:start;gap:.45rem;padding:.2rem 0;border:0;background:none;color:#0E1638;font:inherit;font-size:.9375rem;font-weight:600;line-height:1.25;text-align:center;text-decoration:none;cursor:pointer}'
    + '.mp-rond>span{display:grid;place-items:center;width:56px;height:56px;border-radius:50%;background:#15204B;color:#fff;transition:transform .15s}.mp-rond:active>span{transform:scale(.92)}.mp-rond svg{width:29px;height:29px;display:block}.mp-rond .mp-whatsapp{background:#1FAF57}.mp-rond .mp-facebook{background:#1877F2}.mp-rond .mp-telegram{background:#2299D6}.mp-rond .mp-message{background:#3341D1}.mp-rond .mp-email{background:#E0A100;color:#0E1638}.mp-rond .mp-photo,.mp-rond .mp-autres{background:#E9ECF5;color:#0E1638}.mp-rond:focus-visible,.mp-x:focus-visible{outline:3px solid #E0A100;outline-offset:2px;border-radius:14px}'
    + '.mp-dit{position:fixed;left:50%;bottom:calc(6rem + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:9999;padding:.7rem 1.1rem;border-radius:14px;background:#0E1638;color:#fff;font-weight:600}@media (min-width:60rem){.mp-feuille{margin:auto}.mp-corps{border-radius:22px}.mp-poignee{display:none}.mp-corps header{padding-top:.6rem}.mp-rangee{flex-wrap:wrap;justify-content:center}}@media (prefers-reduced-motion:reduce){.mp-feuille[open]{animation:none}}';
  var s = el('style', null, css); document.head.appendChild(s);
  window.MakPartage = {ouvrir: ouvrir, rangee: rangee, copier: copier};
})();
