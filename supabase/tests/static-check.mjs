import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const migrationDir = join(root, 'supabase', 'migrations')
const failures = []

function fail(message) {
  failures.push(message)
}

const files = readdirSync(migrationDir)
  .filter((name) => name.endsWith('.sql'))
  .sort()
if (files.length < 1) fail('migration yok')

const sql = files.map((name) => readFileSync(join(migrationDir, name), 'utf8')).join('\n')
const shareName = '20261218143000_share_photo_cancel.sql'
const share = files.includes(shareName) ? readFileSync(join(migrationDir, shareName), 'utf8') : ''
if (!share.includes('cancel_parking_spot')) fail('iptal rpc yok')
if (!share.includes('p_photo_path')) fail('fotoğraf doğrulaması yok')
if (/share_earn|token_ledger|park_earn/.test(share)) fail('paylaşım migrationunda jeton var')
const seed = readFileSync(join(root, 'supabase', 'seed.sql'), 'utf8')
const scenarios = readFileSync(join(root, 'supabase', 'tests', 'rls_rpc_scenarios.sql'), 'utf8')

const tables = [
  'profiles',
  'vehicles',
  'parking_spots',
  'spot_reports',
  'reservations',
  'token_ledger',
  'rewards',
  'reward_redemptions',
  'user_roles',
  'audit_log',
  'consents',
  'spot_owners',
]

for (const table of tables) {
  if (!sql.includes(`create table public.${table} `) && !sql.includes(`create table public.${table} (`)) {
    fail(`tablo yok: ${table}`)
  }
  if (!sql.includes(`alter table public.${table} enable row level security`)) {
    fail(`RLS kapalı: ${table}`)
  }
  if (!sql.includes(`alter table public.${table} force row level security`)) {
    fail(`FORCE RLS yok: ${table}`)
  }
}

if (!sql.includes('extensions.geography(Point, 4326)')) fail('geography kolonu yok')
if (!sql.includes('using gist (geog)')) fail('GiST indeksi yok')
if (!sql.includes('token_ledger_block_mutation')) fail('ledger append-only tetik yok')
if (!sql.includes('demo_arrival_bypass boolean not null default false')) fail('demo bypass varsayılanı yok')
if (/grant\s+all/i.test(sql)) fail('grant all kullanılmış')
if (/sb_secret|eyJ[A-Za-z0-9_-]{10,}/.test(sql + seed)) fail('gizli anahtar metni var')
if (/password|service_role|sb_secret/i.test(seed)) fail('seed içinde gizli veya rol metni var')
if (/grant\s+select\s+on\s+table\s+public\.profiles\s+to\s+anon/i.test(sql)) {
  fail('anon profiles okuyabiliyor')
}
if (/grant\s+(insert|update|delete)[^;]*token_ledger/i.test(sql)) {
  fail('ledger istemci yazma grantı var')
}

const functionCount = sql.match(/create function/g)?.length ?? 0
const searchPathCount = sql.match(/set search_path = ''/g)?.length ?? 0
if (functionCount === 0 || functionCount !== searchPathCount) {
  fail(`search_path eksik: fonksiyon ${functionCount}, search_path ${searchPathCount}`)
}

const definerBlocks = sql.split(/create function /).slice(1)
for (const block of definerBlocks) {
  const name = block.slice(0, block.indexOf('('))
  if (!/security definer/.test(block.slice(0, 800))) continue
  if (name === 'public.handle_new_user' || name === 'public.sweep_due') continue
  if (!block.includes('auth.uid()')) fail(`auth.uid() yok: ${name}`)
}

const lines = scenarios.split(/\r?\n/).filter((line) => /^-- (ALLOW|DENY) /.test(line))
const allows = lines.filter((line) => line.startsWith('-- ALLOW '))
const denies = lines.filter((line) => line.startsWith('-- DENY '))
if (allows.length < 4 || denies.length < 4) fail('ALLOW/DENY senaryosu eksik')
for (const line of lines) {
  const token = line.slice(line.indexOf(' ') + 1, line.indexOf(' |')).replace(/^(ALLOW|DENY) /, '')
  if (!sql.includes(token)) fail(`senaryo karşılığı yok: ${token}`)
}

console.log('Yerel Supabase yoksa bu betik yalnızca statik SQL kontrolü yapar; migration çalıştırılmaz.')
if (failures.length > 0) {
  for (const message of failures) console.error(message)
  process.exit(1)
}
console.log(`db:test geçti (${files.length} migration, ${lines.length} senaryo, ${tables.length} tablo).`)
