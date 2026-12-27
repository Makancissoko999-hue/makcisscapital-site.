// Avant de publier une modification de « Mon IA » : les pages principales s'ouvrent, ont du texte, sans erreur ni débordement.
const {chromium} = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '..'), T = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json'};
const srv = http.createServer((q, r) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(R)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, {'content-type': T[path.extname(f)] || 'application/octet-stream'}); r.end(e ? '' : d); }); });
const PAGES = ['index.html', 'catalogue.html', 'app.html?apercu=acheteur#catalogue', 'app.html?apercu=acheteur#profil/parametres', 'app.html?apercu=vendeur#accueil', 'app.html?apercu=acheteur#tv', 'app.html#connexion'];
(async () => {
  await new Promise(k => srv.listen(0, k)); const port = srv.address().port, b = await chromium.launch(), faux = [];
  for (const [w, h] of [[1366, 800], [390, 844]]) await Promise.all(PAGES.map(async u => {
    const c = await b.newContext({viewport: {width: w, height: h}, serviceWorkers: 'block'}), p = await c.newPage(); p.on('pageerror', e => faux.push(u + ' : ' + e.message.slice(0, 120)));
    await p.route(/^https:/, r => r.abort());
    try { await p.goto(`http://localhost:${port}/${u}`, {waitUntil: 'load', timeout: 30000}); await p.waitForTimeout(2000);
      const e = await p.evaluate(() => [document.body.innerText.trim().length, document.documentElement.scrollWidth - innerWidth]); if (e[0] < 80) faux.push(u + ' : page vide'); if (e[1] > 2) faux.push(u + ' : déborde de ' + e[1]);
    } catch (e) { faux.push(u + ' : ' + e.message.slice(0, 100)); } await c.close(); }));
  await b.close(); srv.close(); console.log(faux.length ? faux.join('\n') : 'Toutes les pages s’ouvrent'); process.exit(faux.length ? 1 : 0);
})();
