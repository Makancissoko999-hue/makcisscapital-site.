// Agent Prospecteur de MAKCISS CAPITAL.
// Trouve des commerces de tous genres (magasins, grossistes, artisans, producteurs) et des sociétés de livraison
// qui publient eux-mêmes leurs coordonnées professionnelles sur OpenStreetMap (source publique et ouverte).
// Pour chacun : vérifie le site, détecte la boutique en ligne (Shopify, WooCommerce, PrestaShop, Wix…), note l'intérêt
// et les risques, puis prépare un brouillon dans la langue du pays.
// N'ENVOIE RIEN : chaque email attend la validation du fondateur, un par un. Pays où la prospection par email exige
// un consentement préalable : contact manuel seulement (site, téléphone).
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const maintenant = () => new Date().toISOString();

// Pays où l'email de prospection entre entreprises est permis (avec désinscription dans chaque message)
const EMAIL_OK = new Set(["FR", "BE", "LU", "GB", "US"]);
// Villes parcourues tour à tour : [pays, ville, sud, ouest, nord, est]
const VILLES: [string, string, number, number, number, number][] = [
  ["FR", "Paris", 48.80, 2.25, 48.92, 2.42], ["FR", "Lyon", 45.70, 4.78, 45.80, 4.90], ["FR", "Marseille", 43.24, 5.33, 43.35, 5.45],
  ["FR", "Lille", 50.60, 3.00, 50.66, 3.11], ["FR", "Bordeaux", 44.80, -0.63, 44.88, -0.52], ["FR", "Toulouse", 43.56, 1.38, 43.65, 1.50],
  ["BE", "Bruxelles", 50.80, 4.30, 50.88, 4.43], ["LU", "Luxembourg", 49.58, 6.08, 49.65, 6.18], ["GB", "London", 51.47, -0.20, 51.56, 0.00],
  ["GB", "Manchester", 53.45, -2.29, 53.51, -2.20], ["US", "New York", 40.68, -74.03, 40.80, -73.92],
  ["ES", "Madrid", 40.38, -3.75, 40.47, -3.64], ["ES", "Barcelona", 41.36, 2.12, 41.43, 2.21], ["ES", "Sevilla", 37.35, -6.02, 37.42, -5.94],
  ["SN", "Dakar", 14.66, -17.50, 14.78, -17.38], ["ML", "Bamako", 12.58, -8.06, 12.68, -7.94], ["CI", "Abidjan", 5.28, -4.08, 5.40, -3.94],
  ["MA", "Casablanca", 33.53, -7.68, 33.62, -7.55], ["MA", "Marrakech", 31.60, -8.05, 31.66, -7.95], ["BF", "Ouagadougou", 12.32, -1.57, 12.40, -1.47],
  ["GN", "Conakry", 9.50, -13.73, 9.62, -13.60], ["NG", "Lagos", 6.42, 3.33, 6.55, 3.45], ["TN", "Tunis", 36.78, 10.13, 36.85, 10.22],
];
// Tous les genres de commerce utiles à une place de marché (biens qu'on peut vendre et livrer)
const SHOPS = "clothes|shoes|boutique|bag|fashion_accessories|jewelry|watches|cosmetics|beauty|perfumery|hairdresser_supply|mobile_phone|electronics|computer|hifi|appliance|furniture|interior_decoration|houseware|kitchen|bed|carpet|curtain|lighting|hardware|doityourself|trade|building_materials|tiles|paint|agrarian|garden_centre|farm|wholesale|craft|art|gift|toys|sports|outdoor|bicycle|car_parts|tyres|motorcycle|books|stationery|music|musical_instrument|fabric|sewing|tea|coffee|spices|deli|wine|confectionery|chocolate|health_food|cheese|baby_goods|medical_supply|pet|e-cigarette|second_hand|variety_store|general|department_store";
const SECTEUR: Record<string, string> = { clothes: "mode et vêtements", shoes: "chaussures", boutique: "mode", bag: "maroquinerie", jewelry: "bijoux", watches: "montres", cosmetics: "cosmétiques", beauty: "beauté", perfumery: "parfums", mobile_phone: "téléphones", electronics: "électronique", computer: "informatique", furniture: "meubles", hardware: "quincaillerie", doityourself: "bricolage", building_materials: "matériaux de construction", agrarian: "agriculture", farm: "produits de la ferme", wholesale: "commerce de gros", craft: "artisanat", toys: "jouets", sports: "sport", books: "livres", fabric: "tissus", spices: "épices", coffee: "café", tea: "thé", wine: "vins", car_parts: "pièces auto", houseware: "maison", gift: "cadeaux", bicycle: "vélos", fashion_accessories: "accessoires de mode", art: "art et décoration", hifi: "hi-fi", appliance: "électroménager", interior_decoration: "décoration", kitchen: "cuisine", bed: "literie", carpet: "tapis", curtain: "rideaux", lighting: "luminaires", trade: "fournitures professionnelles", tiles: "carrelage", paint: "peinture", garden_centre: "jardinerie", outdoor: "plein air", tyres: "pneus", motorcycle: "motos", stationery: "papeterie", music: "musique", musical_instrument: "instruments de musique", sewing: "mercerie", deli: "épicerie fine", confectionery: "confiserie", chocolate: "chocolat", health_food: "produits naturels", cheese: "fromages", baby_goods: "puériculture", medical_supply: "matériel médical", pet: "animalerie", "e-cigarette": "cigarettes électroniques", second_hand: "seconde main", variety_store: "bazar", general: "commerce général", department_store: "grand magasin", hairdresser_supply: "produits de coiffure" };

