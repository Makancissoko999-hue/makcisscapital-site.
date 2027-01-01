// Installer MAKCISS sur l'écran d'accueil du téléphone (Android : un toucher ; iPhone : explication).
(function () {
  if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js', {scope: '/'}).catch(function () {}); });
  var installee = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (installee) return;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.MakInstaller = e; });
  var vu = function () { try { return localStorage.getItem('mk-install-ferme'); } catch (e) { return null; } };
  if (vu() && Date.now() - Number(vu()) < 7 * 864e5) return;
  // À la première visite, rien ne cache les boutons du site : on propose l'application à qui revient un autre jour
  try { var debut = Number(localStorage.getItem('mk-premiere-visite')); if (!debut) { localStorage.setItem('mk-premiere-visite', String(Date.now())); return; } if (Date.now() - debut < 12 * 36e5) return; } catch (e) { return; }
  var L = (window.MakLangue && window.MakLangue.langue) || 'fr';
  var T = {
    fr: ['Installer MAKCISS', 'L’application sur votre écran d’accueil, comme les autres.', 'Installer', 'Sur iPhone : touchez Partager (carré avec une flèche) puis « Sur l’écran d’accueil ».', 'Plus tard'],
    es: ['Instalar MAKCISS', 'La aplicación en tu pantalla de inicio, como las demás.', 'Instalar', 'En iPhone: toca Compartir (cuadrado con flecha) y luego «Añadir a pantalla de inicio».', 'Más tarde'],
    en: ['Install MAKCISS', 'The app on your home screen, like the others.', 'Install', 'On iPhone: tap Share (square with an arrow), then “Add to Home Screen”.', 'Later']
  }[L];
  function bandeau(action) {
    if (document.querySelector('.bandeau-installer')) return;
    var b = document.createElement('div'); b.className = 'bandeau-installer'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', T[0]);
    var img = document.createElement('img'); img.src = '/assets/icone-192.png'; img.alt = ''; b.appendChild(img);
    var txt = document.createElement('div'); var s = document.createElement('strong'); s.textContent = T[0]; var p = document.createElement('span'); p.textContent = action ? T[1] : T[3]; txt.appendChild(s); txt.appendChild(p); b.appendChild(txt);
    if (action) { var ok = document.createElement('button'); ok.type = 'button'; ok.className = 'installer-ok'; ok.textContent = T[2]; ok.addEventListener('click', action); b.appendChild(ok); }
    var x = document.createElement('button'); x.type = 'button'; x.className = 'installer-fermer'; x.setAttribute('aria-label', T[4]); x.textContent = '✕';
    x.addEventListener('click', function () { try { localStorage.setItem('mk-install-ferme', String(Date.now())); } catch (e) {} b.remove(); });
    b.appendChild(x); document.body.appendChild(b);
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); var invite = e;
    setTimeout(function () { bandeau(function () { invite.prompt(); invite.userChoice.finally(function () { var b = document.querySelector('.bandeau-installer'); if (b) b.remove(); }); }); }, 4000);
  });
  var iphone = /iphone|ipad|ipod/i.test(navigator.userAgent) && /safari/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
  if (iphone) setTimeout(function () { bandeau(null); }, 6000);
})();
