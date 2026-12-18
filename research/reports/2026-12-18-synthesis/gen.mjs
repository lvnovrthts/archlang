#!/usr/bin/env node
// #83 보고서 생성: 본문(article.mjs) + 주장(claims.mjs) + 도판(figures.mjs) → data.json. 번호는 본문에 나온 순서로 매긴다.
// 실행: node example.mjs && node gen.mjs && node ../../../scripts/report/build.mjs .
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { META, SECTIONS, CONCLUSION, CAPS, METHOD, LIMITS, NEXT } from './article.mjs';
import { C, SRC } from './claims.mjs';
import { FIGS } from './figures.mjs';

const cNo = new Map(), fNo = new Map(), sNo = new Map();
const num = (m, k, p, pool) => { if (!(k in pool)) throw new Error(`없는 열쇠: ${k}`); if (!m.has(k)) m.set(k, `${p}${m.size + 1}`); return m.get(k); };
const sub = (t) => t
  .replace(/\[((?:@\w+)(?:,\s*@\w+)*)\]/g, (_, s) => `[${s.split(/,\s*/).map((k) => num(cNo, k.slice(1), 'C', C)).join(', ')}]`)
  .replace(/\[#(\w+)\]/g, (_, k) => `[${num(fNo, k, 'F', FIGS)}]`);
const walk = (b) => {
  if (typeof b === 'string') return sub(b);
  if (b.figure) return { figure: num(fNo, b.figure, 'F', FIGS) };
  if (b.list) return { list: b.list.map(sub) };
  if (b.note) return { note: sub(b.note) };
  if (b.h3) return b;
  return { table: { caption: sub(b.table.caption), head: b.table.head, rows: b.table.rows.map((r) => r.map(sub)) } };
};
const abstract = sub(META.abstract);
const sections = SECTIONS.map((s) => ({ title: s.title, body: s.body.map(walk) }));
const conclusion = CONCLUSION.map(sub);
const figures = [...fNo].map(([k, id]) => ({ id, caption: sub(CAPS[k]), ...FIGS[k] }));
const claims = [...cNo].map(([k, id]) => { const [src, locator, claim, grade] = C[k]; return { id, claim, source: num(sNo, src, 'S', SRC), locator, quote: '', grade, verifier: 'research #83 (저장소 파일을 직접 읽거나 계산함)' }; });
const sources = [...sNo].map(([k, id]) => ({ id, ...SRC[k] }));
const n = (g) => claims.filter((c) => c.grade === g).length;
const data = { ...META, abstract, summary: [...META.summary, `주장 ${claims.length}개: 원문확인 ${n('원문확인')} / 2차자료 ${n('2차자료')} / 추정 ${n('추정')}. 도판 ${figures.length}장.`], method: METHOD, sources, claims, sections, conclusion, figures, limitations: LIMITS, next: NEXT };
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'data.json'), JSON.stringify(data, null, 1) + '\n');
const unused = Object.keys(C).filter((k) => !cNo.has(k));
console.log(data.summary.at(-1), unused.length ? `쓰지 않은 주장: ${unused.join(', ')}` : '');
