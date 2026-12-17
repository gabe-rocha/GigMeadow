import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import alerts from '../alerts/worker.mjs'

const sql = readFileSync(new URL('../alerts/schema.sql', import.meta.url), 'utf8')
const api = 'https://alerts.test/api/alerts'
const origin = 'https://gigmeadow.com'
const form = {action:'join', email:' Dev+Weekly@EXAMPLE.test ', field:'game', country:'BR', consent:true, website:''}
const withdraw = {action:'leave', email:'dev+weekly@example.test', website:''}

let seed = 1
function setup(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const env = {DB: {prepare(text) {
    const run = (...args) => ({success:true, meta:db.prepare(text).run(...args)})
    return {run, bind:(...args) => ({run:() => run(...args)})}
  }}}
  const headers = {'CF-Connecting-IP':'192.0.2.' + seed++, Origin:origin, 'Content-Type':'text/plain;charset=UTF-8'}
  const send = (data, options = {}, binding = env) => {
    const method = options.method || 'POST'
    const body = method === 'POST' ? (typeof data === 'string' ? data : JSON.stringify(data)) : undefined
    return alerts.fetch(new Request(options.url || api, {method, headers:{...headers, ...options.headers}, body}), binding)
  }
  const entries = () => db.prepare('SELECT * FROM alert_requests').all().map(row => ({...row}))
  return {db, send, entries}
}

test('alerts accept a browser POST and store one pending request with versioned consent', async t => {
  const {db, send, entries} = setup(t)
  const first = await send(form)
  assert.equal(first.status, 204)
  assert.equal(first.headers.get('Access-Control-Allow-Origin'), origin)
  assert.equal(first.headers.get('Cache-Control'), 'no-store')
  assert.equal(await first.text(), '')
  const request = entries()[0]
  assert.deepEqual(Object.keys(request), ['email_digest','status','email','field','country','consent_version','requested_at'])
  assert.equal(request.email, 'dev+weekly@example.test')
  assert.match(request.email_digest, /^[a-f0-9]{64}$/)
  assert.equal(request.status, 'pending')
  assert.equal(request.country, 'BR')
  assert.equal(request.field, 'game')
  assert.equal(request.consent_version, 'weekly-shortlist-v1')
  assert.match(request.requested_at, /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/)
  db.exec(sql)
  const www = 'https://www.gigmeadow.com'
  const second = await send({...form,email:request.email,field:'code',country:'US'}, {headers:{Origin:www}})
  assert.equal(second.status, 204)
  assert.equal(second.headers.get('Access-Control-Allow-Origin'), www)
  assert.equal(await second.text(), '')
  assert.deepEqual(entries(), [request])
})

test('alerts honor withdrawal, erase the address, and forbid public reactivation', async t => {
  const {db, send, entries} = setup(t)
  db.exec(sql)
  db.exec(sql)
  assert.equal((await send(form)).status, 204)
  const [{email_digest}] = entries()
  for (const data of [withdraw, withdraw, form, {...form,field:'health'}]) {
    const result = await send(data)
    assert.equal(result.status, 204)
    assert.equal(await result.text(), '')
    assert.deepEqual(entries(), [{
      email_digest, status:'withdrawn', email:null, field:null, country:null,
      consent_version:null, requested_at:null
    }])
  }
  await send({...form,email:'different@example.test'})
  assert.equal(entries().filter(r => r.status === 'pending').length, 1)
})

test('a withdrawal arriving before or concurrently with a join wins either way', async t => {
  const {send, entries} = setup(t)
  const statuses = await Promise.all([withdraw, form, form, withdraw].map(data=>send(data).then(r=>r.status)))
  assert.deepEqual(statuses, [204,204,204,204])
  assert.equal(entries().length, 1)
  assert.equal(entries()[0].status, 'withdrawn')
  assert.equal(entries()[0].email, null)
})

