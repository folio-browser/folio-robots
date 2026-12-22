// Presses every control of one Settings page and reports the ones that do nothing. PANE is replaced by robot.py.
const w = Services.wm.getMostRecentWindow("navigator:browser"), g = w.gBrowser, P = Services.prefs, PANE = "@PANE@";
const sleep = ms => new Promise(r => w.setTimeout(r, ms));
const SKIP = /^(vertical|horizontal|compact|island)$/i; // layouts have their own robot run
if (!w.__robot) {
  w.__robot = { asked: [] };
  // File windows and message boxes would stop everything: the first cancel themselves, the second get closed.
  const reg = Components.manager.QueryInterface(Ci.nsIComponentRegistrar);
  const picker = { QueryInterface: ChromeUtils.generateQI(["nsIFilePicker"]), init() {}, appendFilters() {}, appendFilter() {}, open(cb) { w.__robot.asked.push("file window"); w.setTimeout(() => cb.done(1), 0); }, set defaultString(v) {}, set displayDirectory(v) {}, set defaultExtension(v) {}, set filterIndex(v) {}, get files() { return []; } };
  reg.registerFactory(Services.uuid.generateUUID(), "", "@mozilla.org/filepicker;1", { createInstance: iid => picker.QueryInterface(iid) });
  Services.obs.addObserver(s => { w.__robot.asked.push("message box"); w.setTimeout(() => { try { s.Dialog.ui.button1.hidden ? s.Dialog.ui.button0.click() : s.Dialog.ui.button1.click(); } catch (e) {} }, 100); }, "common-dialog-loaded");
  Services.obs.addObserver(s => { s.QueryInterface(Ci.nsISupportsPRBool).data = true; w.__robot.asked.push("restart or quit"); }, "quit-application-requested");
}
const prefs = () => { const m = {}; for (const k of P.getChildList("")) { if (!P.prefHasUserValue(k) || /lastUpdate|telemetry|\.last|toolkit\.startup|sessionstore\.|storage\.vacuum|idle/i.test(k)) continue; const t = P.getPrefType(k); try { m[k] = t === P.PREF_STRING ? P.getStringPref(k) : t === P.PREF_BOOL ? P.getBoolPref(k) : P.getIntPref(k); } catch (e) {} } return m; };
const changed = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] !== b[k]);
const open = async () => { const t = g.addTrustedTab("about:folio#" + PANE); g.selectedTab = t; for (let i = 0; i < 40; i++) { await sleep(150); if (t.linkedBrowser.contentDocument?.querySelector(".pane")) break; } await sleep(400); return t; };
const SEL = "button, [role=radio], [role=switch], [role=button], input[type=range], input[type=checkbox], input[type=text], input:not([type]), select";
const seen = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.disabled; };
const controls = d => [...d.querySelectorAll("#panes " + SEL.split(", ").join(", #panes "))].filter(seen);
const label = e => { const row = e.closest(".row, .card, .body"); return ((e.getAttribute("aria-label") || e.textContent || e.placeholder || "").trim().replace(/\s+/g, " ") || "(" + (row?.textContent || e.className).trim().slice(0, 50) + ")").slice(0, 70); };
const kind = e => e.getAttribute("role") || (e.localName === "input" ? "input-" + e.type : e.localName);
const look = async () => { try { const b = await w.browsingContext.currentWindowGlobal.drawSnapshot(null, 0.35, "white"); const c = new w.OffscreenCanvas(b.width, b.height), x = c.getContext("2d"); x.drawImage(b, 0, 0); b.close(); return x.getImageData(0, 0, c.width, c.height).data; } catch (e) { return null; } };
const diff = (a, b) => { if (!a || !b || a.length !== b.length) return 1; let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; return n / (a.length / 4); };
const dom = d => { const b = d.getElementById("panes"); return b.innerHTML.length + "|" + b.textContent + "|" + [...b.querySelectorAll("[aria-checked],[aria-selected],[aria-expanded]")].map(e => [e.getAttribute("aria-checked"), e.getAttribute("aria-selected"), e.getAttribute("aria-expanded")]).join(); };
const errs = () => Services.console.getMessageArray().filter(m => { try { const s = m.QueryInterface(Ci.nsIScriptError); return !(s.flags & 1) && /folio/i.test(s.sourceName + s.errorMessage); } catch (e) { return false; } }).map(m => (m.errorMessage + " @ " + m.sourceName.split("/").pop() + ":" + m.lineNumber).slice(0, 260));

