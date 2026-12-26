// #137 조건 풀기 시험 v0. 엔진이 아니다. 형식마다 치수 하나에 허용 구간을 적고 겹쳐서 남는 구간을 찾는 최소 계산이다.
// 의존성 없음(Node 22, ESM). 값과 등급은 pairs.mjs 에, 여기는 계산만 둔다.
// 우리 해석(추정)으로 정한 규칙:
//   - 구간의 끝 값은 항(term)의 합이다. 끝 값의 등급은 항 가운데 가장 약한 등급이고, 끝 값의 종류는 항의 종류를 모은 것이다.
//   - 겹친 구간이 비면, 그 빈 자리를 만든 두 끝(가장 큰 아래끝, 가장 작은 위끝)이 모두 "법" 이고 "원문확인" 일 때만
//     "불가 후보" 라고 한다. 하나라도 어림·사례·2차자료이면 "미정(끝값 확인)" 이다(#137 주의: 어림값으로 불가를 말하지 않는다).
//   - 남은 폭이 허용 오차(TOL)보다 작으면 "빠듯함" 이다. 조건부이되 시공 오차 하나로 깨질 수 있다.

export const GRADES = ['원문확인', '2차자료', '추정'];
export const TOL = 0.05; // m. 시공·도면 오차 어림(추정)
const r3 = (x) => Math.round(x * 1000) / 1000;

/** 등급 가운데 가장 약한 것 */
export function weakest(grades) {
  let k = 0;
  for (const g of grades) {
    const i = GRADES.indexOf(g);
    if (i < 0) throw new Error(`등급이 아니다: ${g}`);
    k = Math.max(k, i);
  }
  return GRADES[k];
}

/** 항: { v: 값(m), name, grade, kind: '법'|'기준'|'사례'|'어림'|'계산', claim } */
export const term = (v, name, grade, kind, claim) => ({ v, name, grade, kind, claim });

/** 항 여럿의 합으로 끝 값을 만든다. 빈 배열이면 끝이 없다(±무한). */
export function end(terms, sign = 1) {
  if (!terms || !terms.length) return { v: sign * Infinity, terms: [], grade: '원문확인', kinds: [] };
  const v = r3(terms.reduce((s, t) => s + t.v, 0));
  return { v, terms, grade: weakest(terms.map((t) => t.grade)), kinds: [...new Set(terms.map((t) => t.kind))] };
}

/** 막대 하나: 형식 하나가 치수 하나에 허용하는 구간. how = 'd'(정함) | 'n'(필요), #136 표기와 같다. */
export function bar(form, how, loTerms, hiTerms, note = '') {
  return { form, how, lo: end(loTerms, -1), hi: end(hiTerms, 1), note };
}

/** 겹치기. 남은 구간, 폭, 묶는 끝(가장 큰 아래끝과 가장 작은 위끝을 낸 막대) */
export function intersect(bars) {
  let lo = -Infinity, hi = Infinity, bindLo = null, bindHi = null;
  bars.forEach((b, i) => {
    if (b.lo.v > lo) { lo = b.lo.v; bindLo = i; }
    if (b.hi.v < hi) { hi = b.hi.v; bindHi = i; }
  });
  const width = r3(hi - lo);
  return { lo, hi, width, empty: width < 0, bindLo, bindHi };
}

/** 판정: 조건부 / 빠듯함 / 미정(끝값 확인) / 불가 후보 */
export function verdict(bars, tol = TOL) {
  const x = intersect(bars);
  const ends = [x.bindLo !== null ? bars[x.bindLo].lo : null, x.bindHi !== null ? bars[x.bindHi].hi : null].filter(Boolean);
  const hard = ends.every((e) => e.grade === '원문확인' && e.kinds.every((k) => k === '법'));
  const soft = ends.filter((e) => !(e.grade === '원문확인' && e.kinds.every((k) => k === '법')));
  let v;
  if (!x.empty) v = x.width < tol ? '빠듯함' : '조건부';
  else v = hard ? '불가 후보' : '미정(끝값 확인)';
  return { ...x, verdict: v, endGrades: ends.map((e) => e.grade), softEnds: soft.length };
}

/**
 * 막대 하나를 줄였을 때 결과가 바뀌는 자리(#137 확인 방법).
 * 막대마다 아래끝을 올리거나 위끝을 내릴 때, (a) 겹친 구간이 바뀌기 시작하는 값과 (b) 겹친 구간이 비는 값을 낸다.
 */
export function sensitivity(bars) {
  const x = intersect(bars);
  return bars.map((b, i) => {
    const others = intersect(bars.filter((_, j) => j !== i));
    return {
      form: b.form,
      binds: [i === x.bindLo ? '아래끝' : null, i === x.bindHi ? '위끝' : null].filter(Boolean),
      // 아래끝을 올려 결과가 바뀌기 시작하는 값: 다른 막대들의 아래끝 최댓값보다 올라가는 순간
      loChangesAt: r3(Math.max(others.lo, -1e9)),
      loEmptiesAt: x.empty ? null : r3(x.hi), // 아래끝이 이 값을 넘으면 빈다
      hiChangesAt: r3(Math.min(others.hi, 1e9)),
      hiEmptiesAt: x.empty ? null : r3(x.lo),
      slackLo: x.empty ? null : r3(x.hi - b.lo.v), // 아래끝이 더 올라갈 수 있는 폭
      slackHi: x.empty ? null : r3(b.hi.v - x.lo),
    };
  });
}

