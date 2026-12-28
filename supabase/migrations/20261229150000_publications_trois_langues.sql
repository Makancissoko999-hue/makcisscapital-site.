-- Chaque produit de la page « Vu en vidéo » sort en français, en espagnol et en anglais, avec un lien vers le site.
-- Un produit par jour et par réseau, trois langues. Le prix est toujours lu au moment de publier. YouTube passe par Buffer, comme TikTok.
create table if not exists public.publications_produits (
  n int not null, produit_id uuid not null references public.produits_partenaires(id) on delete cascade, langue text not null check (langue in ('fr','es','en')),
  ordre int not null, nom text not null, accroche text not null, corps text not null, mots text not null, cree_le timestamptz not null default now(), primary key (produit_id, langue));
alter table public.publications_produits enable row level security;
revoke all on public.publications_produits from anon, authenticated;
insert into public.publications_produits (n, produit_id, langue, ordre, nom, accroche, corps, mots)
select v.* from (values
  (28,'df51570b-e3c3-4bb2-b5d4-0283887d74fd'::uuid,'fr',2,'Baume à lèvres hydratant à l’aloe vera','Des lèvres sèches en hiver ?','Un petit baume à l’aloe vera qui tient dans la poche.','#AloeVera #Soin #Beaute #MAKCISSCAPITAL'),
  (28,'df51570b-e3c3-4bb2-b5d4-0283887d74fd'::uuid,'es',2,'Bálsamo labial hidratante de aloe vera','¿Labios secos en invierno?','Un bálsamo pequeño de aloe vera que cabe en el bolsillo.','#AloeVera #Cuidado #Belleza #MAKCISSCAPITAL'),
  (28,'df51570b-e3c3-4bb2-b5d4-0283887d74fd'::uuid,'en',2,'Moisturising aloe vera lip balm','Dry lips in winter?','A small aloe vera balm that fits in your pocket.','#AloeVera #SelfCare #Beauty #MAKCISSCAPITAL'),
  (29,'14482cd7-7a26-4a4c-80bf-77c96653fa08'::uuid,'fr',4,'Crème mains très nourrissante à l’aloe vera','Vos mains travaillent toute la journée.','Une crème riche à l’aloe vera, à garder dans le sac ou au travail.','#AloeVera #Soin #Beaute #MAKCISSCAPITAL'),
  (29,'14482cd7-7a26-4a4c-80bf-77c96653fa08'::uuid,'es',4,'Crema de manos extra nutritiva de aloe vera','Tus manos trabajan todo el día.','Una crema rica con aloe vera, para llevar en el bolso o tener en el trabajo.','#AloeVera #Cuidado #Belleza #MAKCISSCAPITAL'),
  (29,'14482cd7-7a26-4a4c-80bf-77c96653fa08'::uuid,'en',4,'Extra rich aloe vera hand cream','Your hands work all day long.','A rich aloe vera cream to keep in your bag or at work.','#AloeVera #SelfCare #Beauty #MAKCISSCAPITAL'),
  (30,'c6461302-1e7b-4ede-a8c8-b48fc267343c'::uuid,'fr',6,'Lingettes nettoyantes à l’aloe vera','Pas d’eau à côté ? Aucun souci.','Des lingettes nettoyantes à l’aloe vera, pour la voiture, le voyage ou le bureau.','#AloeVera #Soin #Beaute #MAKCISSCAPITAL'),
  (30,'c6461302-1e7b-4ede-a8c8-b48fc267343c'::uuid,'es',6,'Toallitas limpiadoras de aloe vera','¿Sin agua cerca? No pasa nada.','Toallitas limpiadoras de aloe vera para el coche, el viaje o la oficina.','#AloeVera #Cuidado #Belleza #MAKCISSCAPITAL'),
  (30,'c6461302-1e7b-4ede-a8c8-b48fc267343c'::uuid,'en',6,'Aloe vera cleansing wipes','No water nearby? No problem.','Aloe vera cleansing wipes for the car, a trip or the office.','#AloeVera #SelfCare #Beauty #MAKCISSCAPITAL'),
  (31,'be617986-40ba-479c-a168-cc215b735407'::uuid,'fr',8,'Crème pour les pieds à l’aloe vera','Debout toute la journée ? Pensez à vos pieds.','Une crème pour les pieds à l’aloe vera, à mettre le soir.','#AloeVera #Soin #Beaute #MAKCISSCAPITAL'),
  (31,'be617986-40ba-479c-a168-cc215b735407'::uuid,'es',8,'Crema para pies de aloe vera','¿De pie todo el día? Piensa en tus pies.','Una crema para pies con aloe vera, para usar por la noche.','#AloeVera #Cuidado #Belleza #MAKCISSCAPITAL'),
  (31,'be617986-40ba-479c-a168-cc215b735407'::uuid,'en',8,'Aloe vera foot cream','On your feet all day? Think of them tonight.','An aloe vera foot cream for your evening routine.','#AloeVera #SelfCare #Beauty #MAKCISSCAPITAL'),
  (32,'bd6a7955-0445-481d-a571-ca9a862366f8'::uuid,'fr',10,'Déodorant à bille à l’aloe vera','Simple, le matin, avant de sortir.','Un déodorant à bille à l’aloe vera, facile à emporter.','#AloeVera #Soin #Beaute #MAKCISSCAPITAL'),
  (32,'bd6a7955-0445-481d-a571-ca9a862366f8'::uuid,'es',10,'Desodorante roll-on de aloe vera','Sencillo, por la mañana, antes de salir.','Un desodorante roll-on de aloe vera, fácil de llevar.','#AloeVera #Cuidado #Belleza #MAKCISSCAPITAL'),
  (32,'bd6a7955-0445-481d-a571-ca9a862366f8'::uuid,'en',10,'Aloe vera roll-on deodorant','Simple, in the morning, before you go out.','An aloe vera roll-on deodorant that is easy to carry.','#AloeVera #SelfCare #Beauty #MAKCISSCAPITAL'),
  (33,'ddb1156b-20a1-4030-8a0f-264c465eed92'::uuid,'fr',12,'Shampooing Nutri-Repair à l’aloe vera','Vos cheveux méritent mieux que le premier flacon venu.','Un shampooing à l’aloe vera de la gamme Nutri-Repair.','#AloeVera #Soin #Beaute #MAKCISSCAPITAL'),
  (33,'ddb1156b-20a1-4030-8a0f-264c465eed92'::uuid,'es',12,'Champú Nutri-Repair de aloe vera','Tu pelo merece algo mejor que el primer bote que encuentras.','Un champú de aloe vera de la gama Nutri-Repair.','#AloeVera #Cuidado #Belleza #MAKCISSCAPITAL'),
  (33,'ddb1156b-20a1-4030-8a0f-264c465eed92'::uuid,'en',12,'Aloe vera Nutri-Repair shampoo','Your hair deserves better than the first bottle on the shelf.','An aloe vera shampoo from the Nutri-Repair range.','#AloeVera #SelfCare #Beauty #MAKCISSCAPITAL'),
  (34,'2f8decf7-2a36-494b-91ee-0043fbf00574'::uuid,'fr',14,'Masque visage hydratant à l’aloe vera','Dix minutes pour vous, ce soir.','Un masque hydratant à l’aloe vera pour le visage.','#AloeVera #Soin #Beaute #MAKCISSCAPITAL'),
  (34,'2f8decf7-2a36-494b-91ee-0043fbf00574'::uuid,'es',14,'Mascarilla facial hidratante de aloe vera','Diez minutos para ti, esta noche.','Una mascarilla hidratante de aloe vera para la cara.','#AloeVera #Cuidado #Belleza #MAKCISSCAPITAL'),
  (34,'2f8decf7-2a36-494b-91ee-0043fbf00574'::uuid,'en',14,'Moisturising aloe vera face mask','Ten minutes for yourself tonight.','A moisturising aloe vera face mask.','#AloeVera #SelfCare #Beauty #MAKCISSCAPITAL'),
  (35,'988d46ab-257e-4553-a35c-136a090c27aa'::uuid,'fr',16,'Crème douce pour le corps à l’aloe vera','Après la douche, un seul geste.','Une crème douce à l’aloe vera pour tout le corps.','#AloeVera #Soin #Beaute #MAKCISSCAPITAL'),
  (35,'988d46ab-257e-4553-a35c-136a090c27aa'::uuid,'es',16,'Crema corporal suave de aloe vera','Después de la ducha, un solo gesto.','Una crema suave de aloe vera para todo el cuerpo.','#AloeVera #Cuidado #Belleza #MAKCISSCAPITAL'),
  (35,'988d46ab-257e-4553-a35c-136a090c27aa'::uuid,'en',16,'Soft aloe vera body cream','After the shower, just one step.','A soft aloe vera cream for the whole body.','#AloeVera #SelfCare #Beauty #MAKCISSCAPITAL'),
  (36,'f7fbbb44-e642-47e3-81bd-4d1347cafc3e'::uuid,'fr',18,'Bougie parfumée Caramel Kiss','Envie d’une maison qui sent bon ?','Une bougie parfumée Caramel Kiss, pour vous ou pour offrir.','#Bougie #Maison #IdeeCadeau #MAKCISSCAPITAL'),
  (36,'f7fbbb44-e642-47e3-81bd-4d1347cafc3e'::uuid,'es',18,'Vela perfumada Caramel Kiss','¿Quieres que tu casa huela bien?','Una vela perfumada Caramel Kiss, para ti o para regalar.','#Vela #Hogar #IdeaRegalo #MAKCISSCAPITAL'),
  (36,'f7fbbb44-e642-47e3-81bd-4d1347cafc3e'::uuid,'en',18,'Caramel Kiss scented candle','Want your home to smell lovely?','A Caramel Kiss scented candle, for you or as a gift.','#Candle #Home #GiftIdea #MAKCISSCAPITAL'),
  (37,'50e9a4b1-cb99-4dea-ac71-5cbb79cc27db'::uuid,'fr',20,'Mousse à raser à l’aloe vera','Un rasage confortable, chaque matin.','Une mousse à raser à l’aloe vera.','#AloeVera #Soin #Beaute #MAKCISSCAPITAL'),
  (37,'50e9a4b1-cb99-4dea-ac71-5cbb79cc27db'::uuid,'es',20,'Espuma de afeitar de aloe vera','Un afeitado cómodo, cada mañana.','Una espuma de afeitar de aloe vera.','#AloeVera #Cuidado #Belleza #MAKCISSCAPITAL'),
  (37,'50e9a4b1-cb99-4dea-ac71-5cbb79cc27db'::uuid,'en',20,'Aloe vera shaving foam','A comfortable shave, every morning.','An aloe vera shaving foam.','#AloeVera #SelfCare #Beauty #MAKCISSCAPITAL'),
  (38,'b5e0e462-6805-4ab7-83f5-7471607af61a'::uuid,'fr',1,'eSIM Sénégal : 3 Go, 15 jours','Vous partez au Sénégal ? Ayez internet dès l’arrivée.','3 Go d’internet pendant 15 jours, avec une carte eSIM Simbye. Vous la recevez par email : rien à attendre, pas de contrat. Votre téléphone doit accepter les cartes eSIM.','#eSIM #Voyage #Internet #MAKCISSCAPITAL'),
  (38,'b5e0e462-6805-4ab7-83f5-7471607af61a'::uuid,'es',1,'eSIM Senegal: 3 GB, 15 días','¿Viajas a Senegal? Ten internet desde que llegas.','3 GB de internet durante 15 días, con una eSIM de Simbye. La recibes por email: sin esperas y sin contrato. Tu móvil debe ser compatible con eSIM.','#eSIM #Viajar #Internet #MAKCISSCAPITAL'),
  (38,'b5e0e462-6805-4ab7-83f5-7471607af61a'::uuid,'en',1,'eSIM Senegal: 3 GB, 15 days','Travelling to Senegal? Have internet as soon as you land.','3 GB of internet for 15 days, with a Simbye eSIM. You get it by email: no waiting, no contract. Your phone must support eSIM.','#eSIM #Travel #Internet #MAKCISSCAPITAL'),
  (39,'32311fd9-e03d-4b5a-8e2e-66ec7f1b25c9'::uuid,'fr',3,'eSIM Mali : 3 Go, 15 jours','Vous partez au Mali ? Ayez internet dès l’arrivée.','3 Go d’internet pendant 15 jours, avec une carte eSIM Simbye. Vous la recevez par email : rien à attendre, pas de contrat. Votre téléphone doit accepter les cartes eSIM.','#eSIM #Voyage #Internet #MAKCISSCAPITAL'),
  (39,'32311fd9-e03d-4b5a-8e2e-66ec7f1b25c9'::uuid,'es',3,'eSIM Malí: 3 GB, 15 días','¿Viajas a Malí? Ten internet desde que llegas.','3 GB de internet durante 15 días, con una eSIM de Simbye. La recibes por email: sin esperas y sin contrato. Tu móvil debe ser compatible con eSIM.','#eSIM #Viajar #Internet #MAKCISSCAPITAL'),
  (39,'32311fd9-e03d-4b5a-8e2e-66ec7f1b25c9'::uuid,'en',3,'eSIM Mali: 3 GB, 15 days','Travelling to Mali? Have internet as soon as you land.','3 GB of internet for 15 days, with a Simbye eSIM. You get it by email: no waiting, no contract. Your phone must support eSIM.','#eSIM #Travel #Internet #MAKCISSCAPITAL'),
  (40,'6bf5aec0-3f02-4cb2-aec2-27960436d989'::uuid,'fr',5,'eSIM Côte d’Ivoire : 3 Go, 15 jours','Vous partez en Côte d’Ivoire ? Ayez internet dès l’arrivée.','3 Go d’internet pendant 15 jours, avec une carte eSIM Simbye. Vous la recevez par email : rien à attendre, pas de contrat. Votre téléphone doit accepter les cartes eSIM.','#eSIM #Voyage #Internet #MAKCISSCAPITAL'),
  (40,'6bf5aec0-3f02-4cb2-aec2-27960436d989'::uuid,'es',5,'eSIM Costa de Marfil: 3 GB, 15 días','¿Viajas a Costa de Marfil? Ten internet desde que llegas.','3 GB de internet durante 15 días, con una eSIM de Simbye. La recibes por email: sin esperas y sin contrato. Tu móvil debe ser compatible con eSIM.','#eSIM #Viajar #Internet #MAKCISSCAPITAL'),
  (40,'6bf5aec0-3f02-4cb2-aec2-27960436d989'::uuid,'en',5,'eSIM Ivory Coast: 3 GB, 15 days','Travelling to Ivory Coast? Have internet as soon as you land.','3 GB of internet for 15 days, with a Simbye eSIM. You get it by email: no waiting, no contract. Your phone must support eSIM.','#eSIM #Travel #Internet #MAKCISSCAPITAL'),
  (41,'bc0d9d42-9000-4a9c-9aa4-da2b0d23c397'::uuid,'fr',7,'eSIM Maroc : 5 Go, 30 jours','Vous partez au Maroc ? Ayez internet dès l’arrivée.','5 Go d’internet pendant 30 jours, avec une carte eSIM Simbye. Vous la recevez par email : rien à attendre, pas de contrat. Votre téléphone doit accepter les cartes eSIM.','#eSIM #Voyage #Internet #MAKCISSCAPITAL'),
  (41,'bc0d9d42-9000-4a9c-9aa4-da2b0d23c397'::uuid,'es',7,'eSIM Marruecos: 5 GB, 30 días','¿Viajas a Marruecos? Ten internet desde que llegas.','5 GB de internet durante 30 días, con una eSIM de Simbye. La recibes por email: sin esperas y sin contrato. Tu móvil debe ser compatible con eSIM.','#eSIM #Viajar #Internet #MAKCISSCAPITAL'),
  (41,'bc0d9d42-9000-4a9c-9aa4-da2b0d23c397'::uuid,'en',7,'eSIM Morocco: 5 GB, 30 days','Travelling to Morocco? Have internet as soon as you land.','5 GB of internet for 30 days, with a Simbye eSIM. You get it by email: no waiting, no contract. Your phone must support eSIM.','#eSIM #Travel #Internet #MAKCISSCAPITAL'),
  (42,'f0dca16f-60c0-4645-b53c-2844f87594a3'::uuid,'fr',9,'eSIM Algérie : 5 Go, 30 jours','Vous partez en Algérie ? Ayez internet dès l’arrivée.','5 Go d’internet pendant 30 jours, avec une carte eSIM Simbye. Vous la recevez par email : rien à attendre, pas de contrat. Votre téléphone doit accepter les cartes eSIM.','#eSIM #Voyage #Internet #MAKCISSCAPITAL'),
  (42,'f0dca16f-60c0-4645-b53c-2844f87594a3'::uuid,'es',9,'eSIM Argelia: 5 GB, 30 días','¿Viajas a Argelia? Ten internet desde que llegas.','5 GB de internet durante 30 días, con una eSIM de Simbye. La recibes por email: sin esperas y sin contrato. Tu móvil debe ser compatible con eSIM.','#eSIM #Viajar #Internet #MAKCISSCAPITAL'),
  (42,'f0dca16f-60c0-4645-b53c-2844f87594a3'::uuid,'en',9,'eSIM Algeria: 5 GB, 30 days','Travelling to Algeria? Have internet as soon as you land.','5 GB of internet for 30 days, with a Simbye eSIM. You get it by email: no waiting, no contract. Your phone must support eSIM.','#eSIM #Travel #Internet #MAKCISSCAPITAL'),
  (43,'098e2745-f0ea-47b6-885b-759b65a68182'::uuid,'fr',11,'eSIM Tunisie : 5 Go, 30 jours','Vous partez en Tunisie ? Ayez internet dès l’arrivée.','5 Go d’internet pendant 30 jours, avec une carte eSIM Simbye. Vous la recevez par email : rien à attendre, pas de contrat. Votre téléphone doit accepter les cartes eSIM.','#eSIM #Voyage #Internet #MAKCISSCAPITAL'),
  (43,'098e2745-f0ea-47b6-885b-759b65a68182'::uuid,'es',11,'eSIM Túnez: 5 GB, 30 días','¿Viajas a Túnez? Ten internet desde que llegas.','5 GB de internet durante 30 días, con una eSIM de Simbye. La recibes por email: sin esperas y sin contrato. Tu móvil debe ser compatible con eSIM.','#eSIM #Viajar #Internet #MAKCISSCAPITAL'),
  (43,'098e2745-f0ea-47b6-885b-759b65a68182'::uuid,'en',11,'eSIM Tunisia: 5 GB, 30 days','Travelling to Tunisia? Have internet as soon as you land.','5 GB of internet for 30 days, with a Simbye eSIM. You get it by email: no waiting, no contract. Your phone must support eSIM.','#eSIM #Travel #Internet #MAKCISSCAPITAL'),
  (44,'c1563a22-d6f7-4390-ac3c-2984050a114a'::uuid,'fr',13,'eSIM Espagne : 5 Go, 30 jours','Vous partez en Espagne ? Ayez internet dès l’arrivée.','5 Go d’internet pendant 30 jours, avec une carte eSIM Simbye. Vous la recevez par email : rien à attendre, pas de contrat. Votre téléphone doit accepter les cartes eSIM.','#eSIM #Voyage #Internet #MAKCISSCAPITAL'),
  (44,'c1563a22-d6f7-4390-ac3c-2984050a114a'::uuid,'es',13,'eSIM España: 5 GB, 30 días','¿Viajas a España? Ten internet desde que llegas.','5 GB de internet durante 30 días, con una eSIM de Simbye. La recibes por email: sin esperas y sin contrato. Tu móvil debe ser compatible con eSIM.','#eSIM #Viajar #Internet #MAKCISSCAPITAL'),
  (44,'c1563a22-d6f7-4390-ac3c-2984050a114a'::uuid,'en',13,'eSIM Spain: 5 GB, 30 days','Travelling to Spain? Have internet as soon as you land.','5 GB of internet for 30 days, with a Simbye eSIM. You get it by email: no waiting, no contract. Your phone must support eSIM.','#eSIM #Travel #Internet #MAKCISSCAPITAL'),
  (45,'8a9aaef5-59f9-4a23-a595-30a89eda95f9'::uuid,'fr',15,'eSIM France : 5 Go, 30 jours','Vous partez en France ? Ayez internet dès l’arrivée.','5 Go d’internet pendant 30 jours, avec une carte eSIM Simbye. Vous la recevez par email : rien à attendre, pas de contrat. Votre téléphone doit accepter les cartes eSIM.','#eSIM #Voyage #Internet #MAKCISSCAPITAL'),
  (45,'8a9aaef5-59f9-4a23-a595-30a89eda95f9'::uuid,'es',15,'eSIM Francia: 5 GB, 30 días','¿Viajas a Francia? Ten internet desde que llegas.','5 GB de internet durante 30 días, con una eSIM de Simbye. La recibes por email: sin esperas y sin contrato. Tu móvil debe ser compatible con eSIM.','#eSIM #Viajar #Internet #MAKCISSCAPITAL'),
  (45,'8a9aaef5-59f9-4a23-a595-30a89eda95f9'::uuid,'en',15,'eSIM France: 5 GB, 30 days','Travelling to France? Have internet as soon as you land.','5 GB of internet for 30 days, with a Simbye eSIM. You get it by email: no waiting, no contract. Your phone must support eSIM.','#eSIM #Travel #Internet #MAKCISSCAPITAL'),
  (46,'52f6085d-816f-48b0-8642-00648b98ad22'::uuid,'fr',17,'eSIM Europe : 5 Go, 30 jours','Vous partez en Europe ? Ayez internet dès l’arrivée.','5 Go d’internet pendant 30 jours, avec une carte eSIM Simbye. Vous la recevez par email : rien à attendre, pas de contrat. Votre téléphone doit accepter les cartes eSIM.','#eSIM #Voyage #Internet #MAKCISSCAPITAL'),
  (46,'52f6085d-816f-48b0-8642-00648b98ad22'::uuid,'es',17,'eSIM Europa: 5 GB, 30 días','¿Viajas por Europa? Ten internet desde que llegas.','5 GB de internet durante 30 días, con una eSIM de Simbye. La recibes por email: sin esperas y sin contrato. Tu móvil debe ser compatible con eSIM.','#eSIM #Viajar #Internet #MAKCISSCAPITAL'),
  (46,'52f6085d-816f-48b0-8642-00648b98ad22'::uuid,'en',17,'eSIM Europe: 5 GB, 30 days','Travelling around Europe? Have internet as soon as you land.','5 GB of internet for 30 days, with a Simbye eSIM. You get it by email: no waiting, no contract. Your phone must support eSIM.','#eSIM #Travel #Internet #MAKCISSCAPITAL'),
  (47,'5aafe8ea-5e5f-4ba6-8ab2-25a9f49e9096'::uuid,'fr',19,'eSIM Turquie : 5 Go, 30 jours','Vous partez en Turquie ? Ayez internet dès l’arrivée.','5 Go d’internet pendant 30 jours, avec une carte eSIM Simbye. Vous la recevez par email : rien à attendre, pas de contrat. Votre téléphone doit accepter les cartes eSIM.','#eSIM #Voyage #Internet #MAKCISSCAPITAL'),
  (47,'5aafe8ea-5e5f-4ba6-8ab2-25a9f49e9096'::uuid,'es',19,'eSIM Turquía: 5 GB, 30 días','¿Viajas a Turquía? Ten internet desde que llegas.','5 GB de internet durante 30 días, con una eSIM de Simbye. La recibes por email: sin esperas y sin contrato. Tu móvil debe ser compatible con eSIM.','#eSIM #Viajar #Internet #MAKCISSCAPITAL'),
  (47,'5aafe8ea-5e5f-4ba6-8ab2-25a9f49e9096'::uuid,'en',19,'eSIM Turkey: 5 GB, 30 days','Travelling to Turkey? Have internet as soon as you land.','5 GB of internet for 30 days, with a Simbye eSIM. You get it by email: no waiting, no contract. Your phone must support eSIM.','#eSIM #Travel #Internet #MAKCISSCAPITAL')
) v(n, produit_id, langue, ordre, nom, accroche, corps, mots) join public.produits_partenaires p on p.id = v.produit_id
on conflict (produit_id, langue) do update set n = excluded.n, ordre = excluded.ordre, nom = excluded.nom, accroche = excluded.accroche, corps = excluded.corps, mots = excluded.mots;

