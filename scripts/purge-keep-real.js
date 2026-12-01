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
  const KEEP_IDS = (process.env.KEEP_IDS || '1,10').split(',').map((x) => x.trim()).filter(Boolean);
  const keep = await all(`select id, nombre, chat_id from ${C} where id in (${inClause(KEEP_IDS.length)})`, KEEP_IDS);
  const keepIds = keep.map(x => String(x.id));
  const keepQ = keepIds.length ? inClause(keepIds.length) : 'NULL';
  const others = await all(`select id, nombre, chat_id from ${C} where id not in (${keepQ})`, keepIds);
  const otherIds = others.map(x => String(x.id));

  const citas = await all(
    otherIds.length
      ? `select id from ${CI} where cliente_id in (${inClause(otherIds.length)}) or (origen in ('test','demo') and cliente_id not in (${keepQ}))`
      : `select id from ${CI} where origen in ('test','demo')`,
    otherIds.length ? [...otherIds, ...keepIds] : []
  );
  const citaIds = citas.map(x => String(x.id));

  const envios = otherIds.length
    ? await get(`select count(*) n from ${E} where cliente_id in (${inClause(otherIds.length)})`, otherIds)
    : { n: 0 };
  const conv = otherIds.length
    ? await get(`select count(*) n from ${CO} where cliente_id in (${inClause(otherIds.length)})`, otherIds)
    : { n: 0 };
  const resenas = citaIds.length
    ? await get(`select count(*) n from ${R} where cita_id in (${inClause(citaIds.length)})`, citaIds)
    : { n: 0 };

  console.log('=== PURGA CONSERVANDO 2 REALES ===');
  console.log('Se conservan:', JSON.stringify(keep));
  console.log('Clientes a borrar:', others.length, JSON.stringify(others));
  console.log('Citas a borrar:', citaIds.length, '| Envíos:', envios.n, '| Conversaciones:', conv.n, '| Reseñas:', resenas.n);

  if (!APPLY) {
    console.log('\nDRY-RUN. Ejecuta con --apply para borrar.');
    db.close();
    return;
  }

  await run('BEGIN TRANSACTION');
  if (citaIds.length) await run(`delete from ${R} where cita_id in (${inClause(citaIds.length)})`, citaIds);
  if (citaIds.length) await run(`delete from ${CI} where id in (${inClause(citaIds.length)})`, citaIds);
  if (otherIds.length) await run(`delete from ${E} where cliente_id in (${inClause(otherIds.length)})`, otherIds);
  if (otherIds.length) await run(`delete from ${CO} where cliente_id in (${inClause(otherIds.length)})`, otherIds);
  if (otherIds.length) await run(`delete from ${C} where id in (${inClause(otherIds.length)})`, otherIds);
  await run('COMMIT');
  await run('VACUUM');

  const restC = await get(`select count(*) n from ${C}`);
  const restCi = await get(`select count(*) n from ${CI}`);
  const restE = await get(`select count(*) n from ${E}`);
  console.log('\nPURGA APLICADA.');
  console.log('Quedan -> clientes:', restC.n, '| citas:', restCi.n, '| envios:', restE.n);
  console.log('Clientes que quedan:', JSON.stringify(await all(`select id, nombre, chat_id from ${C}`)));
  db.close();
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