test('all supported fields and countries work with the explicit schema', async t => {
  const {db, send, entries} = setup(t)
  db.exec(sql)
  const fields = ['all','game','art','code','education','writing','finance','legal','health']
  for (const [i, field] of fields.entries()) {
    const payload = {...form,field,email:field+'@example.com',country:['US','BR','any'][i % 3]}
    assert.equal((await send(payload)).status, 204)
  }
  assert.deepEqual(entries().map(row => row.field).sort(), [...fields].sort())
})

test('no list or management routes, credentials, external origins, or query strings', async t => {
  const {db, send} = setup(t)
  for (const options of [
    {method:'GET'}, {method:'HEAD'}, {method:'DELETE'}, {method:'PATCH'}, {url:'https://alerts.test/admin'},
    {url:api+'?email=private'}, {url:'http://alerts.test/api/alerts'},
    ...['','null','http://gigmeadow.com','https://gigmeadow.com.something.test','https://example.com']
      .map(Origin => ({headers:{Origin}}))
  ]) {
    const r = await send(form, options)
    assert.equal(r.status, 404)
    assert.equal(r.headers.has('Access-Control-Allow-Origin'), false)
    assert.equal(await r.text(), '')
  }
  const preflight = await send(null, {method:'OPTIONS',headers:{'Access-Control-Request-Method':'POST'}})
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('Access-Control-Allow-Methods'), 'POST')
  assert.equal(preflight.headers.get('Access-Control-Allow-Credentials'), null)
  assert.equal((await send(null,{method:'OPTIONS',headers:{'Access-Control-Request-Method':'GET'}})).status,400)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sqlite_master').get().n,0)
})

test('malformed email, unexpected inputs, body size and missing consent fail before storage', async t => {
  const {db, send} = setup(t)
  for (const part of [
    {consent:false},{consent:'true'},{consent:1},{consent:undefined},{field:undefined},{field:'private'},
    {country:'United States'}, {action:'export'}, {website:'bot'}, {website:undefined}, {query:'secret'},
    {email:''}, {email:null}, {email:12}, {email:'first..last@example.com'}, {email:'a\n@b.co'},
    {email:'x@y.co\r\nbcc:someone@example.com'}, {email:'invalid'}, {email:'a@a'}, {email:'abc@-def.test'},
    {email:'a'.repeat(65)+'@example.org'}, {email:'bob@test..com'}, {email:'<user>@example.org'}
  ]) assert.equal((await send({...form,...part})).status, 400)
  for (const body of ['','{','null','[]', JSON.stringify(form)+' '.repeat(1024)]) {
    assert.equal((await send(body)).status, 400)
  }
  for(const headers of [{'Content-Length':'2048'}, {'Content-Type':'text/plainxx'}, {'Content-Type':'application/json'}]) {
    assert.equal((await send(form, {headers})).status, 400)
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sqlite_master').get().n,0)
})

test('burst control leaves room for opting out, with no network data stored', async t => {
  const {send, entries} = setup(t)
  for (let i=0; i<10; i++) assert.equal((await send(form)).status,204)
  const limited = await send(form)
  assert.equal(limited.status, 429)
  assert.equal(limited.headers.get('Retry-After'), '300')
  assert.equal((await send(withdraw)).status, 204)
  assert.equal(entries()[0].status,'withdrawn')
  assert.equal((await send({...form,email:'other@example.test'}, {headers:{'CF-Connecting-IP':'198.51.100.42'}})).status,204)
  assert.doesNotMatch(JSON.stringify(entries()), /192\.0\.2\.|198\.51\.100\./)
})

test('database faults fail closed without disclosing the email or returning a false success', async t => {
  const {send} = setup(t)
  for(const env of [{},{DB:{prepare(){throw Error(form.email)}}},
    {DB:{prepare:()=>({bind:()=>({run:()=>({success:false})})})}}]) {
    const result = await send(form,{},env)
    assert.equal(result.status, 503)
    assert.equal(await result.text(), '')
  }
})
