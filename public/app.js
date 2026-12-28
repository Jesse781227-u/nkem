import { $, h, api, toast, icon, pdfjs } from "/common.js";
import { guide } from "/guide.js";
const app = $("#app");
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
let T, tab = "today", greeted = false;
const swReady = "serviceWorker" in navigator ? navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready).catch(() => null) : Promise.resolve(null);

// ---------- her objects
const THINGS = ["perfume", "handbag", "heel", "heart", "book"];
const thingFor = (key) => THINGS[[...key].reduce((n, c) => n + c.charCodeAt(0), 0) % 5];
const pic = (n, cls) => h("img", { src: `/icons/${n}.webp`, alt: "", class: cls, draggable: false });
let box = null, tick = () => {};
// 3D needs the big file, so the page never waits for it; without WebGL she gets pictures.
function toybox(host, opt) {
  box?.destroy(); box = null; let gone = false; const mine = { destroy() { gone = true; } }; box = mine;
  import("/toys.js").then((m) => { tick = m.sound; if (gone || !host.isConnected) return; const v = getComputedStyle(document.documentElement), q = (n) => v.getPropertyValue(n).trim(); box = m.toys(host, { units: 8.6, palette: { a: q("--a"), b: q("--b"), l: q("--l"), h: q("--spot") }, ...opt }); }).catch(() => host.append(h("div", { class: "pics" }, THINGS.map((t) => pic(t)))));
}
document.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) tick("click", .8); }, { passive: true });
const niceDay = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

const shortDay = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });

// ---------- the voice
const player = new Audio(); player.preload = "auto";
let stop = null;
const blobs = new Map();
const sound = (id, v) => { const k = id + v; if (!blobs.has(k)) blobs.set(k, api("audio/" + id, { raw: true }).then((r) => r.blob()).then((b) => URL.createObjectURL(b)).catch((e) => { blobs.delete(k); throw e; })); return blobs.get(k); };
// Reads p aloud and calls light(i) with the line being spoken. Returns the round button and seek(i).
function listenBar(p, lines, light) {
  let state = "idle", url = null, raf = 0;
  const face = h("span", { class: "i" }, icon("play")), btn = h("button", { class: "play", "aria-label": "Read it to me" }, face);
  const ends = []; let sum = 0; for (const l of lines) ends.push(sum += l.length + 10);
  const at = (f) => { const i = ends.findIndex((e) => f < e / sum); light(i < 0 ? lines.length - 1 : i); };
  const show = (s) => { state = s; btn.classList.toggle("wait", s === "wait"); face.replaceChildren(icon(s === "play" ? "pause" : "play")); btn.setAttribute("aria-label", s === "play" ? "Pause" : s === "pause" ? "Carry on" : s === "wait" ? "Getting the voice" : "Read it to me"); };
  const halt = () => { cancelAnimationFrame(raf); player.pause(); if ("speechSynthesis" in window) speechSynthesis.cancel(); show("idle"); };
  const finish = () => { halt(); setTimeout(() => state === "idle" && light(0), 1800); };
  const loop = () => { const d = isFinite(player.duration) && player.duration > 0 ? player.duration : 0; at(d ? player.currentTime / d : 0); raf = requestAnimationFrame(loop); };
  const phoneVoice = () => {
    if (!("speechSynthesis" in window)) { show("idle"); return toast("The voice is not ready yet. Try again in a minute."); }
    const u = new SpeechSynthesisUtterance(p.body); u.rate = .85; u.lang = "en-GB";
    u.onboundary = (e) => at(e.charIndex / p.body.length); u.onend = finish; u.onerror = halt;
    speechSynthesis.cancel(); speechSynthesis.speak(u); at(0); show("play");
  };
  const start = async () => {
    if (stop && stop !== halt) stop(); stop = halt;
    show("wait");
    try { url ||= await sound(p.id, ""); } catch { return phoneVoice(); }
    if (player.src !== url) player.src = url;
    player.onended = finish;
    try { await player.play(); show("play"); cancelAnimationFrame(raf); loop(); }
    catch { show("idle"); toast("Ready now. Tap play once more."); }
  };
  btn.onclick = () => {
    if (state === "wait") return;
    if (state === "play") { if (player.paused) return halt(); player.pause(); cancelAnimationFrame(raf); return show("pause"); }
    start();
  };
  sound(p.id, "").then((u) => { url = u; }).catch(() => {});
  return { btn, seek(i) { if ((state === "play" || state === "pause") && player.src === url && isFinite(player.duration)) player.currentTime = (ends[i - 1] || 0) / sum * player.duration + .02; } };
}

