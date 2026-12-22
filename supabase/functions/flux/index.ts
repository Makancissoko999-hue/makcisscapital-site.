// Catalogue pour les plateformes (format Google, lu aussi par Facebook, Instagram, Pinterest et TikTok). Public, lecture seule : uniquement les produits en vente du fondateur.
import { createClient } from "npm:@supabase/supabase-js@2";
const URL_SB = Deno.env.get("SUPABASE_URL")!, sb = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const x = (t: unknown) => String(t ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[^\x00-\x7f]/gu, (c) => "&#" + c.codePointAt(0) + ";"); // accents en chiffres : lisibles quel que soit l'encodage annoncé
const PAYS: Record<string, string> = { France: "FR", Espagne: "ES", Belgique: "BE", Allemagne: "DE", Italie: "IT", Portugal: "PT", Luxembourg: "LU" };
const RAYON: Record<string, string> = { "Maison et mobilier": "Home & Garden", "Machines et équipements": "Hardware", "Textile et mode": "Apparel & Accessories", "Automobile et pièces": "Vehicles & Parts" };
Deno.serve(async (req) => {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("Méthode refusée", { status: 405 });
  const u = new URL(req.url), canal = ["google", "facebook", "instagram", "pinterest", "tiktok"].includes(u.searchParams.get("pour") ?? "") ? u.searchParams.get("pour")! : "google", pays = u.searchParams.get("pays");
  const { data: f } = await sb.from("profils").select("id").eq("role", "fondateur").eq("statut", "actif");
  const { data, error } = await sb.from("produits").select("id,titre,description,prix,devise,photos,categorie,pays_livraison,stock_disponible").eq("statut", "publie").in("vendeur_id", (f ?? []).map((v) => v.id)).limit(1000);
  if (error) return new Response("Indisponible", { status: 503 });
  // Pour l'Espagne (?pays=ES) : titres et descriptions en espagnol quand ils existent
  const { data: es } = pays === "ES" ? await sb.from("produits_langue").select("produit_id,titre,description").eq("langue", "es") : { data: [] }; for (const l of es ?? []) { const p = (data ?? []).find((d) => d.id === l.produit_id); if (p) { p.titre = l.titre; p.description = l.description; } }
  const image = (p: string) => /^https:/.test(p) ? p : URL_SB + "/storage/v1/object/public/produits/" + p.split("/").map(encodeURIComponent).join("/");
  const articles = (data ?? []).filter((p) => p.photos?.length && p.description && (!pays || (p.pays_livraison ?? []).some((n: string) => PAYS[n] === pays))).map((p) => "<item><g:id>" + p.id + "</g:id><g:title>" + x(p.titre) + "</g:title><g:description>" + x(p.description) + "</g:description><g:link>https://makcisscapital.com/produit.html?id=" + p.id + "&amp;s=" + canal + "</g:link><g:image_link>" + x(image(p.photos[0])) + "</g:image_link>" +
    p.photos.slice(1, 10).map((i: string) => "<g:additional_image_link>" + x(image(i)) + "</g:additional_image_link>").join("") + "<g:availability>" + ((p.stock_disponible ?? 1) > 0 ? "in_stock" : "out_of_stock") + "</g:availability><g:price>" + Number(p.prix).toFixed(2) + " " + x(p.devise) + "</g:price><g:condition>new</g:condition><g:identifier_exists>no</g:identifier_exists>" + (RAYON[p.categorie] ? "<g:google_product_category>" + x(RAYON[p.categorie]) + "</g:google_product_category>" : "") +
    (p.pays_livraison ?? []).filter((n: string) => PAYS[n]).map((n: string) => "<g:shipping><g:country>" + PAYS[n] + "</g:country><g:price>0 EUR</g:price></g:shipping>").join("") + "</item>");
  return new Response('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>MAKCISS CAPITAL</title><link>https://makcisscapital.com</link><description>Produits en vente</description>' + articles.join("\n") + "</channel></rss>", { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=900" } });
});
