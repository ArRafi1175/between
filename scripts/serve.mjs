import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'

const root = resolve('out')
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.png':'image/png', '.txt':'text/plain; charset=utf-8', '.webmanifest':'application/manifest+json' }
createServer(async (request,response) => {
  try {
    const name = decodeURIComponent(new URL(request.url,'http://localhost').pathname)
    const file = resolve(root,'.'+(name==='/'?'/index.html':name))
    if (!file.startsWith(root+sep) || !(await stat(file)).isFile()) throw Error('Missing file')
    response.writeHead(200,{'content-type':types[extname(file)]??'application/octet-stream'})
    createReadStream(file).pipe(response)
  } catch { response.writeHead(404).end('Page not found') }
}).listen(Number(process.env.PORT??3010),'127.0.0.1',()=>console.log('BETWEEN http://127.0.0.1:'+ (process.env.PORT??3010)))
