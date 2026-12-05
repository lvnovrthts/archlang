#!/usr/bin/env node
// 사용법: node scripts/report/build.mjs research/reports/YYYY-MM-DD-<slug>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, validate } from './lib.mjs';

export function buildDir(dir) {
  const data = JSON.parse(readFileSync(join(dir, 'data.json'), 'utf8'));
  const problems = validate(data);
  if (problems.length) {
    const e = new Error(`${dir}\n- ${problems.join('\n- ')}`);
    e.problems = problems;
    throw e;
  }
  const html = render(data);
  writeFileSync(join(dir, 'index.html'), html);
  return html;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2];
  if (!dir) {
    console.error('사용법: node scripts/report/build.mjs <보고서 폴더>');
    process.exit(1);
  }
  try {
    buildDir(dir);
    console.log(`생성: ${join(dir, 'index.html')}`);
  } catch (e) {
    console.error(`보고서 형식 오류:\n${e.message}`);
    process.exitCode = 1;
  }
}
