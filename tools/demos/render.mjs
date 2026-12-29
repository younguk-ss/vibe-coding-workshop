/* 예시 영상 만들기: node render.mjs <저장 폴더> <still|video> [id…]
   브라우저(Chrome)로 장면을 한 장씩 찍고, ffmpeg로 mp4를 만든다. 마지막 부분은 처음과 겹쳐 이어지게 한다. */
import { spawn, execFileSync } from 'node:child_process'; import { writeFileSync, mkdirSync, mkdtempSync, rmSync, createReadStream, existsSync } from 'node:fs'; import { createServer } from 'node:http'; import { tmpdir } from 'node:os'; import { dirname, join, extname } from 'node:path'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), [out, mode, ...want] = process.argv.slice(2), FPS = 30, FF = process.env.FFMPEG || 'ffmpeg';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = u.startsWith('/covers/') ? join(process.env.COVERS || here, u.slice(8)) : join(here, u); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); createReadStream(f).pipe(r); }); await new Promise(r => srv.listen(0, r));
const dir = mkdtempSync(tmpdir() + '/shot-'), port = 9900 + Math.floor(Math.random() * 90000 % 9000);
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--hide-scrollbars', '--no-first-run', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' });
const bye = c => { try { ch.kill(); } catch {} srv.close(); process.exit(c); };
try {
  for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${port}/json/version`); break; } catch { await new Promise(r => setTimeout(r, 150)); } }
  const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(), ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0; const wait = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)(d); wait.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') console.log('오류', JSON.stringify(d.params.exceptionDetails).slice(0, 600)); else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') console.log('콘솔', JSON.stringify(d.params.args).slice(0, 400)); };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const js = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'js'); return r.result?.result?.value; };
  await send('Page.enable'); await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 640, height: 400, deviceScaleFactor: 1.5, mobile: false }); await send('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/stage.html` });
  for (let i = 0; i < 100 && !(await js('window.ready===true')); i++) await new Promise(r => setTimeout(r, 100));
  const ids = want.length ? want : await js('window.ids'); mkdirSync(out, { recursive: true });
  const snap = async (t, f, q = 96) => { await js(`seek(${t})`); const r = await send('Page.captureScreenshot', { format: f.endsWith('png') ? 'png' : 'jpeg', ...(f.endsWith('png') ? {} : { quality: q }) }); writeFileSync(f, Buffer.from(r.result.data, 'base64')); };
  for (const d of ids) {
    const t0 = Date.now(), m = await js(`load(${JSON.stringify(d)})`);
    if (mode === 'still') { if (process.env.AT) for (const t of process.env.AT.split(',').map(Number)) await snap(t, `${out}/${d}-${t}.png`); else await snap(m.poster, `${out}/${d}-0.png`); console.log(d, `${Date.now() - t0}ms`); continue; }
    const tmp = mkdtempSync(tmpdir() + '/fr-'), N = Math.round(m.T * FPS), X = Math.round(m.xf * FPS); for (let i = 0; i < N + X; i++) await snap(i / FPS, `${tmp}/${String(i).padStart(4, '0')}.jpg`, 97);
    /* 끝 X장을 처음 X장과 겹쳐 이어 붙인다 */
    const flt = X ? `[0:v]split[a][b];[a]trim=start_frame=${X}:end_frame=${N + X},setpts=PTS-STARTPTS,fps=${FPS}[m];[b]trim=end_frame=${X},setpts=PTS-STARTPTS,fps=${FPS}[h];[m][h]xfade=transition=fade:duration=${X / FPS}:offset=${(N - X) / FPS},format=yuv420p[v]` : '[0:v]format=yuv420p[v]';
    execFileSync(FF, ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${tmp}/%04d.jpg`, '-filter_complex', flt, '-map', '[v]', '-c:v', 'libx264', '-preset', 'slow', '-threads', '3', '-crf', process.env.CRF || (['game3d', 'map'].includes(d) ? '25' : '20'), '-profile:v', 'high', '-tune', 'animation', '-movflags', '+faststart', '-an', `${out}/${d}.mp4`]);
    /* 첫 장면 그림: 영상의 첫 장(X번째 프레임)과 같아야 깜박이지 않는다 */
    execFileSync(FF, ['-y', '-loglevel', 'error', '-i', `${tmp}/${String(X).padStart(4, '0')}.jpg`, '-c:v', 'libwebp', '-quality', '82', `${out}/${d}.webp`]);
    rmSync(tmp, { recursive: true }); console.log(d, `${N}장`, `${Date.now() - t0}ms`);
  }
  bye(0);
} catch (e) { console.log(e.message); bye(1); }
