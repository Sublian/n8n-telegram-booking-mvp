const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');

const db = new sqlite3.Database('/home/node/.n8n/database.sqlite');
const run = (sql, params = []) => new Promise((resolve, reject) => db.run(sql, params, function (e) { e ? reject(e) : resolve(this); }));
const all = (sql, params = []) => new Promise((resolve, reject) => db.all(sql, params, (e, r) => e ? reject(e) : resolve(r)));

const CLIENTES_ID = 'data_table_user_6cstAztCCZ2dwlr5';
const CITAS_ID = 'data_table_user_zesWyJdC5ADqb28X';
const ENVIOS_ID = 'data_table_user_3n86UxSky56uR8Ai';
const CONV_ID = 'data_table_user_6nwqUQjjmN40HClR';
const RESENAS_ID = 'data_table_user_N8Lqm52p42Ve9SO1';

const nombres = [
  'Ana Torres', 'Lucía Ramos', 'María López', 'Camila Rojas', 'Valeria Díaz',
  'Fernanda Ruiz', 'Sofía Mendoza', 'Andrea Campos', 'Paola Castro', 'Daniela Flores',
];
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });

function addDays(date, days) {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function hm(minutes) {
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
}

(async () => {
  await run(`DELETE FROM ${RESENAS_ID} WHERE chat_id LIKE 'test-delsya-%'`);
  await run(`DELETE FROM ${CONV_ID} WHERE chat_id LIKE 'test-delsya-%'`);
  await run(`DELETE FROM ${ENVIOS_ID} WHERE chat_id LIKE 'test-delsya-%'`);
  await run(`DELETE FROM ${CITAS_ID} WHERE chat_id LIKE 'test-delsya-%'`);
  await run(`DELETE FROM ${CLIENTES_ID} WHERE chat_id LIKE 'test-delsya-%'`);

  const clientes = [];
  for (let i = 0; i < nombres.length; i++) {
    const res = await run(
      `INSERT INTO ${CLIENTES_ID} (nombre,chat_id,telefono,activo,frecuencia_dias,proximo_recordatorio,ultimo_recordatorio,ultimo_servicio,acepta_recordatorios,es_prueba)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [nombres[i], `test-delsya-${i + 1}`, '', 1, 21, null, null, null, 1, 1]
    );
    clientes.push({ id: res.lastID, nombre: nombres[i], chat_id: `test-delsya-${i + 1}` });
  }

  const used = new Set();
  const citas = [];
  const start = '2026-10-01';
  for (let i = 0; i < 60; i++) {
    const fecha = addDays(start, Math.floor(i * 1.5));
    const cliente = clientes[i % clientes.length];
    let slot = 10 * 60 + ((i % 10) * 30);
    let hora = hm(slot);
    while (used.has(`${fecha}|${hora}`) && slot + 30 <= 21 * 60 + 30) {
      slot += 30;
      hora = hm(slot);
    }
    if (used.has(`${fecha}|${hora}`)) continue;
    used.add(`${fecha}|${hora}`);
    const fin = hm(slot + 30);
    let estado = 'confirmada';
    if (fecha === today) {
      estado = 'cancelada';
    } else if (fecha < today) {
      estado = i % 7 === 0 ? 'no_asistio' : (i % 11 === 0 ? 'cancelada' : 'realizada');
    }
    const res = await run(
      `INSERT INTO ${CITAS_ID} (cliente_id,chat_id,nombre,fecha,hora_inicio,hora_fin,duracion_min,servicio,estado,origen,created_at,recordatorio_24h,recordatorio_2h,aviso_asistencia)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [String(cliente.id), cliente.chat_id, cliente.nombre, fecha, hora, fin, 30, 'Cejas', estado, 'test', `${fecha}T10:00:00-05:00`, 0, 0, 0]
    );
    citas.push({ id: res.lastID, cliente, fecha, estado });
  }

  const realizadas = citas.filter((c) => c.estado === 'realizada');
  for (let i = 0; i < Math.min(10, realizadas.length); i++) {
    const c = realizadas[i];
    await run(
      `INSERT INTO ${RESENAS_ID} (cita_id,cliente_id,chat_id,nombre,calificacion,created_at) VALUES (?,?,?,?,?,?)`,
      [String(c.id), String(c.cliente.id), c.cliente.chat_id, c.cliente.nombre, i % 2 === 0 ? 5 : 4, `${c.fecha}T18:00:00-05:00`]
    );
  }

  for (const cliente of clientes) {
    const suyas = citas.filter((c) => c.cliente.id === cliente.id && c.estado === 'realizada').sort((a, b) => b.fecha.localeCompare(a.fecha));
    const ultima = suyas[0]?.fecha || null;
    await run(`UPDATE ${CLIENTES_ID} SET ultimo_servicio=?, proximo_recordatorio=? WHERE id=?`, [ultima, ultima ? addDays(ultima, 21) : null, cliente.id]);
  }

  const row = await all(`SELECT COUNT(*) n FROM ${CITAS_ID} WHERE chat_id LIKE 'test-delsya-%'`);
  console.log(`Delsya demo: ${clientes.length} clientes, ${citas.length} citas, ${Math.min(10, realizadas.length)} reseñas. Total citas demo: ${row[0].n}`);
  db.close();
})().catch((e) => { console.error('ERROR:', e.message); db.close(); process.exit(1); });
