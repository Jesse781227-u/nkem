import { $, h, toast, pdfjs } from "./common.js";
const jobs = [], root = $("#add"), size = (n) => n > 1e6 ? (n / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1e3)) + " KB";
const input = h("input", { type: "file", accept: "application/pdf,.pdf", multiple: true, "aria-label": "Choose PDFs" });
const pics = h("input", { type: "file", accept: "image/*", multiple: true, "aria-label": "Choose pictures" }), picMsg = h("p", { class: "msg", role: "status" }), wall = h("div", { class: "wall" });
const list = h("div"), shelf = h("div"), go = h("button", { class: "btn go", hidden: true, onclick: send });
root.append(h("h1", {}, "Books and pictures"), h("p", { class: "quiet" }, "Books go straight to her shelf. Only add books you have the right to share."), h("div", { class: "pick" }, h("div", { class: "btn plain" }, "Choose PDFs"), input), list, go, h("h2", {}, "On her shelf"), shelf, h("h2", {}, "Pictures"), h("p", { class: "quiet" }, "One goes behind her morning lines each day, slightly blurred."), h("div", { class: "pick" }, h("div", { class: "btn plain" }, "Choose pictures"), pics), picMsg, wall);

async function call(path, opt) {
  let r; try { r = await fetch("/add/" + path, opt); } catch { throw new Error("No connection. Try again."); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "This page needs your private link again."); return d;
}
// "Title - Author.pdf" and "Title by Author.pdf" are both understood. You can correct either box.
function guess(name) {
  const s = name.replace(/\.pdf$/i, "").replace(/_/g, " ").replace(/\s+/g, " ").trim(), i = s.lastIndexOf(" - ");
  if (i > 0) return [s.slice(0, i).trim(), s.slice(i + 3).trim()];
  const m = /^(.+) by (.+)$/i.exec(s); return m ? [m[1], m[2]] : [s, ""];
}
async function look(j) {
  let doc;
  try {
    doc = await (await pdfjs()).open(new Uint8Array(await j.file.arrayBuffer()));
    if (!j.author.value) { const a = (await doc.getMetadata().catch(() => null))?.info?.Author; if (a && !j.author.value) j.author.value = a.trim(); }
    const page = await doc.getPage(1), v = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: 480 / v.width });
    const c = h("canvas", { width: 480, height: Math.min(900, Math.round(vp.height)) }); await page.render({ canvas: c, viewport: vp }).promise;
    j.cover = await new Promise((r) => c.toBlob(r, "image/jpeg", .82)); j.thumb.style.backgroundImage = `url(${c.toDataURL("image/jpeg", .6)})`;
  } catch (e) { if (e?.name === "PasswordException") { j.locked = true; j.say("This PDF is locked with a password, so she couldn't open it.", 1); } else if (e?.name === "InvalidPDFException") { j.locked = true; j.say("This file isn't a working PDF.", 1); } }
  finally { doc?.loadingTask?.destroy(); }
}
function add(file) {
  const [t, a] = guess(file.name), j = { file, thumb: h("div", { class: "thumb" }), title: h("input", { value: t, maxLength: 120, autocomplete: "off" }), author: h("input", { value: a, maxLength: 120, autocomplete: "off" }) };
  const msg = h("p", { class: "msg", role: "status" }), fill = h("i", { style: "width:0" }), bar = h("div", { class: "bar", hidden: true }, fill);
  j.say = (m, bad) => { msg.textContent = m; msg.classList.toggle("bad", !!bad); }; j.bar = (f) => { bar.hidden = f == null; fill.style.width = (f || 0) * 100 + "%"; };
  j.links = h("div", { class: "links" }, h("button", { onclick: () => { [j.title.value, j.author.value] = [j.author.value, j.title.value]; } }, "Swap"), h("button", { onclick: () => { jobs.splice(jobs.indexOf(j), 1); j.el.remove(); count(); } }, "Leave out"));
  j.el = h("div", { class: "job" }, j.thumb, h("div", {}, h("label", {}, "Title", j.title), h("label", {}, "Author", j.author), msg, bar, j.links));
  jobs.push(j); list.append(j.el);
  if (file.size > 95e6) { j.locked = true; j.say(`This is ${size(file.size)}. The limit is 95 MB.`, 1); }
  j.ready = j.locked ? Promise.resolve() : look(j);
}
function count() { const n = jobs.length; go.hidden = !n; go.textContent = n === 1 ? "Add 1 book" : `Add ${n} books`; }
input.onchange = async () => { const f = [...input.files]; input.value = ""; f.forEach(add); count(); };
// XHR, because it can show how much has gone up.
const put = (path, body, type, on) => new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open("PUT", "/add/" + path); x.setRequestHeader("content-type", type); x.upload.onprogress = (e) => on?.(e.loaded / e.total); x.onerror = () => no(new Error("The connection dropped. Tap the button to try again.")); x.onload = () => { if (x.status < 300) return ok(); let m; try { m = JSON.parse(x.responseText).error; } catch {} no(new Error(m || "That did not go through. Try again.")); }; x.send(body); });
async function send() {
  go.disabled = input.disabled = true; let done = 0;
  for (const j of [...jobs]) {
    if (j.locked) continue;
    const t = j.title.value.trim(), a = j.author.value.trim(), q = new URLSearchParams({ title: t, author: a });
    if (!t || !a) { j.say("Add a title and an author.", 1); (t ? j.author : j.title).focus(); continue; }
    j.links.hidden = true; j.title.disabled = j.author.disabled = true; j.say("Uploading"); j.bar(0); await j.ready;
    if (!j.locked) try {
      await put("book?" + q, j.file, "application/pdf", j.bar); if (j.cover) await put("cover?" + q, j.cover, "image/jpeg").catch(() => {});
      jobs.splice(jobs.indexOf(j), 1); j.el.remove(); done++; await show(); continue;
    } catch (e) { j.say(e.message, 1); }
    j.bar(null); j.links.hidden = false; j.title.disabled = j.author.disabled = false;
  }
  go.disabled = input.disabled = false; count(); if (done) toast(done === 1 ? "Added. It's on her shelf." : `${done} books added.`);
}
// Shrinks a picture on the phone first. That keeps it quick and removes where and when it was taken.
async function shrink(file) {
  const url = URL.createObjectURL(file), im = new Image(); im.src = url;
  try { await im.decode(); } catch { throw new Error(`${file.name} would not open as a picture.`); } finally { URL.revokeObjectURL(url); }
  const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = h("canvas", { width: Math.round(im.naturalWidth * k), height: Math.round(im.naturalHeight * k) });
  c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); return new Promise((r) => c.toBlob(r, "image/jpeg", .86));
}
pics.onchange = async () => {
  const F = [...pics.files]; pics.value = ""; pics.disabled = true; let n = 0; const bad = [];
  for (const [i, f] of F.entries()) { picMsg.classList.remove("bad"); picMsg.textContent = F.length > 1 ? `Uploading ${i + 1} of ${F.length}` : "Uploading"; try { await put("photo", await shrink(f), "image/jpeg"); n++; } catch (e) { bad.push(e.message); } }
  picMsg.textContent = bad.join(" "); picMsg.classList.toggle("bad", !!bad.length); pics.disabled = false; await show(); if (n) toast(n === 1 ? "Picture added." : `${n} pictures added.`);
};
function sureButton(label, act) {
  let sure = 0; const x = h("button", { "aria-label": label, onclick: async () => {
    if (!sure) { sure = 1; x.textContent = "Sure?"; x.classList.add("bad"); setTimeout(() => { sure = 0; x.textContent = "Remove"; x.classList.remove("bad"); }, 4000); return; }
    x.disabled = true; try { await act(); await show(); toast("Removed."); } catch (e) { toast(e.message); x.disabled = false; }
  } }, "Remove"); return x;
}
const showPics = (P) => wall.replaceChildren(...P.map((n, i) => h("div", {}, h("img", { src: "/add/photo?name=" + encodeURIComponent(n), alt: `Picture ${i + 1}`, loading: "lazy" }), sureButton(`Remove picture ${i + 1}`, () => call("photo?name=" + encodeURIComponent(n), { method: "DELETE" })))));
async function show() {
  try {
    const { books: B, photos } = await call("list"); showPics(photos);
    shelf.replaceChildren(...(B.length ? B.map((b) => { const x = sureButton(`Remove ${b.title}`, () => call("book?id=" + b.id, { method: "DELETE" })); return h("div", { class: "has" }, h("div", { class: "thumb", style: b.cover ? `background-image:url(${b.cover})` : null }), h("div", {}, h("strong", {}, b.title), h("small", {}, `${b.author || "No author"}, ${size(b.size)}`)), x); }) : [h("p", { class: "quiet" }, "Nothing yet.")]));
  } catch (e) { shelf.replaceChildren(h("p", {}, e.message)); }
}
show();
