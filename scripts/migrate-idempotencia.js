const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');
const db = new sqlite3.Database('/home/node/.n8n/database.sqlite');
db.configure('busyTimeout', 15000);

const E = 'data_table_user_3n86UxSky56uR8Ai';
const TIPOS = "'reactivacion_60','reactivacion_90','recordatorio','cita_24h','cita_2h'";
const all = (sql, p = []) => new Promise((res, rej) => db.all(sql, p, (e, r) => e ? rej(e) : res(r)));
const run = (sql, p = []) => new Promise((res, rej) => db.run(sql, p, function (e) { e ? rej(e) : res(this); }));

(async () => {
  const dups = await all(`
    select cliente_id, tipo, date(enviado_at) as dia, count(*) as n
    from ${E}
    where cliente_id is not null and cliente_id <> '' and tipo in (${TIPOS})
    group by cliente_id, tipo, date(enviado_at)
    having count(*) > 1
  `);
  let removed = 0;
  for (const r of dups) {
    const rows = await all(`
      select rowid from ${E}
      where cliente_id=? and tipo=? and date(enviado_at)=?
      order by rowid
    `, [r.cliente_id, r.tipo, r.dia]);
    for (const x of rows.slice(1)) {
      await run(`delete from ${E} where rowid=?`, [x.rowid]);
      removed++;
    }
  }
  await run(`
    CREATE UNIQUE INDEX IF NOT EXISTS ux_envios_cliente_tipo_dia
    ON ${E} (cliente_id, tipo, date(enviado_at))
    WHERE cliente_id IS NOT NULL AND cliente_id <> '' AND tipo IN (${TIPOS})
  `);
  const idx = await all(`PRAGMA index_list(${E})`);
  console.log('Duplicados encontrados:', dups.length, '| Filas eliminadas:', removed);
  console.log('Índices:', idx.map(i => i.name).join(', '));
  db.close();
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
