// Test complet, hors production : vraies fonctions de la base (copiées en lecture), base neuve en mémoire, signatures fabriquées ici.
// Lancer : npm i @electric-sql/pglite && node --test tests/paiement/
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import { createHmac, createSign, generateKeyPairSync, randomUUID } from "node:crypto"; import { execFileSync } from "node:child_process"; import os from "node:os"; import path from "node:path";
import { PGlite } from "@electric-sql/pglite"; import { recevoir, crc32, adresseCertificat } from "../../supabase/functions/paiement/coeur.js"; import { payer, lireListe, bonneCle, centimes, formulaire, memeSecret } from "../../supabase/functions/payer/coeur.js"; import { relier } from "../../supabase/functions/relier/coeur.js";
const ici = path.dirname(new URL(import.meta.url).pathname), F = JSON.parse(fs.readFileSync(ici + "/fonctions_production.json", "utf8")), SQL = fs.readFileSync(ici + "/../../supabase/a-tester/preuve_paiement.sql", "utf8"), SQL2 = fs.readFileSync(ici + "/../../supabase/a-tester/page_paiement.sql", "utf8"), SQL3 = fs.readFileSync(ici + "/../../supabase/a-tester/partage_vendeurs.sql", "utf8");
const V = "00000000-0000-4000-8000-0000000000aa", C = "00000000-0000-4000-8000-0000000000cc", P = "00000000-0000-4000-8000-0000000000dd", SECRET = "whsec_test_local", WH = "WEBHOOK-LOCAL";
// PG_TEST=postgres://… : même suite sur un vrai PostgreSQL, avec de vraies connexions simultanées
let nb = 0;
async function ouvrir() {
  if (!process.env.PG_TEST) return new PGlite();
  const { default: pg } = await import("pg"), a = new pg.Client(process.env.PG_TEST), n = "essai_" + process.pid + "_" + ++nb; await a.connect(); await a.query("create database " + n); await a.query("drop role if exists anon, authenticated, service_role").catch(() => {}); await a.end();
  const u = new URL(process.env.PG_TEST); u.pathname = "/" + n; const seul = new pg.Client(u.href), pool = new pg.Pool({ connectionString: u.href, max: 40 }); await seul.connect(); pools.push(() => Promise.all([seul.end(), pool.end()]));
  return { exec: (q) => seul.query(q.replace(/create role (\w+);/g, "do $r$ begin create role $1; exception when duplicate_object then null; end $r$;")), query: (q, v) => seul.query(q, v), pool };
}
const pools = []; test.after(() => Promise.all(pools.map((f) => f())));
async function base() {
  const db = await ouvrir();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table me(u uuid); insert into me values(null); create function auth.uid() returns uuid language sql stable as 'select u from public.me'; create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;
   create type statut_commande as enum('nouvelle','acceptee','refusee','en_livraison','livree','annulee');
   create table profils(id uuid primary key, role text, statut text, pays text default 'Espagne'); insert into profils values('${V}','fondateur','actif'),('${C}','client','actif');
   create function est_fondateur() returns bool language sql stable as $$select false$$;
   create table produits(id uuid primary key, titre text, vendeur_id uuid, stock_disponible int); insert into produits values('${P}','Planche','${V}',50); create table cj_produits(produit_id uuid, cout_eur numeric); insert into cj_produits values('${P}',19.17);
   create table abonnements(vendeur_id uuid, formule text); create table formules(code text, commission_pct numeric); create table prive_config(cle text primary key, valeur text);
   create table commandes(id uuid primary key default gen_random_uuid(), numero text default 'N', client_id uuid, vendeur_id uuid, livreur_id uuid, produit_id uuid, quantite int, prix_unitaire numeric, devise text, statut statut_commande default 'nouvelle', gps_lat numeric, gps_lng numeric, telephone_confirme_le timestamptz, preuve_livraison text, modifie_le timestamptz, cree_le timestamptz default now());
   create table paiements(id uuid primary key default gen_random_uuid(), commande_id uuid, payeur_id uuid not null, beneficiaire_id uuid not null, montant numeric not null check (montant>0), devise text not null, moyen text not null, reference text, statut text not null default 'declare', repondu_le timestamptz);
   create table reservations(id uuid primary key default gen_random_uuid(), produit_id uuid, titre text, quantite int, prix_unitaire numeric, devise text, telephone text, canal text, statut text default 'acceptee', numero serial, email text, jeton uuid default gen_random_uuid(), payee_le timestamptz, maj_le timestamptz default now());
   create table factures(id uuid default gen_random_uuid(), type text, libelle text, montant numeric, devise text, statut text default 'a_payer', payee_le timestamptz, vendeur_id uuid, commande_id uuid unique, base numeric, taux numeric, reference_paiement text); create table ventes_partenaires(reference text, commission numeric, devise text, paye_le timestamptz); create table livre_entreprise(type text, libelle text, montant numeric, le date, annule_le timestamptz);
   create table ventes_essai(ref text primary key, le timestamptz default now()); create table preuves_paiement(ref text primary key, prestataire text not null, transaction text not null, montant numeric not null, devise text not null, le timestamptz not null default now(), unique(prestataire, transaction));
   create table notes(t text, c text); create function tracer(a text,b text,c text,d text) returns void language sql as $$insert into notes values(a||' '||b, c)$$; create function notifier_fondateurs(a text,b text,c text,d text) returns void language sql as $$insert into notes values(b, c)$$; create function notifier(a uuid,b text,c text,d text,e text) returns void language sql as 'select';`);
  for (const k of ["contexte_serveur", "est_essai", "est_prouvee", "commande_payee", "part_makciss", "ventes_reelles", "encaissements", "paiement_exige", "avancer_commande", "decompter_stock", "rendre_stock", "reservation_payee", "facturer_commission"]) if (F[k]) await db.exec(F[k]);
  await db.exec("create function vendeur_identite() returns jsonb language sql stable as $$select valeur::jsonb from prive_config where cle = 'vendeur_identite'$$");
  await db.exec(SQL); await db.exec(SQL2); await db.exec(SQL2); await db.exec(SQL3); await db.exec(SQL3); // deux fois : rien ne casse
  await db.exec(`create trigger a before update on commandes for each row execute function avancer_commande(); create trigger b before update on commandes for each row execute function paiement_exige(); create trigger c after update on commandes for each row execute function decompter_stock(); create trigger e after update on commandes for each row execute function facturer_commission(); create trigger d before insert or update on reservations for each row execute function reservation_payee();`);
  return db;
}
const un = async (db, q, a) => (await db.query(q, a)).rows[0];
const commande = async (db, prix = 33.9) => (await un(db, "insert into commandes(client_id,vendeur_id,produit_id,quantite,prix_unitaire,devise) values($1,$2,$3,1,$4,'EUR') returning id", [C, V, P, prix])).id;
const ventes = async (db) => (await db.query("select ref, valeur::float v from ventes_reelles()")).rows;
const dep = (db, plus = {}) => ({ stripeSecret: SECRET, paypalWebhook: WH, essai: false, enregistrer: async (x) => (await un(db, "select traiter_evenement_paiement($1::jsonb) r", [JSON.stringify(x)])).r, ...plus });
const signer = (corps, { secret = SECRET, t = Math.floor(Date.now() / 1000) } = {}) => `t=${t},v1=${createHmac("sha256", secret).update(t + "." + corps).digest("hex")}`;
const stripe = (corps, sig = signer(corps)) => new Request("https://x/paiement?p=stripe", { method: "POST", body: corps, headers: sig ? { "stripe-signature": sig } : {} });
const session = (ref, o = {}) => JSON.stringify({ id: o.id ?? "evt_" + randomUUID(), type: o.type ?? "checkout.session.completed", livemode: o.live ?? true, data: { object: { object: "checkout.session", payment_status: o.statut ?? "paid", payment_intent: o.pi ?? "pi_" + randomUUID(), amount_total: o.total ?? 3390, currency: o.dev ?? "eur", metadata: { ref } } } });
const autre = (type, pi, o) => JSON.stringify({ id: "evt_" + randomUUID(), type, livemode: true, data: { object: { payment_intent: pi, currency: "eur", ...o } } });

test("Stripe : un vrai paiement signé donne exactement une vente et fait avancer la commande", async () => {
  const db = await base(), id = await commande(db), r = await recevoir(stripe(session("c:" + id)), dep(db));
  assert.deepEqual([r.status, r.corps.resultat], [200, "vente prouvée"]); assert.deepEqual(await ventes(db), [{ ref: "c:" + id, v: 33.9 }]);
  assert.equal((await un(db, "select statut::text s from commandes")).s, "acceptee"); assert.equal((await un(db, "select stock_disponible s from produits")).s, 49); assert.equal(Number((await un(db, "select sum(montant) m from encaissements()")).m), 33.9);
});
test("Signatures fausses, absentes, vieilles, corps modifié : tout est refusé, rien n'est écrit", async () => {
  const db = await base(), id = await commande(db), c = session("c:" + id), s = signer(c);
  for (const [n, q] of [["autre secret", stripe(c, signer(c, { secret: "faux" }))], ["absente", stripe(c, null)], ["vieille", stripe(c, signer(c, { t: Math.floor(Date.now() / 1000) - 400 }))], ["corps modifié", stripe(c.replace("3390", "1"), s)], ["v0 seulement", stripe(c, s.replace("v1=", "v0="))], ["texte", stripe(c, "t=abc,v1=zz")]]) assert.equal((await recevoir(q, dep(db))).status, 400, n);
  assert.equal(Number((await un(db, "select count(*) n from evenements_paiement")).n), 0); assert.equal((await ventes(db)).length, 0);
});
test("Changement de secret : une bonne signature parmi plusieurs suffit", async () => { const db = await base(), id = await commande(db), c = session("c:" + id); assert.equal((await recevoir(stripe(c, signer(c).replace("v1=", "v1=" + "0".repeat(64) + ",v1=")), dep(db))).status, 200); assert.equal((await ventes(db)).length, 1); });
test("Messages répétés : une seule vente", async () => {
  const db = await base(), id = await commande(db), c = session("c:" + id, { pi: "pi_double1" });
  const r = await Promise.all([1, 2, 3, 4, 5].map(() => recevoir(stripe(c), dep(db)))); assert.equal(r.filter((x) => x.corps.resultat === "vente prouvée").length, 1); assert.equal(r.filter((x) => x.corps.resultat === "déjà reçu").length, 4);
  assert.equal((await recevoir(stripe(session("c:" + id, { pi: "pi_double1" })), dep(db))).corps.resultat, "déjà compté"); assert.equal((await ventes(db)).length, 1); assert.equal(Number((await un(db, "select count(*) n from paiements")).n), 1);
});
test("Mauvais montant, devise, commande inconnue ou annulée, deuxième paiement : refusés et signalés", async () => {
  const db = await base(), id = await commande(db), an = await commande(db); await db.query("update commandes set statut='annulee' where id=$1", [an]);
  for (const [q, m] of [[session("c:" + id, { total: 3389 }), /montant/], [session("c:" + id, { dev: "usd" }), /montant/], [session("c:" + randomUUID()), /introuvable/], [session("c:" + an), /rembourser/]]) assert.match((await recevoir(stripe(q), dep(db))).corps.resultat, m);
  assert.equal((await ventes(db)).length, 0); await recevoir(stripe(session("c:" + id)), dep(db)); assert.match((await recevoir(stripe(session("c:" + id)), dep(db))).corps.resultat, /deuxième paiement/); assert.equal((await ventes(db)).length, 1);
  assert.equal(Number((await un(db, "select count(*) n from notes where t='Paiement à vérifier'")).n), 5); assert.equal((await recevoir(stripe(session("pas-une-ref")), dep(db))).status, 400);
});
test("Simulation du prestataire : jamais comptée en réel", async () => { const db = await base(), id = await commande(db); assert.match((await recevoir(stripe(session("c:" + id, { live: false })), dep(db))).corps.resultat, /simulation/); assert.equal((await ventes(db)).length, 0); });
test("Paiement pas fini : pas de vente", async () => { const db = await base(), id = await commande(db); assert.equal((await recevoir(stripe(session("c:" + id, { statut: "unpaid" })), dep(db))).corps.resultat, "sans objet"); assert.equal((await ventes(db)).length, 0); });
test("Remboursements et litiges, même dans le désordre", async () => {
  const db = await base(), id = await commande(db); await recevoir(stripe(session("c:" + id, { pi: "pi_remb01" })), dep(db));
  await recevoir(stripe(autre("charge.refunded", "pi_remb01", { amount_refunded: 1000 })), dep(db)); assert.deepEqual((await ventes(db)).map((x) => x.v), [23.9]); assert.equal(Number((await un(db, "select sum(montant) m from encaissements()")).m), 23.9);
  await recevoir(stripe(autre("charge.dispute.created", "pi_remb01", { amount: 3390 })), dep(db)); assert.equal((await ventes(db)).length, 0); await recevoir(stripe(autre("charge.dispute.closed", "pi_remb01", { amount: 3390, status: "won" })), dep(db)); assert.equal((await ventes(db)).length, 1);
  await recevoir(stripe(autre("charge.refunded", "pi_remb01", { amount_refunded: 3390 })), dep(db)); assert.equal((await ventes(db)).length, 0); assert.equal(Number((await un(db, "select coalesce(sum(montant),0) m from encaissements()")).m), 0);
  const b = await commande(db); assert.equal((await recevoir(stripe(autre("charge.refunded", "pi_avant1", { amount_refunded: 3390 })), dep(db))).corps.resultat, "en attente du paiement"); await recevoir(stripe(session("c:" + b, { pi: "pi_avant1" })), dep(db)); assert.equal((await ventes(db)).length, 0);
});
test("Réservation sans compte : comptée une fois", async () => { const db = await base(), id = (await un(db, "insert into reservations(produit_id,titre,quantite,prix_unitaire,devise,telephone,canal) values($1,'P',2,10,'EUR','+34','site') returning id", [P])).id; await recevoir(stripe(session("r:" + id, { total: 2000 })), dep(db)); assert.deepEqual(await ventes(db), [{ ref: "r:" + id, v: 20 }]); assert.equal((await un(db, "select statut s from reservations")).s, "payee"); });
test("Francs CFA : pas de centimes", async () => { const db = await base(), id = await commande(db, 5000); await db.query("update commandes set devise='XOF'"); assert.equal((await recevoir(stripe(session("c:" + id, { total: 5000, dev: "xof" })), dep(db))).corps.resultat, "vente prouvée"); });
test("Un membre ne peut ni fabriquer une preuve ni lire le journal ; même le serveur ne peut pas prouver sans message signé", async () => {
  const db = await base(), id = await commande(db); await assert.rejects(db.query("select prouver_paiement($1,'stripe','pi_invente',33.9,'EUR')", ["c:" + id]), /Aucun message signé/);
  for (const q of ["select traiter_evenement_paiement('{}')", "select prouver_paiement('a','b','c',1,'EUR')", "select * from evenements_paiement", "insert into preuves_paiement values('c:x','s','t',1,'EUR')", "select rapprocher_paiements('stripe',now(),'[]')"]) for (const r of ["anon", "authenticated"]) { await db.exec("set role " + r); await assert.rejects(db.query(q), /permission denied/, r + " " + q); await db.exec("reset role"); }
});
test("Rapprochement : trouve chaque écart", async () => {
  const db = await base(), a = await commande(db), b = await commande(db); await recevoir(stripe(session("c:" + a, { pi: "pi_aaaaa1" })), dep(db)); await recevoir(stripe(session("c:" + b, { pi: "pi_bbbbb1" })), dep(db));
  const rap = async (l) => (await un(db, "select rapprocher_paiements('stripe', now() - interval '1 day', $1::jsonb) r", [JSON.stringify(l)])).r, L = (t, m = 33.9, r = 0) => ({ transaction: t, montant: m, devise: "EUR", rembourse: r });
  assert.deepEqual(await rap([L("pi_aaaaa1"), L("pi_bbbbb1")]), []); assert.equal((await rap([L("pi_aaaaa1", 33.9, 5), L("pi_ccccc1")])).length, 3);
});
test("Panne de la base : le prestataire doit renvoyer (500) ; non relié : 503 ; trop grand : 413", async () => {
  const c = session("c:" + randomUUID()); assert.equal((await recevoir(stripe(c), { stripeSecret: SECRET, enregistrer: async () => { throw new Error("panne"); } })).status, 500); assert.equal((await recevoir(stripe(c), { stripeSecret: "" })).status, 503);
  assert.equal((await recevoir(stripe("x".repeat(300000)), { stripeSecret: SECRET })).status, 413); assert.equal((await recevoir(new Request("https://x/paiement?p=stripe"), {})).status, 405);
});
test("PayPal : signature RSA, faux certificat et adresse piégée", async () => {
  const d = fs.mkdtempSync(os.tmpdir() + "/pp"), cert = (n) => { execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", `${d}/${n}.key`, "-out", `${d}/${n}.pem`, "-days", "2", "-subj", "/CN=test"], { stdio: "ignore" }); return [fs.readFileSync(`${d}/${n}.key`, "utf8"), fs.readFileSync(`${d}/${n}.pem`, "utf8")]; };
  const [cle, pem] = cert("bon"), [mauvaise] = cert("faux"), db = await base(), id = await commande(db), D = dep(db, { lireCertificat: async () => pem }), url = "https://api.paypal.com/v1/notifications/certs/CERT-360caa42";
  assert.equal(crc32(Buffer.from("123456789")), 0xcbf43926);
  const corps = (o = {}) => JSON.stringify({ id: "WH-" + randomUUID(), event_type: o.type ?? "PAYMENT.CAPTURE.COMPLETED", resource: { id: "3C679366HH908993F", status: "COMPLETED", custom_id: "c:" + id, amount: { value: o.v ?? "33.90", currency_code: "EUR" }, ...o.r } });
  const req = (c, k = cle, o = {}) => { const t = "2026-12-22T21:00:00Z", i = randomUUID(); return new Request("https://x/paiement?p=paypal", { method: "POST", body: o.corps ?? c, headers: { "paypal-transmission-id": i, "paypal-transmission-time": t, "paypal-cert-url": o.url ?? url, "paypal-auth-algo": o.algo ?? "SHA256withRSA", "paypal-transmission-sig": createSign("RSA-SHA256").update(`${i}|${t}|${o.wh ?? WH}|${crc32(Buffer.from(c))}`).sign(k, "base64") } }); };
  for (const [n, q] of [["autre clé", req(corps(), mauvaise)], ["corps modifié", req(corps(), cle, { corps: corps({ v: "1.00" }) })], ["autre webhook", req(corps(), cle, { wh: "AUTRE" })], ["méthode", req(corps(), cle, { algo: "none" })], ["adresse piégée", req(corps(), cle, { url: "https://api.paypal.com.pirate.net/v1/notifications/certs/CERT-1" })]]) assert.equal((await recevoir(q, D)).status, 400, n);
  assert.equal((await ventes(db)).length, 0); assert.equal((await recevoir(req(corps()), D)).corps.resultat, "vente prouvée"); assert.equal((await ventes(db)).length, 1);
  await recevoir(req(corps({ type: "PAYMENT.CAPTURE.REFUNDED", r: { id: "REFUND01", links: [{ rel: "up", href: "https://api.paypal.com/v2/payments/captures/3C679366HH908993F" }] } })), D); assert.equal((await ventes(db)).length, 0);
  for (const u of ["http://api.paypal.com/v1/notifications/certs/C-1", "https://evil.com/v1/notifications/certs/C-1", "https://api.paypal.com@evil.com/v1/notifications/certs/C-1", "https://api.paypal.com/v1/autre", "https://api.sandbox.paypal.com/v1/notifications/certs/C-1"]) assert.throws(() => adresseCertificat(u, false), undefined, u);
});

test("40 messages vraiment simultanés pour une commande : une seule vente", { skip: !process.env.PG_TEST }, async () => {
  const db = await base(), id = await commande(db), D = dep(db.pool), meme = session("c:" + id, { pi: "pi_course1" });
  const r = await Promise.all(Array.from({ length: 40 }, (_, i) => recevoir(stripe(i % 4 === 0 ? meme : i % 4 === 1 ? session("c:" + id, { pi: "pi_course1" }) : session("c:" + id)), D)));
  assert.ok(r.every((x) => x.status === 200)); assert.equal(r.filter((x) => x.corps.resultat === "vente prouvée").length, 1); assert.equal((await ventes(db)).length, 1);
  assert.equal(Number((await un(db, "select count(*) n from paiements")).n), 1); assert.equal((await un(db, "select stock_disponible s from produits")).s, 49);
});

// ---- Page de paiement ----
const mode = (db, m) => db.query("insert into prive_config values('paiement_mode',$1) on conflict(cle) do update set valeur=excluded.valeur", [m]);
const fauxStripe = (o = {}) => { const appels = [], f = async (u, q) => { const p = Object.fromEntries(q.body), k = q.headers["Idempotency-Key"]; appels.push({ u, p, k }); if (o.panne) throw new Error("coupure"); if (o.code) return Response.json({ error: { type: "x" } }, { status: o.code });
  return Response.json({ id: "cs_" + k, url: "https://checkout.stripe.com/c/pay/" + k, amount_total: Number(p["line_items[0][price_data][unit_amount]"]) * Number(p["line_items[0][quantity]"]), currency: p["line_items[0][price_data][currency]"], metadata: { ref: p["metadata[ref]"] }, livemode: false, ...o.rep }); }; f.appels = appels; return f; };
const dPayer = (db, f, plus = {}) => ({ cle: "sk_test_local", site: "https://makcisscapital.com", fetch: f, quiEstLa: async (a) => a === "Bearer client" ? C : a === "Bearer autre" ? V : null, preparer: async (x) => (await un(db, "select preparer_paiement($1,$2,$3,$4) r", [x.commande, x.jeton, x.uid, x.langue])).r, ouvrir: (c, s, u) => db.query("select ouvrir_paiement($1,$2,$3)", [c, s, u]), ...plus });
const demande = (b, a = "Bearer client") => new Request("https://x/payer", { method: "POST", body: typeof b === "string" ? b : JSON.stringify(b), headers: a ? { authorization: a } : {} });
test("Page de paiement : fermée par défaut ; en essai, seulement une commande marquée essai", async () => {
  const db = await base(), id = await commande(db), f = fauxStripe(); assert.equal((await payer(demande({ commande: id }), dPayer(db, f))).status, 409); await mode(db, "essai"); assert.equal((await payer(demande({ commande: id }), dPayer(db, f))).status, 409); assert.equal(f.appels.length, 0);
  await db.query("insert into ventes_essai(ref) values($1)", ["c:" + id]); const r = await payer(demande({ commande: id, langue: "es", montant: 1, prix: 0.01 }), dPayer(db, f)); assert.equal(r.status, 200); assert.match(r.corps.url, /^https:\/\/checkout\.stripe\.com\//);
  const p = f.appels[0].p; assert.deepEqual([p["line_items[0][price_data][unit_amount]"], p["line_items[0][price_data][currency]"], p["metadata[ref]"], p.locale, p["adaptive_pricing[enabled]"]], ["3390", "eur", "c:" + id, "es", "false"]); // le prix envoyé par le téléphone est ignoré
});
test("Toucher plusieurs fois : une seule page ; la commande d'un autre, sans compte ou inconnue : refusée", async () => {
  const db = await base(), id = await commande(db), f = fauxStripe(); await mode(db, "essai"); await db.query("insert into ventes_essai(ref) values($1)", ["c:" + id]); const r = await Promise.all([1, 2, 3, 4].map(() => payer(demande({ commande: id }), dPayer(db.pool ?? db, f)))); assert.equal(new Set(r.map((x) => x.corps.url)).size, 1); assert.equal(new Set(f.appels.map((x) => x.k)).size, 1); assert.equal(new Set(f.appels.map((x) => x.p.expires_at)).size, 1);
  const n = f.appels.length; await payer(demande({ commande: id }), dPayer(db, f)); assert.equal(f.appels.length, n); // la page ouverte est réutilisée
  for (const [q, c] of [[demande({ commande: id }, "Bearer autre"), 409], [demande({ commande: id }, null), 401], [demande({ commande: randomUUID() }), 409], [demande({ commande: "x' or 1=1" }), 400], [demande({}), 400], [demande({ commande: id, jeton: id }), 400], [demande("{"), 400], [demande("x".repeat(3000)), 413]]) assert.equal((await payer(q, dPayer(db, f))).status, c);
  await db.exec("update sessions_paiement set expire_le = now() - interval '1 minute'"); await payer(demande({ commande: id }), dPayer(db, f)); assert.notEqual(f.appels.at(-1).k, f.appels[0].k); // page périmée : nouvelle page
});
test("Clé du mauvais monde, panne, réponse étrange : jamais de page de paiement", async () => {
  assert.ok(bonneCle("sk_test_a", "essai") && bonneCle("rk_live_a", "reel") && !bonneCle("sk_live_a", "essai") && !bonneCle("sk_test_a", "reel") && !bonneCle("sk_live_a", undefined));
  const db = await base(), id = await commande(db); await mode(db, "essai"); await db.query("insert into ventes_essai(ref) values($1)", ["c:" + id]);
  for (const [o, plus, c] of [[{}, { cle: "sk_live_x" }, 503], [{}, { cle: "" }, 503], [{ panne: 1 }, {}, 502], [{ code: 400 }, {}, 502], [{ rep: { amount_total: 1 } }, {}, 502], [{ rep: { url: "https://pirate.net/" } }, {}, 502], [{ rep: { livemode: true } }, {}, 502]]) assert.equal((await payer(demande({ commande: id }), dPayer(db, fauxStripe(o), plus))).status, c);
  assert.equal(Number((await un(db, "select count(*) n from sessions_paiement where url is not null")).n), 0);
});
test("En réel : « Qui vend ? » obligatoire, vendeur non relié refusé, déjà payé refusé", async () => {
  const db = await base(), id = await commande(db), ref = async (i = id) => (await un(db, "select refus_carte($1) r", ["c:" + i])).r; await mode(db, "reel"); assert.match(await ref(), /pas encore ouvert/); await db.query("insert into prive_config values('vendeur_identite','{\"nom\":\"M\"}')"); assert.equal(await ref(), null);
  await db.query("insert into paiements(commande_id,payeur_id,beneficiaire_id,montant,devise,moyen) values($1,$2,$3,33.9,'EUR','Bizum')", [id, C, V]); assert.match(await ref(), /déjà/); const b = await commande(db); await db.query("update commandes set vendeur_id=$1 where id=$2", [C, b]); assert.match(await ref(b), /pas encore les cartes/); const c = await commande(db); await db.query("update commandes set devise='XOF' where id=$1", [c]); assert.match(await ref(c), /euros/);
});
test("Du bouton à la vente, en réel, pour un client sans compte ; en essai, rien ne compte", async () => {
  const db = await base(), f = fauxStripe({ rep: { livemode: true } }), r = await un(db, "insert into reservations(produit_id,titre,quantite,prix_unitaire,devise,telephone,canal,email) values($1,'Planche',2,33.9,'EUR','+34','site','a@b.es') returning id, jeton", [P]); await mode(db, "reel"); await db.query("insert into prive_config values('vendeur_identite','{}')");
  assert.equal((await payer(demande({ jeton: r.jeton }, null), dPayer(db, f, { cle: "sk_live_local" }))).status, 200); const p = f.appels[0].p; assert.equal(p.customer_email, "a@b.es"); assert.ok(p.success_url.endsWith("#" + r.jeton)); assert.equal((await ventes(db)).length, 0); // ouvrir la page n'est pas payer
  await recevoir(stripe(session(p["metadata[ref]"], { total: 6780 })), dep(db)); assert.deepEqual((await ventes(db)).map((x) => x.v), [67.8]); assert.equal((await payer(demande({ jeton: r.jeton }, null), dPayer(db, f, { cle: "sk_live_local" }))).status, 409);
  const e = await commande(db); await mode(db, "essai"); await db.query("insert into ventes_essai(ref) values($1)", ["c:" + e]); assert.equal((await recevoir(stripe(session("c:" + e, { live: false })), dep(db))).corps.resultat, "vente prouvée"); assert.equal((await ventes(db)).length, 1); // l'essai avance la commande mais ne compte pas
  const autreC = await commande(db); assert.match((await recevoir(stripe(session("c:" + autreC, { live: false })), dep(db))).corps.resultat, /simulation/);
});
test("Le bouton : visible seulement pour le bon client ; un membre n'appelle pas les fonctions du serveur", async () => {
  const db = await base(), id = await commande(db); await mode(db, "reel"); await db.query("insert into prive_config values('vendeur_identite','{}')"); const voit = async (u) => { await db.query("update me set u=$1", [u]); const x = (await un(db, "select carte_possible($1) r", [id])).r; await db.query("update me set u=null"); return x; };
  assert.deepEqual([await voit(C), await voit(V), await voit(null)], [true, false, false]); for (const q of ["select preparer_paiement(null,null,null,'fr')", "select ouvrir_paiement('a','b','c')", "select refus_carte('x')", "select * from sessions_paiement"]) { await db.exec("set role authenticated"); await assert.rejects(db.query(q), /permission denied/); await db.exec("reset role"); }
});
test("Liste de Stripe : toutes les pages, seulement nos paiements réussis", async () => {
  const c = (i, o = {}) => ({ id: "ch_" + i, paid: true, status: "succeeded", payment_intent: "pi_liste" + i, amount: 3390, amount_refunded: 0, currency: "eur", metadata: { ref: "c:x" }, ...o }), pages = [[c(1), c(2, { metadata: {} })], [c(3, { paid: false }), c(4, { amount_refunded: 1000 })]], vu = [];
  const l = await lireListe({ cle: "k", fetch: async (u) => { const q = new URL(u).searchParams; vu.push(q.get("starting_after")); return Response.json({ data: pages[vu.length - 1], has_more: vu.length < 2 }); } }, Date.now()); assert.deepEqual(vu, [null, "ch_2"]); assert.deepEqual(l, [{ transaction: "pi_liste1", montant: 33.9, devise: "EUR", rembourse: 0 }, { transaction: "pi_liste4", montant: 33.9, devise: "EUR", rembourse: 10 }]);
  await assert.rejects(lireListe({ cle: "k", fetch: async () => new Response("", { status: 401 }) }, 0)); assert.equal(centimes(19.99, "EUR"), 1999); assert.equal(centimes(5000, "XOF"), 5000); assert.throws(() => centimes(0.001, "EUR")); assert.ok(!memeSecret("", "") && memeSecret("a".repeat(20), "a".repeat(20)));
});
// ---- Partage avec un vendeur ----
const W = "00000000-0000-4000-8000-0000000000ee", PW = "00000000-0000-4000-8000-0000000000ef";
async function avecVendeur(m = "reel") {
  const db = await base(); await mode(db, m); await db.query("insert into prive_config values('vendeur_identite','{}')"); await db.exec(`insert into profils values('${W}','vendeur','actif','Espagne'); insert into produits values('${PW}','Lampe','${W}',50); insert into formules values('gratuit',5),('pro',3),('entreprise',1.5)`);
  const acheter = async (prix = 33.9, q = 1) => (await un(db, "insert into commandes(client_id,vendeur_id,produit_id,quantite,prix_unitaire,devise) values($1,$2,$3,$4,$5,'EUR') returning id", [C, W, PW, q, prix])).id, compte = (e = true, k = "acct_vendeur01") => db.query("select noter_compte_stripe($1,$2,$3,$4,$4)", [W, k, m, e]);
  return { db, acheter, compte, refus: async (id) => (await un(db, "select refus_carte($1) r", ["c:" + id])).r };
}
const LIVE = { cle: "sk_live_local" }, fauxLive = () => fauxStripe({ rep: { livemode: true } });
test("Partage : Stripe donne sa part au vendeur ; commission comptée une fois, jamais facturée deux fois", async () => {
  const { db, acheter, compte, refus } = await avecVendeur(), id = await acheter(), f = fauxLive(); assert.match(await refus(id), /pas encore les cartes/); await compte(false); assert.match(await refus(id), /pas encore les cartes/); await compte(); assert.equal(await refus(id), null);
  assert.equal((await payer(demande({ commande: id }), dPayer(db, f, LIVE))).status, 200); const p = f.appels[0].p; assert.deepEqual([p["payment_intent_data[application_fee_amount]"], p["payment_intent_data[transfer_data][destination]"], p["payment_intent_data[on_behalf_of]"]], ["170", "acct_vendeur01", "acct_vendeur01"]);
  assert.equal((await ventes(db)).length, 0); await recevoir(stripe(session("c:" + id, { pi: "pi_partage1" })), dep(db)); let v = await un(db, "select valeur::float v, part::float p from ventes_reelles()"); assert.deepEqual(v, { v: 33.9, p: 0.76 }); // 1,70 − 0,76 (carte) − 0,18 (versement)
  assert.equal(Number((await un(db, "select count(*) n from encaissements()")).n), 0); await db.query("update commandes set statut='en_livraison' where id=$1", [id]); await db.query("update commandes set statut='livree' where id=$1", [id]);
  assert.deepEqual(await un(db, "select count(*)::int n, min(statut) s, min(montant)::float m from factures"), { n: 1, s: "payee", m: 1.7 }); assert.deepEqual((await db.query("select activite a, montant::float m from encaissements()")).rows, [{ a: "Commissions", m: 1.7 }]);
  await db.query("select noter_frais('[{\"transaction\":\"pi_partage1\",\"frais\":1.35}]')"); v = await un(db, "select part::float p from ventes_reelles()"); assert.equal(v.p, 0.17); // carte étrangère : le vrai coût remplace l'estimation
});
test("Partage : jamais de vente à perte ; frais pour le vendeur seulement si le fondateur l'a décidé", async () => {
  const { db, acheter, compte, refus } = await avecVendeur(); await compte(); for (const [m, x] of [[10, /trop petit/], [10.8, null], [1, /trop petit/]]) { const r = await refus(await acheter(m)); x ? assert.match(r ?? "", x, m) : assert.equal(r, null, m); }
  await db.query("insert into abonnements values($1,'entreprise')", [W]); const gros = await acheter(500); assert.match(await refus(gros), /trop petit/); await db.query("insert into prive_config values('carte_frais_vendeur','oui')"); assert.equal(await refus(gros), null); const f = fauxLive(); await payer(demande({ commande: gros }), dPayer(db, f, LIVE)); assert.equal(f.appels[0].p["payment_intent_data[application_fee_amount]"], "1660"); // 7,50 + 7,75 + 1,35
  await db.query("update abonnements set formule='gratuit'"); await db.exec("update sessions_paiement set expire_le = now() - interval '1 minute'"); await payer(demande({ commande: gros }), dPayer(db, f, LIVE)); assert.equal(f.appels.at(-1).p["payment_intent_data[application_fee_amount]"], "1660"); // le taux reste celui du premier jour
});
test("Partage : remboursé avant livraison, aucune commission demandée ; payé autrement, facture normale", async () => {
  const { db, acheter, compte } = await avecVendeur(); await compte(); const a = await acheter(), b = await acheter(); for (const id of [a, b]) await payer(demande({ commande: id }), dPayer(db, fauxLive(), LIVE));
  await recevoir(stripe(session("c:" + a, { pi: "pi_rendu01" })), dep(db)); await recevoir(stripe(autre("charge.refunded", "pi_rendu01", { amount_refunded: 3390 })), dep(db)); for (const s of ["en_livraison", "livree"]) await db.query("update commandes set statut=$2 where id=$1", [a, s]); assert.equal(Number((await un(db, "select count(*) n from factures")).n), 0);
  await db.query("insert into paiements(commande_id,payeur_id,beneficiaire_id,montant,devise,moyen,statut) values($1,$2,$3,33.9,'EUR','Bizum','confirme')", [b, C, W]); for (const s of ["acceptee", "en_livraison", "livree"]) await db.query("update commandes set statut=$2 where id=$1", [b, s]); assert.deepEqual(await un(db, "select statut s, montant::float m from factures"), { s: "a_payer", m: 1.7 });
});
test("Partage : un vendeur suspendu ne reçoit plus ; les ventes de MAKCISS restent sans partage", async () => {
  const { db, acheter, compte, refus } = await avecVendeur(); await compte(); const id = await acheter(); await db.query("update profils set statut='suspendu' where id=$1", [W]); assert.match(await refus(id), /pas encore les cartes/);
  const m = await commande(db), f = fauxLive(); assert.equal((await payer(demande({ commande: m }), dPayer(db, f, LIVE))).status, 200); assert.ok(!Object.keys(f.appels[0].p).some((k) => /fee|destination|behalf/.test(k)));
});
const dRelier = (db, f, plus = {}) => ({ cle: "sk_test_local", site: "https://makcisscapital.com", fetch: f, quiEstLa: async (a) => a === "Bearer vendeur" ? { id: W, email: "v@b.es" } : a === "Bearer client" ? { id: C, email: "c@b.es" } : null, vendeur: async (u) => (await un(db, "select vendeur_stripe($1) r", [u])).r, enregistrer: (u, c, m, e, v) => db.query("select noter_compte_stripe($1,$2,$3,$4,$5)", [u, c, m, e, v]), ...plus });
test("Relier son compte : Stripe seulement, un compte par vendeur, prêt seulement quand Stripe le dit", async () => {
  const { db } = await avecVendeur("essai"), vus = []; let etat = { charges_enabled: false, payouts_enabled: false }, url = "https://connect.stripe.com/setup/e/x"; const f = async (u, q) => { vus.push([new URL(u).pathname, q.headers["Idempotency-Key"], q.body && Object.fromEntries(q.body)]); return Response.json(u.includes("account_links") ? { url } : { id: "acct_vendeur01", ...etat }); }, D = dRelier(db, f);
  const dem = (action, a = "Bearer vendeur") => demande({ action }, a), moi = async () => { await db.query("update me set u=$1", [W]); const x = (await un(db, "select mon_compte_carte() r")).r; await db.query("update me set u=null"); return x; };
  assert.equal(await moi(), "absent"); assert.equal((await relier(dem("relier", null), D)).status, 401); assert.equal((await relier(dem("relier", "Bearer client"), D)).status, 409); assert.equal((await relier(dem("autre"), D)).status, 400); assert.equal((await relier(dem("relier"), { ...D, cle: "sk_live_x" })).status, 503); assert.equal(vus.length, 0);
  assert.match((await relier(dem("relier"), D)).corps.url, /connect\.stripe\.com/); assert.equal(vus[0][2].country, "ES"); assert.ok(vus[0][1].includes(W)); await relier(dem("relier"), D); assert.equal(vus.filter((x) => x[0] === "/v1/accounts").length, 1); assert.equal(await moi(), "a_completer");
  assert.equal((await relier(dem("etat"), D)).corps.etat, "a_completer"); etat = { charges_enabled: true, payouts_enabled: true, capabilities: { transfers: "active" } }; assert.equal((await relier(dem("etat"), D)).corps.etat, "pret"); assert.equal(await moi(), "pret"); await assert.rejects(db.query("select noter_compte_stripe($1,'acct_pirate001','essai',true,true)", [W]), /autre compte/);
  url = "https://pirate.net/"; assert.equal((await relier(dem("relier"), D)).status, 502); await db.query("delete from comptes_stripe"); await db.query("update profils set pays='Mali' where id=$1", [W]); assert.equal((await relier(dem("relier"), D)).status, 409); assert.equal(Number((await un(db, "select count(*) n from comptes_stripe")).n), 0);
  for (const q of ["select vendeur_stripe(null)", "select noter_compte_stripe(null,'acct_a','essai',true,true)", "select part_carte('x')", "select noter_frais('[]')", "select * from comptes_stripe", "select * from partages"]) { await db.exec("set role authenticated"); await assert.rejects(db.query(q), /permission denied/, q); await db.exec("reset role"); }
});
test("Simulateur officiel : compte vendeur et paiement partagé conformes", { skip: !process.env.STRIPE_MOCK }, async () => {
  const { db, acheter, compte } = await avecVendeur("essai"), plus = { cle: "sk_test_123", api: process.env.STRIPE_MOCK, simulateur: true, noter: (m) => console.log(m) }; const r = await relier(demande({ action: "relier" }, "Bearer vendeur"), dRelier(db, fetch, plus)); assert.equal(r.status, 200, JSON.stringify(r)); assert.equal((await relier(demande({ action: "etat" }, "Bearer vendeur"), dRelier(db, fetch, plus))).status, 200);
  await db.query("delete from comptes_stripe"); await compte(); const id = await acheter(); await db.query("insert into ventes_essai(ref) values($1)", ["c:" + id]); const q = await payer(demande({ commande: id }), dPayer(db, fetch, plus)); assert.equal(q.status, 200, JSON.stringify(q));
});
test("Simulateur officiel de Stripe : la demande est conforme à leurs règles", { skip: !process.env.STRIPE_MOCK }, async () => {
  const db = await base(), id = await commande(db); await mode(db, "essai"); await db.query("insert into ventes_essai(ref) values($1)", ["c:" + id]); const D = dPayer(db, fetch, { cle: "sk_test_123", api: process.env.STRIPE_MOCK, simulateur: true, noter: (m) => console.log(m) }), r = await payer(demande({ commande: id, langue: "fr" }), D); assert.equal(r.status, 200, JSON.stringify(r));
  const faux = await fetch(process.env.STRIPE_MOCK + "/v1/checkout/sessions", { method: "POST", headers: { Authorization: "Bearer sk_test_123" }, body: new URLSearchParams({ mode: "nimporte" }) }); assert.equal(faux.status, 400); assert.ok(Array.isArray(await lireListe({ ...D }, Date.now() - 1e6)));
});