function langue(pays: string) { return pays === "ES" ? "es" : ["GB", "US", "NG"].includes(pays) ? "en" : "fr"; }
function brouillon(type: string, nom: string, pays: string, secteur: string, catalogue: boolean) {
  const l = langue(pays);
  if (l === "es") return type === "livraison"
    ? { objet: "Colaboración de reparto con MAKCISS CAPITAL", texte: `Hola, equipo de ${nom}:\n\nSoy Makan Cissoko, fundador de MAKCISS CAPITAL (makcisscapital.com), un mercado mundial que conecta compradores, vendedores y repartidores entre África, Europa y el resto del mundo.\n\nBuscamos empresas de reparto en su zona. Ustedes recibirían pedidos de entrega de nuestros vendedores, fijarían sus propios precios y cobrarían directamente: MAKCISS nunca toca el dinero de los clientes.\n\nSi les interesa, respondan a este mensaje y les explicamos cómo empezar.\n\nUn saludo,\nMakan Cissoko — MAKCISS CAPITAL` }
    : { objet: "Vender sus productos en MAKCISS CAPITAL", texte: `Hola, equipo de ${nom}:\n\nSoy Makan Cissoko, fundador de MAKCISS CAPITAL (makcisscapital.com), un mercado mundial que conecta compradores, vendedores y repartidores entre África, Europa y el resto del mundo.\n\nNos gustaría presentar sus productos (${secteur}) a nuestros compradores. Dos opciones, sin cuota obligatoria:\n1. Abren una cuenta de vendedor gratuita y publican sus productos (comisión solo sobre ventas entregadas).\n2. ${catalogue ? "Como ya tienen tienda en línea, " : "Si tienen tienda en línea, "}nos autorizan a publicar sus productos con un enlace a su web; solo pagan comisión por las ventas que les traemos.\n\nLos pagos van directamente del cliente a ustedes: MAKCISS nunca toca el dinero de los clientes.\n\nSi les interesa, respondan a este mensaje.\n\nUn saludo,\nMakan Cissoko — MAKCISS CAPITAL` };
  if (l === "en") return type === "livraison"
    ? { objet: "Delivery partnership with MAKCISS CAPITAL", texte: `Hello ${nom} team,\n\nI am Makan Cissoko, founder of MAKCISS CAPITAL (makcisscapital.com), a worldwide marketplace connecting buyers, sellers and couriers across Africa, Europe and beyond.\n\nWe are looking for delivery companies in your area. You would receive delivery requests from our sellers, set your own prices and be paid directly: MAKCISS never holds customers' money.\n\nIf you are interested, simply reply to this message.\n\nBest regards,\nMakan Cissoko — MAKCISS CAPITAL` }
    : { objet: "Sell your products on MAKCISS CAPITAL", texte: `Hello ${nom} team,\n\nI am Makan Cissoko, founder of MAKCISS CAPITAL (makcisscapital.com), a worldwide marketplace connecting buyers, sellers and couriers across Africa, Europe and beyond.\n\nWe would like to present your products (${secteur}) to our buyers. Two options, no mandatory subscription:\n1. Open a free seller account and publish your products (commission only on delivered sales).\n2. ${catalogue ? "As you already have an online shop, " : "If you have an online shop, "}allow us to list your products with a link to your website; you only pay a commission on the sales we bring you.\n\nPayments go directly from the customer to you: MAKCISS never holds customers' money.\n\nIf you are interested, simply reply to this message.\n\nBest regards,\nMakan Cissoko — MAKCISS CAPITAL` };
  return type === "livraison"
    ? { objet: "Partenariat de livraison avec MAKCISS CAPITAL", texte: `Bonjour l’équipe ${nom},\n\nJe suis Makan Cissoko, fondateur de MAKCISS CAPITAL (makcisscapital.com), une place de marché mondiale qui met en relation acheteurs, vendeurs et livreurs entre l’Afrique, l’Europe et le reste du monde.\n\nNous cherchons des sociétés de livraison dans votre zone. Vous recevriez les demandes de livraison de nos vendeurs, vous fixeriez vos propres tarifs et seriez payés directement : MAKCISS ne touche jamais l’argent des clients.\n\nSi cela vous intéresse, répondez simplement à ce message et nous vous expliquerons comment commencer.\n\nCordialement,\nMakan Cissoko — MAKCISS CAPITAL` }
    : { objet: "Vendre vos produits sur MAKCISS CAPITAL", texte: `Bonjour l’équipe ${nom},\n\nJe suis Makan Cissoko, fondateur de MAKCISS CAPITAL (makcisscapital.com), une place de marché mondiale qui met en relation acheteurs, vendeurs et livreurs entre l’Afrique, l’Europe et le reste du monde.\n\nNous aimerions présenter vos produits (${secteur}) à nos acheteurs. Deux possibilités, sans abonnement obligatoire :\n1. Vous ouvrez un compte vendeur gratuit et publiez vos produits (commission seulement sur les ventes livrées).\n2. ${catalogue ? "Comme vous avez déjà une boutique en ligne, " : "Si vous avez une boutique en ligne, "}vous nous autorisez à publier vos produits avec un lien vers votre site ; vous ne payez une commission que sur les ventes que nous vous apportons.\n\nLes paiements vont directement du client à vous : MAKCISS ne touche jamais l’argent des clients.\n\nSi cela vous intéresse, répondez simplement à ce message.\n\nCordialement,\nMakan Cissoko — MAKCISS CAPITAL` };
}

