// Agent Tournée : lit les commerces indépendants de Jerez sur OpenStreetMap (source publique et ouverte). N'écrit à personne.
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const ZONE = "36.655,-6.165,36.715,-6.095";
// Genre simple, qui décide de la phrase à dire
const GENRES: [RegExp, string][] = [[/^(hairdresser|beauty|massage|tattoo|cosmetics|perfumery)$/, "beaute"], [/^(bar|cafe|pub|restaurant|fast_food|ice_cream)$/, "bar"], [/^(convenience|greengrocer|butcher|bakery|pastry|deli|seafood|supermarket|kiosk|general|frozen_food|wine|alcohol|confectionery|spices|dairy|farm|food)$/, "alimentation"], [/^(clothes|shoes|boutique|bag|fabric|jewelry|fashion_accessories|sewing|tailor)$/, "mode"], [/^(car_repair|motorcycle_repair|motorcycle|bicycle|tyres|car_parts|mobile_phone|electronics|computer|hardware|doityourself|locksmith|electrical|appliance|shoe_repair|repair|laundry|dry_cleaning)$/, "reparation"]];
const SHOPS = "hairdresser|beauty|cosmetics|perfumery|convenience|greengrocer|butcher|bakery|pastry|deli|seafood|supermarket|kiosk|general|wine|confectionery|spices|clothes|shoes|boutique|bag|fabric|jewelry|fashion_accessories|sewing|tailor|car_repair|motorcycle_repair|motorcycle|bicycle|tyres|car_parts|mobile_phone|electronics|computer|hardware|doityourself|locksmith|electrical|appliance|shoe_repair|repair|laundry|dry_cleaning|furniture|florist|gift|stationery|variety_store|houseware|pet|herbalist";
const CHAINES = /mercadona|lidl|aldi|carrefour|\bdia\b|supersol|el jam[oó]n|\bmas\b|zara|mango|bershka|stradivarius|pull\s?&|primark|decathlon|corte ingl|orange|vodafone|movistar|yoigo|mcdonald|burger king|telepizza|domino|starbucks|100 montaditos|kfc|douglas|primor|druni|repsol|cepsa|norauto|feu vert|media\s?markt|worten|phone house|covir[aá]n|\bspar\b|eroski|alcampo/i;
const SERVEURS = ["https://overpass.private.coffee/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass-api.de/api/interpreter", "https://z.overpass-api.de/api/interpreter", "https://lz4.overpass-api.de/api/interpreter", "https://overpass.osm.jp/api/interpreter"];
type El = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags: Record<string, string> };

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode refusée", { status: 405 });
  const { data: s } = await sb.from("prive_config").select("valeur").eq("cle", "push_secret").single();
  if (!s?.valeur || req.headers.get("x-makciss-secret") !== s.valeur) return new Response("Refusé", { status: 401 });
  // Demande légère : tous les commerces nommés ; le tri se fait ici, pas sur le serveur de la carte
  const q = `[out:json][timeout:25][bbox:${ZONE}];(nwr[shop][name];nwr[amenity=bar][name];nwr[amenity=cafe][name];nwr[amenity=pub][name];);out tags center;`;
  const VOULUS = new RegExp("^(" + SHOPS + "|bar|cafe|pub)$");
  let els: El[] | null = null; const essais: string[] = [];
  for (const srv of SERVEURS) {
    try {
      const r = await fetch(srv + "?data=" + encodeURIComponent(q), { headers: { Accept: "application/json, */*", "User-Agent": "MAKCISS-Tournee/1.0 (+https://makcisscapital.com; contact@makcisscapital.com)" }, signal: AbortSignal.timeout(17000) });
      const t = await r.text(); if (!r.ok || !t.trimStart().startsWith("{")) { essais.push(new URL(srv).hostname + " " + r.status); continue; }
      const l = JSON.parse(t).elements as El[]; if (l?.length) { els = l; break; } essais.push(new URL(srv).hostname + " vide");
    } catch (e) { essais.push(new URL(srv).hostname + " " + String(e).slice(0, 40)); }
  }
  if (!els) { await sb.from("prive_agents").upsert({ nom: "Agent Tournée", statut: "echec", resultat: ("Carte indisponible : " + essais.join(", ")).slice(0, 200), dernier_passage: new Date().toISOString() }, { onConflict: "nom" }); return Response.json({ essais }, { status: 502 }); }
  const lieux = els.map((e) => {
    const t = e.tags ?? {}, lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon, k = t.shop || t.amenity || "";
    if (!lat || !lon || !VOULUS.test(k) || t.brand || t["brand:wikidata"] || CHAINES.test(t.name) || t["disused:shop"] || t.vacant === "yes") return null;
    return { osm: e.type + "/" + e.id, nom: t.name, genre: (GENRES.find(([r]) => r.test(k)) ?? [null, "autre"])[1], adresse: [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(", "), lat, lon };
  }).filter(Boolean);
  const { data: n, error } = await sb.rpc("tournee_deposer", { p: lieux });
  return Response.json({ lus: els.length, gardes: lieux.length, n, erreur: error?.message ?? null, essais });
});
