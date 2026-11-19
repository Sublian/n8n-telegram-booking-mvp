const fs = require('fs');
const crypto = require('crypto');
const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');

const DB = '/home/node/.n8n/database.sqlite';
const CONFIG = '/home/node/.n8n/config';
const token = process.env.TELEGRAM_TOKEN;
if (!token) {
  console.error('Falta TELEGRAM_TOKEN.');
  process.exit(1);
}

function decryptLegacy(data, key) {
  const input = Buffer.from(data, 'base64');
  const salt = input.subarray(8, 16);
  const password = Buffer.concat([Buffer.from(key, 'latin1'), salt]);
  const h1 = crypto.createHash('md5').update(password).digest();
  const h2 = crypto.createHash('md5').update(Buffer.concat([h1, password])).digest();
  const iv = crypto.createHash('md5').update(Buffer.concat([h2, password])).digest();
  const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.concat([h1, h2]), iv);
  return Buffer.concat([decipher.update(input.subarray(16)), decipher.final()]).toString('utf-8');
}

function encryptLegacy(plain, key) {
  const salt = crypto.randomBytes(8);
  const password = Buffer.concat([Buffer.from(key, 'latin1'), salt]);
  const h1 = crypto.createHash('md5').update(password).digest();
  const h2 = crypto.createHash('md5').update(Buffer.concat([h1, password])).digest();
  const iv = crypto.createHash('md5').update(Buffer.concat([h2, password])).digest();
  const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.concat([h1, h2]), iv);
  const encrypted = Buffer.concat([
    Buffer.from('Salted__', 'latin1'),
    salt,
    cipher.update(plain, 'utf8'),
    cipher.final(),
  ]);
  return encrypted.toString('base64');
}

const cfg = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
const db = new sqlite3.Database(DB);
const get = (sql, p = []) => new Promise((resolve, reject) => db.get(sql, p, (e, r) => e ? reject(e) : resolve(r)));
const run = (sql, p = []) => new Promise((resolve, reject) => db.run(sql, p, (e) => e ? reject(e) : resolve()));

(async () => {
  const cred = await get("SELECT id,name,data FROM credentials_entity WHERE type='telegramApi' LIMIT 1");
  if (!cred) throw new Error('No existe credencial telegramApi');
  const current = JSON.parse(decryptLegacy(cred.data, cfg.encryptionKey));
  current.accessToken = token;
  const encrypted = encryptLegacy(JSON.stringify(current), cfg.encryptionKey);
  await run("UPDATE credentials_entity SET data=?, updatedAt=datetime('now') WHERE id=?", [encrypted, cred.id]);
  console.log(`Credencial Telegram actualizada: ${cred.id} (${cred.name})`);
  db.close();
})().catch((e) => {
  console.error('ERROR:', e.message);
  db.close();
  process.exit(1);
});
