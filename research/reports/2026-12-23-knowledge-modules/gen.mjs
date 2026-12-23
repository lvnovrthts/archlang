#!/usr/bin/env node
// #107 보고서 생성: modules.mjs 시험 → results.json + data.json(본문·표·도판). 외부 의존성 없음.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CORE, MODULES, scenarios, expand, makeLog, r2 } from './modules.mjs';
import { evaluate } from '../2026-12-22-evaluation-layers-kpi/kpi.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const SC = scenarios();
const stage1 = expand(makeLog(), 1).judge[0];
const stage3 = expand(makeLog(), 3).judge[0];
const P95 = evaluate().map((r) => ({ id: r.id, name: r.name.replace('(탑상형)', '').replace('(타운하우스)', ''), withPack: r.filter, noPack: { mass: '미정', plan: '미정', rooms: '미정' } }));
const count = (key) => P95.reduce((a, r) => ((a[r.withPack[key]] = (a[r.withPack[key]] ?? 0) + 1), a), {});
const roomsCount = count('rooms');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({
  scenarios: Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, { 이름: v.이름, stopped: v.stopped, errors: v.errors, lock: v.lock, trace: v.trace, judge: v.judge }])),
  stagePrefix: { line1: stage1, line3: stage3 },
  plans95: P95, rooms95WithPack: roomsCount,
}, null, 1) + '\n');

// ---------- 그리기 도우미 ----------
const T = (at, text, o = {}) => ({ kind: 'text', at: at.map(r2), text, size: o.size ?? 's', anchor: o.anchor ?? 'middle', role: o.role ?? 'note' });
const box = (x0, y0, x1, y1, role = 'mass') => ({ kind: 'polygon', points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => p.map(r2)), role });
const line = (pts, role = 'note') => ({ kind: 'polyline', points: pts.map((p) => p.map(r2)), role });
const arrow = (pts, role = 'accent') => ({ kind: 'arrow', points: pts.map((p) => p.map(r2)), role });

// ---------- F1 코어와 모듈 ----------
const F1 = {
  id: 'F1', view: 'diagram', wide: true, width: 26, height: 13,
  caption: '코어와 지식 모듈의 경계(제안). 가운데 코어는 이름과 꼴만 갖는다: 원자 15·관계 9 [C41], 동사와 액션 문장 꼴, 기록 계약(원본 = 액션 기록) [C31, C32], 평가 네 층과 세 값의 판정 알고리즘 [C34]. 코어는 값을 갖지 않고 "자리"를 내준다(파란 칸). 둘레의 모듈이 자리를 채운다: 재료 모듈은 재료 자리, 디자인 언어 모듈은 복합 액션·형식·술어·다양성 축 자리, 법규 팩은 거르기 문턱 자리. 화살표는 모듈 → 자리 방향이고, 코어는 모듈을 모른다. 이 보고서가 재구성한 개념도다.',
  shapes: [
    box(8, 2.6, 18, 10.4, 'mass'), T([13, 9.7], '코어 core@0.1', { role: 'accent' }),
    T([13, 8.9], '원자 15 · 관계 9 · 동사'), T([13, 8.2], '액션 문장 꼴 · 기록 계약'), T([13, 7.5], '평가 네 층 · 세 값 판정'),
    box(8.6, 3.0, 12.8, 4.4, 'zone'), T([10.7, 3.55], '재료 자리'),
    box(13.2, 3.0, 17.4, 4.4, 'zone'), T([15.3, 3.55], '거르기 문턱 자리'),
    box(8.6, 4.8, 12.8, 6.2, 'zone'), T([10.7, 5.35], '복합 액션·형식'),
    box(13.2, 4.8, 17.4, 6.2, 'zone'), T([15.3, 5.35], '술어·다양성 축'),
    box(0.3, 1.0, 6.3, 4.0, 'space'), T([3.3, 3.0], '재료 모듈'), T([3.3, 2.2], 'mat.rc-kr@1.0.0'), T([3.3, 1.45], '벽 종류·두께·재료군'),
    box(0.3, 7.6, 6.3, 10.6, 'space'), T([3.3, 9.6], '디자인 언어 모듈'), T([3.3, 8.8], 'lang.corridor@0.2.0'), T([3.3, 8.05], '중복도 띠·중복도형'),
    box(19.7, 1.0, 25.7, 4.0, 'space'), T([22.7, 3.0], '법규 팩'), T([22.7, 2.2], 'kr.law.bldg@1.0.0'), T([22.7, 1.45], '복도 너비·보행거리'),
    box(19.7, 7.6, 25.7, 10.6, 'ghost'), T([22.7, 9.6], '유형·공법·표현 팩'), T([22.7, 8.8], '(아직 예시 없음)'), T([22.7, 8.05], 'TY-02a, 선 규칙표'),
    arrow([[6.3, 2.5], [8.6, 3.7]]), arrow([[6.3, 9.1], [8.6, 5.5]]), arrow([[6.3, 8.6], [13.2, 5.5]]),
    arrow([[19.7, 2.5], [17.4, 3.7]]), arrow([[19.7, 9.1], [17.4, 5.5]], 'note'),
    arrow([[3.3, 7.6], [3.3, 4.0]], 'note'), T([4.9, 5.8], '의존 ^1.0', { anchor: 'start' }),
    T([13, 1.4], '코어 이름 공간은 보호: 모듈은 더하기만', { role: 'accent' }),
    T([13, 12.2], '값(두께·문턱·형식 이름)은 모두 모듈에', { role: 'note' }),
  ],
};

// ---------- F2 모듈 꼴과 의존 ----------
const card = (x, y, title, rows, role = 'space') => {
  const h = 0.75 * rows.length + 1.3;
  return [box(x, y - h, x + 8.4, y, role), T([x + 4.2, y - 0.75], title, { role: 'accent' }), ...rows.map((r, i) => T([x + 0.35, y - 1.5 - i * 0.75], r, { anchor: 'start' }))];
};
const F2 = {
  id: 'F2', view: 'diagram', wide: true,
  caption: '모듈 꼴 초안과 예시 셋의 의존. (a) 모듈 한 장의 칸: 이름 공간, 판(semver) [C16], 요구하는 코어 판, 의존(판 범위), 채우는 자리, 내보내는 것. 이름 공간은 bSDD 사전 코드가 모든 URI 를 만드는 것처럼 내보내는 이름 앞에 붙는다 [C3]. (b) 예시 셋의 의존 그래프. 디자인 언어 모듈은 기본 벽 종류를 재료 모듈에서 읽으므로 재료 모듈 1.x 에 의존하고, 법규 팩은 코어에만 의존한다. 파란 선이 의존이고, 판 범위 ^1.0.0 은 "1.0.0 이상, 2 미만" 이다 [C10]. modules.mjs 의 MODULES 를 그대로 그렸다.',
  panels: [
    { title: '모듈 한 장', width: 10, height: 10.6, shapes: [
      ...card(0.8, 10.2, 'lang.corridor@0.2.0', ['이름 공간: lang.corridor', '판: 0.2.0 (semver)', '코어: ^0.1.0', '의존: mat.rc-kr ^1.0.0', '자리: 복합 액션·형식·술어·축', '내보냄: 중복도 띠, 중복도형', '        복도가 곧다, 칸 수', '충돌: 코어 이름 다시 정의 금지']),
    ] },
    { title: '예시 셋의 의존', width: 16, height: 10.6, shapes: [
      box(5.5, 0.4, 10.5, 2.4, 'mass'), T([8, 1.25], 'core@0.1.0', { role: 'accent' }),
      box(0.3, 4.4, 5.3, 6.4, 'space'), T([2.8, 5.25], 'mat.rc-kr@1.0.0'),
      box(0.3, 8.2, 5.3, 10.2, 'space'), T([2.8, 9.05], 'lang.corridor@0.2.0'),
      box(10.7, 4.4, 15.7, 6.4, 'space'), T([13.2, 5.25], 'kr.law.bldg@1.0.0'),
      arrow([[2.8, 8.2], [2.8, 6.4]]), T([3.1, 7.3], '^1.0.0', { anchor: 'start', role: 'accent' }),
      arrow([[3.3, 4.4], [6.5, 2.4]]), T([3.6, 3.2], '^0.1.0', { anchor: 'start' }),
      arrow([[13.2, 4.4], [9.5, 2.4]]), T([12.6, 3.2], '^0.1.0', { anchor: 'start' }),
      line([[5.3, 9.2], [7.6, 9.2], [7.6, 2.4]], 'note'), T([7.9, 7.4], '^0.1.0', { anchor: 'start' }),
    ] },
  ],
};

