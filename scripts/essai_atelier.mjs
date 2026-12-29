// Essai réel, par les mêmes portes qu'un visiteur, sans aucun droit spécial.
const B = "https://enwpmycfpbuavyvihiov.supabase.co", K = "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei", H = { apikey: K, "Content-Type": "application/json" };
const rpc = async (n, c) => { const r = await fetch(`${B}/rest/v1/rpc/${n}`, { method: "POST", headers: H, body: JSON.stringify(c) }), d = await r.json(); if (!r.ok) throw new Error(n + " : " + d.message); return d; };
// Depuis le 29/12/2026, une commande demande un compte : un visiteur doit être REFUSÉ. C'est ce que cet essai vérifie.
for (const [n, c] of [["video_express", { p: {} }], ["video_demander", { p: {} }], ["ouvrir_produit_partenaire", { p_id: "00000000-0000-4000-8000-000000000000" }]]) { let passe = false; try { await rpc(n, c); passe = true; } catch (e) { if (!/permission denied/.test(e.message)) throw e; } if (passe) throw new Error("un visiteur a pu appeler " + n); console.log("visiteur refusé :", n); }
