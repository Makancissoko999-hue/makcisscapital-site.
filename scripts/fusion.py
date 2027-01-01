"""Deux agents ont changé la même liste en même temps : on garde le travail des deux, élément par élément (clé « id », ou clé du dictionnaire).
Appelé par Git : fusion.py base autre mien. Si les deux ont changé le même élément, celui qui enregistre maintenant gagne. Au moindre doute, Git fait sa fusion habituelle, et un vrai conflit est signalé."""
import json, subprocess, sys


def table(d):
    if isinstance(d, dict): return dict(d)
    if not isinstance(d, list) or not all(isinstance(x, dict) and x.get("id") for x in d): raise ValueError("liste sans clé « id »")
    t = {x["id"]: x for x in d}
    if len(t) != len(d): raise ValueError("clé en double")
    return t


def fusion(base, autre, mien):
    if type(autre) is not type(mien): raise ValueError("formes différentes")
    b, a, m = table(base if base is not None else type(autre)()), table(autre), table(mien); garde = {}
    ordre = [k for k in m if k not in b and k not in a] + list(a) + [k for k in m if k in b and k not in a]
    for k in ordre:
        if k in m and k in a:
            if m[k] == a[k] or (k in b and m[k] == b[k]): v = a[k]
            elif k in b and a[k] == b[k]: v = m[k]
            elif all(isinstance(t.get(k), dict) for t in (a, b, m)): v = fusion(b[k], a[k], m[k])
            elif isinstance(m[k], list): raise ValueError("deux listes changées : " + str(k)[:60])
            else: v = m[k]
        elif k in a: v = a[k] if k not in b or a[k] != b[k] else None   # le mien l'a retiré, sauf si l'autre vient de le changer
        else: v = m[k] if k not in b or m[k] != b[k] else None
        if (k in a and (k not in b or a[k] != b[k])) or (k in m and (k not in b or m[k] != b[k])) or (k in a and k in m): garde[k] = v
    return garde if isinstance(autre, dict) else list(garde.values())


if __name__ == "__main__":
    O, A, B = sys.argv[1:4]
    try:
        lu, mien, base = (open(f, encoding="utf8").read() for f in (A, B, O)); autre = json.loads(lu)
        r = fusion(json.loads(base or "null"), autre, json.loads(mien)); fin = "\n" if lu.endswith("\n") else ""
        # On n'écrit que si on sait refaire la présentation exacte du fichier
        for f in ({"indent": 1}, {"indent": 2}, {"separators": (",", ":")}, {}):
            if json.dumps(autre, ensure_ascii=False, **f) + fin == lu: break
        else: raise ValueError("présentation particulière")
    except (ValueError, KeyError, AttributeError, TypeError) as e:
        print("Fusion ligne par ligne :", e, file=sys.stderr); sys.exit(1 if subprocess.run(["git", "merge-file", "-q", A, O, B]).returncode else 0)
    open(A, "w", encoding="utf8").write(json.dumps(r, ensure_ascii=False, **f) + fin)
