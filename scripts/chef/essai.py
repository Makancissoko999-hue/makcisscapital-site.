"""Vérifie les décisions du chef sur des cas connus. Usage : essai.py"""
import datetime as dt; from chef import decider, passages, reparation, UTC
N = dt.datetime(2026, 12, 29, 21, 0, tzinfo=UTC); A = dict(state="active")
def c(h, fin="success", essai=1, statut="completed", id=7): return dict(id=id, status=statut, conclusion=fin, run_attempt=essai, created_at=(N - dt.timedelta(hours=h)).isoformat())
T = [("à l'heure", A, ["17 5 * * *"], [c(15.7)], None), ("jour manqué", A, ["17 5 * * *"], [c(40)], "lancer"), ("jamais passé", A, ["17 5 * * *"], [], "lancer"), ("panne du jour", A, ["17 5 * * *"], [c(15, "failure")], "relancer"),
     ("panne trois fois", A, ["17 5 * * *"], [c(15, "failure", 3)], "prevenir"), ("rapide, une panne", A, ["*/10 * * * *"], [c(.3, "failure"), c(.5), c(.7)], None), ("rapide, trois pannes", A, ["*/10 * * * *"], [c(.2, "failure"), c(.4, "failure"), c(.6, "failure")], "prevenir"),
     ("rapide, endormi", A, ["*/10 * * * *"], [c(4)], "lancer"), ("au travail", A, ["17 5 * * *"], [c(40, None, statut="in_progress")], None), ("en veille", dict(state="disabled_inactivity"), ["17 5 * * *"], [], "reveiller"),
     ("arrêté à la main", dict(state="disabled_manually"), ["17 5 * * *"], [], None), ("sans horloge", A, [], [c(3, "failure")], None), ("hebdo, à l'heure", A, ["23 4 * * 1"], [c(40.6)], None), ("hebdo, manqué", A, ["23 4 * * 1"], [c(200)], "lancer"), ("annulé", A, ["17 5 * * *"], [c(15, "cancelled")], None)]
faux = [(n, decider(w, k, r, {}, N), v) for n, w, k, r, v in T if decider(w, k, r, {}, N)[0] != v]
X = lambda e, c="7": [dict(agent="a.yml", etat=e, course=c, quand=(N - dt.timedelta(hours=2)).isoformat()[:16], cause="k")]; V = [("première panne", ("panne (course 7)", [], []), "reparer"), ("déjà étudiée", ("panne (course 7)", [], X("dehors")), None), ("nouvelle panne", ("panne (course 8)", [], X("annulee")), "reparer"), ("on attend", ("", [c(3)], X("a_verifier")), None), ("guéri", ("", [c(1)], X("a_verifier")), "confirmer"), ("rechute", ("", [c(1, "failure")], X("a_verifier")), "annuler")]
faux += [(n, v) for n, (d, r, x), v in V if reparation("a.yml", d, r, x)[0] != v]; T += V
print(len(T) - len(faux), "sur", len(T), *faux, sep="\n"); raise SystemExit(bool(faux))
