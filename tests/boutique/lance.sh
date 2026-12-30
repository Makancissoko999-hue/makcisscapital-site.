B=/usr/lib/postgresql/16/bin; D=/tmp/bqpg
if ! su postgres -c "$B/pg_isready -h /tmp -p 5544" >/dev/null; then rm -rf $D; su postgres -c "$B/initdb -D $D -E UTF8 --locale=C.UTF-8 >/dev/null; $B/pg_ctl -D $D -o '-p 5544 -k /tmp -c listen_addresses=' -l /tmp/bqpg.log -w start" >/dev/null; fi
P="psql -h /tmp -p 5544 -U postgres -v ON_ERROR_STOP=1 -q"
$P -c "drop database if exists bq" -c "create database bq" ; $P -c "drop role if exists anon" -c "drop role if exists authenticated"
cat /home/claude/bqtest/socle.sql /home/claude/bqtest/aide.sql /tmp/leger/supabase/migrations/20261230180000_boutiques.sql /tmp/leger/supabase/migrations/20261230200000_boutiques_fermetures.sql | $P -d bq >/dev/null && echo "migration ok"
