// McGrath Vehicle Tracker data API (Cloudflare Worker + KV binding TRACK).
// Public:  GET /v/CODE            -> client-safe record (no hub name/city)
// Admin (header X-Pass):  GET /admin/check, GET /admin/list, PUT|DELETE /admin/v/CODE
// First run: POST /admin/setup {pass} sets the admin password once; after that it can't be reset from the web.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,PUT,POST,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type,X-Pass' };
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const CODE = /^[A-Z0-9-]{3,20}$/;
async function hash(pass, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 100000, hash: 'SHA-256' }, base, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function authed(req, env) {
  const cfg = JSON.parse((await env.TRACK.get('cfg:pass')) || 'null');
  if (!cfg) return false;
  const h = await hash(req.headers.get('X-Pass') || '', cfg.salt);
  let diff = h.length ^ cfg.hash.length; for (let i = 0; i < h.length; i++) diff |= h.charCodeAt(i) ^ (cfg.hash.charCodeAt(i) || 0);
  return diff === 0;
}
export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const p = new URL(req.url).pathname;
    let m = p.match(/^\/v\/([^/]+)$/);
    if (m && req.method === 'GET') {
      const code = m[1].toUpperCase(); if (!CODE.test(code)) return json({ error: 'not found' }, 404);
      const v = await env.TRACK.get('pub:' + code);
      return v ? new Response(v, { headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }) : json({ error: 'not found' }, 404);
    }
    if (p === '/admin/setup' && req.method === 'POST') {
      if (await env.TRACK.get('cfg:pass')) return json({ error: 'already set' }, 403);
      const { pass } = await req.json();
      if (!pass || pass.length < 8) return json({ error: 'password needs 8+ characters' }, 400);
      const salt = crypto.randomUUID();
      await env.TRACK.put('cfg:pass', JSON.stringify({ salt, hash: await hash(pass, salt) }));
      return json({ ok: true });
    }
    if (p.startsWith('/admin/')) {
      if (p === '/admin/status') return json({ setup: !!(await env.TRACK.get('cfg:pass')) });
      if (!(await authed(req, env))) { await new Promise((r) => setTimeout(r, 1000)); return json({ error: 'wrong password' }, 401); }
      if (p === '/admin/check') return json({ ok: true });
      if (p === '/admin/list') {
        const out = {}; let cursor;
        do {
          const l = await env.TRACK.list({ prefix: 'adm:', cursor });
          for (const k of l.keys) out[k.name.slice(4)] = JSON.parse(await env.TRACK.get(k.name));
          cursor = l.list_complete ? null : l.cursor;
        } while (cursor);
        return json(out);
      }
      m = p.match(/^\/admin\/v\/([A-Z0-9-]{3,20})$/);
      if (m && req.method === 'PUT') {
        const b = await req.json();
        const prev = await env.TRACK.get('adm:' + m[1]);
        if (prev && b.base && !b.force) { const pv = JSON.parse(prev); if (pv.updated && pv.updated > b.base) return json({ conflict: true, current: pv }, 409); }
        if (prev) await env.TRACK.put('bak:' + m[1], prev); // last version kept as a backup
        await env.TRACK.put('adm:' + m[1], JSON.stringify(b.admin));
        await env.TRACK.put('pub:' + m[1], JSON.stringify(b.pub));
        return json({ ok: true });
      }
      if (m && req.method === 'DELETE') {
        const prev = await env.TRACK.get('adm:' + m[1]); if (prev) await env.TRACK.put('bak:' + m[1], prev);
        await env.TRACK.delete('adm:' + m[1]); await env.TRACK.delete('pub:' + m[1]);
        return json({ ok: true });
      }
    }
    return json({ error: 'not found' }, 404);
  }
};
