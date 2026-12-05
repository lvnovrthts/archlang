// 노션 REST API 클라이언트. 외부 의존성 없음.
//
// 인증: 클라우드 세션에서는 환경의 "네트워크 시크릿"이 api.notion.com 요청에 Authorization 헤더를 붙인다.
// 그래서 NOTION_TOKEN이 없으면 헤더를 보내지 않는다. GitHub Actions처럼 토큰을 환경변수로 받는 곳에서만
// NOTION_TOKEN을 쓴다.
//
// 요청 한도: 노션은 커넥션당 분당 180회(Business 미만)를 허용한다. 여유를 두고 분당 150회(400ms 간격)로 제한한다.
// 429와 5xx는 Retry-After를 지키며 최대 5번 다시 시도한다.

export const DEFAULT_VERSION = '2026-12-01';
const BASE = 'https://api.notion.com/v1';

export class NotionError extends Error {
  constructor(status, code, message, body) {
    super(`Notion ${status} ${code}: ${message}`);
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export class NotionClient {
  constructor({
    token = process.env.NOTION_TOKEN,
    version = process.env.NOTION_VERSION || DEFAULT_VERSION,
    fetchImpl = globalThis.fetch,
    minIntervalMs = 400,
    maxRetries = 5,
    sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
    now = () => Date.now(),
  } = {}) {
    this.token = token || null;
    this.version = version;
    this.fetch = fetchImpl;
    this.minIntervalMs = minIntervalMs;
    this.maxRetries = maxRetries;
    this.sleep = sleep;
    this.now = now;
    this.lastRequestAt = -Infinity;
    this.requestCount = 0;
  }

  headers(hasBody) {
    const h = { 'Notion-Version': this.version, Accept: 'application/json' };
    if (hasBody) h['Content-Type'] = 'application/json';
    if (this.token) h.Authorization = `Bearer ${this.token}`;
    return h;
  }

  async throttle() {
    const wait = this.lastRequestAt + this.minIntervalMs - this.now();
    if (wait > 0) await this.sleep(wait);
    this.lastRequestAt = this.now();
  }

  // query: 객체. 값이 배열이면 같은 키를 여러 번 붙인다(filter_properties 등).
  buildUrl(path, query) {
    const url = new URL(BASE + path);
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v === undefined || v === null) continue;
        if (Array.isArray(v)) v.forEach((x) => url.searchParams.append(k, String(x)));
        else url.searchParams.set(k, String(v));
      }
    }
    return url.toString();
  }

  async request(method, path, { query, body } = {}) {
    const url = this.buildUrl(path, query);
    let attempt = 0;
    for (;;) {
      await this.throttle();
      this.requestCount += 1;
      let res;
      try {
        res = await this.fetch(url, {
          method,
          headers: this.headers(body !== undefined),
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
      } catch (err) {
        if (attempt >= this.maxRetries) throw err;
        attempt += 1;
        await this.sleep(1000 * 2 ** (attempt - 1));
        continue;
      }
      const text = await res.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = { raw: text };
      }
      if (res.ok) return data;
      const retryable = res.status === 429 || res.status >= 500;
      if (retryable && attempt < this.maxRetries) {
        attempt += 1;
        const ra = Number(res.headers?.get?.('retry-after'));
        const waitMs = Number.isFinite(ra) && ra > 0 ? ra * 1000 : 1000 * 2 ** (attempt - 1);
        await this.sleep(waitMs);
        continue;
      }
      throw new NotionError(res.status, data?.code || 'unknown', data?.message || text, data);
    }
  }

  get(path, opts) {
    return this.request('GET', path, opts);
  }
  post(path, body, opts = {}) {
    return this.request('POST', path, { ...opts, body });
  }
  patch(path, body, opts = {}) {
    return this.request('PATCH', path, { ...opts, body });
  }

  // 커서 기반 목록을 끝까지 읽는다. fn(cursor) 는 응답을 돌려준다.
  async paginate(fn, { limit = Infinity } = {}) {
    const out = [];
    let cursor;
    do {
      const res = await fn(cursor);
      out.push(...(res.results || []));
      cursor = res.has_more ? res.next_cursor : undefined;
    } while (cursor && out.length < limit);
    return out.slice(0, limit);
  }

  // ---- 엔드포인트 래퍼 ----
  me() {
    return this.get('/users/me');
  }
  retrievePage(id) {
    return this.get(`/pages/${id}`);
  }
  updatePage(id, body) {
    return this.patch(`/pages/${id}`, body);
  }
  trashPage(id) {
    return this.patch(`/pages/${id}`, { in_trash: true });
  }
  createPage(body) {
    return this.post('/pages', body);
  }
  createDatabase(body) {
    return this.post('/databases', body);
  }
  retrieveDatabase(id) {
    return this.get(`/databases/${id}`);
  }
  retrieveDataSource(id) {
    return this.get(`/data_sources/${id}`);
  }
  // filterProperties: 속성 ID 배열. 2026-12-01부터는 이것을 주지 않으면 제목만 돌아온다.
  queryDataSource(dataSourceId, body = {}, { filterProperties, limit } = {}) {
    return this.paginate(
      (cursor) =>
        this.post(
          `/data_sources/${dataSourceId}/query`,
          { page_size: 100, ...body, ...(cursor ? { start_cursor: cursor } : {}) },
          { query: filterProperties ? { filter_properties: filterProperties } : undefined },
        ),
      { limit },
    );
  }
  blockChildren(blockId) {
    return this.paginate((cursor) =>
      this.get(`/blocks/${blockId}/children`, { query: { page_size: 100, start_cursor: cursor } }),
    );
  }
  appendChildren(blockId, children) {
    return this.patch(`/blocks/${blockId}/children`, { children });
  }
}

// 노션 URL이나 하이픈 없는 ID를 표준 UUID 형태로 바꾼다.
export function normalizeId(input) {
  if (!input) return input;
  const m = String(input).match(/([0-9a-f]{32})(?:[?#].*)?$/i) || String(input).match(/([0-9a-f-]{36})/i);
  if (!m) return input;
  const hex = m[1].replace(/-/g, '').toLowerCase();
  if (hex.length !== 32) return input;
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
