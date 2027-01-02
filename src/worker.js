import { DurableObject } from "cloudflare:workers";
import { SEED } from "./poems.js";
import { newVapid, send } from "./push.js";
import { near, km } from "./places.js";
import { NAME, FROM, BIRTHDAY, HOUR, V } from "./config.js";
import { env as ENV } from "cloudflare:workers";

// The key is a Cloudflare secret called KEY. Without it, or if it is too short, nobody gets in.
const KEY = /^[A-Za-z0-9_-]{22,}$/.test(ENV.KEY || "") ? ENV.KEY : "";
const lagos = () => new Date(Date.now() + 3600e3); // Lagos is UTC+1 all year
const today = () => lagos().toISOString().slice(0, 10);
const json = (d, status = 200, headers = {}) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });
class Fail extends Error { constructor(status, msg) { super(msg); this.status = status; } }

const same = (a) => { if (!KEY || typeof a !== "string" || a.length !== KEY.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ KEY.charCodeAt(i); return d === 0; };
// Jesse's own link to add books. Its key is worked out from KEY, so there is no second secret to look after.
// "jesse" is his own link into the app, so it can tell the two of them apart.
const keys = {};
const derive = (word) => keys[word] ||= (async () => { const e = new TextEncoder(), k = await crypto.subtle.importKey("raw", e.encode("add:" + KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", k, e.encode(word))))).replace(/\+/g, "-").replace(/\//g, "_").slice(0, 32); })();
const adding = () => derive("books");
// "her", "him", or nobody.
const whose = async (k) => !KEY ? "" : same(k) ? "her" : equal(k, await derive("jesse")) ? "him" : "";
const linkKey = async (who) => who === "him" ? derive("jesse") : KEY;
const equal = (a, b) => { if (typeof a !== "string" || a.length !== b.length) return false; let d = 0; for (let i = 0; i < b.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const cookieKey = (req) => /(?:^|;\s*)k=([^;]*)/.exec(req.headers.get("cookie") || "")?.[1];

const SAFE = {
  "x-robots-tag": "noindex, nofollow", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "x-frame-options": "DENY",
  "strict-transport-security": "max-age=31536000", "cross-origin-opener-policy": "same-origin", "cross-origin-resource-policy": "same-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(self), payment=(), usb=()",
  "content-security-policy": "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
};
const TYPES = { css: "text/css; charset=utf-8", js: "text/javascript; charset=utf-8" };
const BLANK = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Private</title><body style="margin:0;min-height:100vh;background:#121212">';
const blank = () => new Response(BLANK, { status: 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });

// A gentle brake: one address gets 400 checked requests a minute.
const hits = new Map(); let minute = 0;
function tooMany(req) {
  const m = Math.floor(Date.now() / 6e4), ip = req.headers.get("cf-connecting-ip") || "";
  if (m !== minute) { minute = m; hits.clear(); }
  const n = (hits.get(ip) || 0) + 1; hits.set(ip, n); return n > 400;
}

async function handle(req, env) {
  const u = new URL(req.url), p = u.pathname, home = () => env.VAULT.get(env.VAULT.idFromName("home"));
  if (tooMany(req)) return new Response("Too many requests", { status: 429 });
  if (p.startsWith("/m/")) {
    const k = p.slice(3).replace(/\.webmanifest$/, ""); if (!await whose(k)) return blank();
    return new Response(JSON.stringify({ id: "/", name: NAME, short_name: NAME, start_url: "/?k=" + k, scope: "/", display: "standalone", background_color: "#121212", theme_color: "#121212", icons: [192, 512].map((s) => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: "image/png", purpose: "any maskable" })) }), { headers: { "content-type": "application/manifest+json", "cache-control": "no-store" } });
  }
  // Styles and scripts live under the version number, so a phone never mixes an old file with a new one.
  const v = /^\/v\/(\w+)\/([a-z]+\.(css|js))$/.exec(p);
  if (p.startsWith("/v/")) {
    if (!v || v[1] !== V) return new Response("Not this version", { status: 404, headers: { "cache-control": "no-store" } });
    const r = await env.ASSETS.fetch(new Request(new URL("/" + v[2], u))); if (!r.ok) return blank();
    return new Response(r.body, { headers: { "content-type": TYPES[v[3]], "cache-control": "public, max-age=31536000, immutable" } });
  }
  if (p === "/add" || p === "/add.html" || p.startsWith("/add/")) {
    if (!KEY || p === "/add.html") return blank();
    const key = await adding();
    if (p === "/add" && u.searchParams.has("k")) {
      if (!equal(u.searchParams.get("k"), key)) return blank();
      return new Response(null, { status: 302, headers: { location: "/add", "cache-control": "no-store", "set-cookie": `add=${key}; Path=/add; HttpOnly; SameSite=Lax; Max-Age=34560000${u.protocol === "https:" ? "; Secure" : ""}` } });
    }
    if (!equal(/(?:^|;\s*)add=([^;]*)/.exec(req.headers.get("cookie") || "")?.[1], key)) return blank();
    if (p !== "/add") return home().fetch(req);
    const page = await env.ASSETS.fetch(new Request(new URL("/add", u)));
    return new Response((await page.text()).replaceAll("%V%", V), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  }
  if (p === "/" && u.searchParams.has("k")) {
    // Swap the key in the link for a cookie, then drop it from the address bar.
    const k = u.searchParams.get("k"); if (!await whose(k)) return blank();
    u.searchParams.delete("k");
    return new Response(null, { status: 302, headers: { location: u.pathname + u.search, "cache-control": "no-store", "set-cookie": `k=${k}; Path=/; HttpOnly; SameSite=Lax; Max-Age=34560000${u.protocol === "https:" ? "; Secure" : ""}` } });
  }
  const who = await whose(cookieKey(req));
  if (!who) return p.startsWith("/api/") ? json({ error: "Open the link you were sent." }, 401) : blank();
  if (p !== "/") { const h = new Headers(req.headers); h.set("x-who", who); return home().fetch(new Request(req, { headers: h })); }
  const page = await env.ASSETS.fetch(new Request(new URL("/", u)));
  const html = (await page.text()).replaceAll("%NAME%", NAME).replaceAll("%V%", V).replace("<!--manifest-->", `<link rel="manifest" href="/m/${await linkKey(who)}.webmanifest">`);
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
export default {
  async fetch(req, env) {
    let r; try { r = await handle(req, env); } catch (e) { console.error(e.message); r = new Response("Try again in a moment.", { status: 500 }); }
    const out = new Response(r.body, r); for (const k in SAFE) out.headers.set(k, SAFE[k]); return out;
  },
  async scheduled(_e, env, ctx) { ctx.waitUntil(env.VAULT.get(env.VAULT.idFromName("home")).tick()); },
};

export class Vault extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const s = this.sql = ctx.storage.sql;
    s.exec(`
      CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT);
      CREATE TABLE IF NOT EXISTS poems(id TEXT PRIMARY KEY, title TEXT, author TEXT, body TEXT, status TEXT, pos REAL, used TEXT, saved INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS days(day TEXT PRIMARY KEY, poem TEXT);
      CREATE TABLE IF NOT EXISTS place(id TEXT PRIMARY KEY, page INTEGER, pages INTEGER);
      DROP TABLE IF EXISTS audio; DROP TABLE IF EXISTS files;
      CREATE TABLE IF NOT EXISTS subs(endpoint TEXT PRIMARY KEY, sub TEXT);
      CREATE TABLE IF NOT EXISTS spot(who TEXT PRIMARY KEY, lat REAL, lon REAL, acc REAL, place TEXT, at INTEGER);
    `);
    if (!this.all("PRAGMA table_info(subs)").some((c) => c.name === "who")) s.exec("ALTER TABLE subs ADD COLUMN who TEXT DEFAULT 'her'");
    // Bring the collection in line with poems.js on every deploy, keeping hearts and history.
    const stamp = JSON.stringify(SEED);
    if (this.get("seed") !== stamp) {
      const keep = SEED.map((p, i) => { const id = "p-" + p.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"); s.exec("INSERT INTO poems(id,title,author,body,status,pos) VALUES(?,?,?,?,'queued',?) ON CONFLICT(id) DO UPDATE SET title=excluded.title, author=excluded.author, body=excluded.body, pos=excluded.pos", id, p.title, p.author, p.body, i); return id; });
      for (const { id } of this.all("SELECT id FROM poems")) if (!keep.includes(id)) { s.exec("DELETE FROM poems WHERE id=?", id); s.exec("DELETE FROM days WHERE poem=?", id); }
      this.set("seed", stamp);
    }
  }
  all(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  one(q, ...a) { return this.all(q, ...a)[0]; }
  get(k) { return this.one("SELECT v FROM kv WHERE k=?", k)?.v; }
  set(k, v) { this.sql.exec("INSERT OR REPLACE INTO kv VALUES(?,?)", k, String(v)); }

  // ---- poems
  poemFor(day) {
    let id = this.one("SELECT poem FROM days WHERE day=?", day)?.poem;
    let p = id && this.one("SELECT * FROM poems WHERE id=?", id);
    if (!p) {
      p = this.one("SELECT * FROM poems WHERE status='queued' ORDER BY used IS NOT NULL, used, pos LIMIT 1");
      if (p) this.assign(day, p.id);
    }
    return p;
  }
  assign(day, id) {
    this.sql.exec("INSERT OR REPLACE INTO days VALUES(?,?)", day, id);
    this.sql.exec("UPDATE poems SET used=?, status='queued' WHERE id=?", day, id);
  }
  view(p) {
    if (!p) return null;
    return { id: p.id, title: p.title, author: p.author, body: p.body, saved: !!p.saved, used: p.used };
  }
  // ---- her files, in the private R2 bucket
  //   Title - Author.pdf      a book          Title - Author.jpg   its cover, if there is one
  //   photos/1.jpg, 2.jpg...  her photos      message.txt          the birthday message
  async files(fresh) {
    if (!fresh && this.list && Date.now() - this.listAt < 60e3) return this.list;
    const all = []; let cursor;
    do { const r = await this.env.FILES.list({ cursor }); all.push(...r.objects.map((o) => ({ key: o.key, size: o.size, at: +o.uploaded }))); cursor = r.truncated ? r.cursor : null; } while (cursor);
    const slug = (t) => t.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), byKey = new Map(all.map((o) => [o.key.toLowerCase(), o]));
    const books = all.filter((o) => /^[^/]+\.pdf$/i.test(o.key)).map((o) => {
      const base = o.key.slice(0, -4), i = base.lastIndexOf(" - "), title = (i > 0 ? base.slice(0, i) : base).replace(/_/g, " ").trim(), author = i > 0 ? base.slice(i + 3).replace(/_/g, " ").trim() : "";
      const cover = byKey.get(base.toLowerCase() + ".jpg") || byKey.get(base.toLowerCase() + ".jpeg");
      return { id: slug(base), key: o.key, size: o.size, at: o.at, title, author, cover: cover?.key };
    }).sort((a, b) => a.title.localeCompare(b.title));
    const photos = all.filter((o) => /^photos\/[^/]+\.(jpe?g|png|webp)$/i.test(o.key)).map((o) => o.key).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    this.list = { books, photos, message: byKey.has("message.txt") }; this.listAt = Date.now(); return this.list;
  }
  async send(key, type, req) {
    const range = req.headers.get("range"), o = await this.env.FILES.get(key, range ? { range: req.headers } : {});
    if (!o) throw new Fail(404, "Nothing here.");
    const h = { "content-type": type, "cache-control": "private, max-age=86400", "accept-ranges": "bytes" };
    if (range && o.range) { const a = o.range.offset ?? 0, n = o.range.length ?? o.size - a; h["content-range"] = `bytes ${a}-${a + n - 1}/${o.size}`; h["content-length"] = String(n); return new Response(o.body, { status: 206, headers: h }); }
    h["content-length"] = String(o.size); return new Response(o.body, { headers: h });
  }

  // ---- adding and removing books, from Jesse's page only
  async shelf(req, url, a) {
    const m = req.method, q = url.searchParams, clean = (v) => String(v || "").normalize("NFC").replace(/[\u0000-\u001f\u007f/\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
    const L = await this.files(true);
    if (a === "list" && m === "GET") return json({ books: L.books.map((k) => ({ id: k.id, title: k.title, author: k.author, size: k.size, cover: k.cover ? `/add/cover?id=${k.id}` : "" })), photos: L.photos.map((k) => k.slice(7)) });
    if (a === "photo") {
      const k = L.photos.find((x) => x === "photos/" + q.get("name"));
      if (m === "PUT") {
        const size = +req.headers.get("content-length"); if (!size || size > 6e6) throw new Fail(413, "That picture is too big.");
        const buf = await req.arrayBuffer(), h = new Uint8Array(buf); if (h[0] !== 0xff || h[1] !== 0xd8) throw new Fail(415, "That file is not a picture.");
        await this.env.FILES.put(`photos/${Date.now()}-${crypto.randomUUID().slice(0, 6)}.jpg`, buf); this.list = null; return json({ ok: 1 });
      }
      if (!k) throw new Fail(404, "That picture is already gone.");
      if (m === "GET") return this.send(k, "image/jpeg", req);
      if (m === "DELETE") { await this.env.FILES.delete(k); this.list = null; return json({ ok: 1 }); }
    }
    if (a === "cover" && m === "GET") { const k = L.books.find((x) => x.id === q.get("id")); if (!k?.cover) throw new Fail(404, "Nothing here."); return this.send(k.cover, "image/jpeg", req); }
    if (a === "book" && m === "DELETE") {
      const k = L.books.find((x) => x.id === q.get("id")); if (!k) throw new Fail(404, "That book is already gone.");
      await this.env.FILES.delete(k.cover ? [k.key, k.cover] : [k.key]); this.sql.exec("DELETE FROM place WHERE id=?", k.id); this.list = null; return json({ ok: 1 });
    }
    if ((a === "book" || a === "cover") && m === "PUT") {
      const title = clean(q.get("title")), author = clean(q.get("author")).replace(/ - /g, ", "), size = +req.headers.get("content-length"), pdf = a === "book";
      if (!title || !author) throw new Fail(400, "Add a title and an author.");
      if (!size || !req.body) throw new Fail(411, "That file came through empty.");
      if (size > (pdf ? 95e6 : 2e6)) throw new Fail(413, "That file is too big. The limit is 95 MB.");
      const base = `${title} - ${author}`, key = base + (pdf ? ".pdf" : ".jpg"), there = L.books.some((x) => x.key.toLowerCase() === (base + ".pdf").toLowerCase());
      if (pdf && there) throw new Fail(409, "That book is already on the shelf.");
      if (!pdf && !there) throw new Fail(404, "Add the book first.");
      const f = new FixedLengthStream(size), piped = req.body.pipeTo(f.writable);
      await Promise.all([this.env.FILES.put(key, f.readable), piped]);
      const head = new Uint8Array(await (await this.env.FILES.get(key, { range: { offset: 0, length: Math.min(1024, size) } })).arrayBuffer());
      const good = pdf ? new TextDecoder("latin1").decode(head).includes("%PDF-") : head[0] === 0xff && head[1] === 0xd8;
      if (!good) { await this.env.FILES.delete(key); throw new Fail(415, pdf ? "That file is not a PDF." : "That cover is not a picture."); }
      this.list = null; return json({ ok: 1 });
    }
    throw new Fail(404, "Nothing here.");
  }

  // ---- the scheduled job, every ten minutes
  async tick() {
    const d = today(), p = this.poemFor(d); if (!p) return;
    if (!this.get("origin") || this.get("lastPush") === d || lagos().getUTCHours() < HOUR) return;
    this.set("lastPush", d);
    const bd = d.slice(5) === BIRTHDAY;
    await this.push(bd ? `Happy birthday, ${NAME}` : `Good morning, ${NAME}`, bd ? `${FROM} left something here for you.` : p.body.split("\n")[0], "her");
  }
  async push(title, body, who, go = "") {
    const vapid = await this.vapid(), origin = this.get("origin"), navigate = `${origin}/?k=${await linkKey(who)}${go && "&go=" + go}`;
    let sent = 0, errors = [];
    for (const { endpoint, sub } of this.all("SELECT * FROM subs WHERE who=?", who)) {
      try {
        const r = await send(JSON.parse(sub), { web_push: 8030, notification: { title, body, navigate } }, vapid, origin);
        if (r.ok) sent++; else errors.push(r.status + " " + (await r.text()).slice(0, 120));
        if (r.status === 404 || r.status === 410) this.sql.exec("DELETE FROM subs WHERE endpoint=?", endpoint);
      } catch (e) { errors.push(e.message); }
    }
    if (errors.length) console.error("push", errors.join("; "));
    return { sent, errors };
  }
  async vapid() {
    let v = this.get("vapid");
    if (!v) { v = JSON.stringify(await newVapid()); if (!this.get("vapid")) this.set("vapid", v); v = this.get("vapid"); }
    return JSON.parse(v);
  }
  // ---- where they both are. Only the last spot is kept, never a trail, and each sees the other only while sharing too.
  spot(who) { return this.one("SELECT lat, lon, acc, place, at FROM spot WHERE who=?", who) || null; }
  async where(m, who, other, mine, body) {
    if (m === "DELETE") this.sql.exec("DELETE FROM spot WHERE who=?", who);
    if (m === "POST") {
      const d = await body(), num = (v, max) => typeof v === "number" && Math.abs(v) <= max;
      if (!num(d.lat, 90) || !num(d.lon, 180)) throw new Fail(400, "Your phone did not give a spot. Try again.");
      const on = this.spot(who);
      // A late update must never switch sharing back on after someone has stopped.
      if (!on && d.start !== true) throw new Fail(409, "You are not sharing.");
      this.sql.exec("INSERT OR REPLACE INTO spot VALUES(?,?,?,?,?,?)", who, d.lat, d.lon, num(d.acc, 1e7) ? Math.round(Math.abs(d.acc)) : 0, near(d.lat, d.lon), Date.now());
      if (!on) this.ctx.waitUntil(this.push(`${mine} is sharing with you`, this.spot(other) ? "Tap to see how far apart you are." : "Share your spot too, and you will see each other.", other, "us"));
    }
    const me = this.spot(who), them = this.spot(other);
    return json({ me, sharing: !!them, them: me && them, km: me && them ? km(me, them) : null, now: Date.now() });
  }

  // ---- requests
  async fetch(req) {
    try { return await this.route(req); }
    catch (e) {
      if (e instanceof Fail) return json({ error: e.message }, e.status);
      console.error(e.stack || e.message);
      return json({ error: "Something broke on the server. Try again." }, 500);
    }
  }
  async route(req) {
    const url = new URL(req.url), m = req.method, secure = url.protocol === "https:";
    const [, root, a, b] = url.pathname.split("/");
    if (m !== "GET") { const o = req.headers.get("origin"); if (o && new URL(o).host !== url.host) throw new Fail(403, "Wrong origin."); }
    const body = async () => { try { return await req.json(); } catch { throw new Fail(400, "That request was not readable."); } };
    const str = (v, max) => String(v ?? "").trim().slice(0, max);
    if (url.origin !== this.get("origin")) this.set("origin", url.origin);

    const who = req.headers.get("x-who") === "him" ? "him" : "her", him = who === "him", other = him ? "her" : "him", mine = him ? FROM : NAME, theirs = him ? NAME : FROM;

    if (root === "add") return this.shelf(req, url, a);
    if (root === "books" || root === "photos") {
      // Files are looked up in the bucket's own list, never by a path from the browser.
      const L = await this.files(), [, id, ext] = /^([a-z0-9-]+)\.(pdf|jpg)$/.exec(a || "") || [];
      if (root === "photos") { const k = L.photos.find((x) => x === "photos/" + a); if (!k) throw new Fail(404, "Nothing here."); return this.send(k, /png$/i.test(k) ? "image/png" : /webp$/i.test(k) ? "image/webp" : "image/jpeg", req); }
      const k = L.books.find((x) => x.id === id); if (!k || (ext === "jpg" && !k.cover)) throw new Fail(404, "Nothing here.");
      return ext === "jpg" ? this.send(k.cover, "image/jpeg", req) : this.send(k.key, "application/pdf", req);
    }
    if (a === "me") return json({ name: mine, from: FROM });
    if (a === "link") return json({ link: url.origin + "/?k=" + await linkKey(who) });
    // What is ready behind the scenes. Holds no personal text.
    if (a === "status") { const L = await this.files(true); return json({ v: V, books: L.books.length, covers: L.books.filter((x) => x.cover).length, photos: L.photos.length, message: L.message, phones: this.one("SELECT count(*) n FROM subs").n }); }

    // Hearts and reading places are hers alone. He neither sees nor changes them.
    const seen = (p) => p && him ? { ...p, saved: false } : p;
    if (him && (a === "save" || a === "progress") && m === "POST") return json({ ok: 1 });
    if (a === "where") return this.where(m, who, other, mine, body);
    if (a === "nudge" && m === "POST") {
      if (!this.spot(who) || !this.spot(other)) throw new Fail(409, `You both need to be sharing first.`);
      const wait = 3e5 - (Date.now() - (+this.get("nudge:" + who) || 0)); if (wait > 0) throw new Fail(429, `You just asked. Try again in ${Math.ceil(wait / 6e4)} min.`);
      const { sent } = await this.push(`${mine} is asking where you are`, "Tap to go live on the map.", other, "us");
      if (!sent) throw new Fail(409, `${theirs} has not turned on notifications yet.`);
      this.set("nudge:" + who, Date.now()); return json({ ok: 1 });
    }

    if (a === "today") {
      const d = today(), p = this.poemFor(d), { photos } = await this.files().catch(() => ({ photos: [] })), bd = !him && d.slice(5) === BIRTHDAY;
      return json({ me: who, app: NAME, partner: theirs, day: d, birthday: bd, name: mine, from: FROM, hour: HOUR, photos: photos.map((k) => "/" + k), poem: seen(this.view(p)) });
    }
    if (a === "letter") { const o = await this.env.FILES.get("message.txt"); if (!o) throw new Fail(404, "The message is not here yet."); return json({ text: (await o.text()).trim() }); }
    if (a === "save" && m === "POST") { const d = await body(); this.sql.exec("UPDATE poems SET saved=? WHERE id=?", d.on ? Date.now() : 0, str(d.id, 60)); return json({ ok: 1 }); }
    if (a === "saved") return json(this.all("SELECT * FROM poems WHERE saved>0 ORDER BY saved DESC").map((p) => seen(this.view(p))).filter((p) => p.saved));
    if (a === "past") return json(this.all("SELECT p.*, d.day FROM days d JOIN poems p ON p.id=d.poem WHERE d.day<=? ORDER BY d.day DESC", today()).map((p) => ({ ...seen(this.view(p)), day: p.day })));
    if (a === "books") { const at = Object.fromEntries((him ? [] : this.all("SELECT * FROM place")).map((r) => [r.id, r])), L = await this.files(true); return json(L.books.map((k) => ({ id: k.id, title: k.title, author: k.author, size: k.size, v: k.at, cover: k.cover ? `/books/${k.id}.jpg` : "", page: at[k.id]?.page || 1, pages: at[k.id]?.pages || 0 }))); }
    if (a === "progress" && m === "POST") { const d = await body(), n = (x) => Math.max(1, Math.min(9999, Math.floor(+x) || 1)); if ((await this.files()).books.some((k) => k.id === d.id)) this.sql.exec("INSERT OR REPLACE INTO place VALUES(?,?,?)", d.id, n(d.page), n(d.pages)); return json({ ok: 1 }); }
    if (a === "push" && m === "GET") return json({ key: (await this.vapid()).pub });
    if (a === "push" && m === "POST") {
      const s = await body();
      if (!/^https:\/\//.test(s.endpoint || "") || !s.keys?.p256dh || !s.keys?.auth) throw new Fail(400, "This phone did not give a usable subscription.");
      this.sql.exec("INSERT OR REPLACE INTO subs(endpoint,sub,who) VALUES(?,?,?)", s.endpoint, JSON.stringify(s), who);
      return json({ ok: 1 });
    }

    throw new Fail(404, "Nothing here.");
  }
}
