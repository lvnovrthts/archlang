// 노션 작업 단위. cli.mjs 가 이 함수들을 부른다. 테스트에서는 가짜 fetch를 넣은 클라이언트로 부른다.
import { readFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DATABASES, DB_KEYS } from './schema.mjs';
import { buildProperties, readProperties, richText } from './props.mjs';
import { markdownToBlocks, blockText, chunk, stripFrontMatter, frontMatter } from './markdown.mjs';
import { parseReview } from './review.mjs';
import { NotionError, normalizeId } from './client.mjs';

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// ---- 날짜 (한국 시간) ----
export function kstDate(d = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(d);
}
export function kstDateTime(d = new Date()) {
  const t = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul',
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(d);
  return t.replace(' ', 'T') + '+09:00';
}
export function resolveDate(arg, now = new Date()) {
  if (!arg || arg === 'today') return kstDate(now);
  if (arg === 'yesterday') return kstDate(new Date(now.getTime() - 86400000));
  if (/^\d{4}-\d{2}-\d{2}$/.test(arg)) return arg;
  throw new Error(`날짜 형식이 아니다: ${arg} (YYYY-MM-DD, today, yesterday)`);
}

// ---- 공통 ----
function db(ids, key) {
  const d = ids?.databases?.[key];
  if (!d?.data_source_id) throw new Error(`ids.json 에 ${key} 데이터베이스가 없다. setup 을 다시 실행한다.`);
  return d;
}

export async function query(client, ids, key, { filter, sorts, limit } = {}) {
  const d = db(ids, key);
  // 노션의 속성 ID는 이미 URL 인코딩된 문자열(예: "%40Ztx")로 온다. 쿼리 문자열을 만들 때 다시 인코딩되므로 먼저 풀어 둔다.
  const decode = (s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  };
  const filterProperties = d.props ? Object.values(d.props).map(decode) : undefined;
  const pages = await client.queryDataSource(
    d.data_source_id,
    { ...(filter ? { filter } : {}), ...(sorts ? { sorts } : {}) },
    { filterProperties, limit },
  );
  return pages.map((p) => ({ id: p.id, url: p.url, created_by: p.created_by?.id, ...readProperties(p) }));
}

function isMarkdownRejection(err) {
  return err instanceof NotionError && err.status === 400 && /markdown/i.test(err.message);
}

// 데이터베이스에 행(페이지)을 만든다. markdown 이 있으면 본문으로 넣는다.
export async function createRow(client, ids, key, values, { markdown } = {}) {
  const d = db(ids, key);
  const base = {
    parent: { type: 'data_source_id', data_source_id: d.data_source_id },
    properties: buildProperties(key, values),
  };
  if (!markdown) return client.createPage(base);
  try {
    return await client.createPage({ ...base, markdown, markdown_version: 'v2' });
  } catch (err) {
    if (!isMarkdownRejection(err)) throw err;
    // 대체 경로: 블록으로 변환해 100개씩 나눠 넣는다.
    const blocks = markdownToBlocks(markdown);
    const [first = [], ...rest] = chunk(blocks, 100);
    const page = await client.createPage({ ...base, children: first });
    for (const part of rest) await client.appendChildren(page.id, part);
    return page;
  }
}

export function updateRow(client, key, pageId, values) {
  return client.updatePage(pageId, { properties: buildProperties(key, values) });
}

// 페이지의 모든 블록을 깊이 3까지 읽어 줄 목록으로 만든다.
export async function readLines(client, pageId, { humanId, botId, depth = 3 } = {}) {
  const out = [];
  const walk = async (id, level) => {
    const children = await client.blockChildren(id);
    for (const b of children) {
      const author = b.created_by?.id || null;
      const editor = b.last_edited_by?.id || null;
      // 사람 판정: 사람 ID를 알면 작성자와 마지막 편집자 모두 사람이어야 한다.
      // 모르면 봇이 아닌 것을 사람으로 본다.
      const isHuman = humanId
        ? author === humanId && (!editor || editor === humanId)
        : author !== botId && (!editor || editor !== botId);
      out.push({ blockId: b.id, type: b.type, text: blockText(b), human: Boolean(author) && isHuman, author, editor });
      if (b.has_children && level < depth) await walk(b.id, level + 1);
    }
  };
  await walk(pageId, 1);
  return out;
}

