// Change C with every release: the new version installs beside the old one and replaces it.
const C = "shell-26", SHELL = ["/style.css", "/guide.css", "/app.js", "/common.js", "/guide.js", "/toys.js", "/icon-192.png", "/fonts/jost-latin-wght-normal.woff2", ...["perfume", "book", "heart", "handbag", "heel", "pile"].map((n) => `/icons/${n}.webp`)];
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(C).then(async (c) => { await c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))); await c.add("/").catch(() => {}); })); });
self.addEventListener("activate", (e) => e.waitUntil(Promise.all([self.clients.claim(), caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith("shell-") && n !== C).map((n) => caches.delete(n))))])));
const LIVE = ["/api/today", "/api/books", "/api/me", "/api/saved", "/api/past", "/api/letter"];
self.addEventListener("fetch", (e) => {
  const q = e.request, u = new URL(q.url), p = u.pathname;
  if (q.method !== "GET" || u.origin !== location.origin || p.endsWith(".pdf") || p.startsWith("/m/") || p === "/add" || p.startsWith("/add/")) return;
  const keep = async (r) => { if (r.status === 200 && !r.redirected) { const k = r.clone(), c = await caches.open(C); await c.put(p === "/" ? "/" : q, k).catch(() => {}); } return r; };
  const old = () => caches.match(p === "/" ? "/" : q);
  // Fresh when the internet is quick, the saved copy after four seconds or with no signal.
  if (q.mode === "navigate" || LIVE.includes(p)) {
    const net = fetch(q).then((r) => { e.waitUntil(keep(r.clone()).catch(() => {})); return r; }); net.catch(() => {});
    return e.respondWith(Promise.race([net, new Promise((_, no) => setTimeout(no, 4000))]).catch(async () => (await old()) || net));
  }
  if (p.startsWith("/api/") && !p.startsWith("/api/audio/")) return;
  e.respondWith(old().then((hit) => hit || fetch(q).then(keep)));
});
self.addEventListener("push", (e) => {
  let n = { title: "Good morning", body: "Your poem is ready." };
  try { n = { ...n, ...e.data.json().notification }; } catch {}
  e.waitUntil(self.registration.showNotification(n.title, { body: n.body, icon: "/icon-192.png", tag: "morning" }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((w) => w[0] ? w[0].focus().then((c) => c.navigate("/")) : self.clients.openWindow("/")));
});
