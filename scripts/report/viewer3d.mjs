// 보고서 안의 3D 뷰어(view: "model" 도판). data.json 의 부재(윤곽 + 높이)를 three.js 로 그린다(ADR-0061).
// three.js 는 판을 고정해 CDN 에서 받는다. 뷰어 도판이 없는 보고서에는 아무것도 더하지 않는다.
// view: [방위각, 내려보는 각](라디안, 없으면 앞 왼쪽). 설명할 자리가 처음 화면에 보이게 고른다.
// 부재: { id, label, info?, outline: [[x,y]…], z: [아래, 위], tone, floor?, from?, to?, group? }  길이 m, 평면은 y 위쪽이 +, z 는 높이.

export const TONES = {
  a: [0xf2a65a, 0xf2a65a], b: [0x6f9fd8, 0x6f9fd8], c: [0xa9cf9b, 0x94bd86], d: [0xd9b8e0, 0xb893c2],
  slab: [0xb4bbc3, 0x8d95a0], wall: [0xc3c9d0, 0xaab2bc], column: [0x4b515a, 0xd5dae0], core: [0x7b828c, 0x8b939e],
  glass: [0x9cc7e8, 0x9cc7e8], service: [0xc98bb9, 0xc98bb9], accent: [0xd8483e, 0xe3655c], ghost: [0xdee3e8, 0x3a3f47], ground: [0xe6e9ec, 0x24272c],
};
export const CLEAR = { glass: 0.3, ghost: 0.25 };
const SRC = 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.min.js';
const SRI = 'sha384-5UGTcMIxVUKFeJH0zOS3lqMAZNBG+fCXJbi3UglUq6ABO4MQJu6rxNa+MPP+qtwq';

const num = Number.isFinite;

// 형식 검사. 문제 목록을 돌려준다.
export function modelProblems(f, at) {
  const P = [];
  const need = (c, m) => c || P.push(`${at} ${m}`);
  const m = f.model;
  need(m && Array.isArray(m.parts) && m.parts.length, 'model.parts 가 비었다');
  if (P.length) return P;
  const steps = m.steps || [];
  need(steps.every((s) => num(s.n) && s.text), 'model.steps 는 { n, text }');
  need(steps.every((s, i) => !i || s.n > steps[i - 1].n), 'model.steps 의 n 은 커지는 순서');
  need(m.view === undefined || (Array.isArray(m.view) && m.view.length === 2 && m.view.every(num)), 'model.view 는 [방위각, 내려보는 각] 라디안');
  const groups = new Set((m.groups || []).map((g) => g.id));
  need((m.groups || []).every((g) => g.id && g.label), 'model.groups 는 { id, label, on }');
  need((m.legend || []).every((l) => TONES[l.tone] && l.label), 'model.legend 는 { tone, label }');
  m.parts.forEach((p, i) => {
    const w = `model.parts[${i}] (${p.id || '?'})`;
    need(p.id && p.label, `${w} id 와 label 이 필요하다`);
    need(Array.isArray(p.outline) && p.outline.length >= 3 && p.outline.every((q) => Array.isArray(q) && q.length === 2 && q.every(num)), `${w} outline 은 점 3개 이상`);
    need(Array.isArray(p.z) && p.z.length === 2 && p.z.every(num) && p.z[1] > p.z[0], `${w} z 는 [아래, 위]`);
    need(TONES[p.tone], `${w} tone 은 ${Object.keys(TONES).join('/')}`);
    need(p.floor === undefined || (Number.isInteger(p.floor) && p.floor >= 1), `${w} floor 는 1 이상의 정수`);
    need(!p.group || groups.has(p.group), `${w} group ${p.group} 이 groups 에 없다`);
    need((p.from === undefined && p.to === undefined) || steps.length, `${w} from·to 를 쓰려면 steps 가 필요하다`);
  });
  return P;
}

