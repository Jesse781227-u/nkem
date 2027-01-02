// Us: where they both are. Each shares by choice, sees the other only while sharing, and can stop here at any time.
// A web app can only read the phone's location while it is open, so it is live then, and the last place with its time otherwise.
import { $, h, api, toast } from "./common.js";
const LAND = "M132.7 271.1L130.1 271.9L128.3 271.8L130.7 268.0L131.9 268.8L133.5 269.2L132.7 271.1ZM307.1 11.1L311.5 17.1L316.2 23.6L319.8 28.6L322.5 41.6L322.8 44.1L323.0 45.2L323.2 46.3L323.5 48.1L325.6 48.8L329.5 49.2L332.4 50.4L334.1 52.6L334.2 52.9L335.1 54.6L335.4 55.7L335.1 59.2L334.5 63.6L333.5 66.4L334.1 70.2L333.9 71.9L333.5 73.0L331.7 74.3L329.4 75.6L323.7 79.3L322.0 79.9L319.6 79.9L317.5 80.9L315.0 82.9L309.7 90.3L305.2 97.8L303.6 104.1L301.9 110.0L297.9 113.8L297.3 115.9L297.1 117.1L297.0 120.0L296.5 124.7L295.9 127.0L295.2 127.7L290.9 129.1L288.4 130.8L286.9 134.3L286.4 138.0L285.5 142.3L285.0 146.0L284.3 147.9L283.0 149.9L280.8 152.1L278.9 153.3L273.9 154.1L271.3 159.0L269.2 162.9L269.1 164.4L267.0 172.4L263.4 178.4L263.1 180.6L263.1 182.3L258.7 187.6L257.5 189.1L256.3 191.2L257.5 193.2L258.7 195.0L258.9 195.5L256.9 197.2L253.3 200.2L251.1 201.9L250.6 202.9L250.3 207.3L249.7 208.5L248.3 210.1L246.2 211.9L244.0 213.2L241.6 214.2L239.3 214.5L238.1 214.0L237.3 212.6L236.0 207.3L235.3 206.1L233.8 205.1L230.8 202.1L227.8 199.1L224.2 197.0L223.4 197.2L222.8 197.8L221.7 200.7L220.7 201.9L218.8 202.2L215.6 202.2L213.1 201.9L212.6 201.2L212.1 200.0L211.4 198.9L208.5 201.0L203.9 204.3L202.4 204.9L201.3 205.5L199.8 208.6L198.0 211.9L195.6 213.6L193.4 215.1L192.0 216.3L190.1 217.8L186.4 221.6L181.4 226.5L179.7 229.1L177.9 232.9L176.9 237.1L175.8 241.8L174.2 249.2L171.8 253.5L169.9 256.8L168.3 259.5L167.5 261.6L167.2 261.6L166.4 262.5L164.1 261.9L163.0 260.0L161.6 259.7L159.1 256.9L158.6 257.4L161.2 264.4L160.2 267.2L152.9 267.2L146.6 268.2L142.3 268.1L140.1 267.1L139.1 264.5L138.8 264.7L138.5 266.2L137.2 267.2L132.3 267.5L130.1 265.7L128.4 263.6L126.5 262.8L126.8 263.6L129.0 265.6L128.7 268.4L124.9 271.7L122.4 271.9L120.8 270.4L120.0 268.2L119.6 264.8L118.6 262.5L118.0 262.5L118.5 264.6L118.7 266.2L118.7 269.7L120.6 272.3L117.7 273.2L116.6 273.2L114.3 273.3L113.9 272.3L113.4 270.1L112.8 269.5L112.1 273.3L110.6 273.5L109.6 273.5L105.0 274.3L104.0 274.1L103.8 273.5L104.4 272.4L104.2 270.7L102.8 272.0L102.5 274.6L101.6 275.0L98.9 274.7L96.0 273.3L94.2 271.9L91.2 270.1L85.4 264.7L84.4 262.3L82.7 259.3L81.5 256.3L79.8 251.2L80.3 250.8L81.6 251.2L82.3 250.5L79.9 249.9L79.4 249.3L79.3 247.5L79.4 245.4L81.2 244.6L83.0 244.2L83.8 242.9L84.3 241.5L79.9 243.6L75.6 241.3L74.7 239.9L75.1 238.8L77.2 238.7L80.1 238.7L81.7 237.7L80.7 237.3L78.9 237.3L78.2 236.7L78.2 235.0L77.6 235.3L76.8 236.9L73.9 237.9L72.3 236.9L72.1 234.4L71.7 233.3L70.3 232.5L65.3 226.1L59.0 220.7L53.4 217.0L45.0 215.3L27.3 215.4L26.3 214.8L27.4 214.0L29.0 213.4L34.7 210.5L33.7 210.1L27.8 211.9L25.7 212.1L23.1 215.7L7.6 216.3L5.7 216.4L5.8 214.8L6.5 210.1L7.0 208.3L7.6 206.9L7.0 205.2L6.4 202.9L6.1 199.3L6.9 198.3L7.1 196.9L7.0 194.8L7.0 187.8L7.4 187.0L7.9 186.4L7.9 185.4L7.0 183.6L6.1 181.5L6.1 178.6L5.8 175.7L5.2 174.3L5.6 169.4L5.9 163.2L5.6 160.4L6.2 158.4L6.5 153.6L6.5 148.9L7.6 141.4L11.1 141.1L15.0 140.5L16.9 137.5L17.9 133.8L17.6 130.2L18.4 128.9L20.0 127.0L22.9 124.1L22.8 121.0L23.6 120.0L25.0 119.3L27.0 118.9L29.3 117.4L30.5 114.7L31.7 110.3L29.8 107.3L29.8 106.6L30.6 105.0L31.7 103.3L32.7 102.8L34.9 103.2L35.2 103.1L35.5 102.6L36.9 97.8L36.7 96.5L34.8 93.3L34.5 91.0L34.2 87.6L33.7 84.6L33.1 83.4L32.0 82.5L31.5 81.8L27.3 75.7L27.4 72.8L29.2 69.1L30.3 67.3L31.9 66.3L32.2 65.5L31.8 64.4L31.0 63.6L30.8 62.0L31.0 60.8L31.6 59.6L31.4 57.1L31.4 53.2L31.7 47.4L31.7 44.0L35.2 41.4L40.0 37.1L42.5 32.7L43.9 29.2L45.6 18.0L46.8 17.3L48.2 16.8L53.2 12.7L57.0 11.2L59.8 10.3L64.2 9.5L67.0 9.8L71.9 10.0L75.9 9.6L79.2 7.4L80.6 6.7L82.7 6.4L92.3 9.4L101.9 12.2L103.6 11.9L105.0 12.3L107.4 13.9L111.0 17.2L113.1 19.3L114.1 20.6L119.1 27.8L120.9 29.6L122.7 30.6L124.6 30.9L126.0 30.8L127.3 30.0L129.2 28.4L132.0 27.6L134.3 27.8L146.3 21.3L147.5 21.3L150.8 21.8L154.7 22.6L164.7 29.2L172.8 33.4L178.6 34.8L185.3 35.8L196.8 36.1L205.5 27.0L208.7 25.0L212.6 23.2L213.8 22.9L220.5 21.6L234.0 20.4L246.4 20.9L248.9 21.3L254.3 22.4L262.4 25.4L266.0 28.3L271.5 28.7L275.5 28.2L276.9 25.4L280.9 21.7L283.8 20.2L286.8 18.2L291.7 15.8L295.7 14.8L299.4 12.0L302.2 11.2L307.1 11.1Z";
const X = (lon) => (lon - 2.5) * 27.65527352, Y = (lat) => (14.1 - lat) * 28;
const BLOCKED = "Location is blocked. Allow it in your phone's Settings, under Location, then try again.";
const shape = ({ coords: c }) => ({ lat: c.latitude, lon: c.longitude, acc: c.accuracy });
const spot = () => new Promise((ok, no) => {
  if (!navigator.geolocation) return no(new Error("This phone can't share its location here."));
  navigator.geolocation.getCurrentPosition((p) => ok(shape(p)), (e) => no(new Error(e.code === 1 ? BLOCKED : "Your phone couldn't find where you are. Step outside or try again.")), { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
});
// While the app is open and sharing is on, the phone follows itself and sends each move. It stops when the app is put away.
let S, watch = null, exact = false, pos = null, sent = null, sentAt = 0, sending = false, trouble = "";
const metres = (a, b) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180)) * 111320;
async function beat() {
  if (watch == null || !pos || sending) return;
  const since = Date.now() - sentAt; if (since < 4000 || (since < 20000 && sent && metres(pos, sent) < 12)) return;
  sending = true; const p = pos;
  try { await api("where", { json: p }); sent = p; sentAt = Date.now(); } catch (e) { if (e.status === 409) { S.set("share", ""); live(S); } else sentAt = Date.now() - 10000; }
  sending = false;
}
// Precise only on the Us page, to spare the battery.
export function live(store, fine = exact) {
  S = store; const want = !!store.get("share") && !document.hidden && !!navigator.geolocation;
  if (watch != null && (!want || fine !== exact)) { navigator.geolocation.clearWatch(watch); watch = null; if (!want) pos = null; }
  exact = fine;
  if (want && watch == null) watch = navigator.geolocation.watchPosition((p) => { trouble = ""; pos = shape(p); beat(); }, (e) => { pos = null; trouble = e.code === 1 ? "Location is off for this app" : ""; }, { enableHighAccuracy: fine, maximumAge: 5000, timeout: 30000 });
}
setInterval(beat, 5000); document.addEventListener("visibilitychange", () => { if (S) live(S); });
async function start(store) { const p = await spot(); const d = await api("where", { json: { ...p, start: true } }); store.set("share", "1"); sent = p; sentAt = Date.now(); live(store); return d; }
const she = (T) => T.me === "him" ? ["she", "her"] : ["he", "him"];
const terms = (T) => `${T.partner} sees your last spot and you see ${she(T)[1] === "her" ? "hers" : "his"}. It moves live while this app is open, and stays at the last place when it's closed. You can stop any time under Us.`;
// The one-time question, before the phone asks its own.
export function shareSheet(T, store, after) {
  if (store.get("share") || store.get("noshare") || !navigator.geolocation) return;
  const yes = h("button", { class: "btn" }, "Share my location"), close = () => { store.set("noshare", "1"); el.remove(); };
  const el = h("div", { class: "gate", role: "dialog", "aria-label": "Share your location", style: "position:fixed;inset:0;z-index:30" }, h("h1", {}, `Let ${T.partner} see where you are?`), h("p", { class: "quiet" }, terms(T)), h("div", { class: "stack", style: "margin-top:14px" }, yes, h("button", { class: "stop", onclick: close }, "Not now")));
  yes.onclick = async () => { yes.disabled = true; try { await start(store); close(); after(); } catch (e) { toast(e.message); yes.disabled = false; } };
  document.body.append(el);
}
const ago = (ms) => { const m = Math.round(ms / 6e4), n = (v, w) => `${v} ${w}${v === 1 ? "" : "s"} ago`; return ms < 45e3 ? "live now" : m < 2 ? "a minute ago" : m < 60 ? `${m} min ago` : m < 1440 ? n(Math.round(m / 60), "hour") : n(Math.round(m / 1440), "day"); };
const far = (k) => k < .2 ? "Together" : k < 1 ? "Under 1 km" : k < 10 ? `${k.toFixed(1)} km` : `${Math.round(k).toLocaleString("en-GB")} km`;
function map(her, him, T) {
  const NS = "http://www.w3.org/2000/svg", s = (t, a, x) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (x) e.textContent = x; return e; };
  const at = (p) => p && { x: X(p.lon), y: Y(p.lat) }, ok = (p) => !p || (p.x > -12 && p.x < 355 && p.y > -12 && p.y < 292), A = at(her), B = at(him);
  if (!ok(A) || !ok(B)) return ""; // someone is outside Nigeria
  const svg = s("svg", { viewBox: "0 -6 346 292", class: "map", role: "img", "aria-label": "Map of Nigeria with your spots" }); svg.append(s("path", { d: LAND, class: "land" }));
  const heart = (p) => s("path", { class: "her", transform: `translate(${p.x - 12} ${p.y - 12.5})`, d: "M12 20.500S3.500 15.300 3.500 9.200A4.700 4.700 0 0 1 12 6.400a4.700 4.700 0 0 1 8.500 2.800c0 6.100-8.500 11.300-8.500 11.300z" });
  const name = (p, t, up) => s("text", { x: Math.min(346 - t.length * 3.7, Math.max(t.length * 3.7, p.x)), y: p.y + (up ? -13 : 22), "text-anchor": "middle" }, t);
  const names = T.me === "him" ? [T.partner, T.name] : [T.name, T.partner];
  if (A && B && Math.hypot(A.x - B.x, A.y - B.y) < 16) svg.append(heart(A), name(A, `${names[0]} and ${names[1]}`, true));
  else { if (A && B) svg.append(s("line", { class: "way", x1: A.x, y1: A.y, x2: B.x, y2: B.y })); if (B) svg.append(s("circle", { class: "him", cx: B.x, cy: B.y, r: 5.5 }), name(B, names[1], !A || B.y < A.y)); if (A) svg.append(heart(A), name(A, names[0], !B || A.y <= B.y)); }
  return svg;
}
export async function usView(main, { T, store, ask, ios, here }) {
  let was = "";
  const top = h("div"), notes = h("div"), poke = h("button", { class: "btn" }, `Ask where ${she(T)[0]} is now`), stop = h("button", { class: "stop" }, "Stop sharing"), share = h("button", { class: "btn" }, "Share my location");
  poke.onclick = async () => { poke.disabled = true; try { await api("nudge", { json: {} }); toast(`Asked. The map moves when ${T.partner} opens it.`); } catch (e) { toast(e.message); } poke.disabled = false; };
  stop.onclick = async () => { stop.disabled = true; store.set("share", ""); store.set("noshare", "1"); live(store); try { draw(await api("where", { method: "DELETE" })); toast("Stopped. Your spot is deleted."); } catch (e) { store.set("share", "1"); live(store); toast("Not stopped yet. " + e.message); } stop.disabled = false; };
  share.onclick = async () => { share.disabled = true; share.textContent = "Finding you"; try { draw(await start(store)); } catch (e) { toast(e.message); } share.disabled = false; share.textContent = "Share my location"; };
  const link = (p, n) => h("a", { href: ios ? `https://maps.apple.com/?ll=${p.lat},${p.lon}&q=${encodeURIComponent(n)}` : `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`, target: "_blank", rel: "noopener noreferrer" }, "Open map");
  const who = (n, p, when, l) => h("div", { class: "who" }, h("h2", {}, p.place ? `${n}, near ${p.place.split(", ")[0]}` : n), h("small", {}, [p.place.split(", ")[1], when, p.acc > 1000 ? `within ${Math.round(p.acc / 1000)} km` : ""].filter(Boolean).join(", ")), l);
  function draw(d) {
    if (!main.isConnected || !here()) return;
    const mine = d.me, them = d.them, t1 = mine && (trouble || ago(d.now - mine.at)), t2 = them && ago(d.now - them.at);
    // Only redraw when something she or he would notice has changed.
    const sig = JSON.stringify([d.sharing, t1, t2, mine && [mine.lat, mine.lon], them && [them.lat, them.lon]]); if (sig === was) return; was = sig;
    // This phone may have been set up again, so follow what the server says.
    if (!!store.get("share") !== !!mine) store.set("share", mine ? "1" : ""); live(store, true);
    poke.hidden = !them || t2 === "live now"; stop.hidden = !mine; share.hidden = !!mine; notes.hidden = !mine;
    if (!mine) return top.replaceChildren(h("h1", {}, d.sharing ? `${T.partner} is sharing with you` : "See how far apart you are"), h("p", { class: "sub" }, (d.sharing ? `Share your spot too, and you'll see where ${she(T)[0]} is. ` : "") + terms(T)));
    top.replaceChildren(h("h1", { class: them ? "apart" : "" }, them ? far(d.km) : `Waiting for ${T.partner}`), them ? (d.km < .2 ? "" : h("p", { class: "sub serif" }, "apart")) : h("p", { class: "sub" }, `${T.partner} hasn't shared yet. You'll see each other once ${she(T)[0]} does.`),
      map(T.me === "him" ? them : mine, T.me === "him" ? mine : them, T), them ? who(T.partner, them, t2, link(them, T.partner)) : "", who("You", mine, t1, ""));
  }
  const d = await api("where"); main.append(top, h("div", { class: "stack usend" }, share, poke, stop), notes); draw(d);
  ask().then((a) => { if (a && notes.isConnected) { a.style.marginTop = "44px"; a.querySelector("h2").style.marginBottom = "18px"; notes.append(a); } }).catch(() => {});
  // Looks for the other's moves every four seconds while this page is open.
  let asking = false; const t = setInterval(async () => { if (!main.isConnected) { clearInterval(t); return live(store, false); } if (document.hidden || asking) return; asking = true; try { draw(await api("where")); } catch {} asking = false; }, 4000);
}
