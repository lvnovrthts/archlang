// 시험 뷰어(viewer.html)의 브라우저 코드. gen.mjs 가 이 함수의 소스를 viewer.html 에 그대로 넣는다(함수 밖 이름을 쓰지 않는다).
// 카메라 하나로 모든 뷰를 만든다: 그림판(자르는 면 또는 기준면) 위의 틀 + 그림판까지 거리 D + 눈의 어긋남.
// D 가 아주 크면(1500 m) 평행 투영과 같아지고, D 를 줄이면 그림판의 크기를 지킨 채 투시가 된다(돌리 줌). 그래서 평행 ⇄ 투시가 이어진다.
export function client(M, cutPart, kindOf) {
  const T = window.THREE, $ = (id) => document.getElementById(id);
  const cv = $('cv'), view = $('view');
  const R = new T.WebGLRenderer({ canvas: cv, antialias: true });
  R.localClippingEnabled = true; R.setPixelRatio(Math.min(devicePixelRatio, 2));
  const S = new T.Scene(); S.background = new T.Color(0xffffff);
  S.add(new T.AmbientLight(0xffffff, 2.3));
  const sun = new T.DirectionalLight(0xffffff, 1.1); sun.position.set(-4, -7, 10); S.add(sun);
  const cam = new T.PerspectiveCamera(30, 1, 0.1, 5000);
  const plane = new T.Plane(new T.Vector3(0, 1, 0), -2.6), CLIP = [plane];
  const TONE = { a: 0xfbe4cf, b: 0xdce8f6, c: 0xe2efdc, d: 0xefe3f3, slab: 0xe9ecef, wall: 0xf5f6f8, column: 0xcfd4da, core: 0xdde1e6, glass: 0xbcd9ee, service: 0xeadbe6, ghost: 0xffffff, ground: 0xeceff2, accent: 0xf3c9c5 };
  const FILL = { solid: 0x3b4149, ground: 0xa7aeb6, furniture: 0xffffff, plant: 0xdcebd8, opening: null };
  const INK = { solid: [0x111418, 1], ground: [0x111418, 1], opening: [0x2b3138, 0.45], furniture: [0x6b737d, 0.35], plant: [0x6b737d, 0.35] };
  const meshes = M.parts.map((p) => {
    const g = new T.ExtrudeGeometry(new T.Shape(p.outline.map(([x, y]) => new T.Vector2(x, y))), { depth: p.z[1] - p.z[0], bevelEnabled: false });
    g.translate(0, 0, p.z[0]);
    const glass = p.tone === 'glass', soil = p.id === 'SOIL';
    const mat = new T.MeshLambertMaterial({ color: TONE[p.tone] ?? 0xffffff, clippingPlanes: CLIP, side: T.DoubleSide, transparent: glass, opacity: glass ? 0.35 : 1, depthWrite: !glass, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const m = new T.Mesh(g, mat);
    if (!soil) m.add(new T.LineSegments(new T.EdgesGeometry(g, 30), new T.LineBasicMaterial({ color: 0x4a525c, clippingPlanes: CLIP, transparent: true, opacity: glass || p.group === 'fur' ? 0.35 : 0.85 })));
    m.userData = p; S.add(m); return m;
  });
  const capG = new T.Group(); S.add(capG);
  const handle = new T.LineSegments(new T.BufferGeometry(), new T.LineDashedMaterial({ color: 0x257de0, dashSize: 0.3, gapSize: 0.2 })); S.add(handle);

  // ---- 상태와 뷰 ----
  const FAR = 1500, st = { view: 'axon', persp: false, cutY: 2.6, cutZ: 3.6, fill: true, fur: true, eyeX: 5, eyeZ: 4.2, az: 0.52, al: 0.52, zoom: 1 };
  const W = [-0.3, 10.3], Zr = [-1.9, 9.5], Yr = [-1.9, 6.1];
  const VIEWS = {
    plan: { label: '평면', cut: () => ({ axis: 'z', c: st.cutZ, side: -1 }), F: [0, 0, -1], U: [0, 1, 0], center: () => [5, 2.1, st.cutZ], hw: 5.3, hh: 4.1, Dp: 10 },
    section: { label: '단면', cut: () => ({ axis: 'y', c: st.cutY, side: 1 }), F: [0, 1, 0], U: [0, 0, 1], center: () => [5, st.cutY, 3.8], hw: 5.3, hh: 5.8, Dp: 6, eye: true },
    elevation: { label: '입면', cut: () => null, F: [0, 1, 0], U: [0, 0, 1], center: () => [5, -1.8, 3.8], hw: 5.3, hh: 5.8, Dp: 8 },
    axon: { label: '축측', cut: () => ({ axis: 'y', c: st.cutY, side: 1 }), F: null, U: null, center: () => [5, (st.cutY + 6) / 2, 3.6], hw: 6.6, hh: 6.6, Dp: 16 },
  };
  const dirOf = () => { const v = [Math.sin(st.az) * Math.cos(st.al), -Math.cos(st.az) * Math.cos(st.al), Math.sin(st.al)]; return { F: v.map((a) => -a), U: [-Math.sin(st.al) * Math.sin(st.az), Math.sin(st.al) * Math.cos(st.az), Math.cos(st.al)] }; };
  function target() {
    const V = VIEWS[st.view], d = V.F ? { F: V.F, U: V.U } : dirOf(), c = V.center(), D = st.persp ? V.Dp : FAR;
    const eu = st.persp && V.eye ? st.eyeX - c[0] : 0, ev = st.persp && V.eye ? st.eyeZ - c[2] : 0;
    return { F: d.F, U: d.U, C: c, hw: V.hw * st.zoom, hh: V.hh * st.zoom, logD: Math.log(D), eu, ev };
  }
  let cur = target(), anim = null;
  const lerp = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : a + (b - a) * t);
  const V3 = (a) => new T.Vector3(...a);

  function place(k) {
    const F = V3(k.F).normalize(), U0 = V3(k.U), U = U0.sub(F.clone().multiplyScalar(U0.dot(F))).normalize(), Rv = F.clone().cross(U);
    const D = Math.exp(k.logD), w = cv.clientWidth, h = cv.clientHeight, asp = w / h;
    let hh = k.hh, hw = hh * asp; if (hw < k.hw) { hw = k.hw; hh = hw / asp; }
    const E = V3(k.C).sub(F.clone().multiplyScalar(D)).add(Rv.clone().multiplyScalar(k.eu)).add(U.clone().multiplyScalar(k.ev));
    cam.position.copy(E); cam.up.copy(U); cam.lookAt(E.clone().add(F)); cam.updateMatrixWorld();
    const n = Math.max(0.05, D - 30), f = D + 60, s = n / D;
    cam.projectionMatrix.makePerspective((-k.eu - hw) * s, (-k.eu + hw) * s, (-k.ev + hh) * s, (-k.ev - hh) * s, n, f);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    return { hh, D, E };
  }

  // ---- 자른 면: 부재마다 cutPart 로 다각형을 구해 채우고, 굵은 띠로 테두리를 그린다 ----
  const flat = (color, o = 1) => new T.MeshBasicMaterial({ color, side: T.DoubleSide, transparent: o < 1, opacity: o, depthWrite: o >= 1 });
  function caps(hh) {
    capG.children.forEach((o) => o.geometry.dispose()); capG.clear();
    const cut = VIEWS[st.view].cut(); if (!cut || !st.fill) return 0;
    const e = cut.side * 0.004, to3 = cut.axis === 'z' ? ([u, v], o = 0) => [u, v, cut.c + e + o] : cut.axis === 'y' ? ([u, v], o = 0) => [u, cut.c + e + o, v] : ([u, v], o = 0) => [cut.c + e + o, u, v];
    const lw = hh * 0.011; let n = 0;
    for (const m of meshes) {
      const p = m.userData; if (!m.visible) continue; const k = kindOf(p);
      for (const poly of cutPart(p, cut.axis, cut.c)) {
        n++;
        if (FILL[k] != null) {
          const g = new T.ShapeGeometry(new T.Shape(poly.map(([u, v]) => new T.Vector2(u, v)))), a = g.attributes.position;
          for (let i = 0; i < a.count; i++) a.setXYZ(i, ...to3([a.getX(i), a.getY(i)]));
          capG.add(new T.Mesh(g, flat(FILL[k])));
        }
        const [ink, wk] = INK[k], wdt = lw * wk, pos = [];
        for (let i = 0; i < poly.length; i++) {
          const A = poly[i], B = poly[(i + 1) % poly.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 1e-6) continue;
          const tx = (B[0] - A[0]) / L, ty = (B[1] - A[1]) / L, nx = -ty * wdt / 2, ny = tx * wdt / 2, ex = tx * wdt / 2, ey = ty * wdt / 2;
          const q = [[A[0] - ex + nx, A[1] - ey + ny], [B[0] + ex + nx, B[1] + ey + ny], [B[0] + ex - nx, B[1] + ey - ny], [A[0] - ex - nx, A[1] - ey - ny]].map((x) => to3(x, e));
          pos.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
        }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); capG.add(new T.Mesh(g, flat(ink)));
      }
    }
    return n;
  }
  function setPlane() {
    const cut = VIEWS[st.view].cut();
    if (!cut) { plane.normal.set(0, 1, 0); plane.constant = 1e4; handle.visible = false; return; } // 입면: 아무것도 자르지 않는다
    const nrm = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[cut.axis].map((v) => v * cut.side);
    plane.normal.set(...nrm); plane.constant = -cut.side * cut.c;
    // 축측에서는 자르는 면의 테두리를 파란 점선으로 보인다
    const r = cut.axis === 'y' ? [[W[0], cut.c, Zr[0]], [W[1], cut.c, Zr[0]], [W[1], cut.c, Zr[1]], [W[0], cut.c, Zr[1]]] : [[W[0], Yr[0], cut.c], [W[1], Yr[0], cut.c], [W[1], Yr[1], cut.c], [W[0], Yr[1], cut.c]];
    handle.geometry.dispose(); handle.geometry = new T.BufferGeometry().setFromPoints([0, 1, 1, 2, 2, 3, 3, 0].map((i) => V3(r[i]))); handle.computeLineDistances();
    handle.visible = st.view === 'axon' || (st.persp && st.view !== 'section');
  }

  // ---- 위치도(왼쪽 위): 평면 뷰에서는 남쪽에서 본 높이 띠, 나머지는 평면 띠 ----
  const key = $('key'), walls = M.parts.filter((p) => p.tone === 'wall' && p.z[1] > 0.5), slabs = M.parts.filter((p) => p.tone === 'slab' || /^[abcd]$/.test(p.tone));
  const ext = (p) => { const xs = p.outline.map((q) => q[0]), ys = p.outline.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  function drawKey(info) {
    const k = 11, plan = st.view === 'plan', H = plan ? (Zr[1] - Zr[0]) * k : (Yr[1] - Yr[0]) * k, Wd = (W[1] - W[0]) * k;
    const X = (x) => ((x - W[0]) * k).toFixed(1), Yp = (y) => ((Yr[1] - y) * k).toFixed(1), Zp = (z) => ((Zr[1] - z) * k).toFixed(1);
    let s = `<rect x="0" y="0" width="${Wd}" height="${H}" fill="#fff" fill-opacity=".9"/>`;
    if (plan) {
      for (const p of slabs) { const e = ext(p); s += `<line x1="${X(e[0])}" x2="${X(e[2])}" y1="${Zp(p.z[1])}" y2="${Zp(p.z[1])}" stroke="#8a929c" stroke-width="1.4"/>`; }
      s += `<line x1="0" x2="${Wd}" y1="${Zp(0)}" y2="${Zp(0)}" stroke="#8a929c"/>`;
      s += `<line x1="0" x2="${Wd}" y1="${Zp(st.cutZ)}" y2="${Zp(st.cutZ)}" stroke="#257de0" stroke-width="2"/><text x="3" y="${Zp(st.cutZ) - 4}" fill="#257de0">z ${st.cutZ.toFixed(2)}</text>`;
      if (st.persp) s += `<circle cx="${X(5)}" cy="${Math.max(6, +Zp(st.cutZ + info.D))}" r="3.5" fill="#257de0"/>`;
    } else {
      for (const p of walls) { const e = ext(p); s += `<rect x="${X(e[0])}" y="${Yp(e[3])}" width="${((e[2] - e[0]) * k).toFixed(1)}" height="${((e[3] - e[1]) * k).toFixed(1)}" fill="#8a929c"/>`; }
      const c = VIEWS[st.view].cut();
      if (c) { s += `<line x1="0" x2="${Wd}" y1="${Yp(c.c)}" y2="${Yp(c.c)}" stroke="#257de0" stroke-width="2"/><path d="M${X(9.6)} ${+Yp(c.c) - 9} l-4 -7 h8 z" fill="#257de0"/>`; }
      if (st.persp && VIEWS[st.view].eye) s += `<circle cx="${X(st.eyeX)}" cy="${Math.min(H - 4, +Yp(st.cutY - info.D))}" r="3.5" fill="#257de0"/>`;
      if (st.view === 'elevation') s += `<path d="M${X(5)} ${H - 2} l-5 -8 h10 z" fill="#257de0"/>`;
    }
    key.setAttribute('viewBox', `0 0 ${Wd} ${H}`); key.style.aspectRatio = `${Wd} / ${H}`; key.innerHTML = s;
  }

  // ---- 그리기 ----
  let raf = 0; const later = () => { raf ||= requestAnimationFrame(frame); };
  function frame(t) {
    raf = 0;
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    R.setSize(w, h, false);
    if (anim) { const u = Math.min(1, (t - anim.t0) / 550), e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2; cur = Object.fromEntries(Object.keys(anim.to).map((k) => [k, lerp(anim.from[k], anim.to[k], e)])); if (u >= 1) anim = null; else later(); }
    const info = place(cur);
    for (const m of meshes) m.visible = st.fur || m.userData.group !== 'fur';
    const n = caps(info.hh); drawKey(info);
    R.render(S, cam);
    const c = VIEWS[st.view].cut(), deg = (2 * Math.atan(info.hh / info.D) * 180) / Math.PI;
    const F = cur.F.map((v) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2));
    $('cam').textContent = (info.D > 500 ? `투영 평행 · 보는 방향 (${F.join(', ')}) · 틀 높이 ${(2 * info.hh).toFixed(1)} m · ` : `투영 투시 · 눈 (${info.E.x.toFixed(1)}, ${info.E.y.toFixed(1)}, ${info.E.z.toFixed(1)}) · 세로 화각 ${deg.toFixed(0)}° · 그림판까지 ${info.D.toFixed(1)} m · `) + (c ? `자르는 면 ${c.axis} = ${c.c.toFixed(2)} (${c.axis === 'z' ? '아래' : '북쪽'}를 남김) · 자른 다각형 ${n}개` : '자르지 않음');
    window.__v = { view: st.view, persp: st.persp, caps: n, cut: c, anim: !!anim };
  }
  function go(next = {}, now = false) { Object.assign(st, next); setPlane(); const to = target(); if (now) { cur = to; anim = null; } else anim = { from: cur, to, t0: performance.now() }; ui(); later(); }

  // ---- 조작 ----
  const rooms = M.rooms;
  function cutLabel() {
    if (st.view === 'plan') {
      const zone = (r) => rooms.filter((q) => q.범위 === r && q.z <= st.cutZ + 1e-6).sort((a, b) => b.z - a.z)[0];
      const say = (name, r, base) => { const q = zone(r), z = q ? q.z : base; return `${name} ${q ? q.이름 : '바닥'} ${z.toFixed(2)} + ${(st.cutZ - z).toFixed(2)}`; };
      return `z ${st.cutZ.toFixed(2)} m · ${say('서쪽', 'H1', 0)} · ${say('동쪽', 'H2', -1.35)}`;
    }
    return st.view === 'elevation' ? '입면은 자르지 않는다' : `y ${st.cutY.toFixed(2)} m · 북쪽을 본다`;
  }
  const range = $('cut'), btns = [...document.querySelectorAll('#views button')];
  function ui() {
    btns.forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === st.view && (b.dataset.p === '1') === st.persp));
    const plan = st.view === 'plan';
    Object.assign(range, plan ? { min: -1.3, max: 9.2, step: 0.05 } : { min: 0.3, max: 5.7, step: 0.05 });
    range.value = plan ? st.cutZ : st.cutY; range.disabled = st.view === 'elevation';
    $('cutv').textContent = cutLabel(); $('chips').hidden = !plan;
    $('fill').setAttribute('aria-pressed', st.fill); $('fur').setAttribute('aria-pressed', st.fur); $('proj').setAttribute('aria-pressed', st.persp);
  }
  btns.forEach((b) => b.addEventListener('click', () => go({ view: b.dataset.v, persp: b.dataset.p === '1' })));
  range.addEventListener('input', () => go(st.view === 'plan' ? { cutZ: +range.value } : { cutY: +range.value }, true));
  $('fill').addEventListener('click', () => go({ fill: !st.fill }, true));
  $('fur').addEventListener('click', () => go({ fur: !st.fur }, true));
  $('proj').addEventListener('click', () => go({ persp: !st.persp }));
  const lv = [...new Set(rooms.map((r) => r.z).concat([0]))].sort((a, b) => a - b);
  $('chips').append(...lv.map((z) => { const r = rooms.filter((q) => q.z === z).map((q) => q.이름)[0] || '현관'; const b = document.createElement('button'); b.type = 'button'; b.textContent = `${r} ${z.toFixed(2)}`; b.addEventListener('click', () => go({ cutZ: +(z + 1.2).toFixed(2) })); return b; }));

  // 끌기: 평면·단면은 위아래로 끌면 자르는 면이 움직인다. 단면 투시는 눈이, 축측은 방향이 움직인다. 두 손가락·휠은 확대
  const P = new Map(); let pin = 0;
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); pin = 0; });
  cv.addEventListener('pointermove', (e) => {
    const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; P.set(e.pointerId, [e.clientX, e.clientY]);
    if (P.size > 1) { const [a, b] = [...P.values()], r = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pin) go({ zoom: Math.min(2.5, Math.max(0.3, st.zoom * pin / r)) }, true); pin = r; return; }
    const m = (2 * place(cur).hh) / cv.clientHeight;
    if (st.view === 'axon') go({ az: st.az - dx * 0.006, al: Math.min(1.45, Math.max(0.05, st.al + dy * 0.006)) }, true);
    else if (st.persp && st.view === 'section') go({ eyeX: Math.min(10, Math.max(0, st.eyeX - dx * m)), eyeZ: Math.min(9, Math.max(-1, st.eyeZ + dy * m)) }, true);
    else if (st.view === 'plan') go({ cutZ: +Math.min(9.2, Math.max(-1.3, st.cutZ - dy * m)).toFixed(2) }, true);
    else if (st.view === 'section') go({ cutY: +Math.min(5.7, Math.max(0.3, st.cutY - dy * m * 0.6)).toFixed(2) }, true);
  });
  const up = (e) => { P.delete(e.pointerId); pin = 0; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); go({ zoom: Math.min(2.5, Math.max(0.3, st.zoom * Math.exp(e.deltaY * 0.001))) }, true); }, { passive: false });
  new ResizeObserver(later).observe(view);
  $('wait').hidden = true; go({}, true);
}