// Visite du site : en ligne ? quelle boutique ? catalogue public ?
async function visiter(site: string) {
  const r = { en_ligne: false, plateforme: null as string | null, catalogue: false };
  try {
    const u = new URL(site.startsWith("http") ? site : "https://" + site);
    const page = await fetch(u.origin, { headers: { "User-Agent": "MAKCISS-Prospecteur/1.0" }, redirect: "follow", signal: AbortSignal.timeout(7000) });
    r.en_ligne = page.ok;
    const html = page.ok ? (await page.text()).slice(0, 200000).toLowerCase() : "";
    if (/cdn\.shopify|shopify\.com/.test(html)) r.plateforme = "shopify";
    else if (/woocommerce/.test(html)) r.plateforme = "woocommerce";
    else if (/prestashop/.test(html)) r.plateforme = "prestashop";
    else if (/wix\.com|wixstatic/.test(html)) r.plateforme = "wix";
    else if (/squarespace/.test(html)) r.plateforme = "squarespace";
    else if (/wp-content/.test(html)) r.plateforme = "wordpress";
    if (r.plateforme === "shopify") { const p = await fetch(u.origin + "/products.json?limit=1", { signal: AbortSignal.timeout(6000) }); r.catalogue = p.ok && Array.isArray((await p.json().catch(() => ({}))).products); }
    else if (r.plateforme === "woocommerce") { const p = await fetch(u.origin + "/wp-json/wc/store/v1/products?per_page=1", { signal: AbortSignal.timeout(6000) }); r.catalogue = p.ok; }
    else if (["prestashop", "wix", "squarespace"].includes(r.plateforme || "")) r.catalogue = /panier|cart|add to cart|ajouter au panier|añadir/.test(html);
  } catch (_) { /* site injoignable : noté dans le diagnostic */ }
  return r;
}

