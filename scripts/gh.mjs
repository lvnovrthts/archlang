// 클라우드 세션에서 GitHub REST API를 부르는 도우미.
// `gh pr`, `gh issue` 는 GraphQL 이라 막혀 있으므로 `gh api repos/{owner}/{repo}/...` 만 쓴다.
// {owner}/{repo} 는 gh 가 현재 저장소의 원격 주소로 채운다.
import { execFileSync } from 'node:child_process';

export function ghApi(method, path, body) {
  const args = ['api', '-X', method, path, '-H', 'Accept: application/vnd.github+json'];
  if (body !== undefined) args.push('--input', '-');
  const out = execFileSync('gh', args, {
    input: body !== undefined ? JSON.stringify(body) : undefined,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024, // 기본 1MB 를 이슈 목록 한 쪽(100개)이 넘긴다
  });
  return out ? JSON.parse(out) : null;
}

export function ghList(path) {
  const sep = path.includes('?') ? '&' : '?';
  const out = [];
  for (let page = 1; ; page++) {
    const data = ghApi('GET', `${path}${sep}per_page=100&page=${page}`);
    out.push(...data);
    if (data.length < 100) return out;
  }
}
