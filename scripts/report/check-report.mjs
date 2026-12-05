#!/usr/bin/env node
// 보고서 검사. data.json 형식, index.html 이 data.json 에서 생성된 최신본인지, SVG가 있는지 본다.
// 사용법: node scripts/report/check-report.mjs <폴더>  |  --all
import { readFileSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { render, validate } from './lib.mjs';
import { reportDirs } from './reports.mjs';

export function checkDir(dir) {
  const problems = [];
  const dataPath = join(dir, 'data.json');
  if (!existsSync(dataPath)) return [`${dir}: data.json 이 없다`];
  let data;
  try {
    data = JSON.parse(readFileSync(dataPath, 'utf8'));
  } catch (e) {
    return [`${dir}: data.json 을 읽을 수 없다 (${e.message})`];
  }
  problems.push(...validate(data).map((p) => `${dir}: ${p}`));
  if (!/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/.test(basename(dir))) {
    problems.push(`${dir}: 폴더 이름은 YYYY-MM-DD-<영문 소문자 slug>`);
  }
  const htmlPath = join(dir, 'index.html');
  if (!existsSync(htmlPath)) problems.push(`${dir}: index.html 이 없다. build.mjs 를 실행한다`);
  else if (!problems.length) {
    const html = readFileSync(htmlPath, 'utf8');
    if (html !== render(data)) problems.push(`${dir}: index.html 이 data.json 과 다르다. build.mjs 로 다시 생성한다(손으로 고치지 않는다)`);
    if (!/<svg[\s>]/.test(html) || !/<(polygon|polyline)\s/.test(html)) problems.push(`${dir}: SVG 폴리곤이 없다`);
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv[2];
  const dirs = arg === '--all' ? reportDirs() : arg ? [arg] : [];
  if (!dirs.length && arg !== '--all') {
    console.error('사용법: node scripts/report/check-report.mjs <폴더> | --all');
    process.exit(1);
  }
  const all = dirs.flatMap(checkDir);
  if (all.length) {
    console.error(all.join('\n'));
    process.exitCode = 1;
  } else console.log(`보고서 ${dirs.length}개 통과`);
}
