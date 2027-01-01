#!/usr/bin/env bash
# Envoie le travail d'un agent sur la branche principale. Si un autre agent a écrit au même moment, on garde les deux (scripts/fusion.py) et on recommence.
git config merge.liste.driver "python3 $(pwd)/scripts/fusion.py %O %A %B"
grep -qs 'merge=liste' .git/info/attributes || { mkdir -p .git/info; echo 'data/*.json merge=liste' >> .git/info/attributes; }
B=${1:-main}
for i in 1 2 3 4 5; do
  if git pull -q --rebase --autostash origin "$B"; then git push -q origin "HEAD:$B" && exit 0; else git rebase --abort 2>/dev/null; fi
  sleep $((i * ${PAUSE:-6}))
done
echo "Le travail n'a pas pu être envoyé après 5 essais."; exit 1
