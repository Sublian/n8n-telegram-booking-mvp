const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');

const db = new sqlite3.Database('/home/node/.n8n/database.sqlite');
const run = (sql, params = []) => new Promise((resolve, reject) => db.run(sql, params, function (e) { e ? reject(e) : resolve(this); }));

const args = process.argv.slice(2);
const cleanup = args.includes('--cleanup');
const dateArg = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a));
const tomorrow = new Date(Date.now() + 86400000).toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
const fecha = dateArg || tomorrow;

function hm(minutes) {
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
}

(async () => {
  if (cleanup) {
    const res = await run("DELETE FROM data_table_user_zesWyJdC5ADqb28X WHERE chat_id='test-full-day' AND nombre='Test Full Day'", []);
    console.log(`Limpiados ${res.changes} registros de prueba.`);
    db.close();
    return;
  }

  const [ah, am] = String(process.env.HORA_APERTURA || '14:00').split(':').map(Number);
  const [ch, cm] = String(process.env.HORA_CIERRE || '22:00').split(':').map(Number);
  const dur = Number(process.env.DURACION_SERVICIO || 30);
  const start = ah * 60 + am;
  const end = ch * 60 + cm;
  let inserted = 0;

  for (let m = start; m + dur <= end; m += dur) {
    const hora = hm(m);
    const fin = hm(m + dur);
    const res = await run(
      "INSERT OR IGNORE INTO data_table_user_zesWyJdC5ADqb28X (cliente_id,chat_id,nombre,fecha,hora_inicio,hora_fin,duracion_min,servicio,estado,origen,created_at) VALUES ('test-full-day','test-full-day','Test Full Day',?,?,?,?, 'Test','confirmada','test',datetime('now'))",
      [fecha, hora, fin, dur]
    );
    inserted += res.changes;
  }

  console.log(`Día ${fecha}: ${inserted} franja(s) nuevas. Total esperado: ${Math.floor((end - start) / dur)}.`);
  console.log('Abre el teclado de fechas: ese día debe aparecer como 🔴 Completo.');
  console.log('Limpieza: docker exec n8n node /tmp/seed-full-day.js --cleanup');
  db.close();
})().catch((e) => { console.error('ERROR:', e.message); db.close(); process.exit(1); });