// ---- setup ----
export async function setup(client, { root, existing = null, log = () => {} }) {
  const rootId = normalizeId(root);
  const page = await client.retrievePage(rootId);
  const me = await client.me();
  const ids = {
    root_page_id: rootId,
    human_user_id: existing?.human_user_id || page.created_by?.id || null,
    bot_user_id: me.id,
    version: client.version,
    databases: { ...(existing?.databases || {}) },
  };
  for (const key of DB_KEYS) {
    if (ids.databases[key]?.data_source_id) {
      log(`이미 있음: ${DATABASES[key].title}`);
      continue;
    }
    const def = DATABASES[key];
    const created = await client.createDatabase({
      parent: { type: 'page_id', page_id: rootId },
      title: richText(def.title),
      icon: { type: 'emoji', emoji: def.icon },
      initial_data_source: { properties: def.properties },
    });
    let dsId = created.data_sources?.[0]?.id;
    if (!dsId) {
      const full = await client.retrieveDatabase(created.id);
      dsId = full.data_sources?.[0]?.id;
    }
    if (!dsId) throw new Error(`${def.title}: data source ID를 얻지 못했다`);
    const ds = await client.retrieveDataSource(dsId);
    const props = {};
    for (const [name, p] of Object.entries(ds.properties || {})) props[name] = p.id;
    ids.databases[key] = { title: def.title, database_id: created.id, data_source_id: dsId, props };
    log(`만듦: ${def.title}`);
  }
  return ids;
}

// ---- selftest ----
export async function selftest(client, ids) {
  const steps = [];
  const step = async (name, fn) => {
    try {
      const detail = await fn();
      steps.push({ name, ok: true, detail });
    } catch (err) {
      steps.push({ name, ok: false, detail: err.message });
    }
  };
  let me;
  await step('봇 확인 (users/me)', async () => {
    me = await client.me();
    return `${me.name || '(이름 없음)'} ${me.id}`;
  });
  await step('최상위 페이지 읽기', async () => {
    const p = await client.retrievePage(ids.root_page_id);
    return `만든 사람 ${p.created_by?.id}`;
  });
  let testPage;
  await step('운영 로그에 시험 행 쓰기', async () => {
    testPage = await createRow(client, ids, 'oplog', {
      제목: `selftest ${kstDateTime()}`,
      작업: 'manual',
      시각: kstDateTime(),
      단계: '끝',
      결과: '성공',
      요약: 'selftest',
    });
    return testPage.id;
  });
  await step('봇 명의로 기록되는지', async () => {
    if (!testPage) throw new Error('시험 행이 없다');
    const p = await client.retrievePage(testPage.id);
    const by = p.created_by?.id;
    if (me && by !== me.id) throw new Error(`작성자 ${by} 가 봇 ${me.id} 와 다르다`);
    if (ids.human_user_id && by === ids.human_user_id) throw new Error('사람 명의로 기록됐다');
    return `작성자 ${by}`;
  });
  await step('일간 리뷰 조회', async () => {
    const rows = await query(client, ids, 'review', { limit: 1 });
    return `${rows.length}행`;
  });
  await step('시험 행 지우기', async () => {
    if (testPage) await client.trashPage(testPage.id);
    return 'ok';
  });
  return { ok: steps.every((s) => s.ok), steps, requests: client.requestCount };
}

// ---- 일간 리뷰 ----
export async function reviewGet(client, ids, date) {
  const rows = await query(client, ids, 'review', {
    filter: { property: '날짜', date: { equals: date } },
  });
  if (!rows.length) return { date, found: false, status: null, parsed: null };
  const row = rows[0];
  const page = await client.retrievePage(row.id);
  const lines = await readLines(client, row.id, { humanId: ids.human_user_id, botId: ids.bot_user_id });
  const pageByHuman = ids.human_user_id ? page.created_by?.id === ids.human_user_id : page.created_by?.id !== ids.bot_user_id;
  const parsed = parseReview(lines.map((l) => ({ ...l, human: l.human && pageByHuman })));
  return {
    date,
    found: true,
    page_id: row.id,
    url: row.url,
    status: row['상태'],
    submitted: row['상태'] === '제출',
    page_created_by_human: pageByHuman,
    duplicates: rows.length - 1,
    parsed,
  };
}

export function reviewMark(client, pageId, status, receiptUrl) {
  return updateRow(client, 'review', pageId, { 상태: status, ...(receiptUrl ? { '접수 확인': receiptUrl } : {}) });
}

// ---- 보고 ----
const REPORT_TYPES = ['접수확인', '일일', '주간', '일정제안', '장애'];
export async function reportCreate(client, ids, { type, markdown, date, title, result, link }) {
  if (!REPORT_TYPES.includes(type)) throw new Error(`보고 유형은 ${REPORT_TYPES.join(', ')} 중 하나`);
  const d = date || kstDate();
  const page = await createRow(
    client,
    ids,
    'reports',
    { 제목: title || `${type} ${d}`, 유형: type, 날짜: d, 실행결과: result || undefined, 읽음: false, 링크: link || undefined },
    { markdown },
  );
  return { id: page.id, url: page.url };
}

// ---- 결정 ----
export async function decisionList(client, ids, { status } = {}) {
  return query(client, ids, 'decisions', status ? { filter: { property: '상태', select: { equals: status } } } : {});
}

