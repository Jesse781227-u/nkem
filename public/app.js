import { $, h, api, toast, icon, pdfjs } from "./common.js";
import { guide } from "./guide.js";
import { usView, shareSheet, beam } from "./us.js";
const app = $("#app");
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
let T, tab = "today", greeted = false;
// Looks for a new version every time the app is opened, and swaps to it straight away if she hasn't touched anything yet.
let touched = false; addEventListener("pointerdown", () => { touched = true; }, { once: true, capture: true });
const swReady = "serviceWorker" in navigator ? navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then((r) => {
  const look = () => r.update().catch(() => {}); look(); document.addEventListener("visibilitychange", () => { if (!document.hidden) look(); });
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener("controllerchange", () => { if (!touched) location.reload(); }, { once: true });
  return navigator.serviceWorker.ready;
}).catch(() => null) : Promise.resolve(null);

// ---------- her objects
const THINGS = ["perfume", "handbag", "heel", "heart", "book"];
const pic = (n, cls) => h("img", { src: `/icons/${n}.webp`, alt: "", class: cls, draggable: false });
let box = null;
// 3D needs the big file, so the page never waits for it; without WebGL she gets pictures.
function toybox(host, opt) {
  box?.destroy(); box = null; let gone = false; const mine = { destroy() { gone = true; } }; box = mine;
  import("./toys.js").then((m) => { if (gone || !host.isConnected) return; const v = getComputedStyle(document.documentElement), q = (n) => v.getPropertyValue(n).trim(); box = m.toys(host, { units: 8.6, palette: { a: q("--a"), b: q("--b"), l: q("--l"), h: q("--spot") }, ...opt }); }).catch(() => host.append(h("div", { class: "pics" }, THINGS.map((t) => pic(t)))));
}
const niceDay = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

const shortDay = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });

// ---------- today
const photoOf = (day) => { const P = T.photos || []; return P.length ? P[Math.floor(Date.parse(day) / 864e5) % P.length] : ""; };
// A different photo of her each day, softly blurred behind the lines. Bright photos are darkened so the words stay readable.
function backdrop(el, day) {
  const P = T.photos || []; if (!P.length) return;
  const img = h("img", { class: "back-photo", alt: "" }); el.classList.add("photo"); el.prepend(img);
  img.onload = () => {
    let f = .6; try { const c = h("canvas", { width: 16, height: 16 }), x = c.getContext("2d"); x.drawImage(img, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data, v = []; for (let i = 0; i < d.length; i += 4) v.push(.3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]); v.sort((a, b) => b - a); f = Math.min(1, 150 / (v.slice(0, 64).reduce((a, b) => a + b) / 64 + 1)); } catch {}
    img.style.setProperty("--dim", f.toFixed(2)); img.classList.add("in");
  };
  img.onerror = () => { img.remove(); el.classList.remove("photo"); };
  img.src = photoOf(day);
}
const PILE = { items: ["heart", "handbag", "perfume", "heel", "book"] };
// The morning screen: her photo out of focus, and four lines.
function poemScreen(p, left, right) {
  const lines = p.body.split("\n"), long = Math.max(...lines.map((l) => l.length)), wide = Math.min(innerWidth, 600) - 40;
  const four = h("p", { class: "four" }, lines.map((l) => h("span", {}, l)));
  // As large as fits one row per line, but never too small to enjoy.
  four.style.fontSize = Math.max(20, Math.min(34, wide / (long * .425))).toFixed(1) + "px";
  const love = h("button", { class: "love", "aria-label": "Love this one", "aria-pressed": String(!!p.saved) }, icon("love")); love.hidden = T.me === "him";
  love.onclick = async () => { const set = () => love.setAttribute("aria-pressed", String(p.saved)); p.saved = !p.saved; set(); try { await api("save", { json: { id: p.id, on: p.saved } }); } catch (e) { p.saved = !p.saved; set(); toast(e.message); } };
  return h("section", { class: "morning" }, h("div", { class: "hi" }, left, right), h("div", { class: "say" }, four, h("div", { class: "sign" }, h("span", { class: "mono" }, p.author), love)));
}
function onePoem(p, back) {
  box?.destroy(); box = null;
  const s = poemScreen(p, h("button", { class: "back", onclick: back }, icon("back"), "Back"), h("span", { class: "mono" }, p.day ? shortDay(p.day) : ""));
  $("main,.home").replaceWith(h("div", { class: "home" }, s)); scrollTo(0, 0); backdrop(s, p.day || T.day);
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
      await api("push", { json: s.toJSON() }); document.querySelectorAll(".ask").forEach((x) => x.remove()); done(); toast(T.me === "him" ? "Done. Notifications are on." : `Done. See you at ${T.hour} am.`);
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
  guide({ kind: "install", brief: T.me === "him", name: T.app, line: firstLine(), hour: T.hour, title: "Put this on your Home Screen", skip: preview ? "Close" : "Not now", onskip: () => { store.set("noinstall", "1"); then(); } });
}
async function notifyGuide() {
  if (T.me === "him" || !standalone || store.get("nonotify")) return false;
  const act = await pushOffer(); if (!act) return false;
  act.label = "Send me a poem every morning";
  guide({ kind: "notify", name: T.name, line: firstLine(), hour: T.hour, title: "Let a poem wake you up", action: act, skip: "Not now", onskip: () => store.set("nonotify", "1") });
  return true;
}
async function ask() {
  if (ios && !standalone) return h("div", { class: "ask" }, h("h2", {}, "Keep this on your Home Screen"), h("button", { class: "btn", onclick: () => installGuide(() => {}) }, "Show me how"));
  const act = await pushOffer();
  return act && h("div", { class: "ask" }, h("h2", {}, T.me === "him" ? `Know when ${T.partner} asks where you are` : "Wake up to one of these"), h("button", { class: "btn", onclick: (e) => act(e.currentTarget, () => {}) }, T.me === "him" ? "Turn on notifications" : "Send me a poem every morning"));
}
async function todayView(main) {
  T = await api("today");
  if (!T.poem) return main.append(h("h1", { class: "title" }, "Today's poem is on its way."));
  const hr = new Date().getHours(), el = poemScreen(T.poem, h("span", {}, `Good ${hr < 12 ? "morning" : hr < 17 ? "afternoon" : "evening"}, ${T.name}`), h("span", { class: "mono" }, shortDay(T.day)));
  const home = h("div", { class: "home" }, el);
  main.replaceWith(home); backdrop(el, T.day);
  swReady.then(() => setTimeout(() => (T.photos || []).forEach((u) => fetch(u).catch(() => {})), 3000));
  const greet = () => { if (T.birthday && store.get("bday") !== T.day) birthday(); else notifyGuide().then((shown) => { if (!shown && (standalone || !ios)) shareSheet(T, store, () => go("us")); }); };
  // On her iPhone, install first, so the birthday surprise opens inside the app.
  if (!greeted) { greeted = true; if (preview || (ios && !standalone && !store.get("noinstall"))) installGuide(greet); else greet(); }
  const [a, books, kept] = await Promise.all([ask(), api("books").catch(() => []), onPhone()]);
  const last = reading(books), pit = h("div", { class: "toys" });
  home.append(h("div", { class: "more" }, [last && h("section", {}, h("h2", {}, "Keep reading"), nowCard(last)), a, books.length && h("section", {}, h("h2", {}, "From your shelf"), h("div", { class: "shelf" }, books.slice(0, 6).map((b) => bookCard(b, kept)))), pit].filter(Boolean)));
  // Her things to throw around, loaded only when she scrolls near them.
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !$(".bday")) { io.disconnect(); toybox(pit, PILE); } }, { rootMargin: "300px" }); io.observe(pit);
}

