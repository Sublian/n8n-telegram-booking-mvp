const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const errors = [];
const warnings = [];

function trackedFiles() {
  const raw = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' });
  return raw.split('\0').filter(Boolean);
}

function isText(file) {
  const buf = fs.readFileSync(path.join(root, file));
  return !buf.includes(0);
}

const files = trackedFiles();
const textFiles = files.filter((f) => {
  try { return isText(f); } catch { return false; }
});

for (const file of textFiles) {
  const base = path.basename(file);
  const content = fs.readFileSync(path.join(root, file), 'utf8');

  if (base === '.env') errors.push(`Archivo .env rastreado: ${file}`);
  if (/(^|\/)(backups|logs)\//.test(file)) errors.push(`Directorio local rastreado: ${file}`);
  if (/\.(sqlite|sqlite-shm|sqlite-wal|db)$/.test(file)) errors.push(`Base de datos rastreada: ${file}`);

  const secrets = [
    [/[0-9]{10}:[A-Za-z0-9_-]{35}/, 'posible token de Telegram'],
    [/BEGIN (RSA|OPENSSH|EC|DSA|PRIVATE) KEY/, 'clave privada'],
    [/AKIA[0-9A-Z]{16}/, 'posible AWS access key'],
    [/ghp_[A-Za-z0-9]{36}/, 'posible GitHub token'],
    [/github_pat_[A-Za-z0-9_]{20,}/, 'posible GitHub PAT'],
    [/xox[baprs]-[A-Za-z0-9-]{10,}/, 'posible token de Slack'],
    [/DUENO_CHAT_ID=(?!0{6,})\d{6,}/, 'posible chat id real hardcodeado'],
  ];
  for (const [pattern, label] of secrets) {
    if (pattern.test(content)) errors.push(`${label} en ${file}`);
  }
}

const workflowDir = path.join(root, 'workflows');
for (const file of fs.readdirSync(workflowDir).filter((f) => f.endsWith('.json'))) {
  try {
    const wf = JSON.parse(fs.readFileSync(path.join(workflowDir, file), 'utf8'));
    if (!wf.name) errors.push(`${file}: falta "name"`);
    if (!Array.isArray(wf.nodes)) errors.push(`${file}: falta "nodes"`);
    if (!wf.connections || typeof wf.connections !== 'object') errors.push(`${file}: falta "connections"`);
  } catch (e) {
    errors.push(`${file}: JSON inválido (${e.message})`);
  }
}

if (!fs.existsSync(path.join(root, '.env.example'))) errors.push('Falta .env.example');
if (!fs.existsSync(path.join(root, 'instances/delsya/.env.example'))) errors.push('Falta instances/delsya/.env.example');

const gitignore = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
for (const rule of ['.env', 'backups/', 'logs/']) {
  if (!gitignore.split(/\r?\n/).includes(rule)) warnings.push(`.gitignore no incluye ${rule}`);
}

if (warnings.length) {
  for (const w of warnings) console.warn(`WARN  ${w}`);
}
if (errors.length) {
  for (const e of errors) console.error(`FAIL  ${e}`);
  process.exit(1);
}
console.log(`OK: ${files.length} archivos, ${fs.readdirSync(workflowDir).filter((f) => f.endsWith('.json')).length} workflows válidos.`);