export async function decisionNextId(client, ids) {
  const rows = await query(client, ids, 'decisions');
  const max = rows.reduce((m, r) => {
    const n = Number(String(r.ID || '').replace(/^D-/, ''));
    return Number.isFinite(n) && n > m ? n : m;
  }, 0);
  return `D-${String(max + 1).padStart(3, '0')}`;
}

// d: { id, title, grade, dept, recommendation, reversible, due, status, issue, body }
export async function decisionUpsert(client, ids, d) {
  if (!/^D-\d{3,}$/.test(d.id || '')) throw new Error('결정 ID는 D-### 형식');
  const values = {
    제목: d.title ? `${d.id} ${d.title}` : undefined,
    ID: d.id,
    등급: d.grade,
    부서: d.dept,
    추천안: d.recommendation,
    '되돌릴 수 있음': d.reversible === undefined ? undefined : Boolean(d.reversible),
    마감: d.due,
    상태: d.status,
    이슈: d.issue,
  };
  const found = await query(client, ids, 'decisions', { filter: { property: 'ID', rich_text: { equals: d.id } } });
  if (found.length) {
    await updateRow(client, 'decisions', found[0].id, values);
    return { id: found[0].id, url: found[0].url, created: false };
  }
  const page = await createRow(client, ids, 'decisions', { 상태: '대기', ...values }, { markdown: d.body });
  return { id: page.id, url: page.url, created: true };
}

// ---- 운영 로그 ----
export async function logEntry(client, ids, { task, phase, result, summary, session }, { fallbackDir } = {}) {
  const time = kstDateTime();
  const values = {
    제목: `${task} ${phase} ${time.slice(0, 16).replace('T', ' ')}`,
    작업: task,
    시각: time,
    단계: phase,
    결과: result || (phase === '시작' ? '진행' : undefined),
    요약: summary,
    세션: session,
  };
  try {
    const page = await createRow(client, ids, 'oplog', values);
    return { ok: true, id: page.id };
  } catch (err) {
    const dir = fallbackDir || join(REPO_ROOT, 'ops', 'log');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    const file = join(dir, `${kstDate()}.md`);
    appendFileSync(file, `- ${time} | ${task} | ${phase} | ${values.결과 || ''} | ${summary || ''} | ${session || ''} | 노션 실패: ${err.message}\n`);
    return { ok: false, fallback: file, error: err.message };
  }
}

// ---- 로드맵 ----
export function roadmapList(client, ids) {
  return query(client, ids, 'roadmap', { sorts: [{ property: '목표일', direction: 'ascending' }] });
}

// patch: { 마일스톤, 단계?, 목표일?, 상태?, 진행률?, 메모? }
export async function roadmapPatch(client, ids, patch) {
  if (!patch?.마일스톤) throw new Error('마일스톤 이름이 필요하다');
  const found = await query(client, ids, 'roadmap', { filter: { property: '마일스톤', title: { equals: patch.마일스톤 } } });
  if (found.length) {
    await updateRow(client, 'roadmap', found[0].id, patch);
    return { id: found[0].id, created: false };
  }
  const page = await createRow(client, ids, 'roadmap', patch);
  return { id: page.id, created: true };
}

// ---- 문서 사본, 회의록 동기화 ----
// 같은 경로의 이전 사본은 휴지통으로 보내고 새로 만든다(본문 부분 수정보다 단순하고 확실하다).
async function syncFile(client, ids, key, path, valuesFor) {
  const abs = path.startsWith('/') ? path : join(REPO_ROOT, path);
  const md = readFileSync(abs, 'utf8');
  const fm = frontMatter(md);
  const rel = path.startsWith('/') ? path.replace(REPO_ROOT + '/', '') : path;
  const old = await query(client, ids, key, { filter: { property: '경로', rich_text: { equals: rel } } });
  for (const o of old) await client.trashPage(o.id);
  const body = stripFrontMatter(md);
  const page = await createRow(client, ids, key, valuesFor(fm, rel), { markdown: body });
  return { id: page.id, url: page.url, replaced: old.length };
}

export function docSync(client, ids, path) {
  return syncFile(client, ids, 'docs', path, (fm, rel) => ({
    문서명: fm.id || basename(rel, '.md'),
    경로: rel,
    버전: fm.version || '',
    상태: ['draft', 'review', 'accepted', 'superseded'].includes(fm.status) ? fm.status : undefined,
    동기화: kstDateTime(),
  }));
}

export function minutesSync(client, ids, path) {
  return syncFile(client, ids, 'minutes', path, (fm, rel) => {
    const date = (rel.match(/(\d{4}-\d{2}-\d{2})/) || [])[1];
    return { 제목: fm.id || basename(rel, '.md'), 날짜: date, 경로: rel };
  });
}