// ---------- birthday
const tidy = (t) => t.replace(/I love you\.$/, "I\u00a0love\u00a0you.");
// His whole message at once, with her things falling in underneath.
async function birthday() {
  let L; try { L = await api("letter"); } catch { return; }
  const pit = h("div", { class: "pit" }), open = h("button", { class: "btn open" }, "Today's poem");
  const el = h("div", { class: "bday front", role: "dialog", "aria-label": "Your birthday message" }, h("p", { class: "wish" }, tidy(L.text)), pit, open);
  open.onclick = () => { store.set("bday", T.day); el.classList.add("leave"); setTimeout(() => { box?.destroy(); box = null; el.remove(); scrollTo(0, 0); notifyGuide(); }, 280); };
  document.body.append(el); toybox(pit, { items: ["heart", "handbag", "perfume", "heel", "book", ...(T.photos?.[0] ? ["photo:" + T.photos[0]] : [])] });
}
// The whole message on one page, from Saved.
async function letter() {
  let L; try { L = await api("letter"); } catch (e) { return toast(e.message); }
  const el = h("div", { class: "bday unseal", role: "dialog", "aria-label": `Message from ${T.from}` }, h("div", { class: "page" }, h("button", { class: "back", onclick: () => el.remove() }, icon("back"), "Back"), h("p", { class: "wish" }, tidy(L.text)), h("span", { class: "mono" }, `${T.from}, 28 December 2026`)));
  document.body.append(el);
}

