// 지은 집을 다시 재 본다. 법규 숫자는 가정(제2종 일반주거지역, 지자체 조례는 보지 않음)이고 출처는 페이지에 적는다.
import { LOG, expand } from './house.mjs';
const f2 = (v) => Math.round(v * 100) / 100;
export function checks(log = LOG) {
  const m = expand(log), { X, Y, H, h, ST, rooms, site, S } = m, out = [];
  const add = (name, value, need, ok) => out.push({ name, value, need, ok });
  const lot = (site[2] - site[0]) * (site[3] - site[1]), dy = Y.B - Y.A, foot = (X['4'] - X['1']) * dy;
  const west = (X['2'] - X['1']) * dy, core = (X['3'] - X['2']) * dy, east = (X['4'] - X['3']) * dy;
  const above = west * 2 + core * 3 + east * 2, below = east;
  add('건폐율', `${f2(foot)} ㎡, ${f2((foot / lot) * 100)}%`, '60% 이하', foot / lot <= 0.6);
  add('지상 연면적', `${f2(above)} ㎡, 용적률 ${f2((above / lot) * 100)}%`, '200% 이하', above / lot <= 2);
  add('시설면적과 주차', `${f2(above + below)} ㎡, 1대`, '50~150 ㎡는 1대', above + below > 50 && above + below <= 150);
  const north = site[3] - (Y.B + h); add('북쪽 이격', `${f2(north)} m, 건물 높이 ${ST.지붕} m`, '높이 10 m 이하면 1.5 m', north >= 1.5 - 1e-9 && ST.지붕 <= 10);
  const side = Math.min(X['1'] - h, site[2] - X['4'] - h, Y.A - h); add('옆과 앞 이격', `${f2(side)} m`, '0.5 m 이상', side >= 0.5 - 1e-9);
  add('필로티 높이', `${f2(H.H1.인자.바닥[1] - S.판)} m`, '차 위 2.1 m 이상', H.H1.인자.바닥[1] - S.판 >= 2.1);
  const p = log.find((l) => l.동사 === '구역 놓기').인자.윤곽, col = m.parts.filter((q) => /^C\d/.test(q.id)), hit = col.filter((q) => q.outline[0][0] < p[2] && q.outline[1][0] > p[0] && q.outline[0][1] < p[3] && q.outline[2][1] > p[1]);
  add('주차 칸', `${f2(p[2] - p[0])} × ${f2(p[3] - p[1])} m, 기둥과 겹침 ${hit.length}`, '2.5 × 5.0 m, 겹침 0', p[2] - p[0] >= 2.5 && p[3] - p[1] >= 5 && !hit.length);
  add('계단', `단 높이 ${f2(ST.rise * 1000)} mm, 단 너비 ${ST.g * 1000} mm, 폭 ${ST.w} m`, '2단 높이 + 너비 = 600~640 mm', 2 * ST.rise + ST.g >= 0.595 && 2 * ST.rise + ST.g <= 0.64);
  add('홀과 참 깊이', `${f2(ST.d)} m`, '문 폭 0.8~0.85 m 보다 넓게', ST.d >= 0.85);
  const head = f2(H.H1.인자.바닥[1] - H.H1.인자.바닥[0] - ST.drop); add('계단 머리 높이', `${head} m`, '2.1 m 이상', head >= 2.1);
  const badDoor = m.doors.filter((d) => { if (d.숙주 === 'WA') return d.레벨 !== 0; const s = d.숙주 === 'W2'; const lv = s ? ST.halls : ST.lands, y = s ? [Y.A + h, ST.ya] : [ST.yb, Y.B - h]; const room = rooms.some((r) => r.범위 === (s ? 'H1' : 'H2') && Math.abs(r.z - d.레벨) < 1e-6); return !(lv.some((z) => Math.abs(z - d.레벨) < 1e-6) && d.s >= y[0] - 1e-6 && d.s + d.폭 <= y[1] + 1e-6 && room); });
  const reach = rooms.filter((r) => m.doors.some((d) => Math.abs(d.레벨 - r.z) < 1e-6 && d.숙주 === (r.범위 === 'H1' ? 'W2' : 'W3')));
  add('방마다 문', `방 ${rooms.length}곳 가운데 ${reach.length}곳, 바닥이 어긋난 문 ${badDoor.length}`, '모두 이어지고 어긋남 0', reach.length === rooms.length && !badDoor.length);
  // 끝 상태에서 상자끼리 겹치는지(얇은 접촉은 뺀다)
  const last = log.at(-1).n, B = m.parts.filter((q) => q.from <= last && (q.to === undefined || q.to >= last) && q.outline.length === 4 && q.id !== 'P1').map((q) => ({ id: q.id, a: [q.outline[0][0], q.outline[0][1], q.z[0]], b: [q.outline[2][0], q.outline[2][1], q.z[1]] })), E = 0.006, bad = [];
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) if (B[i].id !== B[j].id && [0, 1, 2].every((k) => Math.min(B[i].b[k], B[j].b[k]) - Math.max(B[i].a[k], B[j].a[k]) > E)) bad.push([B[i].id, B[j].id].join('×'));
  add('부재끼리 겹침', `상자 ${B.length}개, 겹침 ${bad.length}`, '0', !bad.length);
  // 문 앞 0.7 m 에 가구가 없어야 한다
  const block = []; for (const d of m.doors) { const r = rooms.find((q) => Math.abs(q.z - d.레벨) < 1e-6 && d.숙주 === (q.범위 === 'H1' ? 'W2' : 'W3')); if (!r) continue; const z = r.범위 === 'H1' ? [r.x1 - 0.7, r.x1] : [r.x0, r.x0 + 0.7]; for (const q of m.parts) if (q.id.startsWith(`${r.실}.`) && q.outline[0][0] < z[1] && q.outline[1][0] > z[0] && q.outline[0][1] < d.s + d.폭 && q.outline[2][1] > d.s) block.push(`${d.개구부}×${q.label}`); }
  add('문 앞 비움', `막는 가구 ${block.length}`, '0.7 m 안에 0', !block.length);
  return { out, bad, block, areas: { lot, foot, above, below }, m };
}
if (import.meta.url === `file://${process.argv[1]}`) { const r = checks(); for (const o of r.out) console.log(o.ok ? 'OK ' : 'NG ', o.name, '|', o.value, '|', o.need); console.log([...new Set(r.bad)], r.block, r.m.parts.length); }