-- Le texte d'un produit numéroté. Facebook et Telegram : lien à toucher. Instagram, TikTok et YouTube Shorts n'ouvrent pas les liens : on dit l'adresse et le numéro.
create or replace function public.texte_numerote(a public.produits_partenaires, r text, g text) returns text language sql stable set search_path to 'public' as $f$
  select case g when 'fr' then 'Publicité' when 'es' then 'Publicidad' else 'Ad' end || E'\n\n' || x.accroche || E'\n\n'
    || x.nom || case g when 'fr' then ' — ' else ' — ' end || case when g = 'en' then '€' || to_char(a.prix, 'FM999999990.00') else replace(to_char(a.prix, 'FM999999990.00'), '.', ',') || ' €' end || E'\n' || x.corps || E'\n\n'
    || case when r = 'facebook' then case g when 'fr' then '👉 Touchez le lien pour le voir :' when 'es' then '👉 Toca el enlace para verlo:' else '👉 Tap the link to see it:' end || E'\nhttps://makcisscapital.com/vu-en-video.html?n=' || x.n || '&l=' || g || '&s=facebook'
            else case g when 'fr' then '👉 Allez sur makcisscapital.com et tapez le numéro ' when 'es' then '👉 Entra en makcisscapital.com y escribe el número ' else '👉 Go to makcisscapital.com and type number ' end || x.n end || E'\n\n'
    || case g when 'fr' then 'Le prix final est celui du vendeur. MAKCISS CAPITAL peut recevoir une commission.' when 'es' then 'El precio final es el del vendedor. MAKCISS CAPITAL puede recibir una comisión.' else 'The final price is the seller’s. MAKCISS CAPITAL may earn a commission.' end || E'\n\n' || x.mots
  from publications_produits x where x.produit_id = a.id and x.langue = g $f$;

