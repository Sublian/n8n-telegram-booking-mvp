const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');
const db = new sqlite3.Database('/home/node/.n8n/database.sqlite');
const all = (sql) => new Promise((resolve, reject) => db.all(sql, (e, r) => e ? reject(e) : resolve(r)));
const run = (sql) => new Promise((resolve, reject) => db.run(sql, (e) => e ? reject(e) : resolve()));

(async () => {
  const dup = await all("SELECT fecha,hora_inicio,COUNT(*) c,GROUP_CONCAT(id) ids FROM data_table_user_zesWyJdC5ADqb28X WHERE estado='confirmada' GROUP BY fecha,hora_inicio HAVING c>1");
  if (dup.length) {
    console.error('Hay citas confirmadas duplicadas; resuélvelas antes:', JSON.stringify(dup));
    process.exit(1);
  }
  await run("CREATE UNIQUE INDEX IF NOT EXISTS ux_citas_franja_confirmada ON data_table_user_zesWyJdC5ADqb28X (fecha, hora_inicio) WHERE estado='confirmada'");
  console.log('Índice ux_citas_franja_confirmada listo.');
  db.close();
})().catch((e) => { console.error('ERROR:', e.message); db.close(); process.exit(1); });
