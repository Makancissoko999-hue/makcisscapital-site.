-- Migration 17 : durcissement après l'audit de sécurité Supabase.
-- Les fonctions de déclencheur ne s'appellent jamais à la main ; les fonctions d'argent sont fermées aux visiteurs sans compte.
revoke execute on function public.compter_jaime(), public.facturer_commission(), public.journal_video(), public.notif_video(), public.preparer_demande() from public, anon, authenticated;
revoke execute on function public.annuler_facture(uuid), public.bilan_argent(), public.choisir_formule(text), public.confirmer_paiement(uuid[], boolean), public.declarer_paiement(uuid[], text) from public, anon;
grant execute on function public.annuler_facture(uuid), public.bilan_argent(), public.choisir_formule(text), public.confirmer_paiement(uuid[], boolean), public.declarer_paiement(uuid[], text) to authenticated;
alter function public.mots_cles(text) set search_path = public;
