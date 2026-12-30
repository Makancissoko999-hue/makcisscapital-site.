// Le site d'un client (/s/son-nom), écrit d'avance pour Google et pour l'aperçu dans WhatsApp. Le navigateur dessine ensuite le vrai site par-dessus.
// Si quelque chose manque, le visiteur reçoit la page habituelle : le site du client ne dépend jamais de ce programme.
const fs = require('fs'), path = require('path'), page = require('../assets/page-site.js'), { metiers } = require('../data/modeles.json');
const BASE = 'https://enwpmycfpbuavyvihiov.supabase.co/rest/v1/rpc/', CLE = 'sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei', ICI = 'https://makcisscapital.com'; // clé publique, la même que dans assets/config.js
const coque = fs.readFileSync(path.join(process.cwd(), 'site-client.html'), 'utf8');
const rpc = async (n, p) => { const r = await fetch(BASE + n, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CLE }, body: JSON.stringify(p), signal: AbortSignal.timeout(5000) }); if (!r.ok) throw new Error(n + ' ' + r.status); return r.json(); };
const rendre = (res, code, type, garde, corps) => { res.statusCode = code; res.setHeader('Content-Type', type + '; charset=utf-8'); res.setHeader('Cache-Control', garde); res.end(corps); };
module.exports = async (req, res) => {
  const q = new URL(req.url, ICI).searchParams, un = (k) => String((req.query && [].concat(req.query[k] || '')[0]) || q.get(k) || '');
  if (un('plan')) try {
    const L = await rpc('sites_publics', {});
    return rendre(res, 200, 'application/xml', 'public, s-maxage=3600', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + L.map((x) => `  <url><loc>${ICI}/s/${encodeURIComponent(x.slug)}</loc><lastmod>${String(x.le).slice(0, 10)}</lastmod></url>\n`).join('') + '</urlset>\n');
  } catch (e) { return rendre(res, 503, 'text/plain', 'no-store', 'Plan indisponible'); }
  const nom = un('nom').toLowerCase(), non = (code) => rendre(res, code, 'text/html', 'public, s-maxage=30', coque.replace('<title>', '<meta name="robots" content="noindex"><title>'));
  if (!/^[a-z0-9-]{2,40}$/.test(nom)) return non(404);
  try {
    const K = await rpc('site_lire', { p_slug: nom }); if (!K || !K.ouvert) return non(404);
    const M = metiers.find((m) => m.idees.some((i) => i.cle === K.idee)) || metiers[0], I = M.idees.find((i) => i.cle === K.idee) || M.idees[0], f = K.donnees.photo || I.photo.f;
    const P = page(K, M.noms, { g: un('l'), url: ICI + '/s/' + nom, photo: /^https:/.test(f) ? f : ICI + '/' + f });
    return rendre(res, 200, 'text/html', 'public, s-maxage=30, stale-while-revalidate=300', coque.replace('<html lang="fr"', () => `<html lang="${P.langue}"`).replace('<title>Site</title>', () => P.tete).replace('<div id="site"></div>', () => '<div id="site">' + P.corps + '</div>'));
  } catch (e) { console.error('site', nom, e.message); return rendre(res, 200, 'text/html', 'no-store', coque); }
};
