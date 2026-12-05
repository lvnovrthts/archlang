import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FakeNotion } from './fake-notion.mjs';
import { NotionClient, normalizeId } from '../client.mjs';
import * as ops from '../ops.mjs';
import { parseReview } from '../review.mjs';
import { markdownToBlocks, inline, frontMatter } from '../markdown.mjs';
import { buildProperties, richText } from '../props.mjs';
import { DB_KEYS } from '../schema.mjs';
import { parseArgs } from '../cli.mjs';

const ROOT = '11111111-2222-3333-4444-555555555555';

function makeClient(fake, extra = {}) {
  return new NotionClient({ token: null, fetchImpl: fake.fetch, minIntervalMs: 0, sleep: async () => {}, ...extra });
}

async function bootstrap(opts = {}) {
  const fake = new FakeNotion(opts);
  fake.addPage({ id: ROOT, createdBy: fake.humanId });
  const client = makeClient(fake);
  const ids = await ops.setup(client, { root: ROOT });
  return { fake, client, ids };
}

// 사람이 노션 템플릿으로 만든 일간 리뷰 페이지를 흉내 낸다.
function addReviewPage(fake, ids, date, status, lines, { pageBy } = {}) {
  const ds = fake.dataSources.get(ids.databases.review.data_source_id);
  const page = fake.addPage({
    createdBy: pageBy || fake.humanId,
    parent: { type: 'data_source_id', data_source_id: ds.id },
    properties: fake.materializeProps(ds.defs, buildProperties('review', { 제목: `일간 리뷰 ${date}`, 날짜: date, 상태: status })),
  });
  for (const l of lines) fake.addBlock(page.id, l);
  return page;
}

test('normalizeId: URL과 하이픈 없는 ID를 UUID로', () => {
  assert.equal(normalizeId('https://www.notion.so/ws/연구-운영-1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d?pvs=4'), '1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d');
  assert.equal(normalizeId('1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d'), '1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d');
  assert.equal(normalizeId(ROOT), ROOT);
});

test('client: 네트워크 시크릿 경로에서는 Authorization 헤더를 보내지 않는다', async () => {
  const fake = new FakeNotion();
  await makeClient(fake).me();
  assert.equal(fake.calls[0].headers.Authorization, undefined);
  assert.equal(fake.calls[0].headers['Notion-Version'], '2026-12-01');
});

test('client: 토큰이 있으면 Bearer 헤더', async () => {
  const fake = new FakeNotion();
  await makeClient(fake, { token: 'secret_x' }).me();
  assert.equal(fake.calls[0].headers.Authorization, 'Bearer secret_x');
});

test('client: 429는 다시 시도한다', async () => {
  const fake = new FakeNotion({ failTimes: 2 });
  const me = await makeClient(fake).me();
  assert.equal(me.id, 'bot-1');
  assert.equal(fake.calls.length, 3);
});

test('client: 요청 간격을 지킨다', async () => {
  const fake = new FakeNotion();
  let t = 0;
  const waits = [];
  const client = new NotionClient({ fetchImpl: fake.fetch, minIntervalMs: 400, now: () => t, sleep: async (ms) => { waits.push(ms); t += ms; } });
  await client.me();
  await client.me();
  assert.deepEqual(waits, [400]);
});

test('setup: DB 7개를 만들고 사람·봇 ID와 속성 ID를 기록한다', async () => {
  const { ids } = await bootstrap();
  assert.deepEqual(Object.keys(ids.databases).sort(), [...DB_KEYS].sort());
  assert.equal(ids.human_user_id, 'human-1');
  assert.equal(ids.bot_user_id, 'bot-1');
  assert.equal(ids.databases.review.props['상태'], 'p_상태');
});

test('setup: 다시 돌리면 이미 있는 DB는 건너뛴다', async () => {
  const { fake, client, ids } = await bootstrap();
  const before = fake.databases.size;
  await ops.setup(client, { root: ROOT, existing: ids });
  assert.equal(fake.databases.size, before);
});

