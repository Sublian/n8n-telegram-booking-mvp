const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');

const DB = '/home/node/.n8n/database.sqlite';
const db = new sqlite3.Database(DB);
const all = (sql, params = []) => new Promise((resolve, reject) => db.all(sql, params, (e, r) => e ? reject(e) : resolve(r)));
const get = (sql, params = []) => new Promise((resolve, reject) => db.get(sql, params, (e, r) => e ? reject(e) : resolve(r)));
const run = (sql, params = []) => new Promise((resolve, reject) => db.run(sql, params, (e) => e ? reject(e) : resolve()));

let failures = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log(`PASS  ${name}`);
  } catch (e) {
    failures += 1;
    console.error(`FAIL  ${name}: ${e.message}`);
  }
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function workflow(name) {
  const row = await get('SELECT nodes,connections,active FROM workflow_entity WHERE name=?', [name]);
  if (!row) throw new Error(`No existe el workflow ${name}`);
  return { nodes: JSON.parse(row.nodes), connections: JSON.parse(row.connections), active: row.active };
}
function node(wf, name) {
  const n = wf.nodes.find((x) => x.name === name);
  if (!n) throw new Error(`No existe el nodo ${name}`);
  return n;
}
function evaluate(code, argNames, args) {
  return new Function(...argNames, code)(...args);
}

