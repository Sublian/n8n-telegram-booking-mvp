const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');
const fs = require('fs');
const target = '/home/node/.n8n/backup.sqlite';
try { fs.unlinkSync(target); } catch {}
const db = new sqlite3.Database('/home/node/.n8n/database.sqlite');
db.run("VACUUM INTO '/home/node/.n8n/backup.sqlite'", (e) => {
  if (e) { console.error('ERROR:', e.message); process.exit(1); }
  console.log('Backup listo:', target);
  db.close();
});
