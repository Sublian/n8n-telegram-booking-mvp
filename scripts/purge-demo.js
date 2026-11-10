const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');
const db = new sqlite3.Database('/home/node/.n8n/database.sqlite');
db.configure('busyTimeout', 15000);
const C = 'data_table_user_6cstAztCCZ2dwlr5';
const CI = 'data_table_user_zesWyJdC5ADqb28X';
const E = 'data_table_user_3n86UxSky56uR8Ai';
const CO = 'data_table_user_6nwqUQjjmN40HClR';
const R = 'data_table_user_N8Lqm52p42Ve9SO1';
const APPLY = process.argv.includes('--apply');

const all = (sql, p = []) => new Promise((res, rej) => db.all(sql, p, (e, r) => e ? rej(e) : res(r)));
const get = (sql, p = []) => new Promise((res, rej) => db.get(sql, p, (e, r) => e ? rej(e) : res(r)));
const run = (sql, p = []) => new Promise((res, rej) => db.run(sql, p, function (e) { e ? rej(e) : res(this); }));
const inClause = (n) => n ? Array(n).fill('?').join(',') : 'NULL';

(async () => {
  const demo = await all(`select id, nombre, chat_id from ${C} where es_prueba=1 or chat_id like 'test-%' or nombre='Luis Demo'`);
  const ids = demo.map(x => String(x.id));
  const citas = await all(
    ids.length
      ? `select id from ${CI} where origen in ('test','demo') or cliente_id in (${inClause(ids.length)})`
      : `select id from ${CI} where origen in ('test','demo')`,
    ids
  );
  const citaIds = citas.map(x => String(x.id));
  const envios = ids.length
    ? await get(`select count(*) n from ${E} where cliente_id in (${inClause(ids.length)}) or chat_id like 'test-%'`, ids)
    : await get(`select count(*) n from ${E} where chat_id like 'test-%'`);
  const conv = ids.length
    ? await get(`select count(*) n from ${CO} where cliente_id in (${inClause(ids.length)}) or chat_id like 'test-%'`, ids)
    : await get(`select count(*) n from ${CO} where chat_id like 'test-%'`);
  const resenas = citaIds.length
    ? await get(`select count(*) n from ${R} where cita_id in (${inClause(citaIds.length)}) or cliente_id in (${inClause(ids.length)})`, [...citaIds, ...ids])
    : await get(`select count(*) n from ${R} where cliente_id in (${inClause(ids.length)})`, ids);

  console.log('=== PURGA DATA DEMO ===');
  console.log('Clientes demo:', demo.length, JSON.stringify(demo));
  console.log('Citas demo/test:', citaIds.length, '| Envíos demo:', envios.n, '| Conversaciones demo:', conv.n, '| Reseñas demo:', resenas.n);

  if (!APPLY) {
    console.log('\nDRY-RUN: no se borró nada. Ejecuta con --apply para aplicar.');
    console.log('Se conservan: cliente real Cliente Demo (id 1), citas origen=telegram y config.');
    db.close();
    return;
  }

  await run('BEGIN TRANSACTION');
  if (citaIds.length) await run(`delete from ${R} where cita_id in (${inClause(citaIds.length)})`, citaIds);
  if (ids.length) await run(`delete from ${R} where cliente_id in (${inClause(ids.length)})`, ids);
  if (citaIds.length) await run(`delete from ${CI} where id in (${inClause(citaIds.length)})`, citaIds);
  if (ids.length) await run(`delete from ${E} where cliente_id in (${inClause(ids.length)})`, ids);
  await run(`delete from ${E} where chat_id like 'test-%'`);
  if (ids.length) await run(`delete from ${CO} where cliente_id in (${inClause(ids.length)})`, ids);
  await run(`delete from ${CO} where chat_id like 'test-%'`);
  if (ids.length) await run(`delete from ${C} where id in (${inClause(ids.length)})`, ids);
  await run('COMMIT');
  await run('VACUUM');

  const rest = await get(`select count(*) n from ${C}`);
  const restCitas = await get(`select count(*) n from ${CI}`);
  const restEnvios = await get(`select count(*) n from ${E}`);
  console.log('\nPURGA APLICADA.');
  console.log('Quedan -> clientes:', rest.n, '| citas:', restCitas.n, '| envios:', restEnvios.n);
  db.close();
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