(async () => {
  const EXPECTED_REQUIRED = ['Bot Telegram', 'Agenda', 'Recordatorios de cita', 'Aviso de asistencia', 'Cierre del dia', 'Resumen diario', 'Backup n8n'];
  const EXPECTED_OPTIONAL = ['Segunda', 'Reactivacion', 'Seguimiento'];

  await test('workflows requeridos activos', async () => {
    const rows = await all('SELECT name,active FROM workflow_entity');
    const active = new Map(rows.map((r) => [r.name, Number(r.active) === 1]));
    const missing = EXPECTED_REQUIRED.filter((n) => !active.get(n));
    assert(missing.length === 0, `inactivos: ${missing.join(', ')}`);
    const optionalOff = EXPECTED_OPTIONAL.filter((n) => !active.get(n));
    if (optionalOff.length) console.log(`WARN  workflows opcionales inactivos: ${optionalOff.join(', ')}`);
  });

  await test('índices de idempotencia y doble reserva', async () => {
    const citas = await all("PRAGMA index_list('data_table_user_zesWyJdC5ADqb28X')");
    const envios = await all("PRAGMA index_list('data_table_user_3n86UxSky56uR8Ai')");
    assert(citas.some((i) => i.name === 'ux_citas_franja_confirmada' && i.unique === 1), 'falta ux_citas_franja_confirmada');
    assert(envios.some((i) => i.name === 'ux_envios_cliente_tipo_dia' && i.unique === 1), 'falta ux_envios_cliente_tipo_dia');
  });

  await test('doble reserva bloqueada', async () => {
    const insert = "INSERT INTO data_table_user_zesWyJdC5ADqb28X (cliente_id,chat_id,nombre,fecha,hora_inicio,hora_fin,duracion_min,servicio,estado,origen,created_at) VALUES ('__smoke__','__smoke__','Smoke','2099-12-31','23:00','23:30',30,'Smoke','confirmada','smoke',datetime('now'))";
    await run('BEGIN IMMEDIATE');
    let duplicateError = null;
    try {
      await run(insert);
      try { await run(insert); } catch (e) { duplicateError = e; }
    } finally {
      await run('ROLLBACK').catch(() => {});
    }
    assert(duplicateError && /UNIQUE constraint failed/.test(duplicateError.message), 'el duplicado no fue bloqueado');
  });

  await test('idempotencia de envios bloqueada', async () => {
    const insert = "INSERT INTO data_table_user_3n86UxSky56uR8Ai (cliente_id,chat_id,tipo,canal,estado,mensaje_id,enviado_at,nombre) VALUES ('__smoke__','__smoke__','cita_24h','telegram','ok','1','2026-11-12 12:00:00','Smoke')";
    await run('BEGIN IMMEDIATE');
    let duplicateError = null;
    try {
      await run(insert);
      try { await run(insert); } catch (e) { duplicateError = e; }
    } finally {
      await run('ROLLBACK').catch(() => {});
    }
    assert(duplicateError && /UNIQUE constraint failed/.test(duplicateError.message), 'el envío duplicado no fue bloqueado');
  });

  const bot = await workflow('Bot Telegram');
  const preparar = node(bot, 'Preparar respuesta').parameters.jsCode;
  const menu = {
    plus: ({ days }) => ({
      toFormat: () => {
        const d = new Date('2026-11-12T00:00:00Z');
        d.setUTCDate(d.getUTCDate() + Number(days));
        return d.toISOString().slice(0, 10);
      },
    }),
  };
  const env = { NOMBRE_NEGOCIO: 'Smoke' };
  const prep = (data) => {
    const callback = {
      id: 'smoke-cb',
      data,
      message: { message_id: 1, text: 'Mensaje original', date: Math.floor(Date.now() / 1000), chat: { id: 12345 } },
      from: { first_name: 'Smoke', last_name: 'Test' },
    };
    const $ = () => ({ first: () => ({ json: { callback_query: callback } }) });
    return evaluate(preparar, ['$', '$now', '$env'], [$, menu, env])[0].json;
  };

  await test('respuesta Luego/No por ahora -> 7 días', async () => {
    for (const data of ['luego:10', 'no:10']) {
      const out = prep(data);
      assert(out.nuevo_proximo === '2026-11-19', `${data} dio ${out.nuevo_proximo}`);
      assert(out.estado === 'informativo', `${data} estado=${out.estado}`);
    }
  });

  await test('respuesta Baja -> opt-out', async () => {
    const out = prep('baja:10');
    assert(out.accion === 'baja', `accion=${out.accion}`);
    assert(out.estado === 'baja', `estado=${out.estado}`);
    assert(out.cliente_id === '10', `cliente_id=${out.cliente_id}`);
    assert(out.nuevo_proximo === '', `nuevo_proximo=${out.nuevo_proximo}`);
  });

  await test('respuesta Cliente OK -> confirmado', async () => {
    const out = prep('cliente_ok:55');
    assert(out.accion === 'cliente_ok', `accion=${out.accion}`);
    assert(out.estado === 'confirmado', `estado=${out.estado}`);
    assert(out.cita_id === '55', `cita_id=${out.cita_id}`);
    assert(out.nuevo_proximo === '', `nuevo_proximo=${out.nuevo_proximo}`);
  });

  const recordatorios = await workflow('Recordatorios de cita');
  const calcular = node(recordatorios, 'Calcular recordatorios').parameters.jsCode;
  function citaAt(minutes, flags = {}) {
    const d = new Date(Date.now() + minutes * 60000);
    const parts = d.toLocaleString('en-CA', { timeZone: 'America/Lima', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).split(', ');
    return {
      id: 999, cliente_id: '1', nombre: 'Smoke Test', chat_id: '12345',
      fecha: parts[0], hora_inicio: parts[1].slice(0, 5),
      estado: 'confirmada', origen: 'telegram',
      recordatorio_24h: !!flags.h24, recordatorio_2h: !!flags.h2,
    };
  }
  const recordar = (cita, flags = {}) => {
    const $ = () => ({ all: () => [{ json: { ...cita, ...flags } }] });
    const e = { NOMBRE_NEGOCIO: 'Smoke' };
    return evaluate(calcular, ['$', '$env'], [$, e]);
  };

  await test('recordatorio 24 h', async () => {
    const out = recordar(citaAt(180));
    assert(out.length === 1 && out[0].json.tipo === 'cita_24h', `salida=${JSON.stringify(out)}`);
    assert(out[0].json.texto.includes('Sí asistiré'), 'falta texto de confirmación');
  });

  await test('recordatorio 2 h', async () => {
    const out = recordar(citaAt(60), { recordatorio_24h: true });
    assert(out.length === 1 && out[0].json.tipo === 'cita_2h', `salida=${JSON.stringify(out)}`);
  });

  await test('recordatorio no duplicado', async () => {
    const out = recordar(citaAt(60), { recordatorio_24h: true, recordatorio_2h: true });
    assert(out.length === 0, `salida=${JSON.stringify(out)}`);
  });

  const segunda = await workflow('Segunda');
  const filtrar = node(segunda, 'Filtrar vencidos').parameters.jsCode;
  const filter = (items) => evaluate(filtrar, ['items'], [items.map((json) => ({ json }))]);
  const base = { id: 1, activo: 1, acepta_recordatorios: 1, es_prueba: false, chat_id: '12345', frecuencia_dias: 21, proximo_recordatorio: '2026-11-01', ultimo_recordatorio: '2026-10-01' };

  await test('Segunda respeta opt-out y demo', async () => {
    assert(filter([base]).length === 1, 'no envió al cliente válido');
    assert(filter([{ ...base, acepta_recordatorios: 0 }]).length === 0, 'envió a opt-out');
    assert(filter([{ ...base, es_prueba: true }]).length === 0, 'envió a demo');
    assert(filter([{ ...base, proximo_recordatorio: '2099-01-01' }]).length === 0, 'envió antes de tiempo');
  });

  const reactivacion = await workflow('Reactivacion');
  const reactivar = node(reactivacion, 'Calcular reactivacion').parameters.jsCode;
  const clienteBase = { id: 1, activo: 1, acepta_recordatorios: 1, es_prueba: 0, chat_id: '12345', nombre: 'Smoke Test', ultimo_servicio: '2026-09-03' };
  const reactivarRun = (clientes, citas = [], envios = []) => {
    const data = { 'Get clientes': clientes, 'Get citas': citas, 'Get envios': envios };
    const $ = (name) => ({ all: () => (data[name] || []).map((json) => ({ json })) });
    const now = { toFormat: () => '2026-11-12' };
    return evaluate(reactivar, ['$', '$now'], [$, now]);
  };

  await test('Reactivacion respeta opt-out, demo y cita futura', async () => {
    assert(reactivarRun([clienteBase]).length === 1, 'no envió al cliente válido');
    assert(reactivarRun([{ ...clienteBase, acepta_recordatorios: 0 }]).length === 0, 'envió a opt-out');
    assert(reactivarRun([{ ...clienteBase, es_prueba: 1 }]).length === 0, 'envió a demo');
    const futura = [{ cliente_id: '1', estado: 'confirmada', fecha: '2026-12-01' }];
    assert(reactivarRun([clienteBase], futura).length === 0, 'envió con cita futura');
    const noventa = [{ ...clienteBase, ultimo_servicio: '2026-08-01' }];
    const out = reactivarRun(noventa);
    assert(out.length === 1 && out[0].json.etapa === 'reactivacion_90', `etapa=${out[0] && out[0].json.etapa}`);
  });

  const agenda = await workflow('Agenda');
  const crear = node(agenda, 'Crear cita');
  await test('Agenda maneja colisión de reserva', async () => {
    assert(crear.onError === 'continueErrorOutput', 'Crear cita no tiene salida de error');
    const conns = agenda.connections['Crear cita'];
    assert(conns && conns.main && conns.main[1] && conns.main[1][0] && conns.main[1][0].node === 'Responder ocupado', 'la salida de error no apunta a Responder ocupado');
  });

  const armarFechas = node(agenda, 'Armar fechas').parameters.jsCode;
  await test('Agenda marca días completos', async () => {
    const base = new Date('2026-11-12T00:00:00Z');
    const plusDays = (n) => {
      const d = new Date(base);
      d.setUTCDate(d.getUTCDate() + n);
      return d.toISOString().slice(0, 10);
    };
    const now = {
      toFormat: () => '2026-11-12',
      plus: ({ days }) => ({ toFormat: (fmt) => {
        const iso = plusDays(days);
        return fmt === 'yyyy-MM-dd' ? iso : iso.slice(8, 10) + '/' + iso.slice(5, 7);
      } }),
    };
    const [ah, am] = String(process.env.HORA_APERTURA || '14:00').split(':').map(Number);
    const [ch, cm] = String(process.env.HORA_CIERRE || '22:00').split(':').map(Number);
    const dur = Number(process.env.DURACION_SERVICIO || 30);
    const slots = [];
    for (let m = ah * 60 + am; m + dur <= ch * 60 + cm; m += dur) {
      slots.push(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
    }
    const citas = slots.map((hora_inicio, id) => ({ id, fecha: plusDays(1), hora_inicio, estado: 'confirmada' }));
    const $ = (name) => {
      if (name === 'Destino fechas') return { first: () => ({ json: { chat_id: '1', cliente_id: '1' } }) };
      if (name === 'Get citas proximas') return { all: () => citas.map((json) => ({ json })) };
      throw new Error(`nodo no mockeado: ${name}`);
    };
    const out = evaluate(armarFechas, ['$', '$env', '$now'], [$, { HORA_APERTURA: process.env.HORA_APERTURA, HORA_CIERRE: process.env.HORA_CIERRE, DURACION_SERVICIO: process.env.DURACION_SERVICIO }, now])[0].json;
    assert(out.days.length === 7, `días=${out.days.length}`);
    assert(out.days[0].full && out.days[0].label.includes('Completo'), 'el día lleno no se marcó');
    assert(!out.days[1].full, 'un día sin citas quedó marcado como lleno');
  });

  await test('Agenda teclado de horarios coincide con config', async () => {
    const horarios = node(agenda, 'Enviar horarios');
    const rows = horarios.parameters.inlineKeyboard.rows || [];
    const count = rows.reduce((n, r) => n + (r.row.buttons || []).length, 0);
    const [ah, am] = String(process.env.HORA_APERTURA || '14:00').split(':').map(Number);
    const [ch, cm] = String(process.env.HORA_CIERRE || '22:00').split(':').map(Number);
    const dur = Number(process.env.DURACION_SERVICIO || 30);
    const expected = Math.floor((((ch * 60 + cm) - (ah * 60 + am)) / dur));
    assert(count === expected, `botones=${count}, esperado=${expected}`);
    const first = rows[0] && rows[0].row.buttons[0] && rows[0].row.buttons[0].text;
    const firstLabel = String(ah).padStart(2, '0') + ':' + String(am).padStart(2, '0');
    assert(String(first).includes(firstLabel), `primer botón=${first}`);
  });

  db.close();
  if (failures) {
    console.error(`\n${failures} smoke test(s) fallaron.`);
    process.exit(1);
  }
  console.log('\nTodos los smoke tests pasaron.');
})().catch((e) => {
  console.error('ERROR:', e.message);
  db.close();
  process.exit(1);
});