-- La suite : finir les trois langues du produit commencé, puis passer au produit suivant. Seulement si la vidéo existe, au prix du jour.
create or replace function public.publication_suivante(p_reseau text) returns table (produit uuid, langue text, texte text, rang bigint) language sql stable security definer set search_path to 'public' as $f$
  with faits as (
    select d.partenaire_produit_id pid, d.langue l, d.cree_le, d.statut from diffusions d where p_reseau in ('facebook','instagram') and d.reseau = p_reseau and d.partenaire_produit_id is not null
    union all select e.partenaire_produit_id, e.langue, e.cree_le, e.statut from tiktok_envois e where e.partenaire_produit_id is not null and e.compte = case p_reseau when 'tiktok' then 'makcisscapital' when 'youtube' then 'youtube' end),
  vid as (select coalesce((select valeur from prive_config where cle = 'videos_ia'), '') v),
  c as (select x.produit_id, x.langue, x.ordre, x.cree_le depuis, texte_numerote(p, p_reseau, x.langue) t from publications_produits x join produits_partenaires p on p.id = x.produit_id join partenaires_vente w on w.id = p.partenaire_id and w.statut = 'actif', vid
    where p.statut = 'publie' and p.complet and not coalesce(p.retire_par_agent, false) and p.prix > 0 and p.devise = 'EUR' and p.lien ~ '^https://'
      and position('"affilie-' || p.id || '-' || round(p.prix * 100)::bigint || '-' || x.langue || '"' in vid.v) > 0
      and not exists (select 1 from faits f where f.pid = p.id and f.l = x.langue and f.cree_le > x.cree_le and f.cree_le > now() - case when f.statut = 'refusee' then interval '48 hours' else interval '14 days' end))
  select c.produit_id, c.langue, c.t, row_number() over (order by
      exists (select 1 from faits f where f.pid = c.produit_id and f.statut <> 'refusee' and f.cree_le > c.depuis and f.cree_le > now() - interval '40 hours') desc,
      (select max(f.cree_le) from faits f where f.pid = c.produit_id and f.statut <> 'refusee' and f.cree_le > c.depuis) nulls first,
      c.ordre, array_position(array['fr','es','en'], c.langue)) from c where c.t is not null $f$;

