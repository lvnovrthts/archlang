// #111 IFC 내보내기 시험 v0 의 보고서 수치를 지킨다(표 1·2, 그림 4·5). node --test 로 돈다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportIfc, SCENE_LOG, guid, encStr, fmtReal } from './export-ifc.mjs';
import { checkStep, parseStep, roundTrip, decodeStr } from './read-ifc.mjs';
import { MAPPING, MISSING, CATS } from './mapping.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const X = exportIfc();
const RT = roundTrip(X.text, X.scene, SCENE_LOG);

test('확인 1: 내보낸 .ifc 는 STEP 구문으로 끝까지 읽히고, 참조·속성 수·GlobalId 가 맞다', () => {
  const r = checkStep(X.text);
  assert.deepEqual(r.errors, []);
  assert.equal(r.schema, 'IFC4X3_ADD2');
  assert.equal(r.entities, X.entityCount);
});

test('저장된 scene-e3c.ifc 는 스크립트가 지금 내는 파일과 바이트까지 같다(결정성)', () => {
  assert.equal(readFileSync(join(DIR, 'scene-e3c.ifc'), 'utf8'), X.text);
  assert.equal(exportIfc().text, X.text);
});

test('검사기는 깨진 파일을 잡는다', () => {
  assert.equal(checkStep(X.text.replace('END-ISO-10303-21;', '')).ok, false);
  assert.equal(checkStep(X.text.replace(/#12=IFCPROJECT\(/, '#12=IFCPROJECT(#99999,')).ok, false);
  const lines = X.text.split('\n'); const k = lines.findIndex((l) => l.startsWith('#30='));
  assert.equal(checkStep([...lines.slice(0, k), lines[k].replace(';', ''), ...lines.slice(k + 1)].join('\n')).ok, false);
});

test('표 1: 다시 읽은 요소 수·길이·면적이 원래 장면과 같다', () => {
  assert.equal(RT.allSame, true, JSON.stringify(RT.rows.filter((r) => !r.same)));
  const S = Object.fromEntries(RT.read.spaces.map((s) => [s.id, s]));
  assert.equal(S.S1.area, 36); assert.equal(S.S2.area, 24);
  assert.equal(S.S1.longName, '거실');
  assert.equal(RT.read.slabs[0].area, 63.24);
  assert.equal(RT.read.walls.length, 6);
  assert.equal(RT.read.bounds.length, 10);
  assert.equal(RT.read.bounds.filter((b) => b[2] === 'VIRTUAL').length, 2);
});

test('그림 5 (나): IFC 에 실린 액션 기록을 다시 펼치면 요소 목록이 글자까지 같다', () => {
  assert.equal(RT.read.log.length, SCENE_LOG.length);
  assert.equal(RT.replay.exact, true);
  assert.equal(RT.replay.allSame, true);
});

test('그림 3 (c): 실 면적 축 / Gross / Net', () => {
  const S1 = X.scene.spaces.find((s) => s.id === 'S1'), S2 = X.scene.spaces.find((s) => s.id === 'S2');
  assert.deepEqual([S1.axisArea, S1.gross, S1.net], [36, 33.88, 33.48]);
  assert.deepEqual([S2.axisArea, S2.gross, S2.net], [24, 22.28, 22.28]);
});

test('확인 2: 대응표의 빠진 칸은 모두 까닭이 있다', () => {
  for (const r of MAPPING) {
    assert.ok(CATS.includes(r.how), `${r.el} ${r.field}: 갈래 ${r.how}`);
    if (MISSING.has(r.how)) assert.ok(r.why && r.why.trim().length > 5, `${r.el} ${r.field}: 까닭 없음`);
  }
  assert.equal(MAPPING.filter((r) => MISSING.has(r.how)).length, 36);
});

test('STEP 낱말: 한글 문자열·실수·GlobalId 꼴', () => {
  assert.equal(encStr("거실 'A'"), "'\\X2\\AC70C2E4\\X0\\ ''A'''");
  assert.equal(decodeStr("\\X2\\AC70C2E4\\X0\\ ''A''"), "거실 'A'");
  assert.equal(fmtReal(3), '3.'); assert.equal(fmtReal(1e-5), '1.E-05'); assert.equal(fmtReal(-0.1), '-0.1');
  const g = guid('s', 'k');
  assert.match(g, /^[0-3][0-9A-Za-z_$]{21}$/);
  assert.equal(parseStep(X.text).ents.get(12).type, 'IFCPROJECT');
});
