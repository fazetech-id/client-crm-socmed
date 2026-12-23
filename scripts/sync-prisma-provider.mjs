import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const envPath = path.join(rootDir, '.env');
const schemaPath = path.join(rootDir, 'prisma', 'schema.prisma');

function readEnvFile(filePath) {
  const vars = {};
  if (!fs.existsSync(filePath)) return vars;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    vars[key] = val;
  }
  return vars;
}

const fileEnv = readEnvFile(envPath);
const dbProviderEnv = (process.env.DB_PROVIDER || fileEnv.DB_PROVIDER || '').trim().toLowerCase();
const databaseUrl = (process.env.DATABASE_URL || fileEnv.DATABASE_URL || '').trim().toLowerCase();

let targetProvider = 'sqlite';
if (dbProviderEnv === 'postgresql' || dbProviderEnv === 'postgres') {
  targetProvider = 'postgresql';
} else if (dbProviderEnv === 'sqlite') {
  targetProvider = 'sqlite';
} else if (databaseUrl.startsWith('postgresql://') || databaseUrl.startsWith('postgres://')) {
  targetProvider = 'postgresql';
}

const schema = fs.readFileSync(schemaPath, 'utf8');
const updated = schema.replace(
  /(datasource\s+db\s*\{[\s\S]*?provider\s*=\s*")([^"]+)(")/,
  `$1${targetProvider}$3`
);

if (updated !== schema) {
  fs.writeFileSync(schemaPath, updated, 'utf8');
  console.log(`[sync-prisma-provider] Updated prisma/schema.prisma provider to "${targetProvider}".`);
} else {
  console.log(`[sync-prisma-provider] prisma/schema.prisma provider is already "${targetProvider}".`);
}