const json = (x) => JSON.stringify(x).replace(/</g, '\\u003c');

export const modelHtml = (f, esc) => `<div class="v3" data-v3>
<div class="v3-view"><canvas role="img" aria-label="${esc(f.id)} 3D 모델. 옆으로 밀면 돌아간다"></canvas><div class="v3-key"></div><div class="v3-btns"></div><div class="v3-info" aria-live="polite" hidden></div><p class="v3-wait">3D를 불러오는 중</p></div>
<div class="v3-ctl"></div>
<script type="application/json">${json(f.model)}</script>
</div>`;

export const VIEWER_CSS = `<style>
  .v3 { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-card); overflow: hidden; }
  .v3-view { position: relative; height: min(420px, 70vh); }
  .v3 canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: pan-y; display: block; }
  .v3-key { position: absolute; left: 12px; top: 10px; font-size: 13px; line-height: 1.5; color: var(--text-secondary); pointer-events: none; }
  .v3-key span { display: block; } .v3-key i { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }
  .v3-btns { position: absolute; right: 10px; top: 10px; display: flex; gap: 4px; }
  .v3 button { font: inherit; font-size: 14px; color: var(--text); background: var(--surface); border: 1px solid var(--border-strong); border-radius: var(--radius); min-height: 44px; min-width: 44px; padding: 0 10px; cursor: pointer; }
  .v3 button[aria-pressed="true"] { background: var(--accent); color: var(--on-accent); border-color: var(--accent); }
  .v3 button:focus-visible, .v3 input:focus-visible { outline: 2px solid var(--fig-accent, #257de0); outline-offset: 2px; }
  .v3-info { position: absolute; left: 10px; bottom: 10px; max-width: calc(100% - 20px); background: var(--surface); border: 1px solid var(--border-strong); border-radius: var(--radius); padding: 6px 12px; font-size: 14px; line-height: 1.5; }
  .v3-info[hidden], .v3-wait[hidden] { display: none; } .v3-info b, .v3-info span { display: block; } .v3-info span { color: var(--text-secondary); }
  .v3-wait { position: absolute; inset: 45% 16px auto; text-align: center; margin: 0; font-size: 14px; color: var(--text-muted); }
  .v3-ctl { padding: 4px 14px 8px; border-top: 1px solid var(--border); font-size: 14px; } .v3-ctl:empty { display: none; }
  .v3-line { min-height: 44px; padding-top: 8px; } .v3-line b { font-weight: 500; color: var(--text-muted); margin-right: 8px; }
  .v3-row { display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; gap: 8px; align-items: center; margin-bottom: 6px; } .v3-row.cut { grid-template-columns: 72px minmax(0, 1fr) auto; }
  .v3-row input { width: 100%; height: 44px; margin: 0; accent-color: #257de0; } .v3-tog { display: flex; gap: 4px; }
  .v3.big { position: fixed; inset: 0; z-index: 50; border-radius: 0; border: 0; display: flex; flex-direction: column; } .v3.big .v3-view { flex: 1; height: auto; min-height: 0; } .v3.big canvas { touch-action: none; }
</style>`;

