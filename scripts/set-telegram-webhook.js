const fs = require('fs');
const crypto = require('crypto');
const https = require('https');
const sqlite3 = require('/usr/local/lib/node_modules/n8n/node_modules/sqlite3');

const DB = '/home/node/.n8n/database.sqlite';
const CONFIG = '/home/node/.n8n/config';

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

function call(token, method, payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const req = https.request(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
    }, (res) => {
      let out = '';
      res.on('data', c => out += c);
      res.on('end', () => { try { resolve(JSON.parse(out)); } catch (e) { reject(e); } });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

(async () => {
  const base = (process.env.N8N_WEBHOOK_URL || 'http://localhost:5678').replace(/\/+$/, '');
  const db = new sqlite3.Database(DB, sqlite3.OPEN_READONLY);
  const get = (sql, p = []) => new Promise((res, rej) => db.get(sql, p, (e, r) => e ? rej(e) : res(r)));

  const wf = await get("select id,nodes from workflow_entity where name='Bot Telegram'");
  if (!wf) throw new Error("No existe el workflow 'Bot Telegram'");
  const trigger = JSON.parse(wf.nodes).find(n => n.type === 'n8n-nodes-base.telegramTrigger');
  if (!trigger || !trigger.webhookId) throw new Error('No se encontró el Telegram Trigger o su webhookId');

  const url = `${base}/webhook/${trigger.webhookId}/webhook`;
  const secret = `${wf.id}_${trigger.id}`.replace(/[^a-zA-Z0-9_-]+/g, '');

  const cfg = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
  const cred = await get("select data from credentials_entity where type='telegramApi'");
  const token = JSON.parse(decryptLegacy(cred.data, cfg.encryptionKey)).accessToken;

  const set = await call(token, 'setWebhook', {
    url,
    secret_token: secret,
    allowed_updates: ['message', 'callback_query'],
    drop_pending_updates: false,
  });
  if (!set.ok) throw new Error('setWebhook falló: ' + set.description);

  await new Promise(r => setTimeout(r, 3000));
  const info = await call(token, 'getWebhookInfo', {});
  const r = info.result || {};
  console.log(JSON.stringify({
    url: r.url,
    pending_update_count: r.pending_update_count,
    last_error_message: r.last_error_message,
    allowed_updates: r.allowed_updates,
  }, null, 2));
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
