-- Les premiers inspecteurs acceptaient presque tout : 19 pièges sur 23, le 1er janvier 2027. Les leçons qu'ils ont laissées passer repassent devant les nouveaux (31 cas justes sur 32).
-- Pendant la relecture, elles sortent des classes. Leurs anciens avis ne comptent plus : seuls comptent les avis rendus après controle_le.
-- Seulement celles jugées avant 17 h 44 UTC, l'heure où les nouveaux inspecteurs ont commencé.
update public.ecole_lecons set en_controle = true, controle_le = clock_timestamp()
where controle_le < '2027-01-01 17:44:03+00' and not en_controle and not hors_sujet and not a_remplacer;
