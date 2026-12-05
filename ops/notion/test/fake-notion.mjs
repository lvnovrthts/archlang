// 테스트용 가짜 노션 API. 실제 API의 2026-12-01 동작 중 우리가 쓰는 부분만 흉내 낸다.
// - Query a data source 는 filter_properties 가 없으면 제목만 돌려준다.
// - 마크다운 본문은 markdown_version: 'v2' 일 때만 받는다(옵션으로 거부하게 만들 수 있다).
import { randomUUID } from 'node:crypto';

export class FakeNotion {
  constructor({ botId = 'bot-1', humanId = 'human-1', rejectMarkdown = false, failTimes = 0 } = {}) {
    this.botId = botId;
    this.humanId = humanId;
    this.rejectMarkdown = rejectMarkdown;
    this.failTimes = failTimes; // 처음 N번은 429
    this.pages = new Map();
    this.databases = new Map();
    this.dataSources = new Map();
    this.children = new Map(); // parentId -> [block]
    this.calls = [];
  }

  addPage({ id = randomUUID(), createdBy = this.humanId, properties = {}, parent = null } = {}) {
    const page = { object: 'page', id, url: `https://notion.so/${id.replace(/-/g, '')}`, created_by: { object: 'user', id: createdBy }, last_edited_by: { object: 'user', id: createdBy }, properties, parent, in_trash: false };
    this.pages.set(id, page);
    return page;
  }

  addBlock(parentId, { type = 'paragraph', text = '', createdBy = this.humanId, editedBy } = {}) {
    const b = {
      object: 'block',
      id: randomUUID(),
      type,
      has_children: false,
      created_by: { object: 'user', id: createdBy },
      last_edited_by: { object: 'user', id: editedBy || createdBy },
      [type]: { rich_text: [{ type: 'text', plain_text: text, text: { content: text } }] },
    };
    const list = this.children.get(parentId) || [];
    list.push(b);
    this.children.set(parentId, list);
    return b;
  }

  // 스키마 정의를 실제 응답처럼 바꾼다 (속성마다 id와 type).
  materializeProps(defs, values = {}) {
    const props = {};
    for (const [name, def] of Object.entries(defs)) {
      const type = Object.keys(def)[0];
      const v = values[name];
      const p = { id: type === 'title' ? 'title' : `p_${name}`, type };
      if (type === 'title' || type === 'rich_text') p[type] = (v?.[type] || []).map((t) => ({ ...t, plain_text: t.text?.content ?? t.plain_text }));
      else if (type === 'select') p.select = v?.select ?? null;
      else if (type === 'date') p.date = v?.date ?? null;
      else if (type === 'checkbox') p.checkbox = v?.checkbox ?? false;
      else if (type === 'url') p.url = v?.url ?? null;
      else if (type === 'number') p.number = v?.number ?? null;
      props[name] = p;
    }
    return props;
  }

  fetch = async (url, init = {}) => {
    const u = new URL(url);
    const method = init.method || 'GET';
    const body = init.body ? JSON.parse(init.body) : undefined;
    this.calls.push({ method, path: u.pathname, query: u.searchParams, body, headers: init.headers });
    if (this.failTimes > 0) {
      this.failTimes -= 1;
      return this.res(429, { code: 'rate_limited', message: 'slow down' }, { 'retry-after': '0' });
    }
    const p = u.pathname.replace(/^\/v1/, '');
    try {
      return this.route(method, p, u.searchParams, body);
    } catch (e) {
      return this.res(e.status || 400, { code: e.code || 'validation_error', message: e.message });
    }
  };

  res(status, data, headers = {}) {
    return {
      ok: status >= 200 && status < 300,
      status,
      headers: { get: (k) => headers[k.toLowerCase()] ?? null },
      text: async () => JSON.stringify(data),
    };
  }

  err(status, code, message) {
    const e = new Error(message);
    e.status = status;
    e.code = code;
    throw e;
  }