/**
 * 비었을 때 고칠 방법 뽑기. catalog 는 묶는 끝의 항마다 바꿀 수 있는 다른 값(지렛대) 목록이다:
 *   { id, label, saves: 틈을 줄이는 양(m), lever: '자리'|'형식'|'범위'|'전제'|'길이', grade }
 * 하나로 틈을 메우는 것, 둘을 합쳐야 메우는 것(하나로는 못 메우는 것끼리)만 낸다(최소 묶음).
 */
export function findFixes(gap, catalog, maxSize = 2) {
  const ok = [];
  for (const c of catalog) if (c.saves >= gap - 1e-9) ok.push([c]);
  if (maxSize >= 2) {
    const weak = catalog.filter((c) => c.saves < gap - 1e-9);
    for (let i = 0; i < weak.length; i++)
      for (let j = i + 1; j < weak.length; j++)
        if (weak[i].group !== weak[j].group || !weak[i].group)
          if (weak[i].saves + weak[j].saves >= gap - 1e-9) ok.push([weak[i], weak[j]]);
  }
  return ok.map((set) => ({ ids: set.map((c) => c.id), labels: set.map((c) => c.label), saves: r3(set.reduce((s, c) => s + c.saves, 0)), spare: r3(set.reduce((s, c) => s + c.saves, 0) - gap), levers: set.map((c) => c.lever), grade: weakest(set.map((c) => c.grade)) }));
}

/**
 * 정수배 맞춤(구간으로 못 적는 조건)을 k 로 펼쳐 구간 합집합으로 바꾼다.
 * x = k·w, x ∈ [xlo, xhi], w ∈ [wlo, whi] → k 마다 w 의 구간 [max(wlo, xlo/k), min(whi, xhi/k)]
 */
export function unfoldMultiple(xlo, xhi, wlo, whi, kmax = 6) {
  const out = [];
  for (let k = 1; k <= kmax; k++) {
    const lo = r3(Math.max(wlo, xlo / k)), hi = r3(Math.min(whi, xhi / k));
    if (hi >= lo) out.push({ k, wlo: lo, whi: hi, xlo: r3(k * lo), xhi: r3(k * hi) });
  }
  return out;
}

/** 구간 합집합의 총 폭 */
export const unionWidth = (ivs) => {
  const s = [...ivs].map((i) => [i.wlo, i.whi]).sort((a, b) => a[0] - b[0]);
  let tot = 0, cur = null;
  for (const [a, b] of s) {
    if (!cur || a > cur[1]) { if (cur) tot += cur[1] - cur[0]; cur = [a, b]; } else cur[1] = Math.max(cur[1], b);
  }
  if (cur) tot += cur[1] - cur[0];
  return r3(tot);
};

/**
 * 표본 계획: 남은 구간 [lo, hi] 안에서 검사 결과가 바뀔 수 있는 자리(계단 함수의 꺾임, breakpoints)로 조각을 나누고,
 * 조각마다 두 끝과 가운데를 시험한다. 조건이 모두 구간(볼록)이고 꺾임이 없으면 세 벌(두 끝 + 가운데)이다.
 */
export function samplePlan(lo, hi, breakpoints = [], eps = 0.01) {
  const bps = [...new Set(breakpoints.filter((b) => b > lo && b < hi))].sort((a, b) => a - b);
  const cuts = [lo, ...bps, hi];
  const pts = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i], b = i < cuts.length - 2 ? r3(cuts[i + 1] - eps) : cuts[i + 1];
    pts.push(a, r3((a + b) / 2), b);
  }
  return [...new Set(pts.map(r3))].sort((a, b) => a - b);
}

/** 촘촘한 격자(step)로 검사 결과의 종류를 모은다. 표본 계획이 놓친 결과가 없는지 견주는 데 쓴다. */
export function denseOutcomes(lo, hi, check, step = 0.01) {
  const seen = new Set();
  for (let x = lo; x <= hi + 1e-9; x += step) seen.add(check(r3(x)));
  return seen;
}

/** 두 변수(x, D)의 선형 조건으로 된 볼록 다각형의 꼭짓점(반평면 자르기). 조건: a·x + b·D <= c */
export function clipPolygon(poly, [a, b, c]) {
  const out = [];
  const f = ([x, y]) => a * x + b * y - c;
  for (let i = 0; i < poly.length; i++) {
    const P = poly[i], Q = poly[(i + 1) % poly.length];
    const fp = f(P), fq = f(Q);
    if (fp <= 1e-12) out.push(P);
    if ((fp < -1e-12 && fq > 1e-12) || (fp > 1e-12 && fq < -1e-12)) {
      const t = fp / (fp - fq);
      out.push([P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])]);
    }
  }
  return out.map(([x, y]) => [r3(x), r3(y)]);
}

export function polygonArea(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length];
    s += x1 * y2 - x2 * y1;
  }
  return r3(Math.abs(s) / 2);
}
