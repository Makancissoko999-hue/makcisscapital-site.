// Test complet, hors production : vraies fonctions de la base (copiées en lecture), base neuve en mémoire, signatures fabriquées ici.
// Lancer : npm i @electric-sql/pglite && node --test tests/paiement/
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import { createHmac, createSign, generateKeyPairSync, randomUUID } from "node:crypto"; import { execFileSync } from "node:child_process"; import os from "node:os"; import path from "node:path";
import { PGlite } from "@electric-sql/pglite"; import { recevoir, crc32, adresseCertificat } from "../../supabase/functions/paiement/coeur.js";
const ici = path.dirname(new URL(import.meta.url).pathname), F = JSON.parse(fs.readFileSync(ici + "/fonctions_production.json", "utf8")), SQL = fs.readFileSync(ici + "/../../supabase/a-tester/preuve_paiement.sql", "utf8");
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
   create table profils(id uuid primary key, role text, statut text); insert into profils values('${V}','fondateur','actif'),('${C}','client','actif');
   create function est_fondateur() returns bool language sql stable as $$select false$$;
   create table produits(id uuid primary key, titre text, vendeur_id uuid, stock_disponible int); insert into produits values('${P}','Planche','${V}',50); create table cj_produits(produit_id uuid, cout_eur numeric); insert into cj_produits values('${P}',19.17);
   create table abonnements(vendeur_id uuid, formule text); create table formules(code text, commission_pct numeric); create table prive_config(cle text primary key, valeur text);
   create table commandes(id uuid primary key default gen_random_uuid(), numero text default 'N', client_id uuid, vendeur_id uuid, livreur_id uuid, produit_id uuid, quantite int, prix_unitaire numeric, devise text, statut statut_commande default 'nouvelle', gps_lat numeric, gps_lng numeric, telephone_confirme_le timestamptz, preuve_livraison text, modifie_le timestamptz, cree_le timestamptz default now());
   create table paiements(id uuid primary key default gen_random_uuid(), commande_id uuid, payeur_id uuid not null, beneficiaire_id uuid not null, montant numeric not null check (montant>0), devise text not null, moyen text not null, reference text, statut text not null default 'declare', repondu_le timestamptz);
   create table reservations(id uuid primary key default gen_random_uuid(), produit_id uuid, titre text, quantite int, prix_unitaire numeric, devise text, telephone text, canal text, statut text default 'acceptee', payee_le timestamptz, maj_le timestamptz default now());
   create table factures(id uuid, type text, libelle text, montant numeric, devise text, statut text, payee_le timestamptz); create table ventes_partenaires(reference text, commission numeric, devise text, paye_le timestamptz); create table livre_entreprise(type text, libelle text, montant numeric, le date, annule_le timestamptz);
   create table ventes_essai(ref text primary key, le timestamptz default now()); create table preuves_paiement(ref text primary key, prestataire text not null, transaction text not null, montant numeric not null, devise text not null, le timestamptz not null default now(), unique(prestataire, transaction));
   create table notes(t text, c text); create function tracer(a text,b text,c text,d text) returns void language sql as $$insert into notes values(a||' '||b, c)$$; create function notifier_fondateurs(a text,b text,c text,d text) returns void language sql as $$insert into notes values(b, c)$$; create function notifier(a uuid,b text,c text,d text,e text) returns void language sql as 'select';`);
  for (const k of ["contexte_serveur", "est_essai", "est_prouvee", "commande_payee", "part_makciss", "ventes_reelles", "encaissements", "paiement_exige", "avancer_commande", "decompter_stock", "rendre_stock", "reservation_payee"]) if (F[k]) await db.exec(F[k]);
  await db.exec(SQL); await db.exec(SQL); // deux fois : rien ne casse
  await db.exec(`create trigger a before update on commandes for each row execute function avancer_commande(); create trigger b before update on commandes for each row execute function paiement_exige(); create trigger c after update on commandes for each row execute function decompter_stock(); create trigger d before insert or update on reservations for each row execute function reservation_payee();`);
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