-- Facebook (et Telegram) et Instagram
create or replace function public.diffuseur_partenaires(p_h integer default (extract(hour from (now() at time zone 'Europe/Madrid')))::integer) returns uuid[] language plpgsql security definer set search_path to 'public' as $f$
declare ordre record; r text; g text; a produits_partenaires; i uuid; pris uuid[] := '{}'; t text; s record;
  d0 timestamptz := (now() at time zone 'Europe/Madrid')::date::timestamp at time zone 'Europe/Madrid';
  cap int := greatest(1, coalesce((select valeur from prive_config where cle = 'partenaires_par_jour'), '3')::int);
begin
  -- Les ordres du fondateur (« Mon IA ») d'abord
  for ordre in update pilote_ordres set pris_le = now() where reseau <> 'tiktok' and pris_le is null and cree_le > now() - interval '12 hours' returning reseau, produit loop
    select * into a from produits_partenaires where id = ordre.produit and statut = 'publie'; continue when not found;
    select o.l into g from unnest(array['fr','en','es']) with ordinality o(l, n) order by (select max(z.cree_le) from diffusions z where z.reseau = ordre.reseau and z.genre = 'partenaire' and z.langue = o.l and z.statut <> 'refusee') nulls first, o.n limit 1;
    t := coalesce(texte_numerote(a, ordre.reseau, g), texte_partenaire(a, ordre.reseau, g)); continue when t is null;
    insert into diffusions (reseau, genre, partenaire_produit_id, lien, image, texte, langue) values (ordre.reseau, 'partenaire', a.id, null, a.image, t, g) returning id into i; pris := pris || i;
  end loop;
  if p_h < 12 or p_h > 21 then return pris; end if;
  if coalesce((select valeur from prive_config where cle = 'diffusion_auto'), 'non') <> 'oui' or exists (select 1 from prive_config where cle = 'arret_urgence' and valeur = 'oui') then return pris; end if;
  foreach r in array array['facebook','instagram'] loop
    continue when r = 'instagram' and (select nullif(valeur,'')::jsonb->>'ig_nom' from prive_config where cle = 'meta_page') is null;
    continue when (select count(*) from diffusions where reseau = r and genre = 'partenaire' and statut <> 'refusee' and cree_le >= d0) >= cap;
    continue when exists (select 1 from diffusions where reseau = r and statut <> 'refusee' and cree_le > now() - interval '3 hours');
    select * into s from publication_suivante(r) order by rang limit 1; continue when not found;
    insert into diffusions (reseau, genre, partenaire_produit_id, lien, image, texte, langue) values (r, 'partenaire', s.produit, null, (select image from produits_partenaires where id = s.produit), s.texte, s.langue) returning id into i;
    pris := pris || i;
  end loop;
  return pris;
