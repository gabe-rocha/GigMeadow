// Deploy as a separate Worker with a private D1 binding named DB. No public reads or mail.
const origins = new Set(['https://gigmeadow.com', 'https://www.gigmeadow.com'])
const fields = new Set(['all', 'game', 'art', 'code', 'education', 'writing', 'finance', 'legal', 'health'])
const markets = new Set(['US', 'BR', 'any'])
const keys = new Set(['action', 'email', 'field', 'country', 'consent', 'website'])
const consentVersion = 'weekly-shortlist-v1'
const limit = 1024
const encoder = new TextEncoder()

// Keep the schema inline so a fresh binding works without a separate migration.
const schema = `CREATE TABLE IF NOT EXISTS alert_requests (
  email_digest TEXT PRIMARY KEY NOT NULL,
  status TEXT NOT NULL,
  email TEXT,
  field TEXT,
  country TEXT,
  consent_version TEXT,
  requested_at TEXT,
  CHECK (
    (status = 'pending' AND email IS NOT NULL AND field IS NOT NULL AND country IS NOT NULL
     AND consent_version IS NOT NULL AND requested_at IS NOT NULL)
    OR
    (status = 'withdrawn' AND email IS NULL AND field IS NULL AND country IS NULL
     AND consent_version IS NULL AND requested_at IS NULL)
  )
) WITHOUT ROWID`
const join = `INSERT INTO alert_requests
  (email_digest, status, email, field, country, consent_version, requested_at)
  VALUES (?, 'pending', ?, ?, ?, ?, datetime('now'))
  ON CONFLICT(email_digest) DO NOTHING`
const leave = `INSERT INTO alert_requests (email_digest, status) VALUES (?, 'withdrawn')
  ON CONFLICT(email_digest) DO UPDATE SET status='withdrawn', email=NULL, field=NULL,
    country=NULL, consent_version=NULL, requested_at=NULL`

async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(value))
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('')
}

// Best-effort per-isolate burst control. Discard the random salt and counters every
// five minutes. No visitor address or rate-limit identifier goes to the database.
let windowKey, salt
const bursts = new Map()
async function limited(request, action) {
  const key = Math.floor(Date.now() / 300000)
  if (key !== windowKey) {
    windowKey = key
    salt = crypto.randomUUID()
    bursts.clear()
  }
  const bucket = await digest(salt + action + (request.headers.get('CF-Connecting-IP') || 'unknown'))
  const n = bursts.get(bucket) || 0
  if (!n && bursts.size >= 4096) bursts.delete(bursts.keys().next().value)
  bursts.set(bucket, n + 1)
  return n >= (action === 'leave' ? 20 : 10)
}

async function readBody(request) {
  if (!request.body || Number(request.headers.get('Content-Length')) > limit) return null
  const reader = request.body.getReader()
  const bytes = new Uint8Array(limit)
  let size = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    if (size + value.byteLength > limit) {
      await reader.cancel()
      return null
    }
    bytes.set(value, size)
    size += value.byteLength
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, size)))
}

function validate(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).some(k => !keys.has(k)) || data.website !== '' ||
      !['join', 'leave'].includes(data.action) || typeof data.email !== 'string' ||
      /[^ -~]/.test(data.email)) return null
  if (data.action === 'join' &&
      (data.consent !== true || !fields.has(data.field) || !markets.has(data.country))) return null
  const email = data.email.trim().toLowerCase()
  const parts = email.split('@')
  if (parts.length !== 2 || email.length > 254) return null
  const [local, domain] = parts
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}$/.test(local) ||
      local.startsWith('.') || local.endsWith('.') || local.includes('..') ||
      !/\.[a-z]{2,63}$/.test(domain) ||
      !domain.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return null
  return email
}

async function record(db, data, email) {
  const id = await digest('gigmeadow-alerts/v1:' + email)
  const write = () => data.action === 'leave'
    ? db.prepare(leave).bind(id).run()
    : db.prepare(join).bind(id, email, data.field, data.country, consentVersion).run()
  try {
    return await write()
  } catch (error) {
    if (!String(error).includes('no such table: alert_requests')) throw error
    await db.prepare(schema).run()
    return write()
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const origin = request.headers.get('Origin')
    if (url.protocol !== 'https:' || url.pathname !== '/api/alerts' || url.search ||
        !origins.has(origin) || !['POST', 'OPTIONS'].includes(request.method)) {
      return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
    }
    const reply = (status, extra) => new Response(null, { status, headers: {
      'Access-Control-Allow-Origin': origin, 'Cache-Control': 'no-store', 'Vary': 'Origin', ...extra
    } })
    if (request.method === 'OPTIONS') {
      if (request.headers.get('Access-Control-Request-Method') !== 'POST') return reply(400)
      return reply(204, { 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' })
    }
    if (!/^text\/plain(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('Content-Type'))) return reply(400)
    const data = await readBody(request).catch(() => null)
    const email = validate(data)
    if (!email) return reply(400)
    try {
      if (await limited(request, data.action)) return reply(429, { 'Retry-After': '300' })
      const result = await record(env.DB, data, email)
      if (!result || result.success === false) return reply(503)
      // Duplicates and suppressed addresses always get the same empty response.
      return reply(204)
    } catch {
      return reply(503)
    }
  }
}
