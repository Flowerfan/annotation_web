/**
 * Import cases from CASEREPORTS-ED_ann.csv into Supabase.
 *
 * Usage:
 *   bun run scripts/import_cases.js
 *
 * Requires .env with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
 * (or SUPABASE_SERVICE_ROLE_KEY for bypassing RLS during seeding).
 */

import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

// ── load .env manually (bun reads .env automatically, but be explicit) ──────
const __dirname = dirname(fileURLToPath(import.meta.url))
const envPath = resolve(__dirname, '../.env')
const envLines = readFileSync(envPath, 'utf8').split('\n')
for (const line of envLines) {
  const [key, ...rest] = line.split('=')
  if (key && rest.length) process.env[key.trim()] = rest.join('=').trim()
}

const SUPABASE_URL = process.env.VITE_SUPABASE_URL
// Prefer service-role key for seeding (bypasses Row Level Security)
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.VITE_SUPABASE_ANON_KEY

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

// ── CSV parser (handles quoted fields with embedded commas/newlines) ──────────
function parseCsv(text) {
  // Normalize line endings and strip BOM
  text = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')

  const rows = []
  let row = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    const next = text[i + 1]

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        field += ch
      }
    } else {
      if (ch === '"') {
        inQuotes = true
      } else if (ch === ',') {
        row.push(field)
        field = ''
      } else if (ch === '\n') {
        row.push(field)
        field = ''
        rows.push(row)
        row = []
      } else {
        field += ch
      }
    }
  }
  // flush last field/row
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

// ── main ─────────────────────────────────────────────────────────────────────
const csvPath = resolve(__dirname, '../CASEREPORTS-ED_ann.csv')
const raw = readFileSync(csvPath, 'utf8')
const rows = parseCsv(raw)

const [header, ...dataRows] = rows
console.log('CSV header:', header)

const records = dataRows
  .filter(r => r.length >= 4 && r[0].trim())
  .map(r => ({
    case_id: parseInt(r[0].trim(), 10),
    case_title: r[1].trim(),
    case_doi: r[2].trim(),
    case_text: r[3].trim(),
  }))

console.log(`Parsed ${records.length} records. Upserting into Supabase…`)

const BATCH = 20
for (let i = 0; i < records.length; i += BATCH) {
  const batch = records.slice(i, i + BATCH)
  const { error } = await supabase
    .from('cases')
    .upsert(batch, { onConflict: 'case_id' })

  if (error) {
    console.error(`Batch ${i / BATCH + 1} failed:`, error.message)
    process.exit(1)
  }
  console.log(`  Inserted rows ${i + 1}–${Math.min(i + BATCH, records.length)}`)
}

console.log('Done!')
