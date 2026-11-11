const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');
const db = new sqlite3.Database('/home/node/.n8n/database.sqlite');
db.configure('busyTimeout', 15000);
const C = 'data_table_user_6cstAztCCZ2dwlr5';
const CI = 'data_table_user_zesWyJdC5ADqb28X';
const R = 'data_table_user_N8Lqm52p42Ve9SO1';

const all = (sql, p = []) => new Promise((res, rej) => db.all(sql, p, (e, r) => e ? rej(e) : res(r)));
const get = (sql, p = []) => new Promise((res, rej) => db.get(sql, p, (e, r) => e ? rej(e) : res(r)));
const run = (sql, p = []) => new Promise((res, rej) => db.run(sql, p, function (e) { e ? rej(e) : res(this); }));
const now = () => new Date().toISOString().replace('T', ' ').replace('Z', '');
const fin = (hora) => {
  const [h, m] = hora.split(':').map(Number);
  const t = h * 60 + m + 30;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};
const plus = (iso, days) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) + days * 86400000).toISOString().slice(0, 10);
};

const clientesDemo = [
  ['test-alejandro', 'Alejandro Vargas'],
  ['test-daniela', 'Daniela Paredes'],
  ['test-jorge', 'Jorge Medina'],
  ['test-camila', 'Camila Rojas'],
  ['test-renzo', 'Renzo Castillo'],
  ['test-valeria', 'Valeria Núñez'],
  ['test-miguel', 'Miguel Ángel Torres'],
  ['test-sofia', 'Sofía Herrera'],
  ['test-bruno', 'Bruno Salinas'],
  ['test-andrea', 'Andrea Campos'],
];

const horas = ['14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'];

const oct = [2, 3, 5, 6, 7, 9, 10, 12, 13, 14, 16, 17, 19, 20, 21, 23, 24, 26];
const octEstados = [...Array(12).fill('realizada'), ...Array(3).fill('no_asistio'), ...Array(3).fill('cancelada')];
const novPasado = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const novPasadoEstados = ['realizada', 'realizada', 'no_asistio', 'realizada', 'realizada', 'cancelada', 'realizada', 'no_asistio', 'realizada'];
const novFuturo = [11, 13, 15, 17, 19, 21, 23, 25, 27, 29];
const dic = [1, 2, 4, 5, 6, 8, 9, 10, 11, 13, 14, 15, 17, 18, 19, 21, 22, 23, 25, 27, 29];

const citas = [];
oct.forEach((d, i) => citas.push({ fecha: `2026-10-${String(d).padStart(2, '0')}`, hora: horas[i % horas.length], estado: octEstados[i] }));
novPasado.forEach((d, i) => citas.push({ fecha: `2026-11-${String(d).padStart(2, '0')}`, hora: horas[(i + 2) % horas.length], estado: novPasadoEstados[i] }));
citas.push({ fecha: '2026-11-10', hora: '14:00', estado: 'realizada' });
citas.push({ fecha: '2026-11-10', hora: '18:00', estado: 'confirmada' });
novFuturo.forEach((d, i) => citas.push({ fecha: `2026-11-${String(d).padStart(2, '0')}`, hora: horas[i % horas.length], estado: 'confirmada' }));
dic.forEach((d, i) => citas.push({ fecha: `2026-12-${String(d).padStart(2, '0')}`, hora: horas[(i + 1) % horas.length], estado: 'confirmada' }));

(async () => {
  await run('BEGIN TRANSACTION');

  // limpiar demo previo sin tocar a los reales (id 1 y 10)
  const demoViejos = await all(`select id from ${C} where chat_id like 'test-%' or es_prueba=1`);
  if (demoViejos.length) {
    const ids = demoViejos.map(x => String(x.id));
    const q = ids.map(() => '?').join(',');
    await run(`delete from ${R} where cliente_id in (${q})`, ids);
    await run(`delete from ${CI} where cliente_id in (${q}) or origen='test'`, ids);
    await run(`delete from ${C} where id in (${q})`, ids);
  }

  const ids = {};
  for (const [chat, nombre] of clientesDemo) {
    const r = await run(`insert into ${C}
      (nombre, chat_id, telefono, activo, acepta_recordatorios, es_prueba, frecuencia_dias, ultimo_servicio, proximo_recordatorio, createdAt, updatedAt)
      values (?,?,?,?,?,?,?,?,?,?,?)`,
      [nombre, chat, '000000000', 1, 1, 1, 21, null, null, now(), now()]);
    ids[chat] = r.lastID;
  }

  const clientesIds = Object.values(ids);
  let creadas = 0;
  const resenas = [];
  const ultimoPorCliente = {};
  const calificaciones = [5, 4, 5, 3, 4, 5, 4];

  for (let i = 0; i < citas.length; i++) {
    const c = citas[i];
    const idx = i % clientesIds.length;
    const clienteId = String(clientesIds[idx]);
    const chat = clientesDemo[idx][0];
    const nombre = clientesDemo[idx][1];
    const r = await run(`insert into ${CI}
      (cliente_id, chat_id, nombre, fecha, hora_inicio, hora_fin, duracion_min, servicio, estado, origen, created_at, createdAt, updatedAt, recordatorio_24h, recordatorio_2h, aviso_asistencia)
      values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [clienteId, chat, nombre, c.fecha, c.hora, fin(c.hora), 30, 'Corte', c.estado, 'test', now(), now(), now(), 0, 0, 0]);
    creadas++;
    if (c.estado === 'realizada') {
      ultimoPorCliente[clienteId] = c.fecha;
      if (i % 2 === 0) {
        resenas.push({ cita_id: String(r.lastID), cliente_id: clienteId, chat_id: chat, nombre, calificacion: calificaciones[resenas.length % calificaciones.length], created_at: `${c.fecha} 18:00:00` });
      }
    }
  }

  for (const r of resenas) {
    await run(`insert into ${R} (cita_id, cliente_id, chat_id, nombre, calificacion, created_at) values (?,?,?,?,?,?)`,
      [r.cita_id, r.cliente_id, r.chat_id, r.nombre, r.calificacion, r.created_at]);
  }

  for (const id of clientesIds) {
    const ultimo = ultimoPorCliente[String(id)];
    if (ultimo) await run(`update ${C} set ultimo_servicio=?, proximo_recordatorio=? where id=?`, [ultimo, plus(ultimo, 21), id]);
  }

  await run('COMMIT');

  const porMes = await all(`select substr(fecha,1,7) mes, count(*) n from ${CI} where origen='test' group by mes order by mes`);
  const porEstado = await all(`select estado, count(*) n from ${CI} where origen='test' group by estado order by estado`);
  console.log('Citas demo creadas:', creadas);
  console.log('Por mes:', JSON.stringify(porMes));
  console.log('Por estado:', JSON.stringify(porEstado));
  console.log('Clientes demo:', Object.keys(ids).length, '| Reseñas:', resenas.length);
  db.close();
})().catch(async (e) => { console.error('ERROR:', e.message); try { await run('ROLLBACK'); } catch {} process.exit(1); });