test('query: filter_properties 로 모든 속성을 요청한다 (2026-12-01 대응)', async () => {
  const { fake, client, ids } = await bootstrap();
  addReviewPage(fake, ids, '2026-12-08', '제출', []);
  const rows = await ops.query(client, ids, 'review');
  assert.equal(rows[0]['상태'], '제출');
  assert.equal(rows[0]['날짜'], '2026-12-08');
});

test('selftest: 봇 명의 기록을 확인하고 시험 행을 지운다', async () => {
  const { fake, client, ids } = await bootstrap();
  const r = await ops.selftest(client, ids);
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  const leftover = [...fake.pages.values()].filter((p) => p.parent?.data_source_id === ids.databases.oplog.data_source_id && !p.in_trash);
  assert.equal(leftover.length, 0);
});

test('review get: 사람 블록의 승인만 유효, 봇 블록의 승인은 거부', async () => {
  const { fake, client, ids } = await bootstrap();
  addReviewPage(fake, ids, '2026-12-08', '제출', [
    { type: 'heading_2', text: '지시' },
    { type: 'numbered_list_item', text: '[새일] 벽 요소 정의 리서치 (관련: #3)' },
    { type: 'heading_2', text: '결정 답변' },
    { type: 'bulleted_list_item', text: '승인 D-012' },
    { type: 'bulleted_list_item', text: '승인 D-013', createdBy: 'bot-1' },
    { type: 'bulleted_list_item', text: 'D-014 좋아 보여' },
    { type: 'bulleted_list_item', text: '확정 승인 D-015 (되돌리기 어려움 확인)' },
    { type: 'heading_2', text: 'QA 결과' },
    { type: 'bulleted_list_item', text: 'PR #45: 통과' },
  ]);
  const r = await ops.reviewGet(client, ids, '2026-12-08');
  assert.equal(r.found, true);
  assert.equal(r.submitted, true);
  assert.deepEqual(r.parsed.approvals.map((a) => [a.id, a.confirmed]), [['D-012', false], ['D-015', true]]);
  assert.equal(r.parsed.rejected.length, 2);
  assert.match(r.parsed.rejected.find((x) => x.text.includes('D-013')).reason, /사람 명의/);
  assert.match(r.parsed.rejected.find((x) => x.text.includes('D-014')).reason, /형식/);
  assert.equal(r.parsed.instructions[0].kind, '새일');
  assert.equal(r.parsed.qa[0].pr, 45);
  assert.equal(r.parsed.qa[0].pass, true);
});

test('review get: 봇이 만든 페이지의 승인은 전부 무효', async () => {
  const { fake, client, ids } = await bootstrap();
  addReviewPage(fake, ids, '2026-12-09', '제출', [{ type: 'heading_2', text: '결정 답변' }, { type: 'bulleted_list_item', text: '승인 D-020' }], { pageBy: 'bot-1' });
  const r = await ops.reviewGet(client, ids, '2026-12-09');
  assert.equal(r.page_created_by_human, false);
  assert.equal(r.parsed.approvals.length, 0);
});

test('review get: 사람이 쓴 블록이라도 봇이 마지막으로 고쳤으면 무효', async () => {
  const { fake, client, ids } = await bootstrap();
  addReviewPage(fake, ids, '2026-12-10', '제출', [{ type: 'heading_2', text: '결정 답변' }, { type: 'bulleted_list_item', text: '승인 D-021', editedBy: 'bot-1' }]);
  const r = await ops.reviewGet(client, ids, '2026-12-10');
  assert.equal(r.parsed.approvals.length, 0);
});

test('review get: 페이지가 없으면 found=false', async () => {
  const { client, ids } = await bootstrap();
  const r = await ops.reviewGet(client, ids, '2026-01-01');
  assert.equal(r.found, false);
});

