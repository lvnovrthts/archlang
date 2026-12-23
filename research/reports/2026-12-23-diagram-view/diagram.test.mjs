// #108 다이어그램 뷰 v0 의 보고서 수치를 지킨다(표 4·5, 그림 5~8). node --test 로 돈다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replay, append, areaKpi, proposeStack, EDITS, runEdit, verdict } from './diagram.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const LOG = JSON.parse(readFileSync(join(DIR, 'source.json'), 'utf8')).log;

test('엔진 쌓기 제안 = 기록 14~16 줄', () => {
  const P = proposeStack(replay(LOG.slice(0, 13)), 'M1');
  assert.equal(P.net, 368);
  assert.deepEqual(P.lines, LOG.slice(13).map((l) => ({ 동사: l.동사, 인자: l.인자 })));
});

test('표 4: 편집 여덟은 끝에 붙고, 끝 줄을 빼면 처음 상태', () => {
  for (const e of EDITS) {
    const r = runEdit(LOG, e);
    assert.ok(r.prefixKept, e.id);
    assert.ok(r.undoSame, e.id);
  }
});

test('표 4: 반대 조작 판정', () => {
  const V = Object.fromEntries(EDITS.map((e) => [e.id, verdict(runEdit(LOG, e))]));
  assert.deepEqual(V, { E1: '그림만 되돌아옴', E2: '되돌아옴', E3: '되돌아오지 않음', E4: '되돌아옴', E5: '그림만 되돌아옴', E6: '그림만 되돌아옴', E7: '반대 조작 없음', E8: '되돌아옴' });
});

test('표 5: 알림과 면적 KPI', () => {
  const S1 = (id) => runEdit(LOG, EDITS.find((e) => e.id === id)).S1;
  assert.deepEqual(replay(LOG).alerts.map((a) => a.kind), ['자리']);
  assert.deepEqual(S1('E6').alerts, []);
  assert.ok(S1('E7').alerts.some((a) => a.kind === '시선'));
  assert.equal(areaKpi(S1('E8')).상업.v, '미정');
  assert.equal(areaKpi(S1('E2')).주거.v, '넘침');
});

test('그림 8: 워크플로우 끝 상태에 알림이 없다', () => {
  const L = append(LOG, [...EDITS.find((e) => e.id === 'E6').lines, ...EDITS.find((e) => e.id === 'E4').lines, { 동사: '비우기', 인자: { 덩어리: 'M1', 층: [1, 2], 윤곽: [4, 4, 10, 12] } }]);
  assert.deepEqual(replay(L).alerts, []);
});
