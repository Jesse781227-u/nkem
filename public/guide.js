// The animated "how to install" and "turn on notifications" screens.
import { $, h, icon, toast } from "./common.js";
const ua = navigator.userAgent;
// Safari reports its real version as Version/NN; the OS number in the user agent is frozen.
const safari = +(/Version\/(\d+)/.exec(ua)?.[1] || 0);
const S = {
  share: ["Tap Share", "The square with an arrow pointing up"],
  add: ["Tap Add to Home Screen", "Scroll down a little. If it isn't there, tap View More"],
  save: ["Tap Add", ""],
  open: (n) => [`Open ${n} from your Home Screen`, "It works like any other app now"],
  ask: ["Tap Send me a poem every morning", ""],
  allow: ["Tap Allow", ""],
  done: (hr) => [`That's it. See you at ${hr} am`, "One poem, every morning"],
};
function phone(name, line, old) {
  const row = (t, i, c) => h("div", { class: "r " + (c || "") }, t, i);
  const plus = h("span", { style: "font-size:26px;line-height:1" }, "+");
  const scr = h("div", { class: "ph" },
    h("div", { class: "page" }, h("small", {}, `Good morning, ${name}`), h("p", {}, line)),
    old ? h("div", { class: "old" }, h("div", { class: "addr" }, "nkem"), h("div", { class: "tools" }, icon("back"), icon("next"), h("span", { class: "t-share" }, icon("share")), icon("books"), icon("copy")))
      : h("div", { class: "chrome" }, h("span", { class: "bk" }, icon("back")), h("span", { class: "addr" }, "nkem"), h("span", { class: "dotsbtn t-more" }, icon("more"))),
    h("div", { class: "menu" }, h("div", { class: "t-share2" }, icon("share"), "Share"), h("div", {}, icon("books"), "Add Bookmark"), h("div", {}, icon("copy"), "All Tabs")),
    h("div", { class: "sheet2" }, h("div", { class: "hd" }, h("span", { class: "ic" }), h("span", {}, name, h("small", {}, "nkem"))), h("div", { class: "rows" }, row("Copy", icon("copy")), row("Add Bookmark", icon("books")), row("Find on Page", icon("zoom")), row("Add to Home Screen", plus, "t-add"), row("Print", ""))),
    h("div", { class: "add" }, h("div", { class: "bar2" }, h("span", {}, "Cancel"), h("span", {}, "Add to Home Screen"), h("span", { class: "t-save" }, "Add")), h("div", { class: "rows", style: "padding:14px 16px" }, h("div", { class: "hd", style: "margin:0" }, h("span", { class: "ic" }), name)), old ? null : h("div", { class: "tog" }, "Open as Web App", h("i"))),
    h("div", { class: "desk" }, [...Array(5)].map(() => h("span", {}, " ")), h("span", { class: "me t-open" }, name), [...Array(6)].map(() => h("span", {}, " "))),
    h("div", { class: "app" }, h("p", {}, "Let a poem wake you up"), h("div", { class: "t-ask" }, "Send me a poem every morning")),
    h("div", { class: "alert" }, h("b", {}, `"${name}" Would Like to Send You Notifications`), h("p", {}, "Notifications may include alerts, sounds and icon badges."), h("div", {}, h("span", {}, "Don't Allow"), h("span", { class: "t-allow" }, "Allow"))),
    h("div", { class: "lock" }));
  return h("div", { class: "device device-iphone", "aria-hidden": "true" }, h("div", { class: "device-frame" }, h("div", { class: "device-screen" }, scr)), h("div", { class: "device-stripe" }), h("div", { class: "device-header" }), h("div", { class: "device-sensors" }), h("div", { class: "device-btns" }), h("div", { class: "device-power" }), h("div", { class: "device-home" }), h("div", { class: "finger" }));
}
export function guide({ kind, name, line, hour, title, action, onskip, skip, brief }) {
  const old = safari > 0 && safari < 26;
  const install = [
    old ? { on: ".old", tap: ".t-share", say: ["Tap Share", "At the bottom of Safari. A square with an arrow pointing up"] } : { on: ".chrome", tap: ".t-more", say: ["Tap the menu button", "The three dots beside the address bar. On newer iPhones it can look like lines"] },
    old ? null : { on: ".chrome,.menu", tap: ".t-share2", say: S.share },
    { on: ".sheet2", tap: ".t-add", say: S.add },
    { on: ".add", tap: ".t-save", say: old ? S.save : ["Tap Add", "Leave Open as Web App switched on"] },
    { on: ".desk", tap: ".t-open", say: S.open(name) },
  ].filter(Boolean);
  const notify = [{ on: ".app", tap: ".t-ask", say: S.ask }, { on: ".app,.alert", tap: ".t-allow", say: S.allow }, { on: ".lock", y: 330, say: S.done(hour) }];
  const steps = kind === "notify" ? notify : brief ? install : [...install, ...notify];
  const dev = phone(name, line, old), finger = $(".finger", dev), stage = h("div", { class: "stage" }, dev);
  const say = h("div", { class: "say", "aria-live": "polite" });
  const dots = h("div", { class: "dots" }, steps.map((s, i) => h("button", { "aria-label": `Step ${i + 1}: ${s.say[0]}`, onclick: () => { auto = false; run(i); } }, h("i"))));
  const go = h("div", { class: "go" }, action && h("button", { class: "btn", onclick: (e) => action(e.currentTarget, close) }, action.label), h("button", { class: "no", onclick: () => { close(); onskip?.(); } }, skip));
  const el = h("div", { class: "guide", role: "dialog", "aria-label": title }, h("h1", {}, title), stage, h("div", {}, say, dots, go));
  let auto = !matchMedia("(prefers-reduced-motion:reduce)").matches, timers = [], n = 0;
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const close = () => { timers.forEach(clearTimeout); removeEventListener("resize", again); el.remove(); };
  const again = () => run(n);
  // Where a thing sits on the 428 x 868 phone, whatever the current zoom.
  const spot = (t) => { let x = t.offsetWidth / 2, y = t.offsetHeight / 2; for (let e = t; e && e !== dev; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };
  function run(i) {
    timers.forEach(clearTimeout); timers = []; n = i;
    const s = steps[i], on = new Set(dev.querySelectorAll(s.on.split(",").map((q) => ".ph>" + q).join(",")));
    dev.querySelectorAll(".ph>div:not(.page)").forEach((d) => d.classList.toggle("on", on.has(d)));
    dev.querySelectorAll(".hot").forEach((d) => d.classList.remove("hot"));
    if (s.on === ".lock") $(".lock", dev).replaceChildren(h("time", {}, `${hour}:00`), h("div", { class: "note2" }, h("span", { class: "ic" }), h("span", {}, h("b", {}, `Good morning, ${name}`), h("br"), line)));
    dots.childNodes.forEach((d, k) => k === i ? d.setAttribute("aria-current", "step") : d.removeAttribute("aria-current"));
    say.replaceChildren(h("b", {}, s.say[0]), h("span", {}, s.say[1]));
    finger.classList.remove("tap");
    const target = s.tap && $(s.tap, dev), [x, y] = target ? spot(target) : [214, s.y], H = stage.clientHeight;
    const z = Math.min(.92, Math.max(.62, (stage.clientWidth - 24) / 428)), top = Math.min(6, Math.max(H - 868 * z - 6, H * .52 - y * z));
    dev.style.transform = `translateY(${top}px) scale(${z})`;
    finger.classList.toggle("on", !!target); 
    if (target) { later(() => { finger.style.left = x + "px"; finger.style.top = y + "px"; }, 350); later(() => { finger.classList.add("tap"); if (s.tap === ".t-add" || s.tap === ".t-share2") target.classList.add("hot"); }, 1900); later(() => finger.classList.remove("tap"), 2350); }
    if (auto) later(() => run((i + 1) % steps.length), target ? 3300 : 4600);
  }
  stage.onclick = () => { auto = !auto; if (auto) run((n + 1) % steps.length); else { timers.forEach(clearTimeout); toast("Paused. Tap the phone to carry on."); } };
  document.body.append(el); run(0); addEventListener("resize", again);
  return close;
}