// ---------- today
// A different print of her each day.
const withPhoto = (day) => { const P = T.photos || [], n = Math.floor(Date.parse(day) / 864e5); return { items: ["heart", "handbag", "perfume", "heel", "book", ...(P.length ? ["photo:" + P[n % P.length]] : [])] }; };
function prints() {
  if (!T.photos?.length) return null;
  const look = (i) => {
    const row = h("div", { class: "row" }, T.photos.map((u) => h("div", {}, h("img", { src: u, alt: T.name }))));
    const el = h("div", { class: "viewer", role: "dialog", "aria-label": "Photos", tabIndex: -1 }, row, h("button", { class: "btn plain", onclick: () => el.remove() }, "Close"));
    el.addEventListener("keydown", (e) => e.key === "Escape" && el.remove()); document.body.append(el); row.scrollLeft = i * row.clientWidth; el.focus();
  };
  return h("section", {}, h("h2", {}, "You"), h("div", { class: "strip prints" }, T.photos.map((u, i) => h("button", { "aria-label": `Photo ${i + 1}`, onclick: () => look(i) }, h("img", { src: u, alt: "", loading: "lazy", draggable: false })))));
}
// Verse keeps its own lines. Long prose is broken where a reader would breathe.
function linesOf(body, max = 62) {
  const out = [];
  for (const l of body.split("\n").map((x) => x.trim()).filter(Boolean)) {
    if (l.length <= max + 2) { out.push(l); continue; }
    let cur = "";
    for (const bit of l.split(/(?<=[,;:.!?\u2026\u2014])\s+/).flatMap((b) => b.length <= 72 ? [b] : b.match(/.{1,60}(?:\s|$)/g).map((x) => x.trim()))) {
      if (cur && (cur + " " + bit).length > max) { out.push(cur); cur = bit; } else cur = cur ? cur + " " + bit : bit;
    }
    if (cur) out.push(cur);
  }
  return out;
}
const tint = (c) => { $('meta[name="theme-color"]').content = c; };
// The poem screen: one line, the voice, and her things underneath.
function poemScreen(p, left, right) {
  const lines = linesOf(p.body), n = lines.length; let i = -1, t = 0;
  const words = h("span"), line = h("button", { class: "line", "aria-label": n > 1 ? "Next line" : null }, words), count = h("span", { class: "count" });
  const show = (k) => { if (k === i) return; const first = i < 0; i = k; clearTimeout(t); const put = () => { words.textContent = lines[i]; words.className = lines[i].length > 36 ? "long" : ""; count.textContent = n > 1 ? `${i + 1} of ${n}` : ""; }; if (first) put(); else { words.classList.add("off"); t = setTimeout(put, 160); } };
  const voice = listenBar(p, lines, show), step = (d) => { const k = (i + d + n) % n; show(k); voice.seek(k); };
  let x = null; line.addEventListener("touchstart", (e) => { x = e.touches[0].clientX; }, { passive: true });
  line.addEventListener("touchend", (e) => { const d = e.changedTouches[0].clientX - x; if (Math.abs(d) > 40) { e.preventDefault(); step(d < 0 ? 1 : -1); } });
  line.onclick = () => { if (n > 1) step(1); };
  const heart = h("button", { class: "heart", "aria-label": "Keep this poem", "aria-pressed": String(p.saved) }, pic("heart"));
  heart.onclick = async () => { p.saved = !p.saved; heart.setAttribute("aria-pressed", String(p.saved)); if (p.saved) tick("pop"); try { await api("save", { json: { id: p.id, on: p.saved } }); } catch (e) { p.saved = !p.saved; heart.setAttribute("aria-pressed", String(p.saved)); toast(e.message); } };
  const who = p.author || `From ${T.from}`, by = p.title && !p.body.toLowerCase().includes(p.title.toLowerCase()) ? `${p.title}, by ${who}` : who;
  const pit = h("div", { class: "pit" }); show(0);
  const whole = h("div", { class: "poem" }); for (const l of p.body.split("\n")) whole.append(l.trim() ? h("p", {}, l) : h("div", { class: "gap" }));
  return { pit, el: h("section", { class: "morning" }, pit, h("div", { class: "hi" }, left, right), line, h("div", { class: "under" }, h("p", {}, by), h("div", { class: "listen" }, count, voice.btn, heart))), whole: n > 1 && h("section", {}, h("h2", {}, p.title || "For you"), whole, h("p", { class: "by" }, who)) };
}
const poemRow = (p, back) => h("button", { class: "kept", onclick: () => onePoem(p, back) }, pic(thingFor(p.id)), h("span", {}, h("b", {}, p.title || "For you"), h("small", {}, p.day ? niceDay(p.day) : p.author || `From ${T.from}`)));
function onePoem(p, back) {
  stop?.(); box?.destroy(); box = null;
  const s = poemScreen(p, h("button", { class: "back", onclick: () => go(back) }, icon("back"), "Back"), h("span", {}, p.day ? shortDay(p.day) : ""));
  $("main,.home").replaceWith(h("div", { class: "home" }, s.el, h("div", { class: "more" }, s.whole))); scrollTo(0, 0); toybox(s.pit, withPhoto(p.day || T.day));
}
// Notifications: null when they can't be offered or are already on, otherwise a click handler.
async function pushOffer() {
  if (!("PushManager" in window) || !("Notification" in window) || Notification.permission === "denied") return null;
  const reg = await Promise.race([swReady, new Promise((r) => setTimeout(r, 4000, null))]);
  if (!reg) return null;
  const sub = await reg.pushManager.getSubscription().catch(() => null);
  if (sub && Notification.permission === "granted") { api("push", { json: sub.toJSON() }).catch(() => {}); return null; }
  const key = api("push").then((d) => d.key); key.catch(() => {});
  return async (b, done) => {
    b.disabled = true;
    try {
      if (await Notification.requestPermission() !== "granted") throw new Error("Notifications are off. Turn them on in Settings, under Notifications.");
      const k = (await key).replace(/-/g, "+").replace(/_/g, "/");
      const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(k), (c) => c.charCodeAt(0)) });
      await api("push", { json: s.toJSON() }); document.querySelectorAll(".ask").forEach((x) => x.remove()); done(); toast(`Done. See you at ${T.hour} am.`);
    } catch (e) { toast(e.message); b.disabled = false; }
  };
}
const firstLine = () => T.poem?.body.split("\n")[0] || "Your poem is ready.";
const preview = new URLSearchParams(location.search).has("guide");
const inSafari = /Version\/\d+.*Safari/.test(navigator.userAgent);
function installGuide(then) {
  if (ios && !inSafari && !preview) {
    let link = location.href; api("link").then((d) => { link = d.link; }, () => {});
    const el = h("div", { class: "gate", style: "position:fixed;inset:0;z-index:30" }, h("h1", {}, "Open this in Safari"), h("p", {}, "Copy the link, open Safari and paste it in the address bar."), h("div", { style: "display:grid;gap:8px" }, h("button", { class: "btn plain", onclick: () => navigator.clipboard.writeText(link).then(() => toast("Copied. Now open Safari."), () => toast("Could not copy it. Press and hold the link in your messages.")) }, "Copy the link"), h("button", { style: "min-height:52px;text-align:center", onclick: () => { el.remove(); then(); } }, "Carry on here")));
    return document.body.append(el);
  }
  guide({ kind: "install", name: T.name, line: firstLine(), hour: T.hour, title: "Put this on your Home Screen", skip: preview ? "Close" : "Not now", onskip: () => { store.set("noinstall", "1"); then(); } });
}
async function notifyGuide() {
  if (!standalone || store.get("nonotify")) return;
  const act = await pushOffer(); if (!act) return;
  act.label = "Send me a poem every morning";
  guide({ kind: "notify", name: T.name, line: firstLine(), hour: T.hour, title: "Let a poem wake you up", action: act, skip: "Not now", onskip: () => store.set("nonotify", "1") });
}
async function ask() {
  if (ios && !standalone) return h("div", { class: "ask" }, h("h2", {}, "Keep this on your Home Screen"), h("button", { class: "btn", onclick: () => installGuide(() => {}) }, "Show me how"));
  const act = await pushOffer();
  return act && h("div", { class: "ask" }, h("h2", {}, "Wake up to one of these"), h("button", { class: "btn", onclick: (e) => act(e.currentTarget, () => {}) }, "Send me a poem every morning"));
}
async function todayView(main) {
  T = await api("today");
  if (!T.poem) return main.append(h("h1", { class: "title" }, "Today's poem is on its way."));
  const hr = new Date().getHours(), { pit, el, whole } = poemScreen(T.poem, h("span", {}, `Good ${hr < 12 ? "morning" : hr < 17 ? "afternoon" : "evening"}, ${T.name}`), h("span", {}, shortDay(T.day)));
  const home = h("div", { class: "home" }, el);
  main.replaceWith(home);
  const start = () => { if (tab === "today" && pit.isConnected) toybox(pit, withPhoto(T.day)); };
  const greet = () => { if (T.birthday && store.get("bday") !== T.day) birthday(start); else { start(); notifyGuide(); } };
  // On her iPhone, install first, so the birthday surprise opens inside the app.
  if (greeted) start(); else { greeted = true; if (preview || (ios && !standalone && !store.get("noinstall"))) installGuide(greet); else greet(); }
  const [a, books, past] = await Promise.all([ask(), api("books").catch(() => []), api("past").catch(() => [])]);
  home.append(h("div", { class: "more" }, [whole, a, prints(), books.length && h("section", {}, h("h2", {}, "From your shelf"), h("div", { class: "strip" }, books.slice(0, 12).map(bookCard))), past.length && h("section", {}, h("h2", {}, "Earlier mornings"), past.slice(0, 7).map((p) => poemRow(p, "today")))].filter(Boolean)));
}

