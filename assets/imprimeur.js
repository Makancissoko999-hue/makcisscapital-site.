/* Le PDF pour l'imprimeur : la bonne taille en millimètres et 3 mm de marge à couper, fabriqué sur l'appareil du client.
   MakImprimeur(adresse de l'image, nom) télécharge le PDF. Les bords sont prolongés en miroir : aucun filet blanc après la coupe. */
(function () {
  'use strict';
  var TAILLES = [[210, 297], [85, 55]], FOND = 3, PT = 72 / 25.4;
  function pdf(jpeg, L, H, w, h) {
    var P = [], ou = [], n = 0, enc = new TextEncoder(), put = function (x) { var b = typeof x === 'string' ? enc.encode(x) : x; P.push(b); n += b.length; }, obj = function (i, t) { ou[i] = n; put(i + ' 0 obj\n' + t + '\nendobj\n'); }, k = function (x) { return (x * PT).toFixed(3); };
    var tout = '0 0 ' + k(L + 2 * FOND) + ' ' + k(H + 2 * FOND), dess = 'q ' + k(L + 2 * FOND) + ' 0 0 ' + k(H + 2 * FOND) + ' 0 0 cm /I Do Q';
    put('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>');
    obj(3, '<</Type/Page/Parent 2 0 R/MediaBox[' + tout + ']/BleedBox[' + tout + ']/TrimBox[' + [k(FOND), k(FOND), k(L + FOND), k(H + FOND)].join(' ') + ']/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>');
    ou[4] = n; put('4 0 obj\n<</Type/XObject/Subtype/Image/Width ' + w + '/Height ' + h + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + jpeg.length + '>>\nstream\n'); put(jpeg); put('\nendstream\nendobj\n');
    obj(5, '<</Length ' + dess.length + '>>\nstream\n' + dess + '\nendstream'); var x = n; put('xref\n0 6\n0000000000 65535 f \n' + [1, 2, 3, 4, 5].map(function (i) { return ('0000000000' + ou[i]).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF');
    return new Blob(P, {type: 'application/pdf'});
  }
  window.MakImprimeur = function (adresse, nom) {
    return fetch(adresse).then(function (r) { if (!r.ok) throw new Error('image'); return r.blob(); }).then(function (b) { return new Promise(function (bon, non) { var i = new Image(), u = URL.createObjectURL(b); i.onload = function () { URL.revokeObjectURL(u); bon(i); }; i.onerror = non; i.src = u; }); }).then(function (i) {
      var w = i.naturalWidth, h = i.naturalHeight, T = TAILLES.filter(function (t) { return Math.abs(w / h - t[0] / t[1]) < .012; })[0]; if (!T) throw new Error('taille');
      var m = Math.round(w / T[0] * FOND), z = document.createElement('canvas'), c; z.width = w + 2 * m; z.height = h + 2 * m; c = z.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, z.width, z.height);
      [-1, 0, 1].forEach(function (a) { [-1, 0, 1].forEach(function (b) { c.save(); c.translate(m + (a === 1 ? 2 * w : 0), m + (b === 1 ? 2 * h : 0)); c.scale(a ? -1 : 1, b ? -1 : 1); c.drawImage(i, 0, 0); c.restore(); }); });
      return new Promise(function (bon, non) { z.toBlob(function (b) { if (!b) return non(new Error('memoire')); b.arrayBuffer().then(function (q) { bon(pdf(new Uint8Array(q), T[0], T[1], z.width, z.height)); }, non); }, 'image/jpeg', .94); });
    }).then(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nom.replace(/[^\p{L}\d ._-]+/gu, ' ').replace(/ +/g, ' ').trim() + '.pdf'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000); });
  };
})();