end $f$;

-- TikTok : l'ordre du fondateur d'abord, sinon la même suite en trois langues
create or replace function public.tiktok_partenaire_suivant() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare o uuid; begin
  select x.produit into o from pilote_ordres x where x.reseau = 'tiktok' and x.cree_le > now() - interval '1 hour' and not exists (select 1 from tiktok_envois e where e.partenaire_produit_id = x.produit and e.cree_le >= x.cree_le) order by x.id limit 1;
  if o is not null then return (select coalesce(jsonb_agg(jsonb_build_object('produit', p.id, 'prix', p.prix, 'lien', p.lien, 'langue', l.l, 'texte', coalesce(texte_numerote(p, 'tiktok', l.l), texte_partenaire(p, 'tiktok', l.l))) order by (select max(e.cree_le) from tiktok_envois e where e.compte = 'makcisscapital' and e.langue = l.l and e.statut <> 'refusee') nulls first), '[]')
    from produits_partenaires p cross join unnest(array['fr','en','es']) l(l) where p.id = o and p.statut = 'publie'); end if;
  if not tiktok_ouvert() then return '[]'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('produit', s.produit, 'prix', p.prix, 'lien', p.lien, 'langue', s.langue, 'texte', s.texte) order by s.rang), '[]') from publication_suivante('tiktok') s join produits_partenaires p on p.id = s.produit where s.rang <= 6);
