#!/usr/bin/env node
// #183 입면 여덟 장(#187~#194)의 표를 한 파일(cases8.json)로 옮긴다. 여덟 장은 아직 main 에 없어 카드 브랜치에서 읽는다.
// 사용: git fetch origin && node research/reports/2027-01-01-facade-as-mass-operation/snap.mjs
// 한 번 만든 cases8.json 을 커밋해 두고 보고서는 그것만 읽는다(브랜치가 지워져도 다시 만들 수 있게).
import { execSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
export const CARDS = [[187, 'order', '정갈한 질서'], [188, 'screen', '스크린'], [189, 'weight', '무거움'], [190, 'transparent', '투명'], [191, 'volume', '볼륨'], [192, 'surface', '표면의 통제와 변형'], [193, 'plan', '평면과 이어진 공간'], [194, 'structure', '구조의 표현']];
const tmp = mkdtempSync(join(tmpdir(), 'c183-'));
const rows = [], from = [];
for (const [n, slug] of CARDS) {
  const ref = `origin/claude/research-${n}-facade-${slug}`, path = `research/reports/2027-01-01-facade-${slug}/cases.mjs`;
  const sha = execSync(`git rev-parse --short ${ref}`).toString().trim();
  mkdirSync(join(tmp, slug));
  writeFileSync(join(tmp, slug, 'cases.mjs'), execSync(`git show ${ref}:${path}`));
  const { CASES } = await import(join(tmp, slug, 'cases.mjs'));
  from.push({ card: n, branch: ref.replace('origin/', ''), commit: sha, path, n: CASES.length });
  for (const c of CASES) rows.push({ card: n, who: c.who, name: c.name, year: c.year, att: c.att, also: c.also ?? [], mass: c.mass, ops: c.ops, where: c.where, depth: c.depth, repeat: c.repeat, material: c.material, src: c.src });
}
writeFileSync(join(DIR, 'cases8.json'), JSON.stringify({ note: '#187~#194 카드 브랜치의 cases.mjs 를 옮긴 것. 칸 뜻은 각 카드의 table.mjs. [C?] 는 그 카드의 주장 번호다.', from, rows }, null, 1) + '\n');
console.log(`${rows.length}채`);