async function etat(resultat: string, statut = "ok") {
  await sb.from("prive_agents").upsert({ nom: "Prospecteur", statut, resultat, dernier_passage: maintenant(), ...(statut === "ok" ? { dernier_succes: maintenant() } : {}) }, { onConflict: "nom" });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  try {
    const { data: t } = await sb.from("prive_config").select("valeur").eq("cle", "prospecteur_tour").maybeSingle();
    const tour = (Number(t?.valeur) || 0) % VILLES.length;
    await sb.from("prive_config").upsert({ cle: "prospecteur_tour", valeur: String(tour + 1) }, { onConflict: "cle" });
    const [pays, ville, so, ou, no, es] = VILLES[tour];
    const bb = `${so},${ou},${no},${es}`;
    // Trois petites demandes (les serveurs publics refusent les grosses) ; ce qui réussit est gardé
    const DEMANDES = [
      `nwr["shop"~"^(${SHOPS})$"]["email"](${bb});nwr["shop"~"^(${SHOPS})$"]["contact:email"](${bb});`,
      `nwr["office"~"^(courier|logistics|moving_company)$"](${bb});nwr["shop"="courier"](${bb});nwr["amenity"="courier"](${bb});nwr["craft"]["email"](${bb});`,
      `nwr["shop"~"^(${SHOPS})$"]["website"](${bb});`,
    ];
    const SERVEURS = ["https://overpass.private.coffee/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass-api.de/api/interpreter"];
    const essais: string[] = []; let els: { type: string; id: number; tags: Record<string, string> }[] | null = null;
    for (const corps of DEMANDES) {
      const q = `[out:json][timeout:40];(${corps});out tags 150;`;
      let ok = false;
      for (let t2 = 0; t2 < 2 && !ok; t2++) for (const srv of SERVEURS) {
        try {
          const r = await fetch(srv + "?data=" + encodeURIComponent(q), { headers: { "Accept": "application/json, */*", "User-Agent": "MAKCISS-Prospecteur/1.0 (+https://makcisscapital.com; contact@makcisscapital.com)" }, signal: AbortSignal.timeout(40000) });
          const txt = await r.text();
          if (!r.ok || !txt.trimStart().startsWith("{")) { essais.push(new URL(srv).hostname + " " + r.status + (txt.includes("Error") ? " (panne)" : "")); continue; }
          els = (els ?? []).concat(JSON.parse(txt).elements ?? []); ok = true; break;
        } catch (e) { essais.push(new URL(srv).hostname + " " + String(e).slice(0, 30)); }
      }
    }
    if (!els) throw new Error("OpenStreetMap indisponible (panne des serveurs publics), nouvel essai au prochain passage : " + [...new Set(essais)].slice(0, 4).join(" ; "));
    { const vu = new Set<string>(); els = els.filter((e) => { const k = e.type + "/" + e.id; if (vu.has(k)) return false; vu.add(k); return true; }); }
    // Déjà connus ?
    const ids = els.map((e) => "osm:" + e.type + "/" + e.id);
    const deja = new Set<string>();
    for (let i = 0; i < ids.length; i += 200) { const { data } = await sb.from("prospects_partenaires").select("source_id").in("source_id", ids.slice(i, i + 200)); (data ?? []).forEach((x: { source_id: string }) => deja.add(x.source_id)); }
    const opposes = new Set(((await sb.from("prive_desinscriptions").select("email")).data ?? []).map((x: { email: string }) => x.email));
    let candidats = els.filter((e) => e.tags?.name && !deja.has("osm:" + e.type + "/" + e.id)).map((e) => {
      const tg = e.tags, livraison = /courier|logistics|moving_company/.test(tg.office || "") || tg.shop === "courier" || tg.amenity === "courier";
      const email = (tg.email || tg["contact:email"] || "").split(/[;,\s]/)[0].toLowerCase();
      const site = tg.website || tg["contact:website"] || "";
      return { e, livraison, email: /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(email) ? email : "", site: /^https?:\/\//.test(site) ? site : site ? "https://" + site : "",
        tel: tg.phone || tg["contact:phone"] || "", secteur: livraison ? "livraison" : SECTEUR[tg.shop] || (tg.craft ? "artisanat" : "vos produits") };
    }).filter((c) => (c.email || c.site || c.tel) && !(c.email && opposes.has(c.email)));
    // Priorité : livraison et commerces avec email puis site ; au plus 30 par passage (les sites sont visités)
    // Équilibre : d'abord ceux qui ont un email, puis un site ; au plus 10 livraisons et 20 commerces par passage
    candidats.sort((a, b) => (Number(!!b.email) - Number(!!a.email)) || (Number(!!b.site) - Number(!!a.site)));
    candidats = candidats.filter((c) => c.livraison).slice(0, 10).concat(candidats.filter((c) => !c.livraison).slice(0, 20));
    const lignes = [];
    for (let i = 0; i < candidats.length; i += 6) {
      const lot = await Promise.all(candidats.slice(i, i + 6).map(async (c) => ({ c, v: c.site ? await visiter(c.site) : { en_ligne: false, plateforme: null, catalogue: false } })));
      for (const { c, v } of lot) {
        // Diagnostic : intérêt, risques, profil (toujours une vraie entreprise inscrite publiquement, jamais une personne privée)
        let score = 20; const pour: string[] = ["Fiche publique d’entreprise (OpenStreetMap)"], contre: string[] = [];
        if (c.email) { score += 20; pour.push("Email professionnel publié par l’entreprise"); } else contre.push("Pas d’email publié");
        if (c.site && v.en_ligne) { score += 20; pour.push("Site en ligne"); } else if (c.site) { contre.push("Site injoignable"); score -= 5; }
        if (v.catalogue) { score += 25; pour.push("Boutique en ligne avec catalogue (" + v.plateforme + ") : produits publiables vite"); } else if (v.plateforme) { score += 8; pour.push("Site " + v.plateforme); }
        if (c.tel) { score += 5; pour.push("Téléphone publié"); }
        if (c.livraison) { score += 10; pour.push("Société de livraison : utile pour livrer nos commandes"); }
        if (/@(gmail|yahoo|hotmail|outlook|live)\./.test(c.email)) contre.push("Adresse email personnelle (petit commerce probable)");
        const canal = EMAIL_OK.has(pays) && c.email ? "email" : "manuel";
        if (canal === "manuel") contre.push(EMAIL_OK.has(pays) ? "Pas d’email : contact par le site ou le téléphone" : "Dans ce pays, la prospection par email demande un accord préalable : contacter par le site, le téléphone ou WhatsApp");
        const b = brouillon(c.livraison ? "livraison" : "commerce", c.e.tags.name, pays, c.secteur, v.catalogue);
        lignes.push({ type: c.livraison ? "livraison" : "commerce", secteur: c.secteur, nom: c.e.tags.name.slice(0, 150), pays, ville: c.e.tags["addr:city"] || ville,
          site: c.site || null, email: c.email || null, telephone: c.tel || null, source: "openstreetmap", source_id: "osm:" + c.e.type + "/" + c.e.id,
          plateforme: v.plateforme, catalogue_public: v.catalogue, canal,
          diagnostic: { score: Math.max(0, Math.min(100, score)), pour, contre, profil: "entreprise", verdict: score >= 60 ? "très intéressant" : score >= 40 ? "intéressant" : "faible" },
          brouillon_objet: b.objet, brouillon_texte: b.texte, statut: "brouillon" });
      }
    }
    if (lignes.length) { const { error } = await sb.from("prospects_partenaires").upsert(lignes, { onConflict: "source_id", ignoreDuplicates: true }); if (error) throw new Error(error.message); }
    const nl = lignes.filter((l) => l.type === "livraison").length, ne = lignes.filter((l) => l.canal === "email").length;
    await etat(`${ville} (${pays}) : ${lignes.length} prospect(s) préparé(s) dont ${nl} livraison(s), ${ne} contactable(s) par email après votre validation · ${els.length} fiche(s) lue(s)`);
    if (lignes.length) {
      await sb.rpc("notifier_fondateurs", { p_type: "opportunite", p_titre: `🤝 ${lignes.length} entreprise(s) à contacter (${ville})`,
        p_corps: `${ne} message(s) prêt(s) à valider, ${lignes.length - ne} à contacter à la main.`, p_lien: "#prive/prospection" });
    }
    return Response.json({ ville, lus: els.length, prepares: lignes.length });
  } catch (e) {
    await etat("Erreur : " + String(e).slice(0, 160), "echec");
    return Response.json({ erreur: String(e) }, { status: 500 });
  }
});