// ---------- books
// A solid book. Drag sideways to spin it, flick to send it round, tap to read.
function solid(b, open, rest = 0) {
  const s = h("span", { class: "solid" }, h("span", { class: "f", style: b.cover ? `background-image:url(${b.cover})` : null }, b.cover ? "" : b.title), h("span", { class: "b" }, pic("heart")), h("span", { class: "s" }, b.title), h("span", { class: "p" }), h("span", { class: "t" }));
  let r = rest, v = 0, x = null, moved = 0, lt = 0, raf = 0;
  const set = () => s.style.setProperty("--r", r.toFixed(1) + "deg");
  const spin = () => { cancelAnimationFrame(raf); let p = performance.now(); const f = (t) => { const k = Math.min(3, (t - p) / 16.7); p = t; const home = Math.round((r - rest) / 360) * 360 + rest; r += v * k; v *= Math.pow(.965, k); if (Math.abs(v) < 3) { v += (home - r) * .02 * k; v *= Math.pow(.86, k); } set(); if (Math.abs(v) > .04 || Math.abs(home - r) > .3) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); };
  s.addEventListener("pointerdown", (e) => { x = e.clientX; moved = 0; v = 0; lt = e.timeStamp; cancelAnimationFrame(raf); s.setPointerCapture(e.pointerId); });
  s.addEventListener("pointermove", (e) => { if (x == null) return; const d = e.clientX - x, dt = Math.max(4, e.timeStamp - lt); x = e.clientX; lt = e.timeStamp; moved += Math.abs(d); r += d * 1.1; v = v * .5 + d * 1.1 / dt * 16.7 * .5; set(); });
  const up = (e) => { if (x == null) return; x = null; if (e.type === "pointerup" && moved < 7) return open(); spin(); };
  s.addEventListener("pointerup", up); s.addEventListener("pointercancel", up); r = rest; set();
  return s;
}
const far = (b) => b.page > 1 && b.pages ? h("div", { class: "bar" }, h("i", { style: `width:${Math.min(100, b.page / b.pages * 100)}%` })) : null;
const mb = (n) => n >= 1e6 ? Math.round(n / 1e6) + " MB" : Math.max(1, Math.round(n / 1e3)) + " KB";
const fileKey = (b) => `/book-file/${b.id}/${b.size}`;
// Which books are already on this phone.
async function onPhone() { try { const c = await caches.open("books"); return new Set((await c.keys()).map((r) => new URL(r.url).pathname)); } catch { return new Set(); } }
const reading = (books) => { books.forEach((b) => { const p = +store.get("pg:" + b.id); if (p) b.page = p; }); return books.find((b) => b.id === store.get("last") && b.page > 1); };
const nowCard = (b) => h("button", { class: "now", onclick: () => read(b) }, b.cover ? h("img", { src: b.cover, alt: "" }) : h("span", { class: "noimg" }), h("span", {}, h("h2", {}, b.title), h("small", {}, b.pages ? `Page ${b.page} of ${b.pages}` : `Page ${b.page}`), far(b)));
const bookCard = (b, kept) => h("div", { class: "bk" }, solid(b, () => read(b)), h("button", { onclick: () => read(b), "aria-label": `Read ${b.title}` }, h("strong", {}, b.title), b.author && h("span", { class: "who" }, b.author), kept.has(fileKey(b)) && h("small", { class: "here" }, icon("check"), "On phone")), far(b));
const chips = (names, on, pick) => { const el = h("div", { class: "chips" }, names.map((n) => h("button", { "aria-pressed": String(n === on), onclick: (e) => { el.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === e.currentTarget))); pick(n); } }, h("span", {}, n)))); return el; };
// Puts books on the phone one after another, with everything the reader needs to work without internet.
async function keep(books, say) {
  navigator.storage?.persist?.().catch(() => {});
  try { await pdfjs(); await fetch("/pdf/pdf.worker.min.mjs"); } catch {}
  let done = 0;
  for (const b of books) { say(b, 0, done); try { await bookData(b, (f) => say(b, f, done)); if (b.cover) await fetch(b.cover).catch(() => {}); } catch (e) { if (e.name === "QuotaExceededError") throw new Error("Your phone is out of space for more books."); throw new Error(`${b.title} stopped halfway. Check your internet and try again.`); } done++; }
}
async function booksView(main) {
  const books = await api("books"); let kept = await onPhone(), pick = "All";
  if (!books.length) return main.append(h("div", { class: "head" }, h("h1", {}, "Your books")), h("p", { class: "quiet" }, `${T.from} is stacking the shelf. Check back soon.`));
  const last = reading(books), shelf = h("div", { class: "shelf" }), foot = h("div", { class: "keepall" }), none = h("p", { class: "quiet" });
  const fill = () => {
    const L = books.filter((b) => pick === "All" || (pick === "Reading" ? b.page > 1 : kept.has(fileKey(b)))); shelf.replaceChildren(...L.map((b) => bookCard(b, kept)));
    none.textContent = L.length ? "" : pick === "Reading" ? "Open a book and it shows up here." : "No books on this phone yet.";
    const left = books.filter((b) => !kept.has(fileKey(b)));
    if (!left.length) return foot.replaceChildren(h("small", { style: "display:block;text-align:center" }, "All your books are on this phone."));
    const b = h("button", { class: "btn plain" }, left.length === books.length ? "Save all books to this phone" : `Save the other ${left.length} to this phone`), note = h("small", {}, `${mb(left.reduce((n, x) => n + x.size, 0))}, then no internet needed`);
    b.onclick = async () => { b.disabled = true; note.textContent = "Keep the app open while it saves."; try { await keep(left, (x, f, n) => { b.textContent = `Saving ${n + 1} of ${left.length}, ${Math.round(f * 100)}%`; }); toast("All your books are on this phone."); } catch (e) { toast(e.message); } kept = await onPhone(); if (shelf.isConnected) fill(); };
    foot.replaceChildren(b, note);
  };
  main.append(h("div", { class: "head" }, h("h1", {}, "Your books"), h("small", {}, books.length === 1 ? "1 book" : `${books.length} books`)), chips(["All", "Reading", "On phone"], pick, (n) => { pick = n; fill(); }), last ? nowCard(last) : "", shelf, none, foot); fill();
}
async function bookData(b, onp) {
  const key = fileKey(b), c = "caches" in window ? await caches.open("books").catch(() => null) : null;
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
  if (c) await c.put(key, new Response(new Blob([out]), { headers: { "content-type": "application/pdf" } }));
  return out.buffer;
}
async function read(b) {
  store.set("last", b.id);
  let doc, n = Math.max(1, b.page || 1), zoom = 1, task, closed = false, seq = 0, saveT;
  const note = h("p", { class: "note" }, "Opening your book"), pg = h("div", { class: "pg", tabIndex: 0 }, note);
  const mk = (i, l, f) => h("button", { "aria-label": l, onclick: f }, icon(i));
  const range = h("input", { type: "range", min: 1, max: b.pages || 1, value: n, "aria-label": "Page" }), out = h("output", {}, "");
  const prev = mk("back", "Previous page", () => turn(n - 1)), next = mk("next", "Next page", () => turn(n + 1));
  const night = mk("moon", "Dark pages", () => { const on = !el.classList.toggle("night") ? "" : "1"; store.set("night", on); night.setAttribute("aria-pressed", String(!!on)); }); night.setAttribute("aria-pressed", String(!!store.get("night")));
  const el = h("div", { class: "reader" + (store.get("night") ? " night" : ""), role: "dialog", "aria-label": b.title }, h("header", {}, mk("back", "Close book", () => close()), h("strong", {}, b.title), mk("zoom", "Change text size", () => { zoom = zoom >= 2 ? 1 : zoom + .5; draw(); }), night, mk("share", "Save a copy", share)), pg, h("footer", {}, prev, range, out, next));
  const close = () => { closed = true; task?.cancel(); doc?.loadingTask?.destroy(); el.remove(); go(tab); };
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
// Everything she has been given: messages, every morning so far, the ones she loved, and the books on this phone.
const firstLine2 = (p) => p.body.split("\n")[0].replace(/[,;:]$/, "");
async function savedView(main) {
  const [L, past, books, kept] = await Promise.all([api("letter").catch(() => null), api("past").catch(() => []), api("books").catch(() => []), onPhone()]);
  const loved = past.filter((p) => p.saved), mine = books.filter((b) => kept.has(fileKey(b))), many = (n, a, b) => n === 1 ? `1 ${a}` : `${n} ${b}`;
  const paper = (t, x, r) => h("span", { class: "x paper", style: `--x:${x}px;--r:${r}deg` }, t), image = (u, x, r) => h("span", { class: "x", style: `--x:${x}px;--r:${r}deg;background-image:url("${u}")` });
  const lean = [[-22, -10], [22, 9], [0, -2]], at = (i, n) => n === 1 ? [0, -4] : lean[i];
  const bag = (name, count, inside, none, open) => h("button", { class: "bag", onclick: open }, h("span", { class: "in" }, inside.length ? inside : h("span", { class: "none" }, none), h("span", { class: "front" }, pic("heart"))), h("span", { class: "name" }, name), h("small", {}, count));
  const shots = [...new Set(past.map((p) => photoOf(p.day)).filter(Boolean))].slice(0, 2).map((u, i) => image(u, ...lean[i]));
  main.append(h("div", { class: "head" }, h("h1", {}, "Saved")), h("div", { class: "bags" },
    bag("Messages", many(L ? 1 : 0, "message", "messages"), L ? [paper("", 20, 8), paper(L.text, -6, -5)] : [], "Nothing yet", () => messages(L)),
    bag("Mornings", many(past.length, "poem", "poems"), [...shots, ...(past[0] ? [paper(past[0].body, 0, -3)] : [])], "Nothing yet", () => poems("Mornings", past, "")),
    T.me === "him" ? "" : bag("Loved", many(loved.length, "poem", "poems"), loved.slice(0, 3).map((p, i, A) => paper(p.body, ...at(i, A.length))), "Tap the heart on a poem", () => poems("Loved", loved, "Tap the heart on a poem and it stays here.")),
    bag("Books", `${mine.length} of ${books.length} on phone`, (mine.length ? mine : books).filter((b) => b.cover).slice(0, 3).reverse().map((b, i, A) => image(b.cover, ...at(i, A.length))), "Nothing yet", () => offline(books))));
}
function list(title, ...kids) {
  box?.destroy(); box = null; const m = h("main", {}, h("div", { class: "headback" }, h("button", { "aria-label": "Back to Saved", onclick: () => go("saved") }, icon("back")), h("h1", {}, title)), ...kids);
  $("main,.home").replaceWith(m); scrollTo(0, 0); return m;
}
const thumb = (u) => h("span", { class: "th", style: u ? `background-image:url("${u}")` : null }, u ? "" : pic("heart"));
function messages(L) { list("Messages", L ? h("button", { class: "row", onclick: letter }, thumb(""), h("span", {}, h("b", {}, L.text.length > 70 ? L.text.slice(0, 66).replace(/[\s,]+\S*$/, "") + "..." : L.text), h("small", {}, `${T.from}, 28 December 2026`))) : h("p", { class: "quiet" }, "Nothing yet.")); }
function poems(title, P, none) { list(title, ...(P.length ? P.map((p) => h("button", { class: "row", onclick: () => onePoem(p, () => poems(title, P, none)) }, thumb(photoOf(p.day)), h("span", {}, h("b", {}, firstLine2(p)), h("small", {}, p.author, h("br"), niceDay(p.day))))) : [h("p", { class: "quiet" }, none)])); }
async function offline(books) {
  let kept = await onPhone(); const rows = h("div"), foot = h("div", { class: "keepall" });
  const fill = () => {
    rows.replaceChildren(...books.map((b) => {
      const have = kept.has(fileKey(b)), bar = h("div", { class: "bar", hidden: true }, h("i", { style: "width:0" })), note = h("small", {}, have ? "On this phone" : mb(b.size)), act = h("button", { class: "do", "aria-label": `${have ? "Remove" : "Save"} ${b.title}${have ? " from this phone" : " to this phone"}` }, have ? "Remove" : "Save");
      act.onclick = async () => {
        act.disabled = true;
        if (have) { await (await caches.open("books")).delete(fileKey(b)); } else { bar.hidden = false; act.textContent = "Saving"; try { await keep([b], (_, f) => { bar.firstChild.style.width = f * 100 + "%"; }); } catch (e) { toast(e.message); } }
        kept = await onPhone(); if (rows.isConnected) fill();
      };
      return h("div", { class: "row act" }, h("button", { class: "th", "aria-label": `Read ${b.title}`, style: b.cover ? `background-image:url("${b.cover}")` : null, onclick: () => read(b) }), h("button", { onclick: () => read(b) }, h("b", {}, b.title), note, bar), act);
    }));
    const left = books.filter((b) => !kept.has(fileKey(b))); if (!left.length) return foot.replaceChildren();
    const go2 = h("button", { class: "btn" }, `Save ${left.length === 1 ? "the last one" : "all " + left.length}, ${mb(left.reduce((n, x) => n + x.size, 0))}`);
    go2.onclick = async () => { go2.disabled = true; try { await keep(left, (x, f, n) => { go2.textContent = `Saving ${n + 1} of ${left.length}, ${Math.round(f * 100)}%`; }); toast("All your books are on this phone."); } catch (e) { toast(e.message); } kept = await onPhone(); if (rows.isConnected) fill(); };
    foot.replaceChildren(go2, h("small", {}, "Keep the app open while it saves."));
  };
  list("Books on this phone", foot, rows); foot.style.margin = "0 0 28px"; fill();
}

// ---------- frame
const views = { today: todayView, books: booksView, saved: savedView, us: (main) => usView(main, { T, store, ask, ios, here: () => tab === "us" }) };
async function go(t) {
  tab = t; box?.destroy(); box = null; 
  const main = h("main");
  const item = (k, i, l) => h("button", { onclick: () => go(k), "aria-current": t === k ? "page" : null }, icon(i), l);
  app.replaceChildren(main, h("nav", { class: "tabs" }, h("div", {}, item("today", "today", "Today"), item("books", "shelf", "Books"), item("saved", "saved", "Saved"), item("us", "us", "Us"))));
  scrollTo(0, 0);
  try { if (!T) T = await api("today"); await views[t](main); }
  catch (e) { if (e.status === 401) return gate(); (main.isConnected ? main : $(".home")).replaceChildren(h("h1", { class: "title" }, "Not loading"), h("p", {}, e.message), h("button", { class: "btn", style: "margin-top:20px", onclick: () => go(t) }, "Try again")); }
}
function gate() { app.replaceChildren(h("div", { class: "gate" }, h("h1", {}, "This one is private"), h("p", {}, "Open the link you were sent, and it will let you in."))); }
let lastDay = new Date().toDateString();
document.addEventListener("visibilitychange", () => { if (!document.hidden && new Date().toDateString() !== lastDay) { lastDay = new Date().toDateString(); if (!$(".reader") && T) go("today"); } });
// Each time the app is opened, the spot is refreshed if sharing is on.
document.addEventListener("visibilitychange", () => { if (!document.hidden) beam(store).then((d) => { if (d && tab === "us" && !$(".reader")) go("us"); }); });
beam(store).then((d) => { if (d && tab === "us") go("us"); });
const first = new URLSearchParams(location.search).get("go") === "us" ? "us" : "today";
if (first === "us") { greeted = true; history.replaceState(null, "", "/"); }
go(first);
