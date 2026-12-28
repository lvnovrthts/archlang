// #142 계산 묶음: 꼴 넷의 길이·바닥, 층높이·완화구간 민감도, 회전 궤적, 대지 배치. gen.mjs 와 테스트가 같이 쓴다.
import { makeForm, profile, footprint, sweep, bestGuide, walk, at, VEH, LAW, EST, r2 } from './ramp.mjs';

export const KINDS = ['직선', 'L형', '호형', '원형'];
export const H = 3.3; // 지하 1층 층높이 = 차로 높이 2.7(C9) + 천장 구조 0.6(어림, #121)
const SITE = { x0: 9, y0: 1, x1: 77, y1: 63 }; // #114 시험 대지(서쪽 도로)
const DONG = { x0: 15, y0: 27, x1: 64.53, y1: 34.6 }; // #114 동 B 매스

const ok = (r) => r.wall >= 0 && r.curb >= 0 && (r.lane ?? 0) >= 0;

export function runAll() {
  const forms = {};
  for (const k of KINDS) {
    const f = makeForm(k, H);
    const pr = profile(f), fp = footprint(f);
    const arc = f.segs.find((s) => s.t === 'A');
    forms[k] = {
      W: f.W, len: pr.len, clLen: r2(pr.rows.reduce((a, r) => a + r.cl, 0)), drop: pr.drop,
      ang: arc ? r2((arc.ang * 180) / Math.PI) : 0, gMain: Math.max(...f.segs.map((s) => s.g)),
      area: fp.area, box: fp.box, boxW: r2(fp.box[2] - fp.box[0]), boxH: r2(fp.box[3] - fp.box[1]), boxArea: fp.boxArea,
      rows: pr.rows, pts: pr.pts,
      // 끝(지하 1층 닿는 곳)의 방향: 시작 방향에서 몇 도 돌았나
      turn: r2((f.segs.reduce((a, s) => a + (s.ang ?? 0), 0) * 180) / Math.PI),
      // 원형: 한 바퀴 아래 자기 위를 지날 때 맑은 높이 = H − 램프 판
      selfClear: k === '원형' ? r2(H - EST.rampSlab) : null,
    };
  }
  // 층높이 × 완화구간 길이 민감도(다스리는 선 길이)
  const sens = [];
  for (const h of [2.9, 3.3, 3.8]) for (const lt of [0, 3.6, 6.0]) {
    const row = { H: h, Lt: lt };
    for (const k of KINDS) {
      const f = makeForm(k, h, { transLen: lt });
      const pr = profile(f);
      const arc = f.segs.find((s) => s.t === 'A');
      row[k] = pr.len;
      if (k === 'L형') row.L형main = r2(f.segs[2].len);
      if (k === '호형') row.호형ang = r2((arc.ang * 180) / Math.PI);
      if (k === '원형') row.원형g = r2(f.segs[1].g * 100);
    }
    sens.push(row);
  }
  // 회전 궤적: 2차로(법정 50대 이상)와 1차로, 차로 가운데 길잡이와 가장 나은 길잡이
  const sw = [];
  for (const k of KINDS) for (const lanes of [2, 1]) {
    const f = makeForm(k, H, { lanes });
    for (const [vn, v] of Object.entries(VEH)) for (const lane of lanes === 2 ? ['in', 'out'] : ['one']) {
      const g = lane === 'in' ? f.W / 4 : lane === 'out' ? (3 * f.W) / 4 : f.W / 2;
      const c = sweep(f, v, lane, g, { ds: 0.05 });
      const b = bestGuide(f, v, lane);
      sw.push({
        form: k, lanes, W: f.W, veh: vn, lane, g: r2(g),
        center: { wall: c.wall, curb: c.curb, lane: Number.isFinite(c.lane) ? c.lane : null, ok: ok({ ...c, lane: Number.isFinite(c.lane) ? c.lane : 0 }), touch: c.touch.map(({ s0, s1, side, depth }) => ({ s0, s1, side, depth })), steerOk: c.steerOk },
        best: { g: b.g, wall: b.r.wall, curb: b.r.curb, lane: Number.isFinite(b.r.lane) ? b.r.lane : null, ok: ok({ ...b.r, lane: Number.isFinite(b.r.lane) ? b.r.lane : 0 }) },
      });
    }
  }
  // 소형이 2차로 곡선의 안쪽 차로에 들어가려면 내변반경이 얼마여야 하나 / 2차로 너비가 얼마여야 하나
  const need = {};
  for (let r0 = 6; r0 <= 12.01; r0 += 0.25) {
    const f = makeForm('호형', H, { r0 });
    const b = bestGuide(f, VEH.소형, 'in', { stepG: 0.05 });
    if (b.r.wall >= 0 && b.r.curb >= 0 && b.r.lane >= 0) { need.r0 = r2(r0); need.r0g = b.g; need.r0score = b.score; break; }
  }
  for (let W = 6.5; W <= 9.01; W += 0.1) {
    const f = makeForm('호형', H);
    f.W = W;
    const b = bestGuide(f, VEH.소형, 'in', { stepG: 0.05 });
    if (b.r.wall >= 0 && b.r.curb >= 0 && b.r.lane >= 0) { need.W = r2(W); need.Wg = b.g; break; }
  }
  // 대지 배치: 서쪽 도로 경계(x = 9)에서 동쪽으로 들어와 남쪽 띠에 놓는다. 곡선은 북쪽(동 쪽)으로 돈다.
  const site = {};
  for (const k of KINDS) {
    const f = makeForm(k, H);
    const y0 = SITE.y0 + EST.wall + f.W; // 바깥 벽이 대지 남쪽 경계에 붙는다
    let place = null;
    for (let x = SITE.x0; x <= SITE.x0 + 30; x += 0.1) {
      const fp = footprint(f, [x, y0], 0);
      const pts = fp.polys.flatMap((p) => p.pts);
      const inSite = pts.every((p) => p[0] >= SITE.x0 - 1e-6 && p[0] <= SITE.x1 + 1e-6 && p[1] >= SITE.y0 - 1e-6 && p[1] <= SITE.y1 + 1e-6);
      if (!inSite) continue;
      const hitDong = pts.some((p) => p[0] > DONG.x0 && p[0] < DONG.x1 && p[1] > DONG.y0 && p[1] < DONG.y1);
      place = { x: r2(x), y0: r2(y0), approach: r2(x - SITE.x0), hitDong, gapDong: r2(DONG.y0 - Math.max(...pts.map((p) => p[1]))), area: fp.area, polys: fp.polys, end: fp.Wk.end.map(r2) };
      break;
    }
    site[k] = place;
  }
  return { H, forms, sens, sw, need, site, SITE, DONG };
}

// 그림용: 회전 궤적의 자세와 자취
export function sweepFigure(k, vn, lane, g) {
  const f = makeForm(k, H);
  return { f, r: sweep(f, VEH[vn], lane, g ?? (lane === 'in' ? f.W / 4 : (3 * f.W) / 4), { ds: 0.05, keep: true, keepEvery: 2.0, trace: true }), Wk: walk(f) };
}
export { makeForm, footprint, walk, at, VEH, LAW, EST };