end $f$;

-- YouTube : trois Shorts par jour au plus. Tant que la chaîne n'est pas reliée dans Buffer, on regarde seulement toutes les 3 heures.
create or replace function public.youtube_ouvert() returns boolean language sql stable security definer set search_path to 'public' as $f$
  select coalesce((select nullif(valeur, '')::jsonb from prive_config where cle = 'buffer') @> '{"etat":"ok","auto":true}', false) and not exists (select 1 from prive_config where cle = 'arret_urgence' and valeur = 'oui')
    and not exists (select 1 from prive_config where cle = 'youtube_absent' and valeur::timestamptz > now() - interval '3 hours')
    and not exists (select 1 from tiktok_envois where compte = 'youtube' and statut <> 'refusee' and cree_le > now() - interval '4 hours 57 minutes')
    and (select count(*) from tiktok_envois where compte = 'youtube' and statut <> 'refusee' and cree_le >= now() - interval '24 hours') < 3
    and (select count(*) from tiktok_envois where compte = 'youtube' and statut = 'refusee' and cree_le > now() - interval '24 hours') < 3 $f$;
create or replace function public.youtube_suivant() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$ begin
  if not youtube_ouvert() then return '[]'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('produit', s.produit, 'prix', p.prix, 'langue', s.langue, 'texte', s.texte, 'titre', left(x.accroche, 90)) order by s.rang), '[]') from publication_suivante('youtube') s join produits_partenaires p on p.id = s.produit join publications_produits x on x.produit_id = s.produit and x.langue = s.langue where s.rang <= 6);
