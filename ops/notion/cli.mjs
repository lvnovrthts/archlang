#!/usr/bin/env node
// 노션 입출력 CLI. 에이전트는 노션을 이 스크립트로만 읽고 쓴다.
// 사용법: node ops/notion/cli.mjs help
import { readFileSync } from 'node:fs';
import { NotionClient } from './client.mjs';
import { loadIds, saveIds, requireIds } from './store.mjs';
import * as ops from './ops.mjs';

const HELP = `노션 입출력 CLI

설정
  setup --root <페이지 URL 또는 ID>     최상위 페이지 아래에 DB 7개를 만들고 ops/notion/ids.json 을 쓴다 (이미 있는 DB는 건너뜀)
  selftest                              읽기·쓰기·봇 명의 확인 (설정 직후 한 번)
  whoami                                이 커넥션의 봇 사용자

일간 리뷰
  review get [today|yesterday|YYYY-MM-DD]      오늘 리뷰를 읽어 구조화된 JSON으로 출력
  review mark <page_id> <작성중|제출|접수완료> [--receipt <url>]

보고
  report create <접수확인|일일|주간|일정제안|장애> <마크다운 파일> [--date D] [--title T] [--result 정상|일부실패|실패] [--link URL]

결정
  decision next-id
  decision list [--status 대기|승인|반려|보류|만료]
  decision upsert <JSON 파일 또는 ->   {id,title,grade,dept,recommendation,reversible,due,status,issue,body}

운영 로그
  log start <작업>
  log end <작업> <성공|부분|실패> "<요약>" ["<세션 URL>"]

로드맵·문서
  roadmap list
  roadmap patch <JSON 파일 또는 ->    {마일스톤, 단계, 목표일, 상태, 진행률, 메모}
  doc sync <저장소 경로.md>          PRD·명세서 사본 동기화
  minutes sync <저장소 경로.md>      회의록 사본 동기화

일반
  query <review|reports|decisions|oplog|roadmap|minutes|docs> [--filter JSON] [--sorts JSON] [--limit N]
        예: query oplog --sorts '[{"property":"시각","direction":"descending"}]' --limit 50

환경변수
  NOTION_VERSION (기본 2026-12-01), NOTION_TOKEN (Actions 전용. 클라우드 세션은 네트워크 시크릿이 헤더를 붙인다)
출력은 JSON이다. 실패하면 종료 코드 1.`;

export function parseArgs(argv) {
  const pos = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) flags[key] = true;
      else {
        flags[key] = next;
        i++;
      }
    } else pos.push(a);
  }
  return { pos, flags };
}

function readJsonArg(arg) {
  const text = arg === '-' ? readFileSync(0, 'utf8') : readFileSync(arg, 'utf8');
  return JSON.parse(text);
}

export async function run(argv, { client = new NotionClient(), out = (x) => console.log(JSON.stringify(x, null, 2)) } = {}) {
  const { pos, flags } = parseArgs(argv);
  const [cmd, sub, ...rest] = pos;
  switch (cmd) {
    case undefined:
    case 'help':
      console.log(HELP);
      return;
    case 'whoami':
      return out(await client.me());
    case 'setup': {
      if (!flags.root) throw new Error('--root <페이지 URL 또는 ID> 가 필요하다');
      const ids = await ops.setup(client, { root: flags.root, existing: loadIds(), log: (m) => console.error(m) });
      saveIds(ids);
      return out({ ok: true, ids_path: 'ops/notion/ids.json', databases: Object.keys(ids.databases) });
    }
    case 'selftest': {
      const r = await ops.selftest(client, requireIds());
      out(r);
      if (!r.ok) process.exitCode = 1;
      return;
    }
    case 'review': {
      const ids = requireIds();
      if (sub === 'get') return out(await ops.reviewGet(client, ids, ops.resolveDate(rest[0])));
      if (sub === 'mark') {
        const [pageId, status] = rest;
        if (!pageId || !status) throw new Error('review mark <page_id> <상태>');
        await ops.reviewMark(client, pageId, status, flags.receipt);
        return out({ ok: true });
      }
      break;
    }
    case 'report': {
      if (sub !== 'create') break;
      const [type, file] = rest;
      if (!type || !file) throw new Error('report create <유형> <마크다운 파일>');
      const markdown = readFileSync(file, 'utf8');
      return out(
        await ops.reportCreate(client, requireIds(), {
          type,
          markdown,
          date: flags.date,
          title: flags.title,
          result: flags.result,
          link: flags.link,
        }),
      );
    }
    case 'decision': {
      const ids = requireIds();
      if (sub === 'next-id') return out({ id: await ops.decisionNextId(client, ids) });
      if (sub === 'list') return out(await ops.decisionList(client, ids, { status: flags.status }));
      if (sub === 'upsert') return out(await ops.decisionUpsert(client, ids, readJsonArg(rest[0] || '-')));
      break;
    }
    case 'log': {
      const ids = requireIds();
      if (sub === 'start') {
        return out(await ops.logEntry(client, ids, { task: rest[0], phase: '시작' }));
      }
      if (sub === 'end') {
        const [task, result, summary, session] = rest;
        if (!task || !result) throw new Error('log end <작업> <성공|부분|실패> "<요약>" ["<세션 URL>"]');
        return out(await ops.logEntry(client, ids, { task, phase: '끝', result, summary, session }));
      }
      break;
    }
    case 'roadmap': {
      const ids = requireIds();
      if (sub === 'list') return out(await ops.roadmapList(client, ids));
      if (sub === 'patch') return out(await ops.roadmapPatch(client, ids, readJsonArg(rest[0] || '-')));
      break;
    }
    case 'doc':
      if (sub === 'sync') return out(await ops.docSync(client, requireIds(), rest[0]));
      break;
    case 'minutes':
      if (sub === 'sync') return out(await ops.minutesSync(client, requireIds(), rest[0]));
      break;
    case 'query': {
      const key = sub;
      const filter = flags.filter ? JSON.parse(flags.filter) : undefined;
      const sorts = flags.sorts ? JSON.parse(flags.sorts) : undefined;
      const limit = flags.limit ? Number(flags.limit) : undefined;
      return out(await ops.query(client, requireIds(), key, { filter, sorts, limit }));
    }
  }
  throw new Error(`알 수 없는 명령: ${argv.join(' ')}\n\n${HELP}`);
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  run(process.argv.slice(2)).catch((err) => {
    console.error(`오류: ${err.message}`);
    if (err.body) console.error(JSON.stringify(err.body));
    process.exitCode = 1;
  });
}
