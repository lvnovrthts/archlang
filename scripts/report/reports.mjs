// 보고서 폴더 목록. research/reports/ 아래 data.json 이 있는 폴더.
import { readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const REPORTS_DIR = join(REPO_ROOT, 'research', 'reports');

export function reportDirs(root = REPORTS_DIR) {
  if (!existsSync(root)) return [];
  return readdirSync(root)
    .map((n) => join(root, n))
    .filter((p) => statSync(p).isDirectory() && existsSync(join(p, 'data.json')))
    .sort();
}
