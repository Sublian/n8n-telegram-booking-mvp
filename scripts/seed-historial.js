const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');
const db = new sqlite3.Database('/home/node/.n8n/database.sqlite');
db.configure('busyTimeout', 15000);
const CITAS = 'data_table_user_zesWyJdC5ADqb28X';
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const year = hoy.slice(0, 4);
const mesActual = `${year}-${hoy.slice(5, 7)}`;
const nowSql = () => new Date().toISOString().replace('T', ' ').replace('Z', '');
const fin = (hora) => {
  const [h, m] = hora.split(':').map(Number);
  const t = h * 60 + m + 30;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};
const run = (sql, p = []) => new Promise((res, rej) => db.run(sql, p, function (e) { e ? rej(e) : res(this); }));
const all = (sql, p = []) => new Promise((res, rej) => db.all(sql, p, (e, r) => e ? rej(e) : res(r)));

const clientes = [
  { key: 'ana', id: 11, chat: 'test-ana', nombre: 'Ana Torres' },
  { key: 'carlos', id: 12, chat: 'test-carlos', nombre: 'Carlos Ruiz' },
  { key: 'maria', id: 13, chat: 'test-maria', nombre: 'María López' },
  { key: 'diego', id: 14, chat: 'test-diego', nombre: 'Diego Salazar' },
  { key: 'lucia', id: 15, chat: 'test-lucia', nombre: 'Lucía Ramos' },
];

const filas = [
  ['01', 'ana', '15:00', 'realizada'], ['01', 'carlos', '17:00', 'no_asistio'],
  ['02', 'maria', '16:00', 'realizada'], ['02', 'diego', '18:00', 'cancelada'],
  ['03', 'lucia', '14:30', 'realizada'], ['03', 'ana', '19:00', 'realizada'],
  ['04', 'carlos', '15:30', 'no_asistio'], ['04', 'maria', '17:30', 'realizada'],
  ['05', 'diego', '14:00', 'realizada'], ['05', 'lucia', '18:30', 'realizada'],
  ['06', 'ana', '16:30', 'cancelada'], ['06', 'carlos', '20:00', 'realizada'],
  ['07', 'maria', '15:00', 'realizada'], ['07', 'diego', '17:00', 'no_asistio'],
  ['08', 'lucia', '14:30', 'realizada'], ['08', 'ana', '18:00', 'realizada'],
  ['09', 'carlos', '16:00', 'realizada'], ['09', 'maria', '19:30', 'cancelada'],
  ['10', 'diego', '15:30', 'realizada'], ['10', 'lucia', '17:30', 'realizada'],
];

(async () => {
  await run('BEGIN TRANSACTION');
  await run(`delete from ${CITAS} where origen='test' and fecha < ?`, [`${mesActual}-01`]);
  const ins = `insert into ${CITAS}
    (cliente_id, chat_id, nombre, fecha, hora_inicio, hora_fin, duracion_min, servicio, estado, origen, created_at, createdAt, updatedAt, recordatorio_24h, recordatorio_2h, aviso_asistencia)
    values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;
  for (const [mes, key, hora, estado] of filas) {
    const c = clientes.find(x => x.key === key);
    const dia = mes === '02' ? '12' : '15';
    const fecha = `${year}-${mes}-${dia}`;
    await run(ins, [String(c.id), c.chat, c.nombre, fecha, hora, fin(hora), 30, 'Corte', estado, 'test', nowSql(), nowSql(), nowSql(), 0, 0, 0]);
  }
  await run('COMMIT');
  const meses = await all(`select substr(fecha,1,7) as mes, count(*) as n from ${CITAS} where substr(fecha,1,4)=? group by mes order by mes`, [year]);
  console.log('Meses con citas:', JSON.stringify(meses));
  db.close();
})().catch(async (e) => { console.error('ERROR:', e.message); try { await run('ROLLBACK'); } catch {} process.exit(1); });
