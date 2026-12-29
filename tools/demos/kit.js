/* 공통 도구: 시간표(k)로 값을 움직이고, 마우스 포인터를 그린다 */
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, p) => a + (b - a) * p;
export const ease = {
  io: x => (x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2), out: x => 1 - (1 - x) ** 3, in: x => x ** 3, lin: x => x,
  back: x => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2,
};
/* k(t, [[초, 값], …]) — 값은 숫자나 배열 */
export function k(t, fr, e = 'io') {
  if (t <= fr[0][0]) return fr[0][1];
  for (let i = 1; i < fr.length; i++) if (t <= fr[i][0]) {
    const [t0, a] = fr[i - 1], [t1, b] = fr[i], p = ease[e]((t - t0) / (t1 - t0 || 1));
    return Array.isArray(a) ? a.map((v, j) => mix(v, b[j], p)) : mix(a, b, p);
  }
  return fr[fr.length - 1][1];
}
export const on = (t, a, d = .35, e = 'out') => ease[e](clamp((t - a) / d));
export const put = (el, { x = 0, y = 0, s = 1, r = 0, o }) => { el.style.transform = `translate(${x}px,${y}px) rotate(${r}deg) scale(${s})`; if (o !== undefined) el.style.opacity = o; };
export const $ = (el, s) => el.querySelector(s);
export const $$ = (el, s) => [...el.querySelectorAll(s)];
export const CUR = '<div class="cur"><i></i><svg viewBox="0 0 28 34"><path d="M4 2.5v23.6l6-5.4 4.2 9.9 4.6-2-4.2-9.7h8.4z" fill="#111" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg></div>';
/* 포인터: path = [[초,[x,y]],…], clicks = [초,…] */
export function cursor(el, t, path, clicks = []) {
  const c = $(el, '.cur'), [x, y] = k(t, path); let press = 0, ring = 0, hit = -1;
  clicks.forEach(q => { press = Math.max(press, 1 - Math.abs(clamp((t - q) / .12, -1, 1))); if (t >= q && t < q + .5) { ring = (t - q) / .5; hit = q; } });
  c.style.transform = `translate(${x}px,${y}px)`; c.querySelector('svg').style.transform = `scale(${1 - press * .16})`;
  const i = c.querySelector('i'); i.style.opacity = hit < 0 ? 0 : (1 - ring) * .5; const h = hit < 0 ? [x, y] : k(hit, path); i.style.transform = `translate(${h[0] - x}px,${h[1] - y}px) translate(-50%,-50%) scale(${.3 + ring * 1.2})`;
}
export const num = (v, d = 0) => v.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const mid = (el, s, dx = 0, dy = 0) => { const r = (typeof s === 'string' ? $(el, s) : s).getBoundingClientRect(); return [r.left + r.width / 2 + dx, r.top + r.height / 2 + dy]; };
export const type = (str, t, a, cps = 9) => { const n = Math.floor(clamp((t - a) * cps, 0, str.length)); return str.slice(0, n) + (t > a - .3 && n < str.length ? '<u class="caret"></u>' : ''); };
/* 3D 그림글자: Microsoft Fluent Emoji (MIT) */
export const em = (code, cls = '') => `<img class="em ${cls}" src="https://cdn.jsdelivr.net/npm/@lobehub/fluent-emoji-3d@1.1.0/assets/${code}.webp" alt="">`;
