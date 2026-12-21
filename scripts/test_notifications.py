from pathlib import Path
R=Path(__file__).resolve().parents[1]
A=(R/"assets/app.js").read_text();J=(R/"assets/notifications-ui.js").read_text();S=(R/"supabase/migration55_notifications_droits.sql").read_text();H=(R/"app.html").read_text();B=(R/"scripts/construire.py").read_text()
def req(v,m):
 if not v: raise AssertionError(m)
req("update({lu: true}).eq('lu', false)" not in A,"La page ne doit pas marquer tout comme lu.")
req("window.MAKCISS_SUPABASE = sb;" in A and "window.MAKCISS_REFRESH_NOTIF_COUNT = compterNotifs;" in A,"Client/compteur non exposé.")
req(all(x in J for x in ["messages","commandes","opportunites","finances"]),"Catégories incomplètes.")
req("update({lu:true})" in J and ".eq('id',id)" in J,"Marquage individuel non limité.")
req("markAll.addEventListener" in J and ".eq('lu',false)" in J,"Action globale explicite absente.")
req("safeLink" in J and "innerHTML" not in J,"Destination ou rendu non sécurisé.")
req("target!=='#notifications'" in J,"Ouverture d'une notification sans navigation non gérée.")
req(".from('notifications')" in J and "innerHTML" not in J and "limit(100)" in J,"Accès DB/rendu/limite incorrects.")
req("revoke update on table public.notifications from authenticated" in S.lower(),"Révocation UPDATE absente.")
req("grant update (lu) on table public.notifications to authenticated" in S.lower(),"Droit lu absent.")
req("notifications-ui" in H and "notifications-ui" in B,"Ressources de notifications non chargées par le constructeur.")
req('"notifications-ui.js"' in B and '"notifications-ui.css"' in B,"Constructeur non mis à jour.")
print("OK: contrôles statiques notifications.")
