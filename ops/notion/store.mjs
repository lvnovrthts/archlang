// ops/notion/ids.json 읽기·쓰기. 비밀값이 아니므로 저장소에 커밋한다.
// 형식:
// {
//   "root_page_id": "...",
//   "human_user_id": "...",   // 최상위 페이지를 만든 사람
//   "bot_user_id": "...",
//   "version": "2026-12-01",
//   "databases": { "review": { "database_id": "...", "data_source_id": "...", "props": { "제목": "title", ... } } }
// }
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
export const IDS_PATH = process.env.NOTION_IDS_PATH || join(HERE, 'ids.json');

export function loadIds(path = IDS_PATH) {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function saveIds(ids, path = IDS_PATH) {
  writeFileSync(path, JSON.stringify(ids, null, 2) + '\n');
}

export function requireIds(path = IDS_PATH) {
  const ids = loadIds(path);
  if (!ids || !ids.databases) {
    throw new Error('ops/notion/ids.json 이 없다. 먼저 `node ops/notion/cli.mjs setup --root <페이지 URL>` 을 실행한다.');
  }
  return ids;
}
