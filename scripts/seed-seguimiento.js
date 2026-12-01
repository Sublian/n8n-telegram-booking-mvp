const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');
const db = new sqlite3.Database('/home/node/.n8n/database.sqlite');
db.configure('busyTimeout', 15000);
const CLIENTES = 'data_table_user_6cstAztCCZ2dwlr5';
const ENVIOS = 'data_table_user_3n86UxSky56uR8Ai';
const OWNER = String(process.env.DEMO_CHAT_ID || process.env.DUENO_CHAT_ID || '').trim();
if (!OWNER) { console.error('Falta DEMO_CHAT_ID o DUENO_CHAT_ID.'); process.exit(1); }
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const run = (sql, p = []) => new Promise((res, rej) => db.run(sql, p, function (e) { e ? rej(e) : res(this); }));
const get = (sql, p = []) => new Promise((res, rej) => db.get(sql, p, (e, r) => e ? rej(e) : res(r)));

(async () => {
  const cliente = await get(`select id from ${CLIENTES} where chat_id=? and nombre=?`, [OWNER, 'Luis Demo']);
  if (!cliente) {
    console.error('No existe el cliente demo. Ejecuta primero seed-reactivacion.js');
    process.exit(1);
  }
  await run('BEGIN TRANSACTION');
  await run(`update ${CLIENTES} set proximo_recordatorio=?, ultimo_recordatorio=null, frecuencia_dias=30, activo=1, acepta_recordatorios=1, es_prueba=0 where id=?`, [hoy, cliente.id]);
  await run(`delete from ${ENVIOS} where cliente_id=? and tipo='recordatorio'`, [String(cliente.id)]);
  await run('COMMIT');
  console.log('Seguimiento demo listo:', cliente.id, '| proximo_recordatorio:', hoy);
})().catch(async (e) => { console.error('ERROR:', e.message); try { await run('ROLLBACK'); } catch {} process.exit(1); });