end $f$;
create or replace function public.youtube_absent(p_absent boolean) returns void language sql security definer set search_path to 'public' as $f$
  insert into prive_config (cle, valeur) values ('youtube_absent', case when p_absent then now() else 'epoch'::timestamptz end::text) on conflict (cle) do update set valeur = excluded.valeur $f$;

create or replace function public.lancer_tiktok() returns bigint language plpgsql security definer set search_path to 'public' as $f$
declare c jsonb := (select nullif(valeur, '')::jsonb from prive_config where cle = 'buffer'); h int := extract(hour from now() at time zone 'Europe/Madrid'); begin
  update tiktok_envois set statut = 'incertaine', erreur = 'réponse jamais reçue' where statut = 'en_envoi' and cree_le < now() - interval '6 hours';
  if c is null then perform tiktok_agent_note('ok', 'Attend la clé Buffer (Privé → TikTok)'); return null; end if;
  if c->>'etat' <> 'ok' then perform tiktok_agent_note('echec', 'Buffer : ' || coalesce(c->>'erreur', 'liaison à vérifier')); return null; end if;
  if exists (select 1 from tiktok_envois where statut = 'en_envoi' and buffer_id is not null) or ((h between 9 and 23 or (select quota from cadence('tiktok')) > 16) and tiktok_ouvert()) or (h between 9 and 23 and youtube_ouvert()) then return tiktok_appeler('{}'); end if; return null; end $f$;