const out = { pane: PANE, pressed: 0, dead: [], unseen: [], errors: [], all: [] }, t0 = Date.now();
Services.console.reset();
let tab = await open(), d = tab.linkedBrowser.contentDocument;
if (!d.querySelector(".pane") || !controls(d).length) { out.empty = true; g.removeTab(tab); return JSON.stringify(out); }
const names = controls(d).map(e => kind(e) + "#" + label(e));
for (let i = 0; i < names.length && Date.now() - t0 < 240000; i++) {
  const list = controls(d); let e = list[i]; if (!e) break;
  const name = kind(e) + "#" + label(e);
  if (SKIP.test(label(e))) continue;
  // A choice that is already chosen has nothing to do.
  if (kind(e) === "radio" && e.getAttribute("aria-checked") === "true") continue;
  e.scrollIntoView({ block: "center" }); await sleep(60);
  const before = { p: prefs(), d: dom(d), n: g.tabs.length, w: [...Services.wm.getEnumerator(null)].length, a: w.__robot.asked.length, l: await look() };
  const k = kind(e);
  try {
    if (k === "input-range") { const v = +e.value, mid = (+e.min + +e.max) / 2; e.value = v > mid ? e.min : e.max; for (const n of ["input", "change"]) e.dispatchEvent(new (e.ownerDocument.defaultView.Event)(n, { bubbles: true })); }
    else if (k === "select") { if (e.options.length < 2) continue; e.selectedIndex = (e.selectedIndex + 1) % e.options.length; for (const n of ["input", "change"]) e.dispatchEvent(new (e.ownerDocument.defaultView.Event)(n, { bubbles: true })); }
    else if (k.startsWith("input-t")) { e.focus(); e.value = "robot"; for (const n of ["input", "change"]) e.dispatchEvent(new (e.ownerDocument.defaultView.Event)(n, { bubbles: true })); e.blur(); }
    else e.click();
  } catch (x) { out.errors.push(name + ": " + String(x).slice(0, 200)); }
  await sleep(650); out.pressed++;
  const alive = tab.linkedBrowser?.contentDocument === d && d.getElementById("panes");
  const pc = changed(before.p, prefs()), seenChange = diff(before.l, await look());
  const other = !alive || dom(d) !== before.d || g.tabs.length !== before.n || [...Services.wm.getEnumerator(null)].length !== before.w || w.__robot.asked.length !== before.a;
  const what = { name, prefs: pc.slice(0, 5), look: +(seenChange * 100).toFixed(2) };
  out.all.push(what);
  if (!pc.length && !other && seenChange < 0.0003) out.dead.push(name);
  else if (pc.length && !other && seenChange < 0.0003) out.unseen.push(what);
  // Back to a clean page for the next one.
  for (const x of [...Services.wm.getEnumerator(null)]) if (x !== w && x.location.href.startsWith("chrome://") && !/hidden/i.test(x.location.href)) try { x.close(); } catch (y) {}
  for (const p of w.document.querySelectorAll("panel, menupopup")) if (p.state === "open") p.hidePopup();
  w.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  for (const t of [...g.tabs]) if (t !== tab && !t.closing && t._tPos > 0) g.removeTab(t, { animate: false });
  if (!alive || !tab.isConnected || controls(d).length !== list.length || g.selectedTab !== tab) { const old = tab; tab = await open(); d = tab.linkedBrowser.contentDocument; if (old.isConnected && old !== tab) g.removeTab(old, { animate: false }); }
}
out.controls = names.length; out.errors.push(...new Set(errs())); out.seconds = Math.round((Date.now() - t0) / 1000);
return JSON.stringify(out);
