// #112 확인 방법 시험: (1) 판마다 원본 칸 (2) 프레임 선택지마다 두 건물 결과. 펜 대응표의 동사는 있는 시험 표기에서 왔다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PANELS, PEN, TOUCH, OPTIONS, runFisher, runJewish, summarize, nearestDir } from './frame.mjs';

const data = JSON.parse(readFileSync(new URL('./data.json', import.meta.url), 'utf8'));

test('확인 1: 판마다 보이는 원본 칸과 고치는 법이 있고, 그림 1 에 판마다 "원본:" 표시가 있다', () => {
  for (const p of PANELS) assert.ok(p.shows && p.edits && p.basis, p.name);
  const f1 = data.figures.find((f) => f.id === 'F1');
  assert.equal(f1.shapes.filter((s) => s.kind === 'text' && s.text.includes('원본:')).length, PANELS.length);
});

test('확인 2: 선택지 넷 × 두 건물 모두 결과가 나오고 그림에 그려졌다', () => {
  for (const id of ['F8', 'F10']) {
    const f = data.figures.find((x) => x.id === id);
    assert.equal(f.panels.length, OPTIONS.length);
    for (const p of f.panels) assert.ok(p.shapes.some((s) => s.role === 'accent'));
  }
});

test('프레임 결과: 나중 질서는 나중 격자, C′ 는 교차 칸 미정, 사람 지정은 고른 질서, 전이 구역은 이음선', () => {
  assert.deepEqual(summarize(runFisher('가')).angles, [45]);
  assert.equal(runFisher('가').frame, 'G2');
  assert.equal(runJewish('가').frame, 'G4');
  assert.deepEqual(summarize(runJewish('가')).angles, [90]);
  assert.ok(runFisher('나').gap && runJewish('나').gap);
  assert.equal(runFisher('다').frame, 'G1');
  assert.equal(runJewish('다').frame, 'P');
  assert.ok(runFisher('라').bridge && !runFisher('라').gap);
  assert.ok(runJewish('라').bridge && !runJewish('라').gap);
});

test('가까운 격자 방향', () => {
  assert.equal(nearestDir(70.8, 45), 45);
  assert.equal(nearestDir(70.8, 0), 90);
  assert.equal(nearestDir(100, 45), 135);
});

test('펜 대응표: 동사 없음은 둘이고 결정 요청에 올렸다. 무지개떡 조작은 #108 줄을 그대로 쓴다', () => {
  assert.equal(PEN.length, 20);
  assert.deepEqual(PEN.filter((p) => !p.verb).map((p) => p.note), ['D-178', 'D-178']);
  assert.equal(TOUCH.filter((t) => t.edit).length, 8);
  assert.ok(TOUCH.filter((t) => t.edit).every((t) => t.lines.length >= 1));
});