create or replace function public.tiktok_rendre(p_id uuid, p jsonb) returns void language plpgsql security definer set search_path to 'public' as $f$
declare e tiktok_envois; av text; ou text; begin select statut into av from tiktok_envois where id = p_id;
  update tiktok_envois set statut = coalesce(p->>'statut', statut), buffer_id = coalesce(p->>'buffer_id', buffer_id), lien = coalesce(p->>'lien', lien), erreur = left(p->>'erreur', 220), publie_le = case when p->>'statut' = 'publiee' then coalesce(publie_le, now()) else publie_le end where id = p_id returning * into e;
  if e.id is null or e.statut = av then return; end if; ou := case when e.compte = 'youtube' then 'YouTube' else 'TikTok' end;
  if e.statut = 'publiee' then perform tiktok_agent_note('ok', (select count(*) from tiktok_envois where statut = 'publiee' and (compte = 'youtube') = (e.compte = 'youtube')) || ' vidéo(s) sur ' || ou); perform chaine_dire('Agent TikTok', 'Agent Mesureur', 'Vidéo publiée sur ' || ou || ' : ' || coalesce((select titre from produits where id = e.produit_id), (select nom from publications_produits where produit_id = e.partenaire_produit_id and langue = 'fr'), 'produit') || '. Compte les visites.', e.produit_id);
  else perform tiktok_agent_note('echec', ou || ' : ' || coalesce(e.erreur, e.statut)); perform notifier_fondateurs('produit', 'Vidéo ' || ou || ' à vérifier', coalesce(e.erreur, 'Réponse perdue. Je ne republie pas, pour éviter un doublon.'), '#prive/tiktok'); end if; end $f$;

insert into prive_config (cle, valeur) values ('partenaires_par_jour', '3') on conflict (cle) do update set valeur = '3';
revoke all on function public.texte_numerote(public.produits_partenaires, text, text), public.publication_suivante(text), public.diffuseur_partenaires(integer), public.tiktok_partenaire_suivant(), public.youtube_ouvert(), public.youtube_suivant(), public.youtube_absent(boolean), public.lancer_tiktok(), public.tiktok_rendre(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.diffuseur_partenaires(integer), public.tiktok_partenaire_suivant(), public.youtube_suivant(), public.youtube_absent(boolean), public.lancer_tiktok(), public.tiktok_rendre(uuid, jsonb), public.publication_suivante(text) to service_role;