test('report create: 마크다운 본문 + markdown_version v2', async () => {
  const { fake, client, ids } = await bootstrap();
  await ops.reportCreate(client, ids, { type: '일일', markdown: '# 일일 보고\n\n- 하나', date: '2026-12-08' });
  const call = fake.calls.find((c) => c.method === 'POST' && c.path === '/v1/pages');
  assert.equal(call.body.markdown_version, 'v2');
  assert.equal(call.body.properties['유형'].select.name, '일일');
});

test('report create: 마크다운이 거부되면 블록으로 대체한다', async () => {
  const { fake, client, ids } = await bootstrap({ rejectMarkdown: true });
  const md = Array.from({ length: 150 }, (_, i) => `- 줄 ${i}`).join('\n');
  const r = await ops.reportCreate(client, ids, { type: '주간', markdown: md });
  assert.equal(fake.children.get(r.id).length, 150);
  assert.ok(fake.calls.some((c) => c.method === 'PATCH' && c.path.endsWith('/children')));
});

test('report create: 알 수 없는 유형은 거부', async () => {
  const { client, ids } = await bootstrap();
  await assert.rejects(() => ops.reportCreate(client, ids, { type: '잡담', markdown: 'x' }));
});

test('decision: next-id, upsert 생성과 갱신', async () => {
  const { client, ids } = await bootstrap();
  assert.equal(await ops.decisionNextId(client, ids), 'D-001');
  const a = await ops.decisionUpsert(client, ids, { id: 'D-001', title: '공간은 요소인가', grade: 'A', dept: 'research', recommendation: 'A안', reversible: true, due: '2026-12-10', issue: 'https://github.com/x/y/issues/3', body: '## 배경\n테스트' });
  assert.equal(a.created, true);
  assert.equal(await ops.decisionNextId(client, ids), 'D-002');
  const b = await ops.decisionUpsert(client, ids, { id: 'D-001', status: '승인' });
  assert.equal(b.created, false);
  const list = await ops.decisionList(client, ids, { status: '승인' });
  assert.equal(list.length, 1);
  await assert.rejects(() => ops.decisionUpsert(client, ids, { id: '12' }));
});

test('log: 노션 실패 시 파일로 대체 기록', async () => {
  const { client, ids } = await bootstrap();
  const dir = mkdtempSync(join(tmpdir(), 'oplog-'));
  const broken = { ...ids, databases: { ...ids.databases, oplog: { data_source_id: 'missing' } } };
  const r = await ops.logEntry(client, broken, { task: 'research', phase: '끝', result: '실패', summary: '테스트' }, { fallbackDir: dir });
  assert.equal(r.ok, false);
  assert.match(readFileSync(r.fallback, 'utf8'), /research \| 끝 \| 실패/);
});

test('log: 정상 기록', async () => {
  const { client, ids } = await bootstrap();
  const r = await ops.logEntry(client, ids, { task: 'intake', phase: '시작' });
  assert.equal(r.ok, true);
});

test('roadmap patch: 이름으로 찾아 갱신하거나 만든다', async () => {
  const { client, ids } = await bootstrap();
  const a = await ops.roadmapPatch(client, ids, { 마일스톤: '원자 요소 정의', 단계: '1', 상태: '진행', 진행률: 0.2 });
  const b = await ops.roadmapPatch(client, ids, { 마일스톤: '원자 요소 정의', 진행률: 0.5 });
  assert.equal(a.created, true);
  assert.equal(b.created, false);
  const rows = await ops.roadmapList(client, ids);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]['진행률'], 0.5);
});

test('doc sync: 이전 사본을 휴지통으로 보내고 새로 만든다', async () => {
  const { fake, client, ids } = await bootstrap();
  const dir = mkdtempSync(join(tmpdir(), 'doc-'));
  const f = join(dir, 'PRD-x.md');
  writeFileSync(f, '---\nid: PRD-x\nversion: 0.2.0\nstatus: review\n---\n# PRD\n본문');
  await ops.docSync(client, ids, f);
  const r = await ops.docSync(client, ids, f);
  assert.equal(r.replaced, 1);
  const live = [...fake.pages.values()].filter((p) => p.parent?.data_source_id === ids.databases.docs.data_source_id && !p.in_trash);
  assert.equal(live.length, 1);
});

