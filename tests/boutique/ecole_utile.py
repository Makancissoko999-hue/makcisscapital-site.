"""Essai local du contrôle d'utilité (base « bq », après reviseur_base.py)."""
import subprocess,json
P=['psql','-h','/tmp','-p','5544','-U','postgres','-v','ON_ERROR_STOP=1','-qAt','-d','bq']
def q(s):
    r=subprocess.run(P,input=s,capture_output=True,text=True)
    if r.returncode: raise SystemExit(r.stderr[:900])
    return r.stdout.strip()
q("""drop function if exists ecole_controleur(); drop function if exists ecole_a_lire(); drop function if exists ecole_rendre_lecon; drop function if exists ecole_menu_refaire(); drop table if exists ecole_besoins,ecole_lecons,ecole_controles,ecole_sources,ecole_branches cascade; create table ecole_branches(id smallint primary key,nom text,sujet text,famille text); insert into ecole_branches values(1,'Prospection','','a'),(2,'Musique libre','','b');
create table ecole_lecons(id bigserial primary key,branche smallint,titre text,contenu text,source text,academie_id uuid,cree_le timestamptz default now(),a_remplacer boolean default false,hors_sujet boolean default false); create table ecole_controles(id bigserial,le timestamptz default now(),quoi text,lecon_id bigint,eleve int,detail text); create table ecole_sources(id bigserial primary key,branche smallint,recherche text,rang int default 0,finie boolean default false,vu_le timestamptz,unique(branche,recherche));
insert into ecole_sources(branche,recherche) values(2,'morelike:Piano électrique Wurlitzer'),(2,'morelike:Guy Roux'),(1,'morelike:Prospect (marketing)'),(1,'client');
create or replace function ecole_menu_refaire() returns int language sql as 'select 1';
create or replace function ecole_controleur() returns text language plpgsql as $f$ declare a int := 0; begin
  perform ecole_menu_refaire(); return a::text; end $f$;
create or replace function ecole_a_lire() returns text language plpgsql as $f$ declare s ecole_sources; begin select x.* into s from ecole_sources x
    order by (select count(*) from ecole_lecons l where l.branche = x.branche and not l.a_remplacer), x.id limit 1; return s.recherche; end $f$;
create or replace function ecole_rendre_lecon(p_titre text) returns int language plpgsql as $f$ declare a record; b int := 1; begin select 'Bibliothèque'::text theme, p_titre titre into a;
    if a.theme = 'Bibliothèque' then insert into ecole_sources (branche, recherche) values (b, 'morelike:' || a.titre) on conflict do nothing; end if; return 1; end $f$;""")
L=[(1,'Fidéliser ses clients','x')]*6+[(1,'Remboursement TICPE : quand et comment demander ?','prix vente client'),(1,'Le tatouage des oiseaux','rien'),(1,'Réussir un premier contact','un prospect, un client, un acheteur, son avis et sa satisfaction')]+[(2,'Bac Pro : accompagnement','x')]*5
q("insert into ecole_lecons(branche,titre,contenu,source) values "+",".join("(%d,'%s','%s','https://x')"%x for x in L)); q(open('/tmp/leger/supabase/migrations/20261231110000_ecole_utile.sql').read()+open('/tmp/leger/supabase/migrations/20261231120000_ecole_lecons_maison.sql').read()); q("insert into ecole_lecons(branche,titre,contenu,source) values(1,'Reconnaître un faux message','x',null)")
n=[0]
def ok(t,c,d=''): n[0]+=not c; print('ok ' if c else 'KO ',t,'' if c else d)
s=q("select string_agg(recherche,' | ' order by id) from ecole_sources where id<5"); ok('piano et football ne sont plus cherchés',s=='morelike:Prospect (marketing) | client',s)
r=q("select ecole_controleur()"); ok('3 leçons écartées',r=='3',r); ok('la taxe et les oiseaux sortent',q("select string_agg(titre,'|' order by id) from ecole_lecons where hors_sujet and branche=1").startswith('Remboursement TICPE')); ok('utile par son contenu : gardée',q("select hors_sujet from ecole_lecons where titre like 'Réussir%'")=='f')
ok('une classe garde 4 leçons',q("select count(*) from ecole_lecons where branche=2 and not hors_sujet")=='4'); ok('rien n’est effacé',q("select count(*) from ecole_lecons")=='15'); ok('leçon de la maison gardée',q("select hors_sujet from ecole_lecons where source is null")=='f'); ok('la raison est écrite',"gestor" in q("select string_agg(detail,' ') from ecole_controles")); ok('deuxième passage : rien de plus',q("select ecole_controleur()")=='0')
q("select ecole_rendre_lecon('Guy Roux'), ecole_rendre_lecon('Publicité en ligne')"); ok('la dérive est coupée',q("select count(*) from ecole_sources where recherche in('morelike:Guy Roux','morelike:Publicité en ligne')")=='1')
q("delete from ecole_lecons where branche=2"); ok('nos faiblesses d’abord',q("select ecole_a_lire()")!='', ''); q("select agent_reviseur()"); print('Réviseur :',q("select defaut||' | '||titre||' | '||preuve from revisions where cle='ecole'")); print('TOUT EST BON' if not n[0] else str(n[0])+' ÉCHEC(S)')
