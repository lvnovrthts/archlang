#!/usr/bin/env node
// 현황 보고 생성.
//   node scripts/status/build.mjs daily            GitHub에서 모아 status/daily/<날짜>/ 에 data.json + index.html
//   node scripts/status/build.mjs weekly           status/weekly/<ISO 주차>/
//   node scripts/status/build.mjs --rebuild        저장된 data.json 들에서 index.html 만 다시 생성 (네트워크 없음)
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT } from '../report/reports.mjs';
import { render } from './render.mjs';
import { isoWeek } from './metrics.mjs';

export const STATUS_DIR = join(REPO_ROOT, 'status');

export function statusDirs(root = STATUS_DIR) {
  const out = [];
  for (const kind of ['daily', 'weekly']) {
    const base = join(root, kind);
    if (!existsSync(base)) continue;
    for (const n of readdirSync(base).sort()) {
      const p = join(base, n);
      if (statSync(p).isDirectory() && existsSync(join(p, 'data.json'))) out.push({ kind, id: n, dir: p });
    }
  }
  return out;
}

export function writeStatus(snapshot, root = STATUS_DIR) {
  const id = snapshot.kind === 'weekly' ? isoWeek(snapshot.today).id : snapshot.today;
  const dir = join(root, snapshot.kind, id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'data.json'), JSON.stringify(snapshot, null, 2) + '\n');
  writeFileSync(join(dir, 'index.html'), render(snapshot));
  return dir;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv[2];
  if (arg === '--rebuild') {
    for (const s of statusDirs()) {
      const data = JSON.parse(readFileSync(join(s.dir, 'data.json'), 'utf8'));
      writeFileSync(join(s.dir, 'index.html'), render(data));
      console.log(`다시 생성: ${s.dir}`);
    }
  } else if (arg === 'daily' || arg === 'weekly') {
    const { collect } = await import('./collect.mjs');
    const dir = writeStatus(collect({ kind: arg }));
    console.log(join(dir, 'index.html'));
  } else {
    console.error('사용법: node scripts/status/build.mjs daily | weekly | --rebuild');
    process.exitCode = 1;
  }
}
