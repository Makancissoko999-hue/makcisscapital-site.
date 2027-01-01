"""Essai local de la file des vidéos du Studio (base de test « bq »), après studio_base.py."""
import subprocess, json
P=['psql','-h','/tmp','-p','5544','-U','postgres','-v','ON_ERROR_STOP=1','-qAt','-d','bq']
def q(s,ok=True):
    r=subprocess.run(P,input=s,capture_output=True,text=True)
    if ok and r.returncode: raise SystemExit(r.stderr[:900])
    return r.stdout.strip() if ok else r.stderr.strip()[:130]
q("drop table if exists creations_prix cascade; create table creations_prix(genre text,niveau text,prix numeric); insert into creations_prix values('site','simple',114),('site','pro',290),('site','max',590),('affiche','simple',14),('affiche','pro',23),('affiche','max',30)")
q(open('/tmp/leger/supabase/migrations/20261231030000_studio_films.sql').read())
v=lambda h,t: q(f"select studio_prix_vrai('{h}','{t}')")
print('prix vrais',v('site','Tres versiones: 114 €, 290 € y 590 €.'),v('site','Three versions: €114, €290 and €590.'),v('affiche','Desde 14 €.'),v('conseil','rien')); print('prix faux',v('site','149 €, 290 € y 590 €'),v('site','1114 €, 290 € y 590 €'),v('affiche','Desde 114 €'),v('affiche','From €149'))
leg=lambda h:{'site':'Tres versiones: 114 €, 290 € y 590 €. ','affiche':'Desde 14 €. ','conseil':'Tres consejos. '}[h]*3+'https://makcisscapital.com/services.html?l=es&s=tv #a'
f=lambda h,m,j,l,**k:{**dict(id=f'maison-studio-{h}-{m}-{j}-{l}',langue=l,titre='T',video=f'tv/ia/maison-studio-{h}-{m}-{j}-{l}.mp4',legende=leg(h),cree=f'2026-12-31T0{j[-1]}:00:00Z'),**k}
L=[f(h,m,j,l) for h,m,j in (('conseil','plombier','1231'),('site','garage','1232'),('affiche','cafe','1233')) for l in ('es','fr','en')]+[f('site','x','1234','es',video='https://evil.com/a.mp4'),f('site','y','1234','es',legende='gana dinero '*9+'makcisscapital.com')]
n=lambda: q(f"select studio_films_noter($j${json.dumps(L)}$j$::jsonb)"); print('notés',n(),'puis',n())
q("delete from diffusions; update studio_carrousels set statut='retire'; create or replace function essai_films(h int) returns jsonb language sql as 'select jsonb_agg(jsonb_build_object(''r'',reseau,''f'',film,''v'',video is not null,''s'',texte ~ (''s=''||reseau))) from diffusions where id = any(diffuseur_films(h))'")
q("insert into diffusions(reseau,genre,texte) select 'facebook','produit','x' where false")
def tour(h): 
    ids=q(f"select array_to_string(diffuseur_films({h}),',')"); r=q("select string_agg(reseau||':'||film||':'||langue||':'||(texte ~ ('s='||reseau)),'  ') from diffusions where statut='en_envoi'"); q("update diffusions set statut='publiee', cree_le=now()-interval '21 hours' where statut='en_envoi'"); return r
print('nuit',tour(3)); [print('jour',i+1,tour(13)) for i in range(4)]
q("delete from diffusions where genre='film'; update creations_prix set prix=120 where genre='site' and niveau='simple'"); print('ancien prix :',[tour(13) for _ in range(3)])
q("insert into studio_carrousels(histoire,metier,style,langue,photos,images,legende) values('site','z','revue','es','{z-1}','{a,b,c}','114 €, 290 € y 590 €')"); q("select diffuseur_studio(12)"); print('carrousel ancien prix',q("select statut from studio_carrousels where metier='z'"))
F="set t.u='33333333-3333-3333-3333-333333333333';"; print('fondateur',q(F+"select jsonb_path_query_first(studio_fondateur()->'films','$.*')")[:260]); q(F+"select studio_film_retirer('maison-studio-affiche-cafe-1233-es')"); print('retirées',q("select count(*) from studio_films where statut='retire'")); print('anon',q("set role anon; select studio_films_noter('[]')",False),'|',q("set role anon; select studio_film_retirer('a')",False))