// 브라우저에서 도는 코드. 문자열로 보고서에 한 번만 넣는다.
function client(TONES, CLEAR, SRC, SRI) {
  let lib;
  const load = () => (lib ||= new Promise((ok, no) => {
    const s = document.createElement('script');
    Object.assign(s, { src: SRC, integrity: SRI, crossOrigin: 'anonymous', onload: ok, onerror: no });
    document.head.append(s);
  }));
  const dark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

  function start(root) {
    const T = window.THREE, q = (s) => root.querySelector(s), cv = q('canvas'), info = q('.v3-info');
    const M = JSON.parse(q('script').textContent), steps = M.steps || [], top = Math.max(1, ...M.parts.map((p) => p.floor || 1));
    let si = steps.length - 1, cut = top, sel = null;
    const on = Object.fromEntries((M.groups || []).map((g) => [g.id, g.on !== false]));
    const R = new T.WebGLRenderer({ canvas: cv, antialias: true }), S = new T.Scene(), cam = new T.PerspectiveCamera(35, 1, 0.5, 4000);
    R.setPixelRatio(Math.min(devicePixelRatio, 2));
    const sun = new T.DirectionalLight(0xffffff, 1.9); sun.position.set(-3, 6, 4); S.add(new T.HemisphereLight(0xffffff, 0x9aa3ad, 2.1), sun);
    // 평면 (x, y), 높이 z → 장면 (x, z, -y). 남쪽(y 작은 쪽)이 앞이다.
    const items = M.parts.map((p) => {
      const g = new T.ExtrudeGeometry(new T.Shape(p.outline.map(([x, y]) => new T.Vector2(x, y))), { depth: p.z[1] - p.z[0], bevelEnabled: false });
      g.rotateX(-Math.PI / 2); g.translate(0, p.z[0], 0);
      const o = CLEAR[p.tone] || p.alpha || 1, m = new T.Mesh(g, new T.MeshLambertMaterial({ transparent: o < 1, opacity: o, depthWrite: o >= 1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
      m.add(new T.LineSegments(new T.EdgesGeometry(g, 20), new T.LineBasicMaterial({ transparent: true, opacity: o < 1 ? 0.25 : 0.55 })));
      m.userData = p; S.add(m); return m;
    });
    const box = new T.Box3(); items.forEach((m) => box.expandByObject(m));
    const mid = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()).length();
    const V = { 입체: M.view || [-0.62, 0.5], 위: [0, 1.5607], 정면: [0, 0.06] };
    let [az, tilt] = V.입체, far = size * 1.75; const at = mid.clone();
    const seen = (p) => (!p.floor || p.floor <= cut) && (!p.group || on[p.group]) && (!steps.length || (steps[si].n >= (p.from ?? -Infinity) && steps[si].n <= (p.to ?? Infinity)));
    function draw() {
      const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
      R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
      const k = far * Math.max(1, 1.1 / cam.aspect);
      cam.position.set(at.x + k * Math.cos(tilt) * Math.sin(az), at.y + k * Math.sin(tilt), at.z + k * Math.cos(tilt) * Math.cos(az)); cam.lookAt(at); R.render(S, cam);
    }
    let raf = 0; const later = () => { raf ||= requestAnimationFrame(() => { raf = 0; draw(); }); };
    function paint() {
      const d = dark() ? 1 : 0; S.background = new T.Color(d ? 0x1d2024 : 0xffffff);
      for (const m of items) { const p = m.userData; m.visible = seen(p); m.material.color.set(sel === p.id ? 0x257de0 : TONES[p.tone][d]); m.children[0].material.color.set(d ? 0x0e1013 : 0x3a3f47); }
      const s = items.find((m) => m.visible && m.userData.id === sel)?.userData; info.hidden = !s; info.replaceChildren(...(s ? [el('b', { textContent: s.label }), el('span', { textContent: s.info || '' })] : []));
      if (steps.length) { line.replaceChildren(el('b', { textContent: steps[si].n }), steps[si].text); range.value = si; }
      if (top > 1) cutText.textContent = cut === top ? '전체 층' : cut + '층까지';
      later();
    }
    q('.v3-key').replaceChildren(...(M.legend || []).map((l) => { const i = el('i'); i.style.background = '#' + TONES[l.tone][0].toString(16).padStart(6, '0'); return el('span', {}, i, l.label); }));
    const big = el('button', { type: 'button', textContent: '크게', onclick: () => { const b = root.classList.toggle('big'); big.textContent = b ? '닫기' : '크게'; document.body.style.overflow = b ? 'hidden' : ''; later(); } });
    q('.v3-btns').append(...Object.keys(V).map((k) => el('button', { type: 'button', textContent: k, onclick: () => { [az, tilt] = V[k]; far = size * 1.75; at.copy(mid); later(); } })), big);
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('big')) big.click(); });
    const ctl = q('.v3-ctl'), line = el('div', { className: 'v3-line' }), cutText = el('span');
    const go = (n) => { si = Math.min(steps.length - 1, Math.max(0, n)); sel = null; paint(); };
    const range = el('input', { type: 'range', min: 0, max: Math.max(0, steps.length - 1), ariaLabel: '기록 줄', oninput: () => go(+range.value) });
    if (steps.length) ctl.append(line, el('div', { className: 'v3-row' }, el('button', { type: 'button', textContent: '‹', ariaLabel: '앞 줄', onclick: () => go(si - 1) }), range, el('button', { type: 'button', textContent: '›', ariaLabel: '다음 줄', onclick: () => go(si + 1) })));
    const togs = el('div', { className: 'v3-tog' }, ...(M.groups || []).map((g) => { const b = el('button', { type: 'button', textContent: g.label, onclick: () => { on[g.id] = !on[g.id]; b.setAttribute('aria-pressed', on[g.id]); paint(); } }); b.setAttribute('aria-pressed', on[g.id]); return b; }));
    if (top > 1) { const c = el('input', { type: 'range', min: 1, max: top, value: top, ariaLabel: '몇 층까지 볼지', oninput: () => { cut = +c.value; paint(); } }); c.value = top; ctl.append(el('div', { className: 'v3-row cut' }, cutText, c, togs)); } else if (togs.children.length) ctl.append(togs);

    const P = new Map(); let moved = 0, pin = 0; const zoom = (k) => { far = Math.min(size * 5, Math.max(size * 0.3, far * k)); };
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) moved = 0; pin = 0; });
    cv.addEventListener('pointermove', (e) => {
      const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; P.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
      if (P.size === 1) { az -= dx * 0.008; if (e.pointerType === 'mouse' || root.classList.contains('big')) tilt = Math.min(1.5607, Math.max(-0.1, tilt + dy * 0.008)); }
      else { const [a, b] = [...P.values()], r = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pin) zoom(pin / r); pin = r; const f = (far / cv.clientHeight) * 0.32; at.x -= dx * Math.cos(az) * f; at.z += dx * Math.sin(az) * f; at.y += dy * f; }
      later();
    });
    const ray = new T.Raycaster();
    const up = (e) => {
      const tap = P.size === 1 && moved < 8 && e.type === 'pointerup'; P.delete(e.pointerId); pin = 0; if (!tap) return;
      const r = cv.getBoundingClientRect(); ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cam);
      const hit = ray.intersectObjects(items.filter((m) => m.visible), false).find((h) => h.object.material.opacity >= 1 || h.object.userData.group); sel = hit && hit.object.userData.id !== sel ? hit.object.userData.id : null; paint();
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => { if (!e.ctrlKey && !root.classList.contains('big')) return; e.preventDefault(); zoom(Math.exp(e.deltaY * 0.001)); later(); }, { passive: false });
    const ro = new ResizeObserver(later); ro.observe(q('.v3-view'));
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint); new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['data-theme'] });
    q('.v3-wait').hidden = true; paint();
  }
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; io.unobserve(e.target); const w = e.target.querySelector('.v3-wait');
    load().then(() => start(e.target)).catch(() => { w.textContent = '3D를 불러오지 못했습니다. 이 기기에서는 다른 그림으로 보세요.'; w.hidden = false; });
  }), { rootMargin: '400px' });
  document.querySelectorAll('[data-v3]').forEach((r) => io.observe(r));
}

export const viewerScript = () => `<script>(${client.toString()})(${json(TONES)},${json(CLEAR)},${json(SRC)},${json(SRI)})</script>`;
export const hasModel = (d) => (d.figures || []).some((f) => f.view === 'model');
