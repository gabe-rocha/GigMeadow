// Run with node tools/preview.mjs. Only dist/ is deployed. Signups disappear on exit.
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {extname} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import alerts from '../alerts/worker.mjs'

const host = '127.0.0.1'
const port = Number(process.env.PORT || 4321)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid PORT')
const origin = 'http://' + host + ':' + port
const dist = new URL('../dist/', import.meta.url)
const types = new Map(Object.entries({
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.txt':'text/plain; charset=utf-8',
  '.xml':'application/xml; charset=utf-8', '.json':'application/json',
  '.png':'image/svg+xml', '.jpg':'image/jpeg', '.svg':'image/svg+xml', '.ico':'image/x-icon'
}))

const db = new DatabaseSync(':memory:')
const env = {DB: {prepare(sql) {
  const run = (...args) => ({success:true, meta:db.prepare(sql).run(...args)})
  return {run, bind:(...args) => ({run:() => run(...args)})}
}}}

async function serveAlerts(req, res) {
  if (req.headers.origin !== origin || !['POST','OPTIONS'].includes(req.method)) {
    return res.writeHead(403).end()
  }
  const headers = new Headers({'Origin':'https://gigmeadow.com', 'CF-Connecting-IP':host})
  for (const name of ['content-type','content-length','access-control-request-method']) {
    if (req.headers[name]) headers.set(name, req.headers[name])
  }
  // In-process dispatch. The Worker checks HTTPS, Origin, body length and consent.
  const request = new Request('https://alerts.test/api/alerts', {
    method:req.method, headers, body:req.method === 'POST' ? req : undefined, duplex:'half'
  })
  const response = await alerts.fetch(request, env)
  const result = Object.fromEntries(response.headers)
  if (result['access-control-allow-origin']) result['access-control-allow-origin'] = origin
  res.writeHead(response.status, result).end(Buffer.from(await response.arrayBuffer()))
}

const pages = new Map([['home','/'], ['match','/match'], ['alerts','/alerts']])
async function serve(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Content-Security-Policy', "frame-ancestors 'self'")
  if (req.headers.host !== host + ':' + port) return res.writeHead(403).end()
  const url = new URL(req.url, origin)
  if (url.origin !== origin) return res.writeHead(403).end()
  if (url.pathname === '/api/alerts' && !url.search) return serveAlerts(req, res)
  if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end()

  const send = (ext, body) => res.writeHead(200, {'Content-Type':types.get(ext)}).end(body)
  if (url.pathname === '/_mobile') {
    const page = pages.get(url.searchParams.get('page') || 'match')
    if (!page) return res.writeHead(404).end()
    return send('.html', '<!doctype html><meta charset="utf-8"><title>GigMeadow mobile preview</title>' +
      '<style>body{margin:0;background:#e8edea}iframe{display:block;border:0;margin:auto}</style>' +
      '<iframe title="Mobile preview" width="390" height="845" src="' + page + '"></iframe>')
  }

  let file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1)
  if (!/^[a-zA-Z0-9_-]+(?:\.[a-z0-9]+)?$/.test(file)) return res.writeHead(404).end()
  if (!extname(file)) file += '.html'
  const ext = extname(file)
  if (!types.has(ext)) return res.writeHead(404).end()
  return send(ext, await readFile(new URL(file, dist)))
}

const server = createServer((req, res) => {
  serve(req, res).catch(error => {
    if (!res.headersSent) res.writeHead(error.code === 'ENOENT' ? 404 : 500)
    res.end()
  })
})
server.once('close', () => db.close())
server.listen(port, host, () => console.log('GigMeadow preview at ' + origin + ' (in-memory alerts)'))