// ---------- F3 충돌 규칙 ----------
const pane = (title, shapes) => ({ title, width: 9, height: 7.6, shapes });
const F3 = {
  id: 'F3', view: 'diagram', wide: true,
  caption: '충돌 규칙 넷(제안). (a) R1: 짧은 이름이 같아도 이름 공간이 다르면 다른 것이다. JSON-LD 가 용어를 IRI 로 펼치는 것과 같다 [C23]. (b) R2: 코어 이름(core/벽)과 코어 열거는 다시 정의할 수 없다. JSON-LD 의 보호 용어는 다시 정의하면 처리를 멈추고 [C24], IFC 는 Pset_ 머리를 표준 속성 세트에 남겨 둔다 [C4]. (c) R3: 값 하나만 받는 자리(복도 너비 문턱)를 두 팩이 채우면 기록이 순서를 적지 않는 한 멈춘다. Cargo 가 같은 links 이름 둘을 오류로 내는 것과 같다 [C12]. (d) R4·R5: 의존 범위를 못 맞추거나 잠금의 판이 없으면 멈추고, 다른 판으로 바꾸지 않는다. Grasshopper 는 정확한 판이 없으면 최신 안정판을 깐다 [C22]. 우리는 그 길을 막는다. 시험 결과는 results.json scenarios D1·E·F1·G [C46, C49, C50].',
  panels: [
    pane('R1 이름 공간', [
      box(0.3, 4.4, 4.3, 6.6, 'space'), T([2.3, 5.75], 'mat.rc-kr'), T([2.3, 5.0], '/내력벽'),
      box(4.7, 4.4, 8.7, 6.6, 'space'), T([6.7, 5.75], 'mat.steel'), T([6.7, 5.0], '/내력벽'),
      arrow([[2.3, 4.4], [2.3, 2.6]]), arrow([[6.7, 4.4], [6.7, 2.6]]),
      box(0.3, 0.6, 4.3, 2.6, 'zone'), T([2.3, 1.45], '다른 열쇠'), box(4.7, 0.6, 8.7, 2.6, 'zone'), T([6.7, 1.45], '다른 열쇠'),
    ]),
    pane('R2 코어 보호', [
      box(2.5, 0.6, 6.5, 2.8, 'mass'), T([4.5, 1.6], 'core/벽'),
      box(0.3, 4.6, 8.7, 6.8, 'ghost'), T([4.5, 5.9], 'bad.override'), T([4.5, 5.15], 'core/벽 두께=0.3'),
      arrow([[4.5, 4.6], [4.5, 2.8]], 'ghost'), T([6.9, 3.7], '거부', { role: 'accent', anchor: 'start' }),
    ]),
    pane('R3 같은 자리 둘', [
      box(0.3, 4.8, 4.3, 6.8, 'space'), T([2.3, 5.75], 'kr.law.bldg'),
      box(4.7, 4.8, 8.7, 6.8, 'space'), T([6.7, 5.75], 'kr.law.local'),
      box(2.5, 0.6, 6.5, 2.6, 'zone'), T([4.5, 1.45], '복도 너비 문턱'),
      arrow([[2.3, 4.8], [3.6, 2.6]]), arrow([[6.7, 4.8], [5.4, 2.6]]),
      T([4.5, 7.25], '순서 없으면 멈춤', { role: 'accent' }),
    ]),
    pane('R4·R5 판', [
      box(0.3, 4.8, 4.3, 6.8, 'space'), T([2.3, 6.1], '잠금'), T([2.3, 5.3], 'mat 1.0.1'),
      box(4.7, 4.8, 8.7, 6.8, 'ghost'), T([6.7, 6.25], '저장소'), T([6.7, 5.5], '1.0.0 · 1.1.0'), T([6.7, 5.0], '2.0.0'),
      box(0.3, 0.6, 8.7, 2.6, 'zone'), T([4.5, 1.45], '없으면 멈춤(가까운 판 아님)'),
      arrow([[2.3, 4.8], [2.3, 2.6]]),
    ]),
  ],
};

