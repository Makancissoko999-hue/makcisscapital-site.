"""Essai local des deux règles (base de test « bq », après reseaux_prudents_base.py)."""
import subprocess
P=['psql','-h','/tmp','-p','5544','-U','postgres','-v','ON_ERROR_STOP=1','-qAt','-d','bq']
def q(s):
    r=subprocess.run(P,input=s,capture_output=True,text=True)
    if r.returncode: raise SystemExit(r.stderr[:900])
    return r.stdout.strip()
q("create table if not exists pilote_ordres(reseau text, produit uuid, pris_le timestamptz); alter table diffusions add column if not exists partenaire_produit_id uuid; delete from diffusions; delete from studio_films; update studio_carrousels set statut='retire'")
# la ligne « produit » de la vraie fonction n'existe pas dans la base d'essai : on vérifie seulement qu'elle serait trouvée
sql=open('/tmp/leger/supabase/migrations/20261231060000_regles_reseaux.sql').read(); a=sql.index("  -- Une publication retenue"); b=sql.index("end $m$;"); q(sql[:a]+sql[b:])
H="date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid'"
film=lambda m,l='es': q(f"insert into studio_films(id,sujet,langue,titre,video,legende) values('maison-studio-conseil-{m}-0101-{l}','maison-studio-conseil-{m}-0101','{l}','T','tv/ia/maison-studio-{m}.mp4',repeat('makcisscapital.com ',5))")
car=lambda m: q(f"insert into studio_carrousels(histoire,metier,style,langue,photos,images,legende) values('conseil','{m}','revue','es','{{{m}-1}}','{{a,b,c}}','makcisscapital.com')")
vieillir=lambda: q("update diffusions set statut='publiee', publie_le=now(), cree_le=greatest(cree_le-interval '200 minutes', "+H+")")
film('jardin'); film('garage'); car('jardin'); car('cafe')
nom="select string_agg(coalesce(c.metier, split_part(d.film,'-',4)),',') from diffusions d left join studio_carrousels c on c.id=d.carrousel where d.reseau='instagram' and d.statut='en_envoi'"
suite=[]
for _ in range(5):
    q("select diffuseur_films(12)"); suite.append(q(nom)); vieillir(); q("select diffuseur_studio(12)"); suite.append(q(nom)); vieillir()
vus=[x for x in suite if x]; print('Instagram aujourd’hui :',vus,'répété' if len(set(vus))<len(vus) else 'sans répétition')
q("update diffusions set cree_le=cree_le-interval '25 hours'"); q("select diffuseur_studio(12)"); print('le lendemain :',q(nom))
q("delete from diffusions"); ins=lambda g,n: q(f"insert into diffusions(reseau,genre,texte,statut) select 'facebook','{g}','x','en_envoi' from generate_series(1,{n})")
for _ in range(8): ins('partenaire',1)
print('partenaires passés :',q("select count(*) from diffusions"))
for _ in range(8): ins('film',1)
print('total Facebook :',q("select count(*) from diffusions")); q("insert into diffusions(reseau,genre,texte,statut) select 'instagram','film','x','en_envoi' from generate_series(1,9)"); print('Instagram libre :',q("select count(*) from diffusions where reseau='instagram'"))
print('ordre du fondateur :',q("begin; insert into pilote_ordres values('facebook','11111111-1111-1111-1111-111111111111',now()); insert into diffusions(reseau,genre,texte,statut,partenaire_produit_id) values('facebook','partenaire','x','en_envoi','11111111-1111-1111-1111-111111111111'); select count(*) from diffusions where reseau='facebook'; rollback;"))
