-- Trouvé le 01/01/2027 en lisant les vrais travaux : des camions-poubelles devenus « poubelles », des mairies que rien ne dit, l'exemple de la consigne recopié, des machines à imprimer devenues « chaussures ».
-- Ces travaux sont remis à faire. En attendant, la page montre le titre officiel. Le contrôle est maintenant dans scripts/maisons.mjs (PIEGES, LIEUX, sansMotCommun).
-- Le travail démenti est retiré des bons points de celui qui l'a écrit ET de celui qui l'a accepté : la note d'un contrôleur n'est plus toujours de 100 %.
with b as (select id, agent, relecteur, concat_ws(' ', entree->>'titre', entree->>'contrat', entree->>'acheteur') dit, sortie->>'fr' fr, sortie->>'es' es, sortie->>'en' en from public.maisons_travaux where statut = 'bon'),
faux as (select id, agent, relecteur from b where
  (dit ~* 'bennes? à ordures' and (fr !~* 'camion|véhicule|châssis|balayeuse' or es !~* 'cami[oó]n|vehículo|chasis|barredora' or en !~* 'truck|lorr|vehicle|chassis|sweeper'))
  or (fr ~* '^chaises de bureau pour une mairie' and dit !~* 'krzes|chaise|silla|stuhl|stühl|sedi[ae]|scaun|židl|stolič|szék|chair|stoel|stol')
  or (fr ~* 'mairie|commune\M' and dit !~* 'mairie|[ck]ommun|ville|ayunt|munic|concel|stadt|städt|gemeinde|magistrat|landkreis|markt|gmin|miast|miejsk|obec|obc[ei]|měst|mest[oa]|opčin|općin|občin|grad|primări|primari|comun|oraș|општин|общин|δημο|δήμο|önkorm|város|savivald|pašvald|vald|kunta|kaupun|stad|gemeente|câmara|\mcity|town|county|council|diputa')),
remis as (update public.maisons_travaux t set statut = 'libre', sortie = null, essais = 0, motif = null, fini_le = null, pris_le = null, prio = 99 from faux where t.id = faux.id returning t.id),
torts as (select a agent_id, count(*) n from (select agent a from faux union all select relecteur from faux) z where a is not null group by 1)
update public.maisons_agents g set bons = greatest(0, g.bons - torts.n) from torts where g.agent_id = torts.agent_id;
