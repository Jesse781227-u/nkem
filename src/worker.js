import { DurableObject } from "cloudflare:workers";
import { SEED } from "./poems.js";
import { newVapid, send } from "./push.js";
import { NAME, FROM, BIRTHDAY, HOUR, VOICE } from "./config.js";
import { env as ENV } from "cloudflare:workers";

// The key is a Cloudflare secret called KEY. Without it, or if it is too short, nobody gets in.
const KEY = /^[A-Za-z0-9_-]{22,}$/.test(ENV.KEY || "") ? ENV.KEY : "";
const CHUNK = 1024 * 1024;
const lagos = () => new Date(Date.now() + 3600e3); // Lagos is UTC+1 all year
const today = () => lagos().toISOString().slice(0, 10);
const json = (d, status = 200, headers = {}) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });
class Fail extends Error { constructor(status, msg) { super(msg); this.status = status; } }

const same = (a) => { if (!KEY || typeof a !== "string" || a.length !== KEY.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ KEY.charCodeAt(i); return d === 0; };
// Jesse's own link to add books. Its key is worked out from KEY, so there is no second secret to look after.
let addKey;
const adding = () => addKey ||= (async () => { const e = new TextEncoder(), k = await crypto.subtle.importKey("raw", e.encode("add:" + KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", k, e.encode("books"))))).replace(/\+/g, "-").replace(/\//g, "_").slice(0, 32); })();
const equal = (a, b) => { if (typeof a !== "string" || a.length !== b.length) return false; let d = 0; for (let i = 0; i < b.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const cookieKey = (req) => /(?:^|;\s*)k=([^;]*)/.exec(req.headers.get("cookie") || "")?.[1];

const SAFE = {
  "x-robots-tag": "noindex, nofollow", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "x-frame-options": "DENY",
  "strict-transport-security": "max-age=31536000", "cross-origin-opener-policy": "same-origin", "cross-origin-resource-policy": "same-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "content-security-policy": "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
};
const BLANK = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Private</title><body style="margin:0;min-height:100vh;background:#f1f1ef">';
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
    if (!same(p.slice(3).replace(/\.webmanifest$/, ""))) return blank();
    return new Response(JSON.stringify({ id: "/", name: NAME, short_name: NAME, start_url: "/?k=" + KEY, scope: "/", display: "standalone", background_color: "#f1f1ef", theme_color: "#f1f1ef", icons: [192, 512].map((s) => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: "image/png", purpose: "any maskable" })) }), { headers: { "content-type": "application/manifest+json", "cache-control": "no-store" } });
  }
  if (p.startsWith("/setup/")) return blank();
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
    return new Response(page.body, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  }
  if (p === "/" && u.searchParams.has("k")) {
    // Swap the key in the link for a cookie, then drop it from the address bar.
    if (!same(u.searchParams.get("k"))) return blank();
    u.searchParams.delete("k");
    return new Response(null, { status: 302, headers: { location: u.pathname + u.search, "cache-control": "no-store", "set-cookie": `k=${KEY}; Path=/; HttpOnly; SameSite=Lax; Max-Age=34560000${u.protocol === "https:" ? "; Secure" : ""}` } });
  }
  if (!same(cookieKey(req))) return p.startsWith("/api/") ? json({ error: "Open the link you were sent." }, 401) : blank();
  if (p !== "/") return home().fetch(req);
  const page = await env.ASSETS.fetch(new Request(new URL("/", u)));
  const html = (await page.text()).replaceAll("%NAME%", NAME).replace("<!--manifest-->", `<link rel="manifest" href="/m/${KEY}.webmanifest">`);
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
      CREATE TABLE IF NOT EXISTS audio(id TEXT PRIMARY KEY, kind TEXT, type TEXT, dur REAL);
      CREATE TABLE IF NOT EXISTS place(id TEXT PRIMARY KEY, page INTEGER, pages INTEGER);
      CREATE TABLE IF NOT EXISTS files(id TEXT, i INTEGER, data BLOB, PRIMARY KEY(id, i));
      CREATE TABLE IF NOT EXISTS subs(endpoint TEXT PRIMARY KEY, sub TEXT);
    `);
    // Bring the collection in line with poems.js on every deploy, keeping hearts and history.
    const stamp = JSON.stringify([SEED, VOICE, 2]);
    if (this.get("voice") !== VOICE + " 2") { for (const { id } of this.all("SELECT id FROM audio")) this.dropAudio(id); this.set("voice", VOICE + " 2"); }
    if (this.get("seed") !== stamp) {
      const keep = SEED.map((p, i) => { const id = "p-" + p.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"); const was = this.one("SELECT body FROM poems WHERE id=?", id); if (was && was.body !== p.body) this.dropAudio(id); s.exec("INSERT INTO poems(id,title,author,body,status,pos) VALUES(?,?,?,?,'queued',?) ON CONFLICT(id) DO UPDATE SET title=excluded.title, author=excluded.author, body=excluded.body, pos=excluded.pos", id, p.title, p.author, p.body, i); return id; });
      for (const { id } of this.all("SELECT id FROM poems")) if (!keep.includes(id)) { this.dropAudio(id); s.exec("DELETE FROM poems WHERE id=?", id); s.exec("DELETE FROM days WHERE poem=?", id); }
      this.set("seed", stamp);
    }
  }
  all(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  one(q, ...a) { return this.all(q, ...a)[0]; }
  get(k) { return this.one("SELECT v FROM kv WHERE k=?", k)?.v; }
  set(k, v) { this.sql.exec("INSERT OR REPLACE INTO kv VALUES(?,?)", k, String(v)); }

  // ---- poems and audio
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
  putFile(id, buf) {
    this.sql.exec("DELETE FROM files WHERE id=?", id);
    for (let i = 0; i * CHUNK < buf.byteLength; i++) this.sql.exec("INSERT INTO files VALUES(?,?,?)", id, i, buf.slice(i * CHUNK, (i + 1) * CHUNK));
  }
  putAudio(id, kind, type, dur, buf) {
    this.putFile("a:" + id, buf);
    this.sql.exec("INSERT OR REPLACE INTO audio VALUES(?,?,?,?)", id, kind, type, dur);
  }
  dropAudio(id) { this.sql.exec("DELETE FROM audio WHERE id=?", id); this.sql.exec("DELETE FROM files WHERE id=?", "a:" + id); }
  has(id) { return !!this.one("SELECT id FROM audio WHERE id=?", id); }
  // Only the scheduled job calls this, so no visit can ever cost anything.
  // 3,000 characters a day stays inside Cloudflare's free allowance for this voice.
  async speak(id) {
    if (this.has(id) || !this.env.AI) return;
    const text = this.text(id).slice(0, 1900), k = "spent:" + today(), spent = +(this.get(k) || 0);
    if (spent + text.length > 3000) return;
    this.sql.exec("DELETE FROM kv WHERE k LIKE 'spent:%'"); this.set(k, spent + text.length);
    const r = await this.env.AI.run("@cf/deepgram/aura-2-en", { text, speaker: VOICE, encoding: "mp3" }, { returnRawResponse: true });
    const res = r instanceof Response ? r : new Response(r);
    if (!res.ok) throw new Error("voice " + res.status + " " + (await res.text()).slice(0, 200));
    const buf = await res.arrayBuffer();
    if (buf.byteLength < 500) throw new Error("voice came back empty");
    this.putAudio(id, "ai", "audio/mpeg", 0, buf); this.set("voiceError", "");
  }
  text(id) {
    const p = this.one("SELECT title,body FROM poems WHERE id=?", id);
    if (!p) throw new Fail(404, "That poem is gone.");
    return p.body.replace(/\n\n+/g, "...\n");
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
  // First deploy only: moves what is in /setup into the bucket. Does nothing once that folder is gone.
  async move() {
    if (this.get("moved")) return;
    if (this.moving) return this.moving;
    return this.moving = (async () => {
      const at = (n) => this.env.ASSETS.fetch("https://x/setup/" + encodeURIComponent(n)), r = await at("list.json");
      if (!r.ok) return;
      for (const [from, key] of await r.json()) {
        if (await this.env.FILES.head(key)) continue;
        const f = await at(from); if (!f.ok) throw new Error("setup file " + from + " " + f.status);
        await this.env.FILES.put(key, await f.arrayBuffer());
      }
      this.set("moved", 1); this.list = null;
    })().finally(() => { this.moving = null; });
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
    await this.move().catch((e) => console.error(e.message));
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
    const safely = async (f) => { try { await f(); } catch (e) { console.error(e.message); return e.message; } };
    await safely(() => this.move());
    const d = today(), p = this.poemFor(d); if (!p) return;
    // Today first, then the next nine mornings.
    const soon = [p, ...this.all("SELECT * FROM poems WHERE id<>? ORDER BY used IS NOT NULL, used, pos LIMIT 9", p.id)].filter((x) => !this.has(x.id)).slice(0, 7);
    for (const x of soon) { const err = await safely(() => this.speak(x.id)); if (err) { this.set("voiceError", err); break; } }
    if (!this.get("origin") || this.get("lastPush") === d || lagos().getUTCHours() < HOUR) return;
    this.set("lastPush", d);
    const bd = d.slice(5) === BIRTHDAY;
    await this.push(bd ? `Happy birthday, ${NAME}` : `Good morning, ${NAME}`, bd ? `${FROM} left something here for you.` : p.body.split("\n")[0]);
  }
  async push(title, body) {
    const vapid = await this.vapid(), origin = this.get("origin");
    let sent = 0, errors = [];
    for (const { endpoint, sub } of this.all("SELECT * FROM subs")) {
      try {
        const r = await send(JSON.parse(sub), { web_push: 8030, notification: { title, body, navigate: origin + "/?k=" + KEY } }, vapid, origin);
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

    if (root === "add") return this.shelf(req, url, a);
    if (root === "books" || root === "photos") {
      // Files are looked up in the bucket's own list, never by a path from the browser.
      const L = await this.files(), [, id, ext] = /^([a-z0-9-]+)\.(pdf|jpg)$/.exec(a || "") || [];
      if (root === "photos") { const k = L.photos.find((x) => x === "photos/" + a); if (!k) throw new Fail(404, "Nothing here."); return this.send(k, /png$/i.test(k) ? "image/png" : /webp$/i.test(k) ? "image/webp" : "image/jpeg", req); }
      const k = L.books.find((x) => x.id === id); if (!k || (ext === "jpg" && !k.cover)) throw new Fail(404, "Nothing here.");
      return ext === "jpg" ? this.send(k.cover, "image/jpeg", req) : this.send(k.key, "application/pdf", req);
    }
    if (a === "me") return json({ name: NAME, from: FROM });
    if (a === "link") return json({ link: url.origin + "/?k=" + KEY });
    // What is ready behind the scenes. Holds no personal text.
    if (a === "status") { const L = await this.files(true); return json({ moved: !!this.get("moved"), books: L.books.length, covers: L.books.filter((x) => x.cover).length, photos: L.photos.length, message: L.message, voices: this.one("SELECT count(*) n FROM audio").n, today: this.has(this.poemFor(today()).id), voiceError: this.get("voiceError") || "", phones: this.one("SELECT count(*) n FROM subs").n }); }

    if (a === "today") {
      await this.move().catch((e) => console.error(e.message));
      const d = today(), p = this.poemFor(d), { photos } = await this.files().catch(() => ({ photos: [] })), bd = d.slice(5) === BIRTHDAY;
      return json({ day: d, birthday: bd, name: NAME, from: FROM, hour: HOUR, photos: photos.map((k) => "/" + k), poem: this.view(p) });
    }
    if (a === "letter") { const o = await this.env.FILES.get("message.txt"); if (!o) throw new Fail(404, "The message is not here yet."); return json({ text: (await o.text()).trim() }); }
    if (a === "audio" && m === "GET") {
      if (!this.has(b)) throw new Fail(404, "The voice is not ready yet.");
      return this.stream("a:" + b, "audio/mpeg");
    }
    if (a === "save" && m === "POST") { const d = await body(); this.sql.exec("UPDATE poems SET saved=? WHERE id=?", d.on ? Date.now() : 0, str(d.id, 60)); return json({ ok: 1 }); }
    if (a === "saved") return json(this.all("SELECT * FROM poems WHERE saved>0 ORDER BY saved DESC").map((p) => this.view(p)));
    if (a === "past") return json(this.all("SELECT p.*, d.day FROM days d JOIN poems p ON p.id=d.poem WHERE d.day<? ORDER BY d.day DESC LIMIT 30", today()).map((p) => ({ ...this.view(p), day: p.day })));
    if (a === "books") { const at = Object.fromEntries(this.all("SELECT * FROM place").map((r) => [r.id, r])), L = await this.files(true); return json(L.books.map((k) => ({ id: k.id, title: k.title, author: k.author, size: k.size, v: k.at, cover: k.cover ? `/books/${k.id}.jpg` : "", page: at[k.id]?.page || 1, pages: at[k.id]?.pages || 0 }))); }
    if (a === "progress" && m === "POST") { const d = await body(), n = (x) => Math.max(1, Math.min(9999, Math.floor(+x) || 1)); if ((await this.files()).books.some((k) => k.id === d.id)) this.sql.exec("INSERT OR REPLACE INTO place VALUES(?,?,?)", d.id, n(d.page), n(d.pages)); return json({ ok: 1 }); }
    if (a === "push" && m === "GET") return json({ key: (await this.vapid()).pub });
    if (a === "push" && m === "POST") {
      const s = await body();
      if (!/^https:\/\//.test(s.endpoint || "") || !s.keys?.p256dh || !s.keys?.auth) throw new Fail(400, "This phone did not give a usable subscription.");
      this.sql.exec("INSERT OR REPLACE INTO subs VALUES(?,?)", s.endpoint, JSON.stringify(s));
      return json({ ok: 1 });
    }

    throw new Fail(404, "Nothing here.");
  }
  stream(id, type) {
    const parts = this.all("SELECT data FROM files WHERE id=? ORDER BY i", id).map((r) => r.data);
    return new Response(new Blob(parts), { headers: { "content-type": type, "cache-control": "private, no-cache" } });
  }
}
