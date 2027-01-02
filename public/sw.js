// V matches src/config.js. A new version installs beside the old one and replaces it whole.
const V = "33", C = "shell-" + V, AT = `/v/${V}/`;
const SHELL = ["style.css", "guide.css", "app.js", "common.js", "guide.js", "us.js", "toys.js"].map((f) => AT + f);
const KEEP = ["/icon-192.png", "/fonts/newsreader-latin-opsz-normal.woff2", "/fonts/hanken-grotesk-latin-wght-normal.woff2", "/fonts/geist-mono-latin-wght-normal.woff2", "/icons/heart.webp"];
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(Promise.all([caches.open(C).then(async (c) => { await c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))); await Promise.all(["/", "/api/today", "/api/books", "/api/past", "/api/letter"].map((u) => c.add(u).catch(() => {}))); }), caches.open("keep").then((c) => c.addAll(KEEP))])); });
self.addEventListener("activate", (e) => e.waitUntil(Promise.all([self.clients.claim(), caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith("shell-") && n !== C).map((n) => caches.delete(n))))])));
const LIVE = ["/api/today", "/api/books", "/api/me", "/api/saved", "/api/past", "/api/letter"];
self.addEventListener("fetch", (e) => {
  const q = e.request, u = new URL(q.url), p = u.pathname;
  if (q.method !== "GET" || u.origin !== location.origin || p.endsWith(".pdf") || p.startsWith("/m/") || p === "/add" || p.startsWith("/add/")) return;
  const put = async (box, r) => { if (r.status === 200 && !r.redirected) { const k = r.clone(); await caches.open(box).then((c) => c.put(p === "/" ? "/" : q, k)).catch(() => {}); } return r; };
  const old = () => caches.match(p === "/" ? "/" : q);
  // Fresh when the internet is quick, the saved copy after four seconds or with no signal.
  if (q.mode === "navigate" || LIVE.includes(p)) {
    const net = fetch(q).then((r) => { e.waitUntil(put(C, r.clone())); return r; }); net.catch(() => {});
    return e.respondWith(Promise.race([net, new Promise((_, no) => setTimeout(no, 4000))]).catch(async () => (await old()) || net));
  }
  if (p.startsWith("/api/")) return;
  // Covers, photos, fonts and the book reader are kept across versions.
  e.respondWith(old().then((hit) => hit || fetch(q).then((r) => put(p.startsWith("/v/") ? C : "keep", r))));
});
self.addEventListener("push", (e) => {
  let n = { title: "Good morning", body: "Your poem is ready." };
  try { n = { ...n, ...e.data.json().notification }; } catch {}
  e.waitUntil(self.registration.showNotification(n.title, { body: n.body, icon: "/icon-192.png", tag: /go=us/.test(n.navigate) ? "us" : "morning", data: n.navigate || "/" }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close(); const to = e.notification.data || "/";
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((w) => w[0] ? w[0].focus().then((c) => c.navigate(to)) : self.clients.openWindow(to)));
});