  route(method, p, q, body) {
    let m;
    if (method === 'GET' && p === '/users/me') return this.res(200, { object: 'user', id: this.botId, type: 'bot', name: 'research-ops' });

    if (method === 'POST' && p === '/databases') {
      const dbId = randomUUID();
      const dsId = randomUUID();
      const defs = body.initial_data_source.properties;
      this.databases.set(dbId, { id: dbId, title: body.title, data_sources: [{ id: dsId, name: body.title?.[0]?.text?.content }] });
      this.dataSources.set(dsId, { id: dsId, database_id: dbId, defs, properties: this.materializeProps(defs) });
      return this.res(200, { object: 'database', id: dbId, data_sources: [{ id: dsId, name: 'x' }] });
    }
    if (method === 'GET' && (m = p.match(/^\/databases\/(.+)$/))) return this.res(200, this.databases.get(m[1]));
    if (method === 'GET' && (m = p.match(/^\/data_sources\/([^/]+)$/))) {
      const ds = this.dataSources.get(m[1]);
      return this.res(200, { object: 'data_source', id: ds.id, properties: ds.properties });
    }
    if (method === 'POST' && (m = p.match(/^\/data_sources\/([^/]+)\/query$/))) {
      const ds = this.dataSources.get(m[1]);
      const fp = q.getAll('filter_properties');
      let rows = [...this.pages.values()].filter((pg) => pg.parent?.data_source_id === ds.id && !pg.in_trash);
      if (body.filter) rows = rows.filter((pg) => this.match(pg, body.filter));
      const results = rows.map((pg) => {
        const props = {};
        for (const [name, pv] of Object.entries(pg.properties)) {
          if (pv.id === 'title' || fp.includes(pv.id)) props[name] = pv;
        }
        return { ...pg, properties: props };
      });
      return this.res(200, { object: 'list', results, has_more: false, next_cursor: null });
    }
    if (method === 'POST' && p === '/pages') {
      if (body.markdown !== undefined) {
        if (this.rejectMarkdown) this.err(400, 'validation_error', 'body.markdown is not supported here');
        if (body.markdown_version !== 'v2') this.err(400, 'validation_error', 'markdown_version must be v2');
      }
      const ds = this.dataSources.get(body.parent.data_source_id);
      const page = this.addPage({ createdBy: this.botId, parent: body.parent, properties: this.materializeProps(ds.defs, body.properties) });
      if (body.markdown) this.addBlock(page.id, { text: body.markdown, createdBy: this.botId });
      for (const c of body.children || []) (this.children.get(page.id) || this.children.set(page.id, []).get(page.id)).push(c);
      return this.res(200, page);
    }
    if (method === 'GET' && (m = p.match(/^\/pages\/([^/]+)$/))) {
      const pg = this.pages.get(m[1]);
      if (!pg) this.err(404, 'object_not_found', 'no page');
      return this.res(200, pg);
    }
    if (method === 'PATCH' && (m = p.match(/^\/pages\/([^/]+)$/))) {
      const pg = this.pages.get(m[1]);
      if (body.in_trash !== undefined) pg.in_trash = body.in_trash;
      if (body.properties) {
        const ds = this.dataSources.get(pg.parent.data_source_id);
        const upd = this.materializeProps(Object.fromEntries(Object.keys(body.properties).map((k) => [k, ds.defs[k]])), body.properties);
        Object.assign(pg.properties, upd);
      }
      return this.res(200, pg);
    }
    if (method === 'GET' && (m = p.match(/^\/blocks\/([^/]+)\/children$/))) {
      return this.res(200, { object: 'list', results: this.children.get(m[1]) || [], has_more: false, next_cursor: null });
    }
    if (method === 'PATCH' && (m = p.match(/^\/blocks\/([^/]+)\/children$/))) {
      const list = this.children.get(m[1]) || [];
      list.push(...body.children);
      this.children.set(m[1], list);
      return this.res(200, { object: 'list', results: body.children });
    }
    this.err(404, 'not_found', `${method} ${p}`);
  }

  match(pg, f) {
    const pv = pg.properties[f.property];
    if (!pv) return false;
    if (f.date) return pv.date?.start === f.date.equals;
    if (f.select) return pv.select?.name === f.select.equals;
    if (f.rich_text) return (pv.rich_text || []).map((t) => t.plain_text).join('') === f.rich_text.equals;
    if (f.title) return (pv.title || []).map((t) => t.plain_text).join('') === f.title.equals;
    return true;
  }
}
