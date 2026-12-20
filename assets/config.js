// Coordonnées publiques du projet Supabase (Project Settings > API).
// La clé « anon » est faite pour être publique : la sécurité vient des règles de la base.
// Ne jamais mettre ici la clé « service_role ».
window.MAKCISS_CONFIG = {
  supabaseUrl: "https://enwpmycfpbuavyvihiov.supabase.co",
  supabaseAnonKey: "sb_publishable_SpeotWapYAw7NnPf1fwngw_2QrM_8Ei",
  // Passer à true uniquement après activation Phone Auth et configuration du fournisseur SMS dans Supabase.
  smsOtpEnabled: false,
  // Le parcours d'essai utilise des tables séparées ; passer à true après recette Supabase de migration52.
  trialModeEnabled: false,
  // Activer uniquement après déploiement/test de migration country-aware et configuration des capacités locales.
  countryAwareWalletEnabled: false,
  vapidPublic: "BHF-2CaSjQWSnJTUDyq69g8x04y0YVMe3K_CBvEKs8A_sTouc50meoCeRkYHYC6tpKzd0joycpmm6Ug6xNjIwkQ"
};
