import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import {fileURLToPath} from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const distDir = path.resolve(__dirname, '..', 'dist')
const port = Number(process.env.PORT || 3008)
const host = process.env.HOST || '127.0.0.1'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.map': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
}

const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg'])

function resolveStaticFile(pathname) {
  let clean = decodeURIComponent(pathname.split('?')[0])
  if (clean.startsWith('/static/')) {
    clean = clean.slice('/static'.length)
  }
  const normalized = path.normalize(clean).replace(/^(\.\.[/\\])+/, '')
  const candidate = path.join(distDir, normalized)
  if (
    candidate.startsWith(distDir) &&
    fs.existsSync(candidate) &&
    fs.statSync(candidate).isFile()
  ) {
    return candidate
  }
  return null
}

const server = http.createServer((req, res) => {
  const urlPath = req.url || '/'

  if (urlPath === '/health' || urlPath === '/_health') {
    res.writeHead(200, {'content-type': 'application/json; charset=utf-8'})
    res.end(
      JSON.stringify({
        ok: true,
        service: 'quant-wave',
        engine: 'atproto-social-app-mit',
        port,
        distReady: fs.existsSync(path.join(distDir, 'index.html')),
      }),
    )
    return
  }

  let filePath = resolveStaticFile(urlPath)
  const isAssetRequest =
    urlPath.startsWith('/_expo/') ||
    urlPath.startsWith('/static/_expo/') ||
    urlPath.startsWith('/assets/') ||
    urlPath.startsWith('/static/assets/')

  if (!filePath) {
    if (isAssetRequest) {
      res.writeHead(404, {'content-type': 'text/plain; charset=utf-8'})
      res.end('Not found')
      return
    }
    filePath = path.join(distDir, 'index.html')
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(503, {'content-type': 'text/plain; charset=utf-8'})
    res.end('QuantWave dist/ not built yet. Run pnpm build-web first.')
    return
  }

  const ext = path.extname(filePath).toLowerCase()
  const contentType = MIME[ext] || 'application/octet-stream'
  const isImmutable =
    filePath.includes(`${path.sep}_expo${path.sep}`) ||
    ext === '.woff2' ||
    ext === '.ttf'

  const headers = {
    'content-type': contentType,
    'cache-control': isImmutable
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
    'x-powered-by': 'QuantWave / QuantOS',
  }

  const acceptEncoding = String(req.headers['accept-encoding'] || '')
  if (COMPRESSIBLE.has(ext) && acceptEncoding.includes('gzip')) {
    headers['content-encoding'] = 'gzip'
    res.writeHead(200, headers)
    fs.createReadStream(filePath).pipe(zlib.createGzip()).pipe(res)
  } else {
    res.writeHead(200, headers)
    fs.createReadStream(filePath).pipe(res)
  }
})

server.listen(port, host, () => {
  console.log(
    `[QuantWave] Live standalone ATProto web app running at http://localhost:${port}`,
  )
})
