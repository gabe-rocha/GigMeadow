import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'
import worker from '../alerts/worker.mjs'

const html = readFileSync(new URL('../dist/alerts.html', import.meta.url), 'utf8')
const script = readFileSync(new URL('../dist/alerts.js', import.meta.url), 'utf8')
const endpoint = '/api/alerts'
const address = 'reader+test@example.test'

// Run the production script with the actual HTML controls and a local transport.
function page(suffix = '', respond = () => ({status:204})) {
  const location = new URL('https://gigmeadow.com/alerts' + suffix)
  const events = {}, requests = [], elements = {}
  for (const [tag, id] of html.matchAll(/<[^>]*\bid="([^"]+)"[^>]*>/g)) {
    elements[id] = {
      value:'', hidden:tag.includes(' hidden'), checked:false, disabled:false,
      addEventListener(type, handler) { events[type] = handler },
      focus() { this.focused = true },
      reportValidity() { return true }
    }
  }
  for (const [, id, options] of html.matchAll(/<select id="(\w+)"[^>]*>([^]*?)<\/select>/g)) {
    elements[id].options = Array.from(options.matchAll(/<option value="(\w+)"/g), ([,value]) => ({value}))
  }
  runInNewContext(script, {
    location, URLSearchParams, AbortController, setTimeout, clearTimeout,
    document:{getElementById:id => elements[id]},
    window:{addEventListener(type, handler) { events[type] = handler }},
    fetch(url, init) {
      assert.equal(url, endpoint)
      requests.push({url, init, data:JSON.parse(init.body)})
      return respond(url, init)
    }
  })
  async function submit() {
    let prevented = false
    await events.submit({preventDefault(){ prevented = true }})
    assert.ok(prevented)
  }
  function navigate(hash) {
    location.hash = hash
    events.hashchange()
  }
  return {elements, requests, submit, navigate}
}

test('native submission and tracking are disabled, help and privacy are available without scripts', () => {
  assert.match(html, /<form id="alerts-form" method="post" hidden>/)
  assert.match(html, /form-action 'none'/)
  assert.doesNotMatch(html, /<(?:input|select)\b[^>]*\bname=/)
  assert.match(html, /<input type="checkbox" id="consent" autocomplete="off" required>/)
  assert.match(html, /<noscript>.*support@gigmeadow\.com.*<\/noscript>/)
  assert.match(html, /href="\/privacy"/)
  assert.match(html, /href="\/alerts#unsubscribe"/)
  assert.equal(Array.from(html.matchAll(/<script\b/g)).length, 1)
  assert.match(html, /<script defer src="\/alerts\.js\?v=1"><\/script>/)
  assert.doesNotMatch(script + html, /measure\.js|localStorage|sessionStorage|sendBeacon|document\.cookie|innerHTML/)
})

test('only listed fields and countries prefill, never email or consent', async () => {
  for (const [suffix, field, country] of [
    ['?country=BR&field=writing&email=bad@example.test&consent=true', 'writing', 'BR'],
    ['?field=game&country=US', 'game', 'US'],
    ['?field=__proto__&country=br&action=leave', 'all', 'any'],
    ['', 'all', 'any']
  ]) {
    const {elements:e, submit, requests} = page(suffix)
    assert.equal(e.field.value, field)
    assert.equal(e.country.value, country)
    assert.equal(e.email.value, '')
    assert.equal(e.consent.checked, false)
    assert.equal(e.consent.disabled, false)
    assert.equal(e['switch-mode'].href, '/alerts#unsubscribe')
    e.email.value = address
    await submit()
    assert.equal(requests.length, 0)
  }
})

test('join and withdrawal exercise the real Worker with an in-memory database', async t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const env = {DB:{prepare(sql) {
    const run = (...params) => ({success:true, meta:db.prepare(sql).run(...params)})
    return {run, bind:(...params) => ({run:() => run(...params)})}
  }}}
  const transport = (url, init) => worker.fetch(new Request(new URL(url, 'https://gigmeadow.com'), {
    ...init, headers:{...init.headers, Origin:'https://gigmeadow.com'}
  }), env)
  const {elements:e, requests, submit, navigate} = page('?country=BR&field=game&q=secret', transport)
  e.email.value = address
  e.consent.checked = true
  await submit()
  const [{url, init, data}] = requests
  assert.equal(url, endpoint)
  assert.equal(init.method, 'POST')
  assert.equal(init.referrerPolicy, 'no-referrer')
  assert.equal(init.credentials, 'omit')
  assert.equal(init.redirect, 'error')
  assert.deepEqual(data, {action:'join',email:address,country:'BR',field:'game',consent:true,website:''})
  assert.equal(db.prepare("SELECT email FROM alert_requests WHERE status='pending'").get().email, address)
  assert.equal(e['alerts-form'].hidden, true)
  assert.equal(e.email.value, '')
  assert.equal(e.consent.checked, false)
  assert.equal(e.receipt.focused, true)
  assert.equal(e['receipt-title'].textContent, 'Request received')
  navigate('#unsubscribe')
  assert.ok(e.permission.hidden && e.preferences.hidden && e.consent.disabled)
  assert.equal(e['alerts-form'].hidden, false)
  e.email.value = address
  await submit()
  assert.deepEqual(requests[1].data, {action:'leave', email:address, website:''})
  assert.equal(e['receipt-title'].textContent, 'Opt-out received')
  const row = db.prepare('SELECT * FROM alert_requests').get()
  assert.equal(row.email, null)
  assert.equal(row.status, 'withdrawn')
})

test('direct unsubscribe needs no consent and never submits automatically', async () => {
  const {elements:e, requests, navigate, submit} = page('?email=reader@example.test#unsubscribe')
  assert.equal(requests.length, 0)
  assert.equal(e.email.value, '')
  assert.equal(e['switch-mode'].href, '/alerts')
  assert.equal(e['submit-alerts'].textContent, 'Unsubscribe')
  e.email.value = address
  await submit()
  assert.equal(requests[0].data.action, 'leave')
  navigate('')
  assert.ok(!e.consent.disabled && !e.consent.checked)
  assert.equal(e.permission.hidden, false)
  assert.equal(e.email.value, '')
})

test('pending submissions resist repeat clicks and stale responses after a mode change', async () => {
  let finish
  const {elements:e, submit, requests, navigate} = page('', () => new Promise(resolve => {finish = resolve}))
  e.email.value = address
  e.consent.checked = true
  const pending = submit()
  assert.equal(e.controls.disabled, true)
  await submit()
  assert.equal(requests.length, 1)
  navigate('#unsubscribe')
  assert.equal(requests[0].init.signal.aborted, true)
  finish({status:204})
  await pending
  assert.ok(e.receipt.hidden && !e.controls.disabled && !e['alerts-form'].hidden)
  assert.equal(e.email.value, '')
  assert.equal(e['submit-alerts'].textContent, 'Unsubscribe')
})

test('server errors, unexpected success pages and offline failures preserve the input for retry', async () => {
  for (const [status, message] of [[400,/Check/],[429,/five minutes/],[503,/help/],[200,/help/],[0,/help/]]) {
    const {elements:e, submit} = page('', async () => {
      if (!status) throw new Error('offline')
      return {status}
    })
    e.email.value = address
    e.consent.checked = true
    await submit()
    assert.match(e.problem.textContent, message)
    assert.equal(e.email.value, address)
    assert.ok(e.receipt.hidden && !e.controls.disabled && !e['alerts-form'].hidden)
  }
})
