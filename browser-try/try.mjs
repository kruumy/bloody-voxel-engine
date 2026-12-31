// Opens the studio in Chrome, with a mouse and then with fingers. For one run only.
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
const root = process.argv[2], out = process.argv[3]
await mkdir(out, { recursive: true })
const types = { html: 'text/html', pulse: 'text/plain' }
createServer(async (q, r) => {
  const path = new URL(q.url, 'http://x').pathname
  const name = path === '/' ? 'index.html' : path.slice(1)
  try { r.setHeader('content-type', types[name.split('.').pop()] ?? 'application/octet-stream'); r.end(await readFile(`${root}/${name}`)) } catch { r.statusCode = 404; r.end() }
}).listen(4478)
setTimeout(() => { console.log('it hangs'); process.exit(4) }, 800000).unref()
const sleep = ms => new Promise(f => setTimeout(f, ms))
const recipes = [
  ['--use-angle=vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface'],
  ['--use-angle=vulkan', '--enable-features=Vulkan', '--use-vulkan=native', '--disable-vulkan-surface', '--disable-gpu-sandbox'],
  ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-features=Vulkan', '--disable-vulkan-surface', '--use-webgpu-adapter=swiftshader', '--force-high-performance-gpu'],
]
const mode = process.argv[4], recipe = recipes[0]
console.log('RECIPE', mode)
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--remote-debugging-port=9333', `--user-data-dir=/tmp/chrome-try-${process.argv[4]}`, '--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--window-size=1280,720', ...recipe, 'about:blank'], { stdio: 'ignore' })
let tabs
for (let i = 0; i < 60 && !tabs; i++) { await sleep(500); tabs = await fetch('http://127.0.0.1:9333/json').then(r => r.json()).catch(() => null) }
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl)
await new Promise(f => ws.onopen = f)
let thrown = 0
const began = Date.now()
let n = 0
const waits = new Map()
ws.onmessage = e => {
  const m = JSON.parse(e.data)
  if (m.id) { waits.get(m.id)(m.result ?? m.error); waits.delete(m.id) } else if (m.method === 'Runtime.consoleAPICalled') console.log('console', m.params.type, ...m.params.args.map(a => a.value ?? a.description))
  else if (m.method === 'Runtime.exceptionThrown') { if (thrown++ < 3) console.log('THROWN', m.params.exceptionDetails.text, m.params.exceptionDetails.exception?.description?.split('\n')[0]) }
  else if (m.method === 'Page.javascriptDialogOpening') { console.log('dialog', m.params.type, m.params.message); say('Page.handleJavaScriptDialog', { accept: true }) }
}
const say = (method, params = {}) => new Promise(f => { waits.set(++n, f); ws.send(JSON.stringify({ id: n, method, params })) })
const js = async s => { const r = await say('Runtime.evaluate', { expression: s, awaitPromise: true, returnByValue: true }); return r.result?.value ?? r.exceptionDetails?.exception?.description }
const shot = async name => { console.log(`PICTURE ${name} ${(await say('Page.captureScreenshot', { format: 'webp', quality: 45 })).data}`) }
const kept = async () => js(`JSON.stringify(Object.keys(localStorage).sort()) + '\\n  ' + (localStorage['file walk.pulse'] ?? '').split('\\n').find(l => l.includes('play pluck'))`)
await say('Page.enable'); await say('Runtime.enable')
// Takes all that is drawn and draws nothing.
if (mode === 'fake') await say('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
  const real = navigator.gpu.requestAdapter.bind(navigator.gpu)
  const thing = (own = {}) => new Proxy(own, { get: (o, k) => k in o ? o[k] : k === 'then' ? undefined : typeof k === 'string' && k.startsWith('create') && k !== 'createBuffer' || ['getBindGroupLayout', 'beginRenderPass', 'beginComputePass', 'finish', 'getCurrentTexture'].includes(k) ? () => thing() : () => undefined })
  const queue = thing({ onSubmittedWorkDone: async () => {} })
  const device = thing({ queue, addEventListener() {}, createBuffer: x => { const all = new ArrayBuffer(x.mappedAtCreation || x.usage & 1 ? x.size : 0); return thing({ size: x.size, mapState: 'unmapped', mapAsync: async () => {}, getMappedRange: (a = 0, n) => all.slice(a, n === undefined ? undefined : a + n) }) } })
  navigator.gpu.requestAdapter = async o => { const a = await real(o); return a && { limits: a.limits, features: a.features, info: a.info, requestDevice: async () => device } }
  const context = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgpu' ? thing() : context.call(this, kind, ...rest) }
})()` })
await say('Page.addScriptToEvaluateOnNewDocument', { source: `
  const connect = AudioNode.prototype.connect
  window.ears = []
  AudioNode.prototype.connect = function (to, ...rest) { if (to instanceof AudioDestinationNode) { const a = this.context.createAnalyser(); connect.call(this, a); ears[0] ??= a; connect.call(this, ears[0]) } return connect.call(this, to, ...rest) }
  window.loud = () => { if (!ears[0]) return -1; const x = new Float32Array(2048); ears[0].getFloatTimeDomainData(x); return Math.max(...x.map(Math.abs)) }` })
const loud = () => js(`(async () => { let m = 0; for (let i = 0; i < 40; i++) { m = Math.max(m, loud()); await new Promise(f => setTimeout(f, 50)) } return m })()`)
const mouse = (type, x, y, buttons = 0) => say('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !buttons ? 'none' : 'left', buttons, clickCount: 1 })
const click = async (x, y) => { await mouse('mouseMoved', x, y); await sleep(300); await mouse('mousePressed', x, y, 1); await sleep(300); await mouse('mouseReleased', x, y); await sleep(600) }
const drag = async (x, y, x2, y2) => { await mouse('mouseMoved', x, y); await sleep(400); await mouse('mousePressed', x, y, 1); await sleep(400); for (let k = 1; k <= 6; k++) { await mouse('mouseMoved', x + (x2 - x) * k / 6, y + (y2 - y) * k / 6, 1); await sleep(200) } await mouse('mouseReleased', x2, y2); await sleep(1200) }
const touch = (type, ...p) => say('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y]) => ({ x, y })) })
const pull = async (x, y, x2, y2) => { await touch('touchStart', [x, y]); await sleep(120); for (let k = 1; k <= 8; k++) { await touch('touchMove', [x + (x2 - x) * k / 8, y + (y2 - y) * k / 8]); await sleep(120) } await touch('touchEnd'); await sleep(1200) }
const tap = async (x, y) => { await touch('touchStart', [x, y]); await sleep(80); await touch('touchEnd'); await sleep(900) }
// Until there is more to see than one color: the picture gets large.
const drawn = async (name = '') => { if (mode === 'fake') { console.log(await pace(), await js(`document.querySelector('canvas')?.width + ' ' + document.title`)); return } const t = Date.now(); let size = 0; while (Date.now() - t < 500000) { size = (await say('Page.captureScreenshot', { format: 'webp', quality: 45 })).data.length; if (size > 9000) break; await sleep(1500) } console.log('drawn after', Date.now() - t, 'ms, size', size) }
const pace = () => js(`new Promise(f => { let n = 0, t = performance.now(); const g = () => { n++; performance.now() - t > 4000 ? f(n / 4 + ' pictures a second') : requestAnimationFrame(g) }; g() })`)
const go = async (path, wait = 3000) => { await say('Page.navigate', { url: 'http://localhost:4478/' + path }); await sleep(wait); await drawn(); console.log(path, 'says:', await js(`[...document.querySelectorAll('[role=status], output, p')].map(x => x.textContent).join(' | ')`)) }

await say('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false })
await say('Page.navigate', { url: 'http://localhost:4478/walk.pulse' }); await sleep(1000)
console.log('adapter', await js(`navigator.gpu?.requestAdapter().then(a => a ? JSON.stringify([a.info.vendor, a.info.architecture, a.info.description]) : 'none')`))
if (mode === 'real') setInterval(async () => console.log(Date.now() - began, await pace(), await js(`performance.now() + ' ' + document.querySelector('canvas')?.width`)), 40000).unref()
if (mode === 'real') {
  const seen = async name => {
    for (let i = 0; i < 8; i++) {
      const data = await js(`new Promise(f => requestAnimationFrame(() => { const c = document.querySelector('canvas'); f(c.toDataURL('image/webp', 0.5)) }))`)
      console.log(name, i, data?.length)
      if (data?.length > 6000) { console.log(`PICTURE ${name} ${data.split(',')[1]}`); break }
      await sleep(1500)
    }
  }
  await say('Page.navigate', { url: 'http://localhost:4478/' }); await sleep(40000); await seen('real-start')
  await say('Page.navigate', { url: 'http://localhost:4478/?open=walk.pulse' }); await sleep(30000); await seen('real-walk')
  await say('Emulation.setDeviceMetricsOverride', { width: 430, height: 930, deviceScaleFactor: 2, mobile: true }); await sleep(8000); await seen('real-phone')
  chrome.kill(); process.exit(0)
}
console.log('gpu', await (async () => { await go('', 5000); return thrown })())
await shot('start')
if (thrown || (await js(`navigator.gpu.requestAdapter().then(a => !!a)`)) !== true) { chrome.kill(); process.exit(3) }
await go('?open=walk.pulse')
await click(1100, 700)
console.log('loud', await loud(), await pace())
await shot('walk')
await click(214, 20)
await shot('paused')
await drag(262, 418, 262, 382)
console.log('after the mouse:', await kept())
await shot('moved')
await go('?open=walk.pulse')
await shot('again')
console.log('after opening it again:', await kept())
await js('localStorage.clear()')

await say('Emulation.setDeviceMetricsOverride', { width: 430, height: 930, deviceScaleFactor: 2, mobile: true })
await say('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
await go('?open=walk.pulse')
await tap(129, 21)
await shot('phone')
await pull(70, 526, 70, 490)
console.log('after a finger:', await kept())
await shot('phone-moved')
await tap(333, 21)
await shot('phone-mixer')
await tap(333, 21)
await tap(274, 21)
await sleep(500)
await shot('phone-text0')
await touch('touchStart', [115, 344]); await sleep(60); await touch('touchEnd'); await sleep(150); await touch('touchStart', [115, 344]); await sleep(60); await touch('touchEnd'); await sleep(900)
await tap(315, 344)
console.log('field', await js(`document.querySelector('input')?.placeholder ?? 'none'`))
await tap(215, 25)
console.log('at', await js(`document.activeElement.tagName + JSON.stringify(document.activeElement.value ?? '')`))
await say('Input.insertText', { text: ' // sung' }); await sleep(500)
await say('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Backspace', code: '', windowsVirtualKeyCode: 8 }); await say('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Backspace', code: '', windowsVirtualKeyCode: 8 }); await sleep(300)
await js(`document.execCommand('delete')`); await sleep(500)
await shot('phone-writes')
await say('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: '', windowsVirtualKeyCode: 13 }); await say('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: '', windowsVirtualKeyCode: 13 }); await sleep(900)
console.log('after writing with two letters taken back:', await js(`localStorage['file walk.pulse'].split('\\n').slice(15, 18).join('\\n')`), await js(`!!document.querySelector('input')`))
chrome.kill()
process.exit(0)