// ---------- birthday
// Her things fall in and her photo lands. Then his words, a line at a time, in the same quiet space.
// She taps to move on, or it moves by itself at reading speed.
function birthday(after) {
  const pit = h("div", { class: "pit" }), name = h("h1", {}, T.name), words = h("span"), line = h("div", { class: "line", "aria-live": "polite" }, words);
  const open = h("button", { class: "btn open" }, `A message from ${T.from}`), skip = h("button", { class: "skip" }, "Skip");
  const el = h("div", { class: "bday front", role: "dialog", "aria-label": "Your birthday message" }, name, line, pit, skip, open);
  let lines, i = -1, t = 0, quiet = 0;
  const end = () => { clearTimeout(t); store.set("bday", T.day); el.classList.add("leave"); setTimeout(() => { el.remove(); scrollTo(0, 0); after?.(); notifyGuide(); }, 320); };
  const show = (k) => {
    clearTimeout(t); clearTimeout(quiet); i = k; words.classList.add("off");
    quiet = setTimeout(() => { words.textContent = lines[i]; words.className = lines[i].length > 36 ? "long" : ""; }, i ? 220 : 420);
    if (i === lines.length - 2) box?.drop?.("heart");
    if (i === lines.length - 1) { box?.drop?.("heart"); return finale(); }
    const wait = () => { t = setTimeout(() => document.hidden ? wait() : show(i + 1), 1500 + lines[i].length * 55); }; wait();
  };
  const finale = () => { el.classList.remove("playing"); skip.replaceChildren("Read it again"); skip.onclick = () => { el.classList.add("playing"); skip.replaceChildren("Skip"); skip.onclick = end; show(0); }; open.replaceChildren("Today's poem"); open.onclick = end; };
  open.onclick = async () => {
    open.disabled = true;
    try { lines = linesOf((await api("letter")).text, 46); } catch (e) { toast(e.message); open.disabled = false; return; }
    open.disabled = false; el.classList.add("playing", "started"); show(0);
  };
  line.onclick = () => { if (el.classList.contains("playing") && i < lines.length - 1) show(i + 1); };
  skip.onclick = end;
  document.body.append(el); toybox(pit, { items: ["heart", "handbag", "perfume", "heel", "book", ...(T.photos?.[0] ? ["photo:" + T.photos[0]] : [])] });
}
// The whole message on one page, from Saved.
async function letter() {
  let L; try { L = await api("letter"); } catch (e) { return toast(e.message); }
  const el = h("div", { class: "bday unseal", role: "dialog", "aria-label": `Message from ${T.from}` }, h("div", { class: "page" }, h("div", { class: "in" }, pic("heart", "stamp"), h("div", { class: "letter" }, L.text), h("button", { class: "btn", onclick: () => el.remove() }, "Close"))));
  document.body.append(el);
}

