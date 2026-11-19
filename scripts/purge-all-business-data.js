const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');
const db = new sqlite3.Database('/home/node/.n8n/database.sqlite');
const run = (sql) => new Promise((resolve, reject) => db.run(sql, function (e) { e ? reject(e) : resolve(this); }));

(async () => {
  const tables = [
    'data_table_user_6cstAztCCZ2dwlr5',
    'data_table_user_zesWyJdC5ADqb28X',
    'data_table_user_3n86UxSky56uR8Ai',
    'data_table_user_6nwqUQjjmN40HClR',
    'data_table_user_N8Lqm52p42Ve9SO1',
  ];
  for (const table of tables) {
    const res = await run(`DELETE FROM ${table}`);
    console.log(`${table}: ${res.changes} filas eliminadas`);
  }
  db.close();
})().catch((e) => { console.error('ERROR:', e.message); db.close(); process.exit(1); });
