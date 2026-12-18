// Flux public du catalogue MAKCISS CAPITAL pour les plateformes partenaires.
// GET .../functions/v1/catalogue            → JSON
// GET .../functions/v1/catalogue?format=csv → CSV (tableur, Google Merchant, Facebook, etc.)
// Seulement les produits publiés et les informations publiques : jamais d'identité ni de contact.
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false } });
const BASE = "https://makcisscapital.com/app.html#produit/";
const PHOTO = Deno.env.get("SUPABASE_URL") + "/storage/v1/object/public/produits/";
const entetes = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300" };

function csv(v: unknown) { const t = String(v ?? ""); return /[",\n;]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: { ...entetes, "Access-Control-Allow-Methods": "GET" } });
  if (req.method !== "GET") return new Response("Méthode refusée", { status: 405, headers: entetes });
  const url = new URL(req.url);
  let q = sb.from("produits").select("id, titre, description, categorie, prix, devise, unite, stock_disponible, pays_livraison, photos, vendeur_note, vendeur_nb_avis, modifie_le")
    .eq("statut", "publie").order("modifie_le", { ascending: false }).limit(1000);
  const cat = url.searchParams.get("categorie");
  if (cat) q = q.eq("categorie", cat);
  const { data, error } = await q;
  if (error) return new Response("Catalogue indisponible", { status: 503, headers: entetes });
  const produits = (data ?? []).map((p) => ({
    id: p.id, titre: p.titre, description: p.description, categorie: p.categorie, prix: Number(p.prix), devise: p.devise, unite: p.unite,
    disponibilite: p.stock_disponible === null ? "sur demande" : p.stock_disponible > 0 ? "en stock" : "épuisé",
    pays_livraison: p.pays_livraison, image: p.photos?.[0] ? PHOTO + p.photos[0] : null, lien: BASE + p.id,
    note_vendeur: p.vendeur_note, nombre_avis: p.vendeur_nb_avis, mis_a_jour: p.modifie_le,
  }));
  if (url.searchParams.get("format") === "csv") {
    const cols = ["id", "titre", "description", "categorie", "prix", "devise", "unite", "disponibilite", "pays_livraison", "image", "lien"];
    const lignes = [cols.join(",")].concat(produits.map((p) => cols.map((c) => csv(Array.isArray((p as Record<string, unknown>)[c]) ? ((p as Record<string, unknown>)[c] as string[]).join(" | ") : (p as Record<string, unknown>)[c])).join(",")));
    return new Response(lignes.join("\n"), { headers: { ...entetes, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'inline; filename="makciss-catalogue.csv"' } });
  }
  return Response.json({ source: "MAKCISS CAPITAL", mis_a_jour: new Date().toISOString(), nombre: produits.length, produits }, { headers: entetes });
});