// ---------- books
// A solid book. Drag sideways to spin it, flick to send it round, tap to read.
function solid(b, open, rest = -24) {
  const s = h("span", { class: "solid" }, h("span", { class: "f", style: b.cover ? `background-image:url(${b.cover})` : null }, b.cover ? "" : b.title), h("span", { class: "b" }, pic("heart")), h("span", { class: "s" }, b.title), h("span", { class: "p" }), h("span", { class: "t" }));
  let r = rest, v = 0, x = null, moved = 0, lt = 0, raf = 0;
  const set = () => s.style.setProperty("--r", r.toFixed(1) + "deg");
  const spin = () => { cancelAnimationFrame(raf); let p = performance.now(); const f = (t) => { const k = Math.min(3, (t - p) / 16.7); p = t; const home = Math.round((r - rest) / 360) * 360 + rest; r += v * k; v *= Math.pow(.965, k); if (Math.abs(v) < 3) { v += (home - r) * .02 * k; v *= Math.pow(.86, k); } set(); if (Math.abs(v) > .04 || Math.abs(home - r) > .3) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); };
  s.addEventListener("pointerdown", (e) => { x = e.clientX; moved = 0; v = 0; lt = e.timeStamp; cancelAnimationFrame(raf); s.setPointerCapture(e.pointerId); });
  s.addEventListener("pointermove", (e) => { if (x == null) return; const d = e.clientX - x, dt = Math.max(4, e.timeStamp - lt); x = e.clientX; lt = e.timeStamp; moved += Math.abs(d); r += d * 1.1; v = v * .5 + d * 1.1 / dt * 16.7 * .5; set(); });
  const up = (e) => { if (x == null) return; x = null; if (e.type === "pointerup" && moved < 7) { tick("pop"); return open(); } if (Math.abs(v) > 6) tick("click"); spin(); };
  s.addEventListener("pointerup", up); s.addEventListener("pointercancel", up); r = rest; set();
  return s;
}
const far = (b) => b.page > 1 && b.pages ? h("div", { class: "bar" }, h("i", { style: `width:${Math.min(100, b.page / b.pages * 100)}%` })) : null;
const bookCard = (b) => h("div", { class: "bk" }, solid(b, () => read(b)), h("button", { onclick: () => read(b), "aria-label": `Read ${b.title}` }, h("strong", {}, b.title), b.author && h("small", {}, b.author), b.note && h("small", {}, b.note)), far(b));
async function booksView(main) {
  const books = await api("books");
  books.forEach((b) => { const p = +store.get("pg:" + b.id); if (p) b.page = p; });
  main.append(h("h1", { class: "title" }, "Your books"));
  if (!books.length) return main.append(h("p", { class: "quiet" }, `${T.from} is stacking the shelf. Check back soon.`));
  const last = books.find((b) => b.id === store.get("last") && b.page > 1);
  if (last) main.append(h("div", { class: "now" }, h("div", { class: "bk" }, solid(last, () => read(last))), h("div", {}, h("h2", {}, last.title), h("p", {}, last.pages ? `Page ${last.page} of ${last.pages}` : `Page ${last.page}`), h("button", { class: "btn", onclick: () => read(last) }, "Keep reading"))));
  main.append(h("div", { class: "shelf" }, books.map(bookCard)));
}
async function bookData(b, onp) {
  const key = `/book-file/${b.id}/${b.size}`, c = "caches" in window ? await caches.open("books").catch(() => null) : null;
  const hit = await c?.match(key); if (hit) return hit.arrayBuffer();
  const out = new Uint8Array(b.size); let at = 0, tries = 0;
  while (at < b.size) {
    try {
      // A dropped connection carries on from where it stopped.
      const r = await fetch(`/books/${b.id}.pdf`, at ? { headers: { range: `bytes=${at}-` } } : {});
      if (!r.ok || (at && r.status !== 206)) throw new Error("book " + r.status);
      const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; out.set(value, at); at += value.length; tries = 0; onp(at / b.size); }
      if (at < b.size) throw new Error("cut short");
    } catch (e) { if (++tries > 4) throw e; await new Promise((z) => setTimeout(z, 700 * tries)); }
  }
  c?.put(key, new Response(out.slice().buffer, { headers: { "content-type": "application/pdf" } })).catch(() => {});
  return out.buffer;
}
async function read(b) {
  stop?.(); store.set("last", b.id);
  let doc, n = Math.max(1, b.page || 1), zoom = 1, task, closed = false, seq = 0, saveT;
  const note = h("p", { class: "note" }, "Opening your book"), pg = h("div", { class: "pg", tabIndex: 0 }, note);
  const mk = (i, l, f) => h("button", { "aria-label": l, onclick: f }, icon(i));
  const range = h("input", { type: "range", min: 1, max: b.pages || 1, value: n, "aria-label": "Page" }), out = h("output", {}, "");
  const prev = mk("back", "Previous page", () => turn(n - 1)), next = mk("next", "Next page", () => turn(n + 1));
  const el = h("div", { class: "reader", role: "dialog", "aria-label": b.title }, h("header", {}, mk("back", "Close book", () => close()), h("strong", {}, b.title), mk("zoom", "Change text size", () => { zoom = zoom >= 2 ? 1 : zoom + .5; draw(); }), mk("share", "Save a copy", share)), pg, h("footer", {}, prev, range, out, next));
  const close = () => { closed = true; task?.cancel(); doc?.loadingTask?.destroy(); el.remove(); if (tab === "books") go("books"); };
  async function share() {
    try { const f = new File([await bookData(b, () => {})], b.title.replace(/[^\p{L}\p{N} ._-]/gu, "") + ".pdf", { type: "application/pdf" });
      if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else { const a = h("a", { href: URL.createObjectURL(f), download: f.name }); a.click(); }
    } catch (e) { if (e.name !== "AbortError") toast("Could not save it. Try again."); }
  }
  async function draw() {
    const me = ++seq; task?.cancel();
    out.textContent = `${n} of ${doc.numPages}`; range.value = n; prev.disabled = n <= 1; next.disabled = n >= doc.numPages;
    const page = await doc.getPage(n); if (me !== seq || closed) return;
    const w = Math.min(pg.clientWidth, 820) * zoom, vp0 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: w / vp0.width });
    // iPhones drop canvases that are too large, so cap the pixel count.
    const dpr = Math.min(devicePixelRatio || 1, 3, Math.sqrt(12e6 / (vp.width * vp.height)));
    const c = h("canvas", { width: Math.floor(vp.width * dpr), height: Math.floor(vp.height * dpr), style: `width:${vp.width}px;height:${vp.height}px` });
    task = page.render({ canvas: c, viewport: vp, transform: [dpr, 0, 0, dpr, 0, 0] });
    try { await task.promise; } catch (e) { if (e.name === "RenderingCancelledException") return; throw e; }
    if (me !== seq || closed) return;
    pg.replaceChildren(c); pg.scrollTo(zoom > 1 ? (w - pg.clientWidth) / 2 : 0, 0);
    store.set("pg:" + b.id, n); b.page = n; clearTimeout(saveT); saveT = setTimeout(() => api("progress", { json: { id: b.id, page: n, pages: doc.numPages } }).catch(() => {}), 1200);
  }
  const turn = (to) => { if (!doc || to < 1 || to > doc.numPages) return; n = to; draw().catch(() => toast("That page would not open.")); };
  range.oninput = () => { out.textContent = `${range.value} of ${range.max}`; }; range.onchange = () => turn(+range.value);
  let x, y; pg.addEventListener("touchstart", (e) => { x = e.touches.length === 1 ? e.touches[0].clientX : null; y = e.touches[0].clientY; }, { passive: true });
  pg.addEventListener("touchend", (e) => { if (x == null || zoom > 1) return; const t = e.changedTouches[0], dx = t.clientX - x; if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(t.clientY - y)) turn(n + (dx < 0 ? 1 : -1)); }, { passive: true });
  el.addEventListener("keydown", (e) => { if (e.target === range) return; if (e.key === "ArrowRight") turn(n + 1); if (e.key === "ArrowLeft") turn(n - 1); if (e.key === "Escape") close(); });
  document.body.append(el); pg.focus();
  try {
    const [{ open }, data] = await Promise.all([pdfjs(), bookData(b, (f) => { note.textContent = `Opening your book, ${Math.round(f * 100)}%`; })]);
    if (closed) return;
    doc = await open(data); range.max = doc.numPages; n = Math.min(n, doc.numPages); await draw();
  } catch (e) { console.error(e); if (!closed) note.replaceChildren("This book would not open. Check your internet.", h("button", { class: "btn", style: "margin-top:22px", onclick: () => { el.remove(); read(b); } }, "Try again")); }
}

