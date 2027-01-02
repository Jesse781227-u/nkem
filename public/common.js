export const $ = (s, el = document) => el.querySelector(s);
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k in el && k !== "list" && k !== "style") el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat().filter((k) => k != null && k !== false));
  return el;
}
export async function api(path, opt = {}) {
  const o = { ...opt };
  if (o.json) { o.method ||= "POST"; o.body = JSON.stringify(o.json); o.headers = { "content-type": "application/json" }; }
  let r;
  try { r = await fetch("/api/" + path, o); } catch { throw new Error("No connection. Check your internet and try again."); }
  if (o.raw && r.ok) return r;
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || "Something went wrong. Try again."), { status: r.status });
  return d;
}
let timer;
export function toast(msg) {
  let t = $("#toast"); if (!t) document.body.append(t = h("div", { id: "toast", role: "status" }));
  t.textContent = msg; t.classList.add("on"); clearTimeout(timer); timer = setTimeout(() => t.classList.remove("on"), 4200);
}
const P = {
  today: '<path d="M4 5h7v14H4zM13 5h7v14h-7z" fill="currentColor" stroke="none"/>', shelf: '<path d="M3.500 4.500h4v15h-4zM9 4.500h4v15H9zM14.300 5.600l3.900-1 3.800 14.300-3.900 1z" fill="currentColor" stroke="none"/>', saved: '<path d="M6 3.500h12v17l-6-4.300-6 4.300z" fill="currentColor" stroke="none"/>',
  us: '<path d="M12 2.500a7 7 0 0 0-7 7c0 5 7 12 7 12s7-7 7-12a7 7 0 0 0-7-7zm0 4.400a2.600 2.600 0 1 1 0 5.200 2.600 2.600 0 0 1 0-5.200z" fill="currentColor" stroke="none" fill-rule="evenodd"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', down: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/>', moon: '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>', love: '<path d="M12 20.500S3.500 15.300 3.500 9.200A4.700 4.700 0 0 1 12 6.400a4.700 4.700 0 0 1 8.500 2.800c0 6.100-8.500 11.300-8.500 11.300z"/>',
  more: '<g fill="currentColor" stroke="none"><circle cx="5.500" cy="12" r="1.900"/><circle cx="12" cy="12" r="1.900"/><circle cx="18.500" cy="12" r="1.900"/></g>', copy: '<rect x="8" y="8" width="11" height="11" rx="2.500"/><path d="M5 15V7.500A2.500 2.500 0 0 1 7.500 5H15"/>',
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>', pause: '<path d="M8 5.5v13M16 5.5v13" stroke-width="3"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.6C19.500 15.400 12 20 12 20z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600l1.400 1.400M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400"/>',
  books: '<path d="M5 4h4v16H5zM9 6h4v14H9zM13.800 6.800l3.700-1 3.600 13.400-3.700 1z"/>', back: '<path d="M14.500 5.500L8 12l6.500 6.500"/>', next: '<path d="M9.500 5.500L16 12l-6.500 6.500"/>', zoom: '<circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l5 5M10.500 8v5M8 10.500h5"/>', share: '<path d="M12 15V4M8 7.500L12 4l4 3.500M6 11v8.500h12V11"/>',
};
export function icon(n) { const s = document.createElement("span"); s.className = "i"; s.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`; return s; }
export async function pdfjs() {
  const lib = await import("/pdf/pdf.min.mjs");
  lib.GlobalWorkerOptions.workerSrc = "/pdf/pdf.worker.min.mjs";
  return { lib, open: (data) => lib.getDocument({ data, cMapUrl: "/pdf/cmaps/", standardFontDataUrl: "/pdf/standard_fonts/", wasmUrl: "/pdf/wasm/", iccUrl: "/pdf/iccs/", isEvalSupported: false }).promise };
}
