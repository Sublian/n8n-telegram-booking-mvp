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
const fin = (hora) => {
  const [h, m] = hora.split(':').map(Number);
  const t = h * 60 + m + 30;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};
const run = (sql, p = []) => new Promise((res, rej) => db.run(sql, p, function (e) { e ? rej(e) : res(this); }));
const get = (sql, p = []) => new Promise((res, rej) => db.get(sql, p, (e, r) => e ? rej(e) : res(r)));

const demo = [
  { key: 'ana', id: 11, nombre: 'Ana Torres', chat: 'test-ana' },
  { key: 'carlos', id: 12, nombre: 'Carlos Ruiz', chat: 'test-carlos' },
  { key: 'maria', id: 13, nombre: 'María López', chat: 'test-maria' },
  { key: 'diego', id: null, nombre: 'Diego Salazar', chat: 'test-diego' },
  { key: 'lucia', id: null, nombre: 'Lucía Ramos', chat: 'test-lucia' },
];

const rows = [
  ['ana', 0, '15:00'], ['carlos', 0, '16:30'], ['diego', 0, '18:00'], ['lucia', 0, '19:30'],
  ['ana', 1, '14:30'], ['diego', 1, '16:00'], ['maria', 1, '18:00'], ['lucia', 1, '19:00'],
  ['diego', 2, '15:00'], ['carlos', 2, '17:00'], ['lucia', 2, '18:30'],
  ['ana', 3, '14:00'], ['carlos', 3, '16:00'], ['maria', 3, '19:00'],
  ['diego', 4, '15:30'], ['lucia', 4, '17:30'], ['ana', 4, '19:00'],
  ['carlos', 5, '14:30'], ['maria', 5, '18:00'],
  ['ana', 6, '15:00'], ['diego', 6, '17:00'],
  ['lucia', 7, '16:30'], ['carlos', 7, '18:30'],
];

(async () => {
  await run('BEGIN TRANSACTION');
  await run(`delete from ${CITAS} where origen='test'`);

  const ids = {};
  for (const c of demo) {
    let id = c.id;
    if (id) {
      await run(`update ${CLIENTES} set nombre=?, chat_id=?, telefono='000000000', activo=0, acepta_recordatorios=0, es_prueba=1, frecuencia_dias=30 where id=?`, [c.nombre, c.chat, id]);
    } else {
      const r = await run(`insert into ${CLIENTES}
        (nombre, chat_id, telefono, activo, acepta_recordatorios, es_prueba, frecuencia_dias, ultimo_servicio, proximo_recordatorio, ultimo_recordatorio, createdAt, updatedAt)
        values (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [c.nombre, c.chat, '000000000', 0, 0, 1, 30, null, null, null, nowSql(), nowSql()]);
      id = r.lastID;
    }
    ids[c.key] = id;
  }

  const ins = `insert into ${CITAS}
    (cliente_id, chat_id, nombre, fecha, hora_inicio, hora_fin, duracion_min, servicio, estado, origen, created_at, createdAt, updatedAt, recordatorio_24h, recordatorio_2h, aviso_asistencia)
    values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;
  for (const [key, day, hora] of rows) {
    const c = demo.find(d => d.key === key);
    await run(ins, [String(ids[key]), c.chat, c.nombre, shift(today, day), hora, fin(hora), 30, 'Corte', 'confirmada', 'test', nowSql(), nowSql(), nowSql(), 0, 0, 0]);
  }

  await run('COMMIT');
  console.log('Citas demo insertadas:', rows.length, '| Hoy:', today, '| fin:', shift(today, 7));
})().catch(async (e) => { console.error('ERROR:', e.message); try { await run('ROLLBACK'); } catch {} process.exit(1); });