// ---------- saved
async function savedView(main) {
  main.append(h("h1", { class: "title" }, "Saved"));
  main.append(h("button", { class: "kept letterlink", onclick: () => letter() }, pic("heart"), h("b", {}, `Birthday message from ${T.from}`)));
  const list = await api("saved");
  if (!list.length) return main.append(h("p", { class: "quiet" }, "Tap the heart on a poem and it stays here."));
  main.append(...list.map((p) => poemRow(p, "saved")));
}

// ---------- frame
const views = { today: todayView, books: booksView, saved: savedView };
async function go(t) {
  tab = t; stop?.(); box?.destroy(); box = null; tint("#f1f1ef");
  const main = h("main");
  const item = (k, i, l) => h("button", { onclick: () => go(k), "aria-current": t === k ? "page" : null }, pic(i), l);
  app.replaceChildren(main, h("nav", { class: "tabs" }, h("div", {}, item("today", "perfume", "Today"), item("books", "book", "Books"), item("saved", "heart", "Saved"))));
  scrollTo(0, 0);
  try { if (!T) T = await api("today"); await views[t](main); }
  catch (e) { if (e.status === 401) return gate(); (main.isConnected ? main : $(".home")).replaceChildren(h("h1", { class: "title" }, "Not loading"), h("p", {}, e.message), h("button", { class: "btn", style: "margin-top:20px", onclick: () => go(t) }, "Try again")); }
}
function gate() { app.replaceChildren(h("div", { class: "gate" }, h("h1", {}, "This one is private"), h("p", {}, "Open the link you were sent, and it will let you in."))); }
let lastDay = new Date().toDateString();
document.addEventListener("visibilitychange", () => { if (!document.hidden && new Date().toDateString() !== lastDay) { lastDay = new Date().toDateString(); if (!$(".reader") && T) go("today"); } });
go("today");
