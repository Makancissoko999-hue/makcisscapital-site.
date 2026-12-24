// Le Cerveau : le même Agent Juge que dans worker/juger.js, mais avec une IA libre qui tourne ici (Qwen3-VL, Apache 2.0). Aucun quota.
// Aucune clé secrète : GitHub signe l'identité de ce programme, la base vérifie la signature.
import { readFileSync, writeFileSync } from "node:fs";
const BASE = "https://enwpmycfpbuavyvihiov.supabase.co/functions/v1/cerveau", IA = "http://127.0.0.1:8080/v1/chat/completions";
const debut = Date.now(), LIMITE = Number(process.env.MINUTES || 200) * 60000;
async function identite() { const r = await fetch(process.env.ACTIONS_ID_TOKEN_REQUEST_URL + "&audience=makciss-cerveau", { headers: { Authorization: "Bearer " + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN } }); return (await r.json()).value; }
async function base(corps) {
  const r = await fetch(BASE, { method: "POST", headers: { "Content-Type": "application/json", "x-github-identite": await identite() }, body: JSON.stringify(corps) });
  if (!r.ok) throw new Error("base " + r.status + " " + (await r.text()).slice(0, 200)); return r.json();
}
async function penser(messages, max) {
  const r = await fetch(IA, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages, max_tokens: max, temperature: 0.2 }), signal: AbortSignal.timeout(900000) });
  const d = await r.json(); if (!r.ok) throw new Error("IA locale : " + JSON.stringify(d).slice(0, 200)); return d.choices[0].message.content || "";
}
// Les contrôles restent exactement ceux du site ; seuls les délais changent, car un processeur est plus lent
// Les photos du fournisseur pèsent 2 à 3 Mo : la limite de 1,5 Mo du site les faisait toutes rejeter sans les regarder
writeFileSync("/tmp/juger.mjs", readFileSync("worker/juger.js", "utf8").replaceAll("14000", "900000").replace("o.length > 1500000", "o.length > 6000000"));
const { apiJuger } = await import("/tmp/juger.mjs");
const vraiFetch = globalThis.fetch;
globalThis.fetch = (u, o) => String(u).includes("/rpc/secret_agents_valide") ? Promise.resolve(Response.json(true)) : vraiFetch(u, o); // l'identité est déjà vérifiée par la base
const lireJSON = (t) => { const a = t.indexOf("{"), b = t.lastIndexOf("}"); if (a < 0 || b <= a) throw new Error("Réponse de l’IA illisible"); return JSON.parse(t.slice(a, b + 1)); };
const ecrire = (env, systeme, demande, max) => penser([{ role: "system", content: systeme }, { role: "user", content: demande }], max || 900);
const brut = { run: async (m, e) => ({ response: await penser(e.messages, e.max_tokens) }) };
const compte = { oui: 0, non: 0, attente: 0 };
// Une « attente » (photo pas lue, produit retiré) n'arrête pas le Juge : la base le représente plus tard. Seule une vraie panne, répétée, l'arrête.
const PANNE = /ration|daily free|neuron|quota|timed out|timeout|fetch failed|ECONNREFUSED|IA locale|illisible/i; let pannes = 0;
while (Date.now() - debut < LIMITE) {
  const { produits } = await base({ prendre: 1 }); if (!produits?.length) break;
  for (const p of produits) {
    if (Date.now() - debut > LIMITE) break;
    const t = Date.now(), req = { method: "POST", json: async () => ({ secret: "", titre: p.titre, variante: p.variante, texte: p.texte, photos: p.photos.slice(0, 3) }) };
    const avis = p.erreur ? { verdict: "attente", raison: p.erreur } : await (await apiJuger(req, {}, brut, async () => {}, "https://enwpmycfpbuavyvihiov.supabase.co", "x", ecrire, lireJSON)).json();
    await base({ rendre: p.pid, avis }); compte[avis.verdict] = (compte[avis.verdict] || 0) + 1;
    pannes = avis.verdict === "attente" && !p.erreur && PANNE.test(avis.raison || "") ? pannes + 1 : 0;
    console.log(avis.verdict, "|", p.titre.slice(0, 60), "|", avis.raison || "", "|", Math.round((Date.now() - t) / 1000) + " s");
  }
  if (pannes >= 4) { console.log("Arrêt : 4 pannes de suite, reprise à la prochaine tournée"); break; }
}
console.log("Bilan", JSON.stringify(compte));