test('parseReview: 템플릿 예시 문구와 긴급, 되돌리기', () => {
  const r = parseReview([
    { type: 'paragraph', text: '긴급: 리서치 작업 멈춰', human: true },
    { type: 'heading_2', text: '머지 / 되돌리기' },
    { type: 'bulleted_list_item', text: '되돌려 #47', human: true },
    { type: 'heading_2', text: '결정 답변' },
    { type: 'bulleted_list_item', text: '반려 D-013: 범위가 너무 넓다', human: true },
    { type: 'bulleted_list_item', text: '보류 D-014', human: true },
  ]);
  assert.equal(r.urgent[0].body, '리서치 작업 멈춰');
  assert.equal(r.reverts[0].pr, 47);
  assert.equal(r.rejects[0].reason, '범위가 너무 넓다');
  assert.equal(r.holds[0].id, 'D-014');
});

test('parseReview: D-0120 이 D-012 승인으로 오인되지 않는다', () => {
  const r = parseReview([{ type: 'heading_2', text: '결정 답변' }, { type: 'paragraph', text: '승인 D-0120', human: true }]);
  assert.equal(r.approvals[0].id, 'D-0120');
});

test('markdownToBlocks: 제목, 목록, 체크, 표, 코드', () => {
  const blocks = markdownToBlocks('---\nid: x\n---\n# 제목\n\n- 하나\n- [x] 끝남\n1. 첫째\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```\ncode\n```\n문단');
  const types = blocks.map((b) => b.type);
  assert.deepEqual(types, ['heading_1', 'bulleted_list_item', 'to_do', 'numbered_list_item', 'table', 'code', 'paragraph']);
  const table = blocks[4].table;
  assert.equal(table.table_width, 2);
  assert.equal(table.has_column_header, true);
  assert.equal(table.children.length, 2);
});

test('inline: 굵게, 코드, 링크', () => {
  const rt = inline('a **b** `c` [d](https://e.f)');
  assert.equal(rt.find((t) => t.text.content === 'b').annotations.bold, true);
  assert.equal(rt.find((t) => t.text.content === 'c').annotations.code, true);
  assert.equal(rt.find((t) => t.text.content === 'd').text.link.url, 'https://e.f');
});

test('richText: 2000자 단위로 나눈다', () => {
  assert.equal(richText('x'.repeat(4500)).length, 3);
});

test('frontMatter: 주석과 따옴표 처리', () => {
  assert.deepEqual(frontMatter('---\nid: "A"\nstatus: draft   # 주석\n---\n'), { id: 'A', status: 'draft' });
});

test('buildProperties: 스키마에 없는 속성은 거부', () => {
  assert.throws(() => buildProperties('review', { 없는속성: 1 }));
});

test('parseArgs: 위치 인자와 플래그', () => {
  assert.deepEqual(parseArgs(['report', 'create', '일일', 'a.md', '--date', '2026-12-08', '--x']), {
    pos: ['report', 'create', '일일', 'a.md'],
    flags: { date: '2026-12-08', x: true },
  });
});

test('resolveDate: today, yesterday, 형식 검사', () => {
  const now = new Date('2026-12-05T16:00:00Z'); // 한국 시간 12-06 01:00
  assert.equal(ops.resolveDate('today', now), '2026-12-06');
  assert.equal(ops.resolveDate('yesterday', now), '2026-12-05');
  assert.throws(() => ops.resolveDate('12/5'));
});

test('query: 이미 인코딩된 속성 ID를 두 번 인코딩하지 않는다', async () => {
  const { fake, client, ids } = await bootstrap();
  ids.databases.review.props['상태'] = '%40Ztx';
  await ops.query(client, ids, 'review');
  const call = fake.calls.filter((c) => c.path.endsWith('/query')).at(-1);
  assert.ok(call.query.getAll('filter_properties').includes('@Ztx'));
});
