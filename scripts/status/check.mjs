#!/usr/bin/env node
// 현황 보고 검사: 각 index.html 이 같은 폴더의 data.json 에서 생성된 그대로인지 본다.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { render } from './render.mjs';
import { statusDirs } from './build.mjs';

export function checkStatus(root) {
  const problems = [];
  for (const s of statusDirs(root)) {
    const html = join(s.dir, 'index.html');
    if (!existsSync(html)) {
      problems.push(`${s.dir}: index.html 이 없다`);
      continue;
    }
    const data = JSON.parse(readFileSync(join(s.dir, 'data.json'), 'utf8'));
    if (readFileSync(html, 'utf8') !== render(data)) problems.push(`${s.dir}: index.html 이 data.json 과 다르다. node scripts/status/build.mjs --rebuild`);
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const p = checkStatus();
  if (p.length) {
    console.error(p.join('\n'));
    process.exitCode = 1;
  } else console.log(`현황 보고 ${statusDirs().length}개 통과`);
}
