const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');
const db = new sqlite3.Database('/home/node/.n8n/database.sqlite');
db.configure('busyTimeout', 15000);
const CLIENTES = 'data_table_user_6cstAztCCZ2dwlr5';
const CITAS = 'data_table_user_zesWyJdC5ADqb28X';
const ENVIOS = 'data_table_user_3n86UxSky56uR8Ai';
const RESENAS = 'data_table_user_N8Lqm52p42Ve9SO1';
const OWNER = String(process.env.DEMO_CHAT_ID || process.env.DUENO_CHAT_ID || '').trim();
if (!OWNER) { console.error('Falta DEMO_CHAT_ID o DUENO_CHAT_ID.'); process.exit(1); }
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const shift = (iso, days) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) + days * 86400000).toISOString().slice(0, 10);
};
const diasAtras = Number(process.argv[2] || 70);
const ultimo = shift(hoy, -diasAtras);
const run = (sql, p = []) => new Promise((res, rej) => db.run(sql, p, function (e) { e ? rej(e) : res(this); }));
const get = (sql, p = []) => new Promise((res, rej) => db.get(sql, p, (e, r) => e ? rej(e) : res(r)));

(async () => {
  await run('BEGIN TRANSACTION');
  let row = await get(`select id from ${CLIENTES} where chat_id=? and nombre=?`, [OWNER, 'Luis Demo']);
  let id;
  if (row) {
    id = row.id;
    await run(`update ${CLIENTES} set ultimo_servicio=?, activo=1, acepta_recordatorios=1, es_prueba=0, frecuencia_dias=30, telefono='000000000' where id=?`, [ultimo, id]);
  } else {
    const r = await run(`insert into ${CLIENTES}
      (nombre, chat_id, telefono, activo, frecuencia_dias, proximo_recordatorio, ultimo_recordatorio, ultimo_servicio, acepta_recordatorios, es_prueba)
      values (?,?,?,?,?,?,?,?,?,?)`,
      ['Luis Demo', OWNER, '000000000', 1, 30, null, null, ultimo, 1, 0]);
    id = r.lastID;
  }
  await run(`delete from ${ENVIOS} where cliente_id=? and tipo like 'reactivacion_%'`, [String(id)]);
  await run(`delete from ${RESENAS} where cliente_id=?`, [String(id)]);
  await run(`delete from ${CITAS} where cliente_id=?`, [String(id)]);
  await run('COMMIT');
  console.log('Cliente demo reactivacion:', id, '| ultimo_servicio:', ultimo, '| chat:', OWNER);
})().catch(async (e) => { console.error('ERROR:', e.message); try { await run('ROLLBACK'); } catch {} process.exit(1); });
