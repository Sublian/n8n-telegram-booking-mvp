const fs = require('fs');
const path = require('path');
const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');

const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
const dest = `/backups/n8n_${stamp}`;
fs.mkdirSync(dest, { recursive: true });

const db = new sqlite3.Database('/home/node/.n8n/database.sqlite');
db.run(`VACUUM INTO '${dest}/database.sqlite'`, (err) => {
  if (err) {
    console.error('ERROR:', err.message);
    process.exit(1);
  }
  db.close(() => {
    fs.copyFileSync('/home/node/.n8n/config', path.join(dest, 'config'));
    const dirs = fs.readdirSync('/backups')
      .filter((name) => name.startsWith('n8n_'))
      .sort()
      .reverse();
    for (const old of dirs.slice(7)) {
      fs.rmSync(path.join('/backups', old), { recursive: true, force: true });
    }
    console.log('Backup listo:', dest);
  });
});
