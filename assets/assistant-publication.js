// Assistant de rédaction de fiche produit MAKCISS CAPITAL.
// Le vendeur fournit les faits. L'IA ne reçoit ni photo, ni prix, ni stock et ne publie jamais le produit.
(() => {
  if (window.__mkAssistantPublicationBooted) return;
  window.__mkAssistantPublicationBooted = true;

  const ENDPOINT = "https://makcisscapital-site.makancissoko999.workers.dev/api/ia";
  const config = window.MAKCISS_CONFIG;

  // Capturer le client Supabase créé ensuite par l'application et partager sa session.
  if (window.supabase && config && !window.__mkAssistantCreateClientWrapped) {
    const createClientOriginal = window.supabase.createClient.bind(window.supabase);
    window.supabase.createClient = function (url, key, options) {
      const instance = createClientOriginal(url, key, options);
      if (url === config.supabaseUrl) window.MAKCISS_AUTH_CLIENT = instance;
      return instance;
    };
    window.__mkAssistantCreateClientWrapped = true;
  }

  function clientAuth() {
    return window.MAKCISS_AUTH_CLIENT || null;
  }

  function message(zone, texte, erreur = false) {
    zone.textContent = texte;
    zone.dataset.type = erreur ? "erreur" : "info";
  }

  async function appeler(payload) {
    const client = clientAuth();
    if (!client) throw new Error("La session de l’application n’est pas encore prête.");
    const { data, error } = await client.auth.getSession();
    if (error || !data || !data.session) throw new Error("Reconnectez-vous pour utiliser l’assistant IA.");
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + data.session.access_token
      },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.erreur) {
      throw new Error(result.erreur || ("Service IA indisponible (" + response.status + ")."));
    }
    return result;
  }

  function ajouterAssistant(form) {
    if (form.dataset.mkAssistantFiche === "1") return;
    const titre = form.querySelector('input[name="titre"]');
    const categorie = form.querySelector('select[name="categorie"]');
    const description = form.querySelector('textarea[name="description"]');
    if (!titre || !categorie || !description) return;
    form.dataset.mkAssistantFiche = "1";

    const zone = document.createElement("div");
    zone.className = "assistant-fiche-ia";
    zone.style.cssText = "display:grid;gap:.45rem;margin:.7rem 0 1rem";
    const aide = document.createElement("p");
    aide.className = "aide";
    aide.textContent = "Décrivez les faits connus : matière, dimensions, état, usage ou caractéristiques réelles. Les photos ne sont pas analysées dans cette version. Le prix, le stock et la publication restent sous votre contrôle.";
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "bouton bouton-petit bouton-indigo";
    bouton.textContent = "✨ Rédiger la description avec l’IA";
    const etat = document.createElement("p");
    etat.className = "aide";
    etat.setAttribute("role", "status");
    etat.setAttribute("aria-live", "polite");
    zone.append(aide, bouton, etat);

    const libelle = description.closest("label");
    if (libelle) libelle.insertAdjacentElement("afterend", zone);
    else description.insertAdjacentElement("afterend", zone);

    bouton.addEventListener("click", async () => {
      const nom = titre.value.trim();
      const cat = categorie.value.trim();
      const details = description.value.trim();
      if (nom.length < 3) {
        message(etat, "Saisissez d’abord un titre de produit.", true);
        titre.focus();
        return;
      }
      if (!cat) {
        message(etat, "Choisissez une catégorie.", true);
        categorie.focus();
        return;
      }
      if (details.length < 20) {
        message(etat, "Ajoutez au moins 20 caractères de précisions réelles avant de demander la rédaction.", true);
        description.focus();
        return;
      }
      if (!window.confirm("L’IA va reformuler les informations saisies dans le champ Description. Votre texte actuel sera remplacé par la proposition. Continuer ?")) return;

      bouton.disabled = true;
      message(etat, "L’IA prépare une proposition… Vérifiez-la avant l’envoi du produit.");
      try {
        const statut = await appeler({ action: "statut" });
        if (!statut.texte) throw new Error("Le service de rédaction IA n’est pas encore activé.");
        const langue = window.MakLangue && ["fr", "es", "en"].includes(window.MakLangue.langue)
          ? window.MakLangue.langue
          : "fr";
        const resultat = await appeler({
          action: "fiche_produit",
          titre: nom,
          categorie: cat,
          details,
          langue
        });
        const proposition = resultat.resultat && resultat.resultat.description;
        if (typeof proposition !== "string" || proposition.trim().length < 20) {
          throw new Error("La proposition reçue est incomplète. Ajoutez des détails et réessayez.");
        }
        description.value = proposition.trim();
        description.dispatchEvent(new Event("input", { bubbles: true }));
        description.dispatchEvent(new Event("change", { bubbles: true }));
        const aPreciser = Array.isArray(resultat.resultat.a_preciser)
          ? resultat.resultat.a_preciser.filter(x => typeof x === "string" && x.trim()).slice(0, 5)
          : [];
        message(etat, aPreciser.length
          ? "Proposition ajoutée. À vérifier ou compléter : " + aPreciser.join(" · ")
          : "Proposition ajoutée. Relisez-la et corrigez toute information imprécise avant d’envoyer le produit.");
      } catch (e) {
        message(etat, e && e.message ? e.message : "Impossible de joindre l’assistant IA. Réessayez.", true);
      } finally {
        bouton.disabled = false;
      }
    });
  }

  function chercherFormulaires() {
    document.querySelectorAll("form").forEach(ajouterAssistant);
  }

  function demarrer() {
    if (!window.supabase || !config || !config.supabaseUrl || !config.supabaseAnonKey) return;
    chercherFormulaires();
    const cible = document.getElementById("app") || document.body;
    if (cible && !window.__mkAssistantPublicationObserver) {
      window.__mkAssistantPublicationObserver = new MutationObserver(chercherFormulaires);
      window.__mkAssistantPublicationObserver.observe(cible, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", demarrer, { once: true });
  } else {
    demarrer();
  }
})();