// ---------- F4 같은 기록, 다른 판: 복도 조각 평면 ----------
// 창 x∈[0,7], y∈[4.6,8.8] 로 자른 평면. 벽 중심선 ± 두께/2 를 절단 폴리곤으로.
const WIN = [0, 4.6, 7, 8.8];
function clipRect([x0, y0, x1, y1]) {
  const a = [Math.max(x0, WIN[0]), Math.max(y0, WIN[1]), Math.min(x1, WIN[2]), Math.min(y1, WIN[3])];
  return a[0] < a[2] && a[1] < a[3] ? a : null;
}
const tf = ([x, y]) => [r2(x - WIN[0] + 0.4), r2(y - WIN[1] + 0.3)];
function corridorPanel(sc, title, label) {
  const m = sc.model, S = [];
  for (const r of m.rooms) {
    const xs = r.poly.map((p) => p[0]), ys = r.poly.map((p) => p[1]);
    const c = clipRect([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
    if (c) S.push(box(...tf([c[0], c[1]]), ...tf([c[2], c[3]]), r.쪽 === '복도' ? 'zone' : 'space'));
  }
  for (const w of m.walls) {
    const h = w.두께 / 2, x0 = Math.min(w.a[0], w.b[0]), x1 = Math.max(w.a[0], w.b[0]), y0 = Math.min(w.a[1], w.b[1]), y1 = Math.max(w.a[1], w.b[1]);
    const c = clipRect(x0 === x1 ? [x0 - h, y0, x1 + h, y1] : [x0, y0 - h, x1, y1 + h]);
    if (c) S.push(box(...tf([c[0], c[1]]), ...tf([c[2], c[3]]), 'cut'));
  }
  const w0 = m.walls.find((w) => w.id === 'W-c0'), w1 = m.walls.find((w) => w.id === 'W-c1');
  const j = sc.judge[0];
  S.push({ kind: 'dim', points: [tf([4.5, w0.a[1] + w0.두께 / 2]), tf([4.5, w1.a[1] - w1.두께 / 2])], offset: 0, text: `${j.잰값}` });
  S.push(T(tf([3.0, 5.2]), '세대(거실)'), T(tf([3.0, 8.3]), '계단실·창고'));
  S.push(T(tf([0.35, 6.55]), label, { anchor: 'start', role: j.판정 === '통과' ? 'note' : 'accent' }));
  return { title, width: 7.8, height: 4.8, shapes: S };
}
const D2 = SC.D2;
const F4 = {
  id: 'F4', view: 'plan', flow: true, wide: true,
  caption: `같은 액션 기록, 다른 모듈 판. 기록은 넷째 줄까지 같다: 설정(잠금) → lang.corridor/중복도 띠(길이 24, 복도 중심선 1.4, 칸 4, 깊이 6) → 남쪽 실 용도 세대(거실) → 북쪽 실 용도 계단실·창고. 벽 종류는 적지 않아 디자인 언어 모듈의 기본값(mat.rc-kr/내력벽)을 읽는다. (a) 법규 팩이 잠금에 없으면 유효너비는 ${SC.B.judge[0].잰값} m 로 재지만 판정은 미정(팩 없음)이다 [C48]. (b) 재료 1.0.0 의 내력벽 두께 0.20 → 유효너비 ${SC.A.judge[0].잰값} m, 한쪽만 거실이라 "기타 복도" 문턱 1.2 m 이상으로 통과 [C36, C44]. (c) 1.1.0 은 새 벽 종류만 더한 MINOR 라 모형이 같다 [C45]. (d) 기록 끝에 '판 바꾸기 mat.rc-kr 2.0.0, lang.corridor 0.3.0' 을 붙이면 내력벽이 0.25 가 되어 ${D2.judge[0].잰값} m, 실패다 [C47]. 재료만 바꾸면 디자인 언어 모듈의 의존(^1.0.0)이 어긋나 펼치지 않고 멈춘다 [C46]. 복도 조각(가로 7 m)만 잘라 그렸다. 좌표는 modules.mjs 의 펼침 결과다.`,
  panels: [
    corridorPanel(SC.B, '팩 없음 → 미정', '미정(팩 없음)'),
    corridorPanel(SC.A, '재료 1.0.0 → 통과', '통과 ≥ 1.2'),
    corridorPanel(SC.C, '재료 1.1.0 → 같음', '통과 ≥ 1.2'),
    corridorPanel(D2, '재료 2.0.0 → 실패', '실패 < 1.2'),
  ],
};

// ---------- F5 기록과 잠금의 시간선 ----------
const LOGROWS = [
  ['0 설정', 'core 0.1.0 · mat 1.0.0 · lang 0.2.0 · law 1.0.0'],
  ['1 중복도 띠', '벽 14 · 실 9 (내력벽 0.20)'],
  ['2 정하기 남', '세대(거실)'],
  ['3 정하기 북', '계단실·창고 → 복도 통과'],
  ['4 판 바꾸기', 'mat 2.0.0 · lang 0.3.0 → 복도 실패'],
];
const F5shapes = [];
LOGROWS.forEach(([a, b], i) => {
  const y = 9.6 - i * 2.0;
  F5shapes.push(box(0.3, y - 1.5, 6.3, y, i === 4 ? 'zone' : i === 0 ? 'mass' : 'space'), T([3.3, y - 0.9], a, { role: i === 4 || i === 0 ? 'accent' : 'note' }));
  F5shapes.push(T([6.8, y - 0.9], b, { anchor: 'start' }));
});
F5shapes.push(arrow([[20.6, 9.4], [20.6, 3.8]], 'note'), T([21.0, 7.0], '줄 0~3', { anchor: 'start' }), T([21.0, 6.2], '→ 통과', { anchor: 'start' }));
F5shapes.push(arrow([[25.4, 9.4], [25.4, 1.8]], 'accent'), T([25.6, 0.5], '줄 0~4 → 실패', { role: 'accent', anchor: 'end' }));
F5shapes.push(T([13, 11.0], '스냅숏 열쇠 = (기록 번호, 잠금 해시)'));
const F5 = {
  id: 'F5', view: 'diagram', wide: true, width: 26, height: 11.6,
  caption: '재현 규칙(제안): 판은 기록 안에 있다. 0번 설정 줄이 모듈 판을 잠그고, 판을 바꾸는 일은 기록 끝에 붙는 "판 바꾸기" 줄이다. 직접 편집을 끝에 붙이는 D-128 과 같은 꼴이다 [C32]. 기록 k 까지 펼칠 때는 k 까지의 마지막 잠금으로 줄 1 부터 다시 펼친다. 그래서 줄 0~3 은 언제 펼쳐도 통과이고, 줄 4 를 더하면 같은 벽이 0.25 로 다시 펼쳐져 실패가 된다 [C47]. Cargo 가 cargo update 로 새 잠금을 쓰는 것과 같은 꼴이다 [C9]. 스냅숏(D-131)의 열쇠에 잠금 해시를 더하면 판이 바뀐 스냅숏을 버릴 수 있다 [C32]. results.json scenarios D2·D2prefix 를 그렸다.',
  shapes: F5shapes,
};

// ---------- F6 법규 팩이 없을 때와 있을 때: #95 일곱 안 ----------
const VROLE = { 통과: 'space', 미정: 'zone', 실패: 'cut' };
function gridPanel(key, title) {
  const S = [], cw = 3.0, ch = 1.2, ox = 4.6, top = 10.0;
  ['매스', '평면', '실 배치'].forEach((s, j) => S.push(T([ox + j * cw + cw / 2, top + 0.35], s)));
  P95.forEach((r, i) => {
    const y = top - (i + 1) * ch;
    S.push(T([ox - 0.25, y + 0.4], r.name, { anchor: 'end' }));
    ['mass', 'plan', 'rooms'].forEach((st, j) => {
      const v = r[key][st];
      S.push(box(ox + j * cw + 0.08, y + 0.08, ox + (j + 1) * cw - 0.08, y + ch - 0.08, VROLE[v]));
      S.push(T([ox + j * cw + cw / 2, y + 0.4], v, { role: v === '실패' ? 'note' : v === '미정' ? 'accent' : 'note' }));
    });
  });
  return { title, width: 14.2, height: 10.8, shapes: S };
}
const F6 = {
  id: 'F6', view: 'diagram', flow: true, wide: true,
  caption: `법규 팩이 없을 때와 있을 때의 판정. #95 의 같은 48세대 일곱 안을 그대로 불렀다(kpi.mjs evaluate). (a) 팩이 없으면 코어는 거르기 자리에 문턱이 없으므로 모든 칸이 미정(까닭: 팩 없음)이다. 통과로 치지 않는다. (b) 팩(보행거리 30·50 m, 복도 1.8·1.2 m [C36, C37])이 있으면 매스 단계는 모두 통과, 평면 단계는 줄집 말고 미정, 실 배치 근사 단계는 통과 ${roomsCount.통과 ?? 0}·미정 ${roomsCount.미정 ?? 0}·실패 ${roomsCount.실패 ?? 0} 이다 [C51]. ADR-0054 가 "법규 팩이 채워지면 미정이 줄어든다" 고 적은 것을 숫자로 보인 것이다 [C34]. 지금은 #95 의 문턱이 보고서 스크립트의 상수라 [C35], (b) 는 상수를 팩 자리로 옮긴 것과 같다.`,
  panels: [gridPanel('noPack', '팩 없음'), gridPanel('withPack', '팩 kr.law.bldg@1.0.0')],
};

// ---------- 표 ----------
const splitRows = [
  ['원자 15종과 칸(정의서 16장)', 'research/elements/, ADR-0030·0035', '코어', '-', '모든 모듈이 가리키는 명사. IFC 클래스에 맞춘다 [C41]'],
  ['관계 9종과 방향 규약', 'ADR-0014', '코어', '-', '모듈은 관계를 쓰기만 한다'],
  ['원자 동사(놓기·쪼개기·합치기·뚫기·덧붙이기·올리기·옮기기·라벨)와 설정·정하기', '#81, D-130', '코어', '-', '기록의 문법. 새 동사는 코어 판을 올린다'],
  ['액션 문장 꼴(조건구·작용구·결과구)', 'ADR-0039', '코어', '-', '모듈의 복합 액션도 이 꼴로 쓴다'],
  ['액션 객체 칸(판 칸 포함)', 'ADR-0053 D-148', '코어', '-', '판 칸이 모듈 자리다 [C33]'],
  ['기록 계약(원본 = 기록, 끝에 붙이기, 결과 칸, 스냅숏)', 'ADR-0040·0047', '코어', '-', '재현 규칙이 여기에 붙는다 [C31, C32]'],
  ['DCEL·ID·기준점 규칙', 'ADR-0020·0024·0031', '코어', '-', '엔진 내부'],
  ['평가 네 층과 세 값 판정', 'ADR-0054 D-150', '코어(자리와 알고리즘)', '-', '문턱 값은 법규 팩 [C34]'],
  ['재료군 열거(concrete … other)', 'EL-IfcWall material_group', '코어', '-', '접합 정리가 읽는 닫힌 목록 [C38]'],
  ['접합 우선순위 기본값, 재료군 쌍 표', 'ADR-0017, ADR-0032, H-31-1', '경계', '재료 모듈', '규칙은 코어, 숫자는 작업 가설이라 모듈 값 후보 [C43]'],
  ['벽 두께 기본값 0.2(추정)', 'EL-IfcWall, #105 C10', '모듈', '재료 모듈', '지금은 엔진 기본값에 숨어 있다 [C38, C39]'],
  ['부분 형식의 꼴(다섯 칸 + 구성 기록)', 'ADR-0037·0050', '코어', '-', ''],
  ['이름 붙은 부분(현관, 포치, 계단실 묶음 …)', '#85, #68', '모듈', '유형·형식 모듈', '나라·시대마다 다르다'],
  ['유형의 꼴(불변식 + 생성 복합 액션)', 'ADR-0034', '코어', '-', '[C42]'],
  ['유형 카드 TY-02a 계단실형 판상', 'research/types/, ADR-0052', '모듈', '유형 팩', '문턱 셋(ADR-0052)도 팩 값'],
  ['형식의 꼴(이름 + 범위 + 액션 문장)', 'ADR-0042·0051', '코어', '-', '[C42]'],
  ['형식 이름과 축 값(판상형·중복도형 …, 축 9·41값 등)', '#89 #97 #98 #99 #101', '모듈', '디자인 언어(형식) 모듈', '예시: lang.corridor'],
  ['요구 그래프의 꼴(노드·변·방향 변)', 'ADR-0034·0036·0041', '코어', '-', ''],
  ['용도별 프로그램 한 줄, 기능 축', '#90 #96', '모듈', '프로그램 팩', ''],
  ['건축법 시행령 별표 1 용도 분류', '#7', '모듈', '법규 팩', '나라마다 다르다'],
  ['법령 문턱(보행거리, 복도 너비, 직통계단, 계단실 등급)', '#74 #75 #95', '모듈', '법규 팩', '지금은 보고서 스크립트 상수 [C35~C37]'],
  ['문 여는 쪽 기본값(피난 방향)', 'ADR-0023·0028', '경계', '코어 기본 + 법규 팩', '기본값은 코어, 법정 문 판정은 팩'],
  ['높이 기준(해발·GL), 법령 지표면 계산', 'ADR-0029', '경계', '코어 + 법규 팩', '기준 둘은 코어, 지표면 계산식은 팩'],
  ['도면 표현 규칙표(요소 × 뷰 × 절단 → 선)', 'research/README 1단계', '모듈', '표현 팩', '사무소·나라마다 다른 관례'],
  ['KPI 후보 목록, 같다고 볼 폭 2%', 'ADR-0054 D-152·0153', '모듈', '평가 팩', '방향·폭은 사업마다'],
  ['schema/ 의 기계가 읽는 스키마', 'schema/README.md', '(비어 있음)', '-', '파일이 아직 없다 [C40]'],
];
const nSplit = (k) => splitRows.filter((r) => r[2].startsWith(k)).length;
const ecoRows = [
  ['IFC 속성 세트 + bSDD', '사전 코드가 모든 URI 를 만든다 [C3]. Pset_ 머리는 표준 몫 [C4]', '사전 판. 고치면 새 판 [C1]', '활성 내용은 영구 보존 [C2]', '머리 예약(검사 규칙 PSE001) [C5]', '코어 이름 예약, 고친 모듈은 새 판'],
  ['npm', '패키지 이름(범위 이름)', 'semver 범위 [C16]', 'package-lock: 정확한 나무, 같은 설치 [C14], 무결성 해시 [C15]', '여러 판이 나무 안에 함께', '잠금 + 해시'],
  ['Cargo', '크레이트 이름', 'semver 호환이면 하나로 합침 [C10]', 'Cargo.lock, 손으로 고치지 않음 [C7, C8], cargo update 로만 새 잠금 [C9]', '호환 안 되는 두 판은 함께 빌드 [C11], links 이름은 하나만 [C12], 기능은 합집합 [C13]', '값 자리는 하나만(R3), 더하기만(R5)'],
  ['Grasshopper + Yak', '패키지 이름(글자 제한) [C19]', 'semver 또는 네 자리 [C18], 배포 꼬리표(라이노 판·플랫폼) [C20]', '정의 파일이 이름·ID·판으로 복원 [C21]', '정확한 판이 없으면 최신 안정판 [C22]', '복원은 정확한 판만(R5)'],
  ['JSON-LD 1.1', '@context 가 용어를 IRI 로 [C23]', '(문서 판 없음)', '(없음)', '@protected 용어 다시 정의는 오류, 같은 정의만 허용 [C24]', '코어 보호(R2), 짧은 이름 → 긴 이름(R1)'],
  ['Racket #lang', '모듈 언어가 첫 바인딩을 준다 [C25]', '(패키지 판은 따로)', '(없음)', '모듈 언어가 암묵 형식의 뜻을 제한·변경 [C26]', '디자인 언어 = 쓸 수 있는 액션의 묶음'],
];
const shapeRows = [
  ['이름 공간', '점으로 이은 소문자(mat.rc-kr). core 는 예약', '모든 내보낸 이름 앞에 붙는다(mat.rc-kr/내력벽)', 'R1, R2'],
  ['판', 'MAJOR.MINOR.PATCH', '있던 이름의 뜻·값이 바뀌면 MAJOR, 더하기만 하면 MINOR, 설명·오타는 PATCH. 낸 판은 고치지 않는다 [C17]', 'R5'],
  ['코어', '판 범위(^0.1.0)', '모듈이 기대는 코어 자리·동사의 판', 'R4'],
  ['의존', '{모듈: 판 범위}', '내보낸 것이 다른 모듈 이름을 가리키면 반드시 적는다', 'R4'],
  ['채우는 자리', '코어가 내준 자리 이름', '재료, 복합 액션, 형식, 술어, 다양성 축, 거르기 문턱', 'R2(없는 자리 금지), R3'],
  ['내보냄', '자리마다 목록', '액션·술어·형식·재료·문턱. 코어 이름을 다시 정의하지 않는다', 'R2'],
  ['출처', '조항·문헌·작성자', '법규 팩은 조항 위치, 재료 모듈은 제품·시험값 표시', '-'],
];
const exRows = MODULES.filter((m) => ['mat.rc-kr', 'lang.corridor', 'kr.law.bldg'].includes(m.name)).map((m) => [
  `${m.name}@${m.ver}`, m.core, Object.entries(m.deps).map(([k, v]) => `${k} ${v}`).join(', ') || '-',
  Object.entries(m.exports).map(([k, v]) => `${k}: ${v.map((x) => x.이름 ?? x.값).join('·')}${k === '재료' ? ` (${v.map((x) => x.두께).join('·')} m)` : ''}`).join(' / '),
  m.note,
]);
const scRows = ['A', 'A2', 'B', 'C', 'D1', 'D2', 'D2prefix', 'E', 'F1', 'F2', 'G'].map((k) => {
  const s = SC[k];
  return [k, s.이름, Object.entries(s.lock).filter(([n]) => n !== 'core').map(([n, v]) => `${n.split('.')[0]} ${v}`).join(' · '), s.stopped ? '멈춤' : `${s.judge[0].잰값} m`, s.stopped ? s.errors[0] : `${s.judge[0].판정}(${s.judge[0].까닭}${s.judge[0].from ? `, ${s.judge[0].from}` : ''})`];
});

// ---------- 출처와 주장 ----------
const S = [
  { id: 'S1', title: 'buildingSMART, Guidelines for creating a data dictionary (bSDD publishing guidelines)', url: 'https://technical.buildingsmart.org/services/bsdd/publishing/guidelines/', kind: '표준 지침' },
  { id: 'S2', title: 'buildingSMART Forums, "Contradictory rules for Pset prefix usage" (IFC 2x3 문서와 검사 규칙 PSE001 인용)', url: 'https://forums.buildingsmart.org/t/contradictory-rules-for-pset-prefix-usage/5949', kind: '포럼' },
  { id: 'S3', title: 'buildingSMART Forums, "Are there rules for Custom Pset naming conventions?"', url: 'https://forums.buildingsmart.org/t/are-there-rules-for-custom-pset-naming-conventions/4984', kind: '포럼' },
  { id: 'S4', title: 'The Cargo Book, "Cargo.toml vs Cargo.lock"', url: 'https://doc.rust-lang.org/cargo/guide/cargo-toml-vs-cargo-lock.html', kind: '공식 문서' },
  { id: 'S5', title: 'The Cargo Book, "Dependency Resolution"', url: 'https://doc.rust-lang.org/cargo/reference/resolver.html', kind: '공식 문서' },
  { id: 'S6', title: 'npm Docs v10, "package-lock.json"', url: 'https://docs.npmjs.com/cli/v10/configuring-npm/package-lock-json', kind: '공식 문서' },
  { id: 'S7', title: 'Semantic Versioning 2.0.0', url: 'https://semver.org/', kind: '명세' },
  { id: 'S8', title: 'Rhino Developer Docs, Yak "The Package Manifest"', url: 'https://developer.rhino3d.com/guides/yak/the-package-manifest', kind: '공식 문서' },
  { id: 'S9', title: 'Rhino Developer Docs, Yak "The Anatomy of a Package"', url: 'https://developer.rhino3d.com/guides/yak/the-anatomy-of-a-package', kind: '공식 문서' },
  { id: 'S10', title: 'Rhino Developer Docs, Yak "Package Restore in Grasshopper"', url: 'https://developer.rhino3d.com/guides/yak/package-restore-in-grasshopper', kind: '공식 문서' },
  { id: 'S11', title: 'W3C, JSON-LD 1.1 (Proposed Recommendation 2020-05-07)', url: 'https://www.w3.org/TR/2020/PR-json-ld11-20200507', kind: '표준' },
  { id: 'S12', title: 'The Racket Guide, 17.1 Module Languages', url: 'https://docs.racket-lang.org/guide/module-languages.html', kind: '공식 문서' },
  { id: 'S13', title: '이슈 #107 본문(배경: 책임자 12-19·12-22 의견)', url: 'https://github.com/lvnovrthts/archlang/issues/107', kind: '저장소' },
  { id: 'S14', title: '회의록 meetings/2026-12-22-evening.md, meetings/2026-12-21-owner-memo.md', kind: '저장소' },
  { id: 'S15', title: 'ADR-0040, ADR-0047 (docs/adr/)', kind: '저장소' },
  { id: 'S16', title: '#94 액션 객체 v0 (research/reports/2026-12-22-action-object-filter/actions.mjs FIELDS), ADR-0053', kind: '저장소' },
  { id: 'S17', title: 'ADR-0054 평가 네 층, #95 보고서 (research/reports/2026-12-22-evaluation-layers-kpi/kpi.mjs)', kind: '저장소' },
  { id: 'S18', title: '요소 정의서 research/elements/EL-IfcWall-wall.md', kind: '저장소' },
  { id: 'S19', title: '#105 변환 계약 v0.1 (research/reports/2026-12-21-action-log-contract/)', kind: '저장소' },
  { id: 'S20', title: 'docs/adr/INDEX.md 와 ADR-0014·0017·0030·0034·0042, schema/README.md', kind: '저장소' },
  { id: 'S21', title: '이 보고서의 계산 (modules.mjs, modules.test.mjs, results.json)', kind: '계산' },
  { id: 'S22', title: '작성자 기억·판단(웹에서 확인하지 못함)', kind: '추정' },
];
const C = (id, claim, source, locator, grade, quote = '') => ({ id, claim, source, locator, quote, grade, verifier: grade === '추정' ? '' : 'research(#107)' });
const claims = [
  C('C1', 'bSDD 지침은 활성화된 사전을 고칠 때 모든 갱신이 새 판이 되어야 한다고 쓴다.', 'S1', 'VersionNumber·Status 항목', '원문확인', 'All updates must result in new versions.'),
  C('C2', 'bSDD 지침은 한 번 활성화된 내용은 bSDD 에 영구히 남는다고 쓴다. 미리보기(Preview) 내용만 언제든 지우거나 바꿀 수 있다.', 'S1', 'Status 항목', '원문확인', 'once activated, the content shall remain in bSDD forever'),
  C('C3', 'bSDD 지침은 사전 코드(Code)가 그 사전의 모든 자원 URI 를 만드는 데 쓰이므로 짧고 띄어쓰기 없이 지으라고 한다.', 'S1', 'Dictionary Code 항목', '원문확인', 'is used to generate the URIs of all the resources'),
  C('C4', 'IFC 2x3 문서는 사용자가 정의한 속성 세트의 이름에 "Pset_" 머리를 쓰지 않게 한다(포럼에 인용된 문장으로 확인, IFC 4.3 원문 페이지는 접속 승인 시간 초과로 못 엶).', 'S2', '첫 글의 IFC 2x3 인용', '2차자료', 'those property sets shall have a Name value not including the "Pset_" prefix'),
  C('C5', 'buildingSMART 검사 규칙 PSE001 은 "Pset" 으로 시작하는 속성 세트를 검사하며, 관리자는 그것이 문서의 "Pset_" 머리만 엄밀히 본다고 답했다.', 'S2', '관리자 답글', '2차자료'),
  C('C6', 'buildingSMART 포럼의 한 답변자는 IFC 4.3.2 IfcPropertySet 문서(5.1.3.14)를 근거로 사용자 속성 세트를 "Pset_" 로 이름 붙일 수 없다고 썼다.', 'S3', '둘째 글', '2차자료', 'any custom Pset CANNOT be simply named "Pset_xxxxx"'),
  C('C7', 'Cargo.lock 은 의존의 정확한 정보를 담고, Cargo 가 관리하며 손으로 고치지 않는다.', 'S4', '"Cargo.toml vs Cargo.lock" 본문', '원문확인', 'contains exact information about your dependencies'),
  C('C8', 'Cargo.lock 이 있으면 패키지를 받은 다른 사람도 Cargo.toml 에 적지 않은 같은 커밋(SHA)을 쓴다.', 'S4', '같은 절', '원문확인', "they'll use the exact same SHA"),
  C('C9', '새 판으로 올리는 일은 cargo update 로 사용자가 고르는 일이고, 그때 새 Cargo.lock 을 쓴다.', 'S4', '같은 절 끝', '원문확인', 'When you\'re ready to opt in to a new version of the library'),
  C('C10', 'Cargo 는 semver 호환인 판을 caret 요구에 따라 하나로 합치고, 호환인데 요구가 맞지 않아 합칠 수 없으면 오류를 낸다.', 'S5', '"SemVer compatibility" 절', '원문확인', 'If two compatible versions cannot be unified because of conflicting version requirements, Cargo will error.'),
  C('C11', 'Cargo 는 호환되지 않는 두 판(예: 0.6.5 와 0.7.3)을 함께 풀고 빌드하며, 그 판들의 타입이 노출되면 문제가 생길 수 있다고 쓴다.', 'S5', '"SemVer compatibility", "Version-incompatibility hazards" 절', '원문확인'),
  C('C12', 'Cargo 는 links 이름마다 하나의 인스턴스만 있는 그래프를 찾고, 없으면 오류를 낸다.', 'S5', '"links" 절', '원문확인', 'there is only one instance of each links name'),
  C('C13', 'Cargo 는 한 의존에 켜진 기능의 합집합으로 푼다(기능은 더해진다).', 'S5', '"Features" 절', '원문확인', 'Dependencies are resolved with the union of all features enabled on them.'),
  C('C14', 'npm 의 package-lock.json 은 만들어진 나무를 정확히 적어 이후 설치가 같은 나무를 만들게 한다.', 'S6', 'Description 절', '원문확인', 'subsequent installs are able to generate identical trees'),
  C('C15', 'package-lock.json 의 integrity 칸은 풀어 놓은 파일의 sha512 또는 sha1 무결성 문자열이다.', 'S6', 'File Format > packages > integrity', '원문확인'),
  C('C16', 'semver 2.0.0 은 호환되지 않는 API 변경에 MAJOR, 호환되는 기능 추가에 MINOR, 호환되는 버그 수정에 PATCH 를 올린다.', 'S7', 'Summary', '원문확인', 'MAJOR version when you make incompatible API changes'),
  C('C17', 'semver 2.0.0 은 한 번 낸 판의 내용을 고쳐서는 안 된다고 정한다.', 'S7', '명세 3항', '원문확인', 'the contents of that version MUST NOT be modified'),
  C('C18', 'Yak 패키지의 manifest.yml 필수 칸은 이름, 판, 저자, 설명이고, 판은 semver 2.0.0 이나 네 자리 System.Version 을 따라야 한다.', 'S8', 'Required Attributes, Version', '원문확인'),
  C('C19', 'Yak 패키지 이름에는 글자·숫자·대시·밑줄만 쓰고, 대소문자는 처음 올린 판을 따른다.', 'S8', 'Name', '원문확인', 'Package name can only include letters, numbers, dashes, and underscores'),
  C('C20', 'Yak 은 파일 이름 끝의 배포 꼬리표(라이노 판과 플랫폼)로 한 패키지 판에 여러 배포본을 올릴 수 있게 한다.', 'S9', 'Distributions', '원문확인', 'it\'s possible to upload multiple "distributions"'),
  C('C21', 'Grasshopper 의 패키지 복원은 빠진 플러그인의 이름·ID·판으로 패키지 서버를 찾는다.', 'S10', '본문 첫 절', '원문확인', 'uses the name, ID and version of the missing plug-ins'),
  C('C22', 'Grasshopper 의 패키지 복원은 정확한 판이 서버에 없으면 최신 안정판을 깐다.', 'S10', '본문', '원문확인', 'the exact version doesn\'t exist, the latest stable version will be installed'),
  C('C23', 'JSON-LD 1.1 에서 문맥(context)은 용어를 IRI 로 잇는 데 쓰인다.', 'S11', '§3.1 The Context', '원문확인', 'a context is used to map terms to IRIs'),
  C('C24', 'JSON-LD 1.1 은 보호(@protected)된 용어를 다른 문맥이 다시 정의하려 하면 오류를 내고 처리를 멈춘다. 새 정의가 같으면 허용하고, 속성 범위 문맥은 예외다.', 'S11', '§4.1.11 Protected Term Definitions', '원문확인', 'Such attempts will raise an error and abort the processing'),
  C('C25', 'Racket 에서 모듈 이름 뒤에 쓴 모듈 경로가 그 모듈의 첫 import 를 주고, 이것을 모듈 언어라 부른다.', 'S12', '§17.1', '원문확인', 'provides the initial imports for the module'),
  C('C26', 'Racket 의 암묵 형식은 주로 모듈 언어가 암묵적 쓰임의 뜻을 제한하거나 바꾸게 하려고 있다.', 'S12', '§17.1.1 Implicit Form Bindings', '원문확인', 'to allow a module language to restrict or change the meaning of implicit uses'),
  C('C27', 'Yak manifest 문서의 필수·권장 칸에는 의존(다른 패키지) 칸이 없다.', 'S8', 'Required·Recommended Attributes 전체', '원문확인'),
  C('C28', '책임자는 12-19 에 사람들이 재료나 디자인 언어를 더하고, 지식을 모듈로 묶어 배포할 수 있게 지금부터 DSL 의 스키마와 아키텍처를 짜야 한다고 했다.', 'S13', '배경 첫 줄', '원문확인', '그 지식들을 모듈화해서 배포할 수 있게'),
  C('C29', '책임자는 12-22 에 평가 층을 정하며 법규 팩은 나중에 제대로 만들어 달면 된다고 했다.', 'S14', '12-22 저녁 회의록 논의 1', '원문확인', '나중에 법규 팩을 제대로 만들면 그 때 달아도 되는 거니까'),
  C('C30', '책임자 메모(12-21)는 모듈화와 인터페이스 설계, DSL 과 액션의 패키징·배포 방식을 물었다.', 'S14', '12-21 메모 "커뮤니티와 dsl" 절', '원문확인'),
  C('C31', 'ADR-0040 은 원본을 액션 기록으로, 요소 목록을 거기서 계산하는 파생값으로 정했고, 같은 기록 → 같은 결과(D-110)를 근거로 들었다.', 'S15', 'ADR-0040 결정 1, 고려한 대안', '원문확인'),
  C('C32', 'ADR-0047 은 직접 편집을 늘 기록 끝에 새 줄로 붙이고(D-128), 스냅숏을 판(엔진·정의 판)을 단 캐시로 두어 기록 k 를 고치면 k 이상 스냅숏을 버린다(D-131).', 'S15', 'ADR-0047 결정 1·4', '원문확인'),
  C('C33', '#94 액션 객체 칸에는 필수 칸 "판"(정의@판)이 있고, 그 설명이 "모듈·이름 공간 자리" 다. ADR-0053 D-148 이 이 칸을 v0 으로 썼다.', 'S16', 'actions.mjs FIELDS key ver, ADR-0053 결정 1', '원문확인'),
  C('C34', 'ADR-0054 는 거르기가 확인된 법령 문턱과 법정 문 방향만 맡아 통과·미정·실패를 내게 했고, 감수할 점에 "법규 팩(#107)이 채워지면 미정이 줄어든다" 고 적었다.', 'S17', 'ADR-0054 결정 1, 결과', '원문확인'),
  C('C35', '#95 의 법규 문턱(보행거리, 복도 너비)은 보고서 스크립트 kpi.mjs 의 상수 WALK·CORRIDOR 로 들어 있다.', 'S17', 'kpi.mjs 17~23행', '원문확인'),
  C('C36', '공동주택 복도의 유효너비는 양옆에 거실이 있으면 1.8 m, 기타 1.2 m 이상이고, 연면적 200㎡ 를 넘는 건물에 걸린다(#75 에서 원문확인한 규칙 제15조의2① 표와 영 제48조①).', 'S17', 'kpi.mjs CORRIDOR 주석(#75 C1·C4·C8)', '원문확인'),
  C('C37', '보행거리 문턱은 30 m, 주요구조부가 내화·불연이면 50 m, 16층 이상 공동주택의 16층 이상 층은 40 m 다(#74 에서 원문확인한 시행령 제34조①).', 'S17', 'kpi.mjs WALK 주석(#74 C2·C3)', '원문확인'),
  C('C38', '벽 정의서는 material_group 을 재료군 열거의 정본(concrete·masonry·steel·wood·gypsum·glass·composite·other)으로 두고, 두께 기본값 0.2 m 를 추정으로 적는다.', 'S18', '속성 표 thickness·material_group 행', '원문확인'),
  C('C39', '#105 시험에서 설정 줄을 빼고 펼치면 벽 두께가 엔진 기본값 0.2 에 기댄다.', 'S19', '#105 C10, results.json scenes.E3c', '원문확인'),
  C('C40', 'schema/ 폴더에는 지금 README 하나뿐이고 기계가 읽는 스키마 파일은 아직 없다.', 'S20', 'schema/ 목록(2026-12-23)', '원문확인'),
  C('C41', '원자 목록 v2 는 열다섯 원자(ADR-0030), 관계 목록 v0 은 아홉 관계(ADR-0014)다.', 'S20', 'ADR INDEX 0014·0030 행', '원문확인'),
  C('C42', 'ADR-0034 는 유형을 불변식 + 생성 복합 액션으로, ADR-0042 는 형식을 범위가 붙은 기록(형식 이름 + 범위 + 액션 문장)으로 정했다.', 'S20', 'ADR INDEX 0034·0042 행', '원문확인'),
  C('C43', 'ADR-0017 은 재료군을 요소 속성으로, 접합 우선순위를 맞댐 관계의 매개변수로 두었고, 기본값 숫자는 작업 가설 H-31-1 이다.', 'S20', 'ADR-0017 제목, EL-IfcWall 167행', '원문확인'),
  C('C44', '시험: 재료 1.0.0(내력벽 0.20)으로 펼친 중복도 띠의 유효너비는 1.20 m 이고, 한쪽만 거실이라 기타 복도 문턱 1.2 m 로 통과다. 같은 기록을 다시 펼치면 모형과 판정이 같다.', 'S21', 'results.json scenarios A·A2', '원문확인'),
  C('C45', '시험: 재료 1.1.0(내력벽250 을 더한 MINOR)으로 펼친 모형은 1.0.0 과 같다.', 'S21', 'results.json scenarios C, modules.test.mjs', '원문확인'),
  C('C46', '시험: 재료만 2.0.0 으로 바꾸면 디자인 언어 0.2.0 의 의존 ^1.0.0 이 어긋나 펼치지 않고 멈춘다.', 'S21', 'results.json scenarios D1', '원문확인'),
  C('C47', '시험: 기록 끝에 재료 2.0.0·디자인 언어 0.3.0 판 바꾸기를 붙이면 유효너비 1.15 m 로 실패이고, 같은 기록을 판 바꾸기 앞 줄까지 펼치면 1.20 m 통과가 그대로 나온다.', 'S21', 'results.json scenarios D2·D2prefix', '원문확인'),
  C('C48', '시험: 잠금에 법규 팩이 없으면 유효너비는 재지만 판정은 미정(까닭: 팩 없음)이다.', 'S21', 'results.json scenarios B', '원문확인'),
  C('C49', '시험: 잠금에 없는 판(재료 1.0.1)을 적으면 가까운 판으로 바꾸지 않고 멈춘다.', 'S21', 'results.json scenarios E', '원문확인'),
  C('C50', '시험: 두 법규 팩이 복도 너비 문턱을 함께 채우면 순서 없이는 멈추고, 순서를 적으면 앞 팩 문턱(1.5 m)으로 실패가 된다. 코어 이름을 다시 정의한 모듈은 멈춘다.', 'S21', 'results.json scenarios F1·F2·G', '원문확인'),
  C('C51', `시험: #95 일곱 안을 팩 없이 판정하면 21칸 모두 미정이고, 팩이 있으면 실 배치 단계에서 통과 ${roomsCount.통과 ?? 0}·미정 ${roomsCount.미정 ?? 0}·실패 ${roomsCount.실패 ?? 0} 이다.`, 'S21', 'results.json plans95', '원문확인'),
  C('C52', `시험: 팩이 있어도 옆 실 용도를 정하기 전(기록 줄 1)에는 ${stage1.판정}, 정한 뒤(줄 3)에는 ${stage3.판정}이다.`, 'S21', 'results.json stagePrefix', '원문확인'),
  C('C53', 'IFC 는 요소 클래스의 PredefinedType 에 USERDEFINED 를 두고 ObjectType 글자로 사용자 유형을 적게 하며, 사용자 속성은 속성 세트를 관계(IfcRelDefinesByProperties)로 붙여 더한다. 클래스 자체는 사용자가 바꾸지 않는다.', 'S22', 'IFC 4.3 문서(이번에 열지 못함)', '추정'),
  C('C54', '코어/모듈 나눔표(표 1)의 분류는 이 보고서의 판단이다. 경계 행은 규칙이 코어, 숫자가 모듈이라는 기준으로 갈랐다.', 'S22', '표 1', '추정'),
  C('C55', 'Grasshopper 식 "최신 안정판으로 대신" 은 우리 기록에서 같은 기록 → 같은 결과를 깬다. 판이 바뀌면 같은 벽의 두께가 조용히 바뀔 수 있기 때문이다.', 'S22', 'F4 (d), C22 와 C31 의 대조', '추정'),
  C('C56', '이름 공간을 점 표기(mat.rc-kr)로 할지 URI(https://…/mat/rc-kr)로 할지는 정하지 않았다. 배포처가 정해지면 bSDD 처럼 짧은 코드에서 URI 를 만드는 꼴이 가능하다.', 'S22', 'C3 에서의 유추', '추정'),
];

const sections = [
  {
    title: '문제: 재료와 디자인 언어를 사람들이 더하려면',
    body: [
      '책임자는 12-19 에 사람들이 재료나 디자인 언어를 더할 수 있어야 하고, 그 지식을 모듈로 묶어 배포할 수 있게 지금부터 DSL 의 스키마와 아키텍처를 짜야 한다고 했다 [C28]. 12-21 메모는 같은 것을 "모듈화와 인터페이스 설계", "DSL 과 액션을 어떻게 패키징할 것인가" 로 물었고 [C30], 12-22 에는 법규도 나중에 다는 팩 하나로 보았다 [C29]. 이 보고서는 세 질문에 답한다. 코어와 모듈의 경계는 어디인가. 모듈은 무엇을 가져야 하나. 기록이 모듈 판에 묶일 때 재현은 어떻게 지키나.',
      '지금이 경계를 긋기에 싼 때다. 원본은 액션 기록으로 정해졌고 [C31], 액션 객체에는 이미 "판" 칸이 필수로 있으며 그 설명이 "모듈·이름 공간 자리" 다 [C33]. 그런데 schema/ 에는 아직 기계가 읽는 스키마 파일이 하나도 없다 [C40]. 우리 말로 바꾸면, 경계를 지금 그으면 고칠 파일이 없고, 스키마를 쓴 뒤에 그으면 모든 칸을 다시 나눠야 한다.',
      '**코어**, 곧 모든 기록이 늘 쓰고 사용자가 바꾸지 않는 부분과, **지식 모듈**, 곧 이름 공간과 판을 달고 따로 배포되며 코어가 내준 빈칸을 채우는 묶음을 이 보고서는 나눠 쓴다. 코어가 내준 빈칸은 **자리**라고 부른다. 예를 들어 "거르기 문턱" 은 코어의 자리이고, "복도 유효너비 1.2 m" 는 그 자리를 채운 법규 팩의 값이다.',
    ],
  },
  {
    title: '다른 생태계는 어떻게 하나',
    body: [
      '여섯 생태계를 이름 공간, 판, 잠금, 충돌 네 칸으로 견주었다(표 2). 공통점은 하나다. 남이 만든 것을 더하는 모든 체계는 이름을 길게 만들어 충돌을 피하고, 낸 판을 고치지 않는다. bSDD 는 사전 코드로 모든 URI 를 만들고 [C3], 활성화한 내용을 바꾸려면 새 판을 내게 하며 [C1], 그 내용을 영구히 남긴다 [C2]. semver 도 낸 판의 내용을 고치지 못하게 한다 [C17].',
      { table: { caption: '표 2. 생태계 비교. 마지막 칸은 우리 해석이다. 근거 번호는 부록 A.', head: ['생태계', '이름 공간', '판', '잠금·재현', '충돌', '우리에게'], rows: ecoRows } },
      '재현은 잠금 파일이 맡는다. npm 의 package-lock 은 만들어진 나무를 정확히 적어 이후 설치가 같은 나무를 만들게 하고 [C14], 받은 파일마다 무결성 해시를 단다 [C15]. Cargo.lock 은 손으로 고치지 않는 파일이고 [C7], 패키지를 받은 사람도 같은 커밋을 쓰며 [C8], 새 판으로 올리는 일은 사용자가 cargo update 로 고를 때만 일어난다 [C9]. 우리 기록에 옮기면 "판 목록은 기록 안에 있고, 바꾸는 것은 사람이 거는 줄 하나" 다.',
      '판이 없을 때의 태도는 갈린다. Grasshopper 는 정의 파일을 열 때 빠진 플러그인의 이름·ID·판으로 서버를 찾고 [C21], 정확한 판이 없으면 최신 안정판을 깐다 [C22]. 열리는 것이 우선인 도구의 선택이다. 우리 원본은 기록이므로, 같은 이름의 벽 두께가 판마다 다르면 조용히 다른 모형이 펼쳐진다. 우리는 이 길을 막자고 본다 [C55]. Yak 의 manifest 에는 의존 칸이 없고 [C27], 대신 라이노 판과 플랫폼을 배포 꼬리표로 가른다 [C20]. 우리에게 이것은 "코어 판" 칸과 같다.',
      '충돌 규칙은 둘로 나뉜다. 이름이 같을 때와 자리가 같을 때다. JSON-LD 는 문맥이 짧은 용어를 IRI 로 펼쳐 이름을 가르고 [C23], 보호된 용어를 다시 정의하면 오류를 내며 처리를 멈춘다 [C24]. IFC 는 "Pset_" 머리를 표준 속성 세트 몫으로 남기고 사용자 세트에 쓰지 못하게 하며 [C4, C6], 검사 규칙이 이를 본다 [C5]. Cargo 는 호환되는 판을 하나로 합치지만 [C10], 호환되지 않는 두 판은 함께 빌드하고 [C11], 네이티브 라이브러리를 잇는 links 이름만은 하나를 고집한다 [C12]. 기능 켜기는 합집합이다 [C13]. 우리 말로 바꾸면, 이름 충돌은 이름 공간으로 없애고, 값 하나만 받는 자리(법규 문턱)는 links 처럼 하나만 허용해야 한다.',
      '디자인 언어에 가장 가까운 것은 Racket 의 모듈 언어다. 모듈 이름 뒤의 경로가 그 모듈의 첫 import, 곧 쓸 수 있는 말을 정하고 [C25], 모듈 언어는 암묵적 쓰임의 뜻을 제한하거나 바꿀 수 있다 [C26]. 우리 분류에서 디자인 언어 모듈은 "이 설계에서 쓸 수 있는 복합 액션·형식·술어의 묶음" 이고, 기록 첫 줄에서 그것을 고르는 것이 #lang 과 같은 자리다. 다만 우리는 코어 동사의 뜻을 바꾸는 것은 허용하지 않는다(R2).',
    ],
  },
  {
    title: '경계: 지금 저장소의 무엇이 코어이고 무엇이 모듈인가',
    body: [
      `표 1 은 지금 저장소의 정의서·결정·보고서 값을 나눈 것이다. 나눈 기준은 하나다. 이름과 꼴(어떤 칸이 있고 어떻게 판정하는가)은 코어, 숫자와 이름 붙은 묶음(두께, 문턱, 형식 이름, 유형 카드)은 모듈이다. ${splitRows.length}행 가운데 코어 ${nSplit('코어')}, 모듈 ${nSplit('모듈')}, 경계 ${nSplit('경계')}, 비어 있음 ${nSplit('(')} 이다 [C54]. 원자 15종과 관계 9종 [C41], 유형과 형식의 꼴 [C42] 은 코어이고, 유형 카드와 형식 이름은 모듈이다.`,
      { table: { caption: '표 1. 지금 저장소의 코어/모듈 나눔(제안). "경계" 는 규칙은 코어, 숫자는 모듈로 쪼개야 하는 행.', head: ['무엇', '어디', '쪽', '모듈이면', '메모'], rows: splitRows } },
      { figure: 'F1' },
      '경계 행에서 배운 것이 있다. 재료군 열거는 접합 정리가 읽는 닫힌 목록이라 코어이고 [C38, C43], 재료 모듈은 새 재료를 이 열거의 한 값에 걸어 더한다. 반면 벽 두께 기본값 0.2 m 는 정의서에 추정으로 적힌 숫자이고 [C38], #105 시험에서는 설정 줄이 없으면 엔진 기본값으로 숨어 들어갔다 [C39]. 우리 해석은 이렇다. 엔진 기본값은 판이 없는 모듈이다. 기본값을 재료 모듈로 옮기면 그 숫자에도 판이 붙고, 바뀌었을 때 기록이 알 수 있다.',
      '법규 문턱은 지금 보고서 스크립트의 상수로 흩어져 있다 [C35]. 평가 층의 꼴과 세 값 판정은 ADR-0054 로 코어가 되었고 [C34], 숫자(30 m, 1.2 m)만 팩으로 나가면 된다. 문 여는 쪽 기본값과 높이 기준은 둘로 쪼갠다. 기본값·기준 둘은 코어, 법정 문 판정·법령 지표면 계산은 팩이다.',
    ],
  },
  {
    title: '모듈 꼴 초안과 예시 둘',
    body: [
      '모듈 한 장은 일곱 칸이다(표 3, 그림 2). 판은 semver 를 따른다 [C16]. 우리에게 MAJOR 는 "있던 이름의 뜻이나 값이 바뀜" 이다. 내력벽의 두께가 0.20 에서 0.25 가 되는 것은 기능 추가가 아니라 같은 이름의 뜻이 바뀐 것이므로 MAJOR 다. 새 벽 종류를 더하는 것은 MINOR 다.',
      { table: { caption: '표 3. 모듈 꼴 초안(시험 표기). R 번호는 충돌 규칙.', head: ['칸', '꼴', '규칙', '충돌 규칙'], rows: shapeRows } },
      { figure: 'F2' },
      '예시는 셋이다(표 4). 재료 모듈 mat.rc-kr 은 벽 종류 둘(내력벽 0.20, 칸막이벽 0.10)을 재료 자리에 내보내고, 각 종류를 코어의 재료군 열거에 건다. 디자인 언어 모듈 lang.corridor 는 복합 액션 "중복도 띠" (축 둘 → 벽 → 실), 형식 "중복도형", 술어 "복도가 곧다", 다양성 축 "칸 수" 를 내보낸다. 벽 종류를 적지 않으면 mat.rc-kr/내력벽 을 쓰므로 재료 모듈에 의존한다. 두 모듈 모두 코어가 내준 자리에만 더했고, 코어 객체는 펼치기 전과 뒤가 같다(modules.test.mjs "확인 1") [C44].',
      { table: { caption: '표 4. 예시 모듈 셋(modules.mjs MODULES). 값은 시험값이다. 법규 팩의 문턱만 저장소에서 원문확인한 조항이다.', head: ['모듈@판', '코어', '의존', '내보냄', '메모'], rows: exRows } },
      { figure: 'F3' },
      '충돌 규칙은 다섯이다(그림 3). R1 이름은 늘 "이름 공간/이름" 으로 가리킨다. R2 코어 이름 공간과 코어 열거는 다시 정의하지 못하고, 코어가 내주지 않은 자리도 만들지 못한다. R3 값 하나만 받는 자리를 두 모듈이 채우면 기록이 순서를 적지 않는 한 멈춘다. R4 한 잠금에 같은 모듈은 한 판이고, 의존 범위를 못 맞추면 멈춘다. R5 잠금의 판이 없으면 멈춘다. 다섯 모두 "엔진이 조용히 고르지 않는다" 는 한 원칙이다. 시험에서 넷 모두 멈췄고, 순서를 적은 경우만 앞 팩의 문턱으로 판정했다 [C46, C49, C50].',
    ],
  },
  {
    title: '법규 팩: 코어가 내주는 자리와, 팩이 없을 때의 판정',
    body: [
      '법규 팩 kr.law.bldg 는 "거르기 문턱" 자리만 채운다. 코어가 내주는 자리의 꼴은 다섯 칸이다: 값 이름, 쪽(이상·이하), 문턱(조건 → 수), 적용 조건, 조항. 판정 알고리즘(세 값)은 코어에 있다. 예시 팩은 복도 유효너비(양옆 거실 1.8 m, 기타 1.2 m, 공동주택·연면적 200㎡ 초과) [C36] 와 보행거리(30·50·40 m) [C37] 두 줄이다. 조문이 바뀌어 문턱이 바뀌면 같은 이름의 값이 바뀌는 것이므로 MAJOR 다.',
      '팩이 없을 때의 판정은 미정이고, 까닭에 "팩 없음" 을 적는다. 통과로 치지 않는다. 그림 6 은 #95 의 같은 일곱 안을 팩 없이, 팩과 함께 판정한 것이다. 팩이 없으면 21칸이 모두 미정이고, 팩이 있으면 실 배치 근사 단계에서 셋이 통과, 하나가 실패로 갈린다 [C51]. ADR-0054 가 "법규 팩이 채워지면 미정이 줄어든다" 고 한 것이 이것이다 [C34]. 우리 해석으로는 "팩 없음" 과 "재료가 모자라 미정" 을 까닭으로 가르면 세 값을 늘리지 않고도 사람이 둘을 구별할 수 있다.',
      { figure: 'F6' },
      `팩이 있어도 미정은 단계를 따라 풀린다. 우리 시험 기록에서 옆 실 용도를 정하기 전(줄 1)에는 1.2 m 와 1.8 m 중 어느 문턱인지 몰라 ${stage1.판정}이고, 남쪽 세대(거실)·북쪽 계단실·창고를 정한 뒤(줄 3)에는 기타 복도로 ${stage3.판정}이다 [C52]. 코어는 "어느 칸을 읽어야 판정하는가" 를 팩의 적용 조건에서 읽고, 그 칸이 비었으면 미정을 낸다.`,
    ],
  },
  {
    title: '재현: 같은 기록, 다른 판',
    body: [
      '같은 기록이 같은 결과를 내려면 판이 기록 안에 있어야 한다. ADR-0040 이 원본을 기록으로 정한 근거가 같은 기록 → 같은 결과였고 [C31], 모듈이 들어오면 기록 바깥의 모듈 판이 결과를 바꿀 수 있기 때문이다. 제안은 넷이다. 첫째, 0번 설정 줄이 모듈 판을 잠근다. 둘째, 판을 바꾸는 일은 끝에 붙는 "판 바꾸기" 줄이다(D-128 과 같은 꼴 [C32]). 셋째, 기록 k 까지 펼칠 때는 k 까지의 마지막 잠금으로 전체를 펼친다. 넷째, 잠금의 판이 없으면 멈춘다(R5).',
      { figure: 'F4' },
      '그림 4 가 확인 방법 2 의 답이다. 같은 네 줄의 기록이 재료 1.0.0 에서 유효너비 1.20 m 로 통과하고 [C44], 1.1.0 에서는 모형이 같으며 [C45], 끝에 판 바꾸기 줄을 붙여 2.0.0 으로 올리면 같은 벽이 0.25 로 다시 펼쳐져 1.15 m, 실패다 [C47]. 재료만 올리면 디자인 언어 모듈의 의존 ^1.0.0 이 어긋나 멈춘다 [C46]. Cargo 에서 MAJOR 를 올리면 의존하는 쪽도 판을 올려야 하는 것과 같다 [C10].',
      { figure: 'F5' },
      { table: { caption: '표 5. 시험 장면(results.json scenarios). 잠금 칸의 mat·lang·kr 은 재료·디자인 언어·법규 팩.', head: ['장면', '이름', '잠금', '유효너비', '판정 또는 멈춘 까닭'], rows: scRows } },
      '그림 5 처럼 판 바꾸기 앞 줄까지 펼치면 옛 결과가 그대로 나온다 [C47]. #105 의 접두 규칙(기록의 앞부분은 그때의 상태)이 모듈 판에도 그대로 선다. 스냅숏은 이미 판을 단 캐시이므로 [C32], 열쇠에 잠금 해시를 더하면 판이 바뀐 스냅숏을 버릴 수 있다. npm 이 파일마다 무결성 해시를 다는 것처럼 [C15], 잠금에 모듈 내용의 해시를 함께 적으면 "같은 판 이름, 다른 내용" 도 잡는다. 이 마지막 것은 배포처가 정해진 뒤의 일이다.',
    ],
  },
];

const nGrade = (g) => claims.filter((c) => c.grade === g).length;
const data = {
  id: 'R-2026-12-23-knowledge-modules',
  title: '지식 모듈 구조 v0: 코어는 이름과 자리, 모듈은 값과 묶음, 판은 기록 안에',
  date: '2026-12-23',
  dept: 'research',
  issue: 107,
  summary: [
    `지금 저장소를 ${splitRows.length}행으로 나눴다: 코어 ${nSplit('코어')}(원자·관계·동사·문장 꼴·기록 계약·평가 층 꼴), 모듈 ${nSplit('모듈')}(재료 두께·법령 문턱·형식 이름·유형 카드·표현 규칙), 경계 ${nSplit('경계')}(규칙은 코어, 숫자는 모듈). schema/ 는 아직 비어 있어 지금 긋는 것이 싸다.`,
    '모듈 꼴 v0: 이름 공간·판(semver)·코어 판·의존·채우는 자리·내보냄·출처. 충돌 규칙 다섯(이름 공간, 코어 보호, 자리 하나, 판 하나, 없는 판은 멈춤) = "엔진이 조용히 고르지 않는다". 예시: 재료 mat.rc-kr, 디자인 언어 lang.corridor, 법규 팩 kr.law.bldg. 셋 다 코어를 고치지 않고 더해졌다.',
    `법규 팩은 코어의 "거르기 문턱" 자리(값·쪽·문턱·적용·조항)를 채운다. 팩이 없으면 미정(까닭: 팩 없음). #95 일곱 안: 팩 없음 21칸 미정 → 팩 있음 실 배치 단계 통과 ${roomsCount.통과 ?? 0}·미정 ${roomsCount.미정 ?? 0}·실패 ${roomsCount.실패 ?? 0}.`,
    '재현: 설정 줄이 판을 잠그고, 판 바꾸기는 끝에 붙는 줄. 같은 기록이 재료 1.0.0 → 복도 1.20 m 통과, 1.1.0 → 같음, 2.0.0 → 1.15 m 실패. 판 바꾸기 앞까지 펼치면 옛 결과 그대로.',
    `생태계 6(IFC·bSDD, npm, Cargo, Grasshopper·Yak, JSON-LD, Racket). 주장 ${claims.length}개: 원문확인 ${nGrade('원문확인')}(그중 우리 계산 9) / 2차자료 ${nGrade('2차자료')} / 추정 ${nGrade('추정')}. 결정 요청 셋, 가장 중요한 것은 (가) 판은 기록 안에.`,
  ],
  abstract: `책임자는 사람들이 재료와 디자인 언어를 더하고, 법규도 나중에 팩으로 달 수 있게 지금부터 DSL 의 구조를 짜자고 했다. 이 보고서는 지금 저장소의 정의서·결정·보고서 값을 코어와 모듈로 나누고, IFC 속성 세트와 bSDD, npm, Cargo, Grasshopper 의 Yak, JSON-LD, Racket 의 모듈 언어가 이름 공간·판·잠금·충돌을 어떻게 다루는지 공식 문서에서 읽었다. 기준은 하나다. 이름과 꼴은 코어, 숫자와 이름 붙은 묶음은 모듈이다. 모듈 꼴 v0 은 이름 공간, 판, 코어 판, 의존, 채우는 자리, 내보냄, 출처 일곱 칸이고, 충돌 규칙 다섯은 모두 "엔진이 조용히 고르지 않는다" 로 모인다. 재료 모듈, 디자인 언어 모듈, 법규 팩 셋을 시험 표기로 만들어 코어를 고치지 않고 더해지는 것을 확인했다. 법규 팩이 없으면 거르기는 "팩 없음" 미정이고, #95 의 일곱 안에서 팩을 달면 미정이 갈린다. 마지막으로 판을 기록 안에 두는 재현 규칙을 제안하고, 같은 네 줄의 기록이 재료 모듈 1.0.0 에서는 복도 너비 통과, 2.0.0 에서는 실패가 되는 것을 보였다. 스키마와 정의서는 바꾸지 않았다.`,
  questions: [
    '코어(원자, 관계, 액션 문장 꼴)와 지식 모듈(재료, 공법, 유형 카드, 형식, 디자인 언어)의 경계는 어디인가. 지금 저장소의 정의서·스키마 가운데 무엇이 코어이고 무엇이 모듈인가.',
    '모듈마다 무엇을 가져야 하나: 이름 공간, 버전, 의존, 충돌 규칙. 다른 생태계는 어떻게 하나.',
    '액션 기록이 모듈 버전에 묶일 때 재현(같은 기록 → 같은 결과)은 어떻게 지키나.',
  ],
  sections,
  conclusion: [
    '첫째, 코어는 이름과 자리, 모듈은 값과 묶음이다. 원자·관계·동사·문장 꼴·기록 계약·평가 층의 꼴은 코어이고, 두께·문턱·형식 이름·유형 카드는 모듈이다. 그래서 우리에게는: 앞으로 정의서에 숫자를 적을 때 그것이 코어의 규칙인지 모듈의 값인지 함께 적으면, schema/ 를 쓸 때 경계가 저절로 그어진다. 엔진 기본값(벽 두께 0.2)은 판이 없는 모듈이므로 재료 모듈로 옮길 첫 후보다.',
    '둘째, 충돌은 엔진이 고르지 않는다. 이름은 이름 공간으로 가르고, 코어는 보호하며, 값 하나만 받는 자리와 판은 하나만 허용하고, 없으면 멈춘다. 그래서 우리에게는: 법규 팩 둘(국가 법령과 지역 조례)이 같은 문턱을 채우는 일은 사람이 기록에 순서를 적어야 풀리고, 팩이 없으면 거르기는 "팩 없음" 미정이다. 미정을 통과로 치지 않으므로 팩을 나중에 달아도 지난 판정이 거짓말이 되지 않는다.',
    '셋째, 판은 기록 안에 있다. 설정 줄이 잠그고, 판 바꾸기는 끝에 붙는 줄이며, 기록의 앞부분은 늘 그때의 결과를 낸다. 그래서 우리에게는: 재료 라이브러리가 바뀌어도 지난 설계안은 그대로 펼쳐지고, 바꾸려면 사람이 판 바꾸기 줄을 걸어 무엇이 바뀌었는지(복도 통과 → 실패)를 본다.',
    '남은 일은 셋이다. 이름 공간 표기(점 대 URI)와 배포처, 잠금에 모듈 내용 해시를 다는 일, 그리고 표현 규칙표·유형 카드를 실제 모듈로 옮겨 보는 일이다. 첫째와 둘째는 배포 플랫폼이 정해진 뒤에 본다.',
  ],
  method: '저장소의 ADR-0014·0017·0030·0034·0040·0042·0047·0053·0054, 정의서 EL-IfcWall, #94·#95·#105 보고서와 스크립트, 12-21 메모와 12-22 회의록을 읽고 표 1 을 만들었다. 바깥 자료는 bSDD 지침, Cargo Book 두 절, npm package-lock 문서, semver.org, Rhino Yak 문서 셋, JSON-LD 1.1 PR(§3.1, §4.1.11), Racket Guide §17.1 을 웹에서 열어 읽었다. 읽기는 페이지를 요약해 주는 도구를 거쳤고, 인용은 그 도구가 돌려준 원문 문장이다. IFC 4.3 의 IfcPropertySet 원문 페이지는 접속 승인이 시간 안에 나지 않아 열지 못했고 포럼 인용으로 대신했다(2차자료). 시험은 modules.mjs 에 코어·모듈 셋·충돌용 모듈 둘·잠금 풀기·펼침·판정을 최소로 짰고, #95 kpi.mjs 의 evaluate() 를 그대로 불렀다. modules.test.mjs 9개 검사가 통과한다.',
  sources: S,
  claims,
  figures: [F1, F2, F3, F4, F5, F6],
  limitations: [
    '모듈 꼴과 예시 모듈은 시험 표기다. schema/ 와 정의서는 바꾸지 않았다(A등급).',
    '재료 모듈의 두께(0.20, 0.25)와 디자인 언어 모듈은 시험값이다. 실제 제품·공법 자료를 찾지 않았다. 법규 팩의 문턱만 저장소에서 원문확인한 조항이다. 지역 조례 팩(kr.law.local)은 충돌 시험용 가상 모듈이다.',
    'IFC 4.3 원문(IfcPropertySet, PredefinedType)은 접속 승인 시간 초과로 열지 못해, Pset_ 머리는 포럼 인용(2차자료), USERDEFINED·속성 세트 관계는 기억(추정)으로 적었다.',
    '바깥 자료는 요약 도구를 거쳐 읽었다. Racket 은 모듈 언어 절만 읽었고, 패키지 판(raco pkg)은 보지 않았다.',
    '배포 서버·플랫폼, 모듈 내용 해시, 서명은 범위 밖이다.',
  ],
  next: [
    '재료 모듈 v0 을 실제로: 벽 두께·재료군·우선순위 기본값을 정의서에서 모듈 값으로 옮기는 목록과, 그 판을 설정 줄에 적는 기록 예제(#105 장면 다시 펼침)',
    '법규 팩 v0: #74 #75 #95 에 흩어진 문턱을 거르기 문턱 자리 꼴(값·쪽·문턱·적용·조항)로 모으고, 적용 조건이 읽는 칸 목록을 만든다',
  ],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('data.json, results.json 생성', claims.length, '주장', ['원문확인', '2차자료', '추정'].map(nGrade).join('/'));
