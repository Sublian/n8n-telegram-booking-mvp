const crypto = require('crypto');
const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');
const db = new sqlite3.Database('/home/node/.n8n/database.sqlite');
db.configure('busyTimeout', 15000);

const CLIENTES = 'data_table_user_6cstAztCCZ2dwlr5';
const CITAS = 'data_table_user_zesWyJdC5ADqb28X';
const nowSql = () => new Date().toISOString().replace('T', ' ').replace('Z', '');
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const shift = (iso, days) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) + days * 86400000).toISOString().slice(0, 10);
};

const run = (sql, p = []) => new Promise((res, rej) => db.run(sql, p, function (e) { e ? rej(e) : res(this); }));
const all = (sql, p = []) => new Promise((res, rej) => db.all(sql, p, (e, r) => e ? rej(e) : res(r)));

(async () => {
  await run('BEGIN TRANSACTION');
  await run(`delete from ${CITAS} where origen='test'`);
  await run(`delete from ${CLIENTES} where chat_id like 'test-%'`);

  const clientes = [
    ['Ana Torres', 'test-ana'],
    ['Carlos Ruiz', 'test-carlos'],
    ['María López', 'test-maria'],
  ];
  const ids = [];
  for (const [nombre, chat] of clientes) {
    const r = await run(`insert into ${CLIENTES}
      (nombre, chat_id, telefono, activo, acepta_recordatorios, es_prueba, frecuencia_dias, ultimo_servicio, proximo_recordatorio, ultimo_recordatorio, createdAt, updatedAt)
      values (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [nombre, chat, '000000000', 0, 0, 1, null, null, null, null, nowSql(), nowSql()]);
    ids.push({ id: r.lastID, nombre, chat });
  }

  const manana = shift(today, 1);
  const pasado = shift(today, 2);
  const citas = [
    { c: ids[0], fecha: manana, hora: '15:00' },
    { c: ids[1], fecha: manana, hora: '16:30' },
    { c: ids[2], fecha: manana, hora: '18:00' },
    { c: ids[0], fecha: pasado, hora: '14:30' },
  ];
  for (const c of citas) {
    const [h, m] = c.hora.split(':').map(Number);
    const total = h * 60 + m + 30;
    const fin = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    await run(`insert into ${CITAS}
      (cliente_id, chat_id, nombre, fecha, hora_inicio, hora_fin, duracion_min, servicio, estado, origen, created_at, createdAt, updatedAt)
      values (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [String(c.c.id), c.c.chat, c.c.nombre, c.fecha, c.hora, fin, 30, 'Corte', 'confirmada', 'test', nowSql(), nowSql(), nowSql()]);
  }

  await run('COMMIT');
  console.log('Hoy:', today, '| manana:', manana, '| pasado:', pasado);
  console.log('Clientes test:', JSON.stringify(ids, null, 2));
  console.log('Citas test:');
  console.log(JSON.stringify(await all(`select id,cliente_id,nombre,fecha,hora_inicio,hora_fin,estado,origen from ${CITAS} where origen='test' order by fecha,hora_inicio`), null, 2));
})().catch(async (e) => { console.error('ERROR:', e.message); try { await run('ROLLBACK'); } catch {} process.exit(1); });
