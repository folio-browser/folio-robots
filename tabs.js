// A person in a terrible hurry: random tab, folder, space and split actions, with checks after each one. Same SEED = same run.
const w = Services.wm.getMostRecentWindow("navigator:browser"), g = w.gBrowser, S = w.FolioSidebar, X = w.FolioSplit, P = Services.prefs;
const sleep = ms => new Promise(r => w.setTimeout(r, ms)); let seed = @SEED@; const LIMIT = @SECONDS@ * 1000;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)], sp = Services.scriptSecurityManager.getSystemPrincipal();
const st = w.__tabs ||= { n: 0, want: new Map(), closed: 0 }; const log = [], bad = [], done = {}, t0 = Date.now();
const live = () => S.liveTabs(), here = () => S.liveTabs(S.currentSpaceId());
const ours = () => live().filter(t => t._robot && !t.hidden);
const LAYOUTS = [{}, { "folio.island": true }, { "folio.sidebar.hidden": true }, { "folio.sidebar.icons": true }, { "folio.sidebar.right": true }];
const setLayout = l => { for (const k of ["folio.island", "folio.sidebar.hidden", "folio.sidebar.icons", "folio.sidebar.right"]) l[k] ? P.setBoolPref(k, true) : P.clearUserPref(k); };
const add = () => { const n = ++st.n, t = g.addTab("http://127.0.0.1:8099/p/" + n, { triggeringPrincipal: sp }); t._robot = n; st.want.set(n, S.tabSpace(t)); return t; };
const shut = t => { const n = t._robot; S.closeTabSafely(t); if (t.closing || !t.isConnected) { st.want.delete(n); st.closed++; } };
const A = {
  newTab: [5, () => { const t = add(); if (rnd() < .6) g.selectedTab = t; return t._robot; }],
  burst: [1, () => { for (let i = 0; i < 8; i++) add(); }],
  close: [3, () => { const t = pick(ours()); if (t) { shut(t); return t._robot; } }],
  closeMany: [.5, () => { for (const t of ours().slice(0, 5)) shut(t); }],
  select: [4, () => { const t = pick(here()); if (t) g.selectedTab = t; }],
  reorder: [2, () => { const t = pick(ours()); if (t && !t.splitview) g.moveTabTo(t, { tabIndex: Math.floor(rnd() * g.tabs.length) }); }],
  folder: [2, () => { const [a, b] = [pick(ours()), pick(ours())]; if (a && b && a !== b && !a.splitview && !b.splitview) S.newFolderFrom(a, b); }],
  intoFolder: [2, () => { const f = pick(S.folders().filter(f => f.spaceId === S.currentSpaceId())), t = pick(ours()); if (f && t && !t.splitview) S.moveToFolder(t, f.id); }],
  outOfFolder: [1, () => { const t = pick(ours().filter(t => S.tabFolder(t))); if (t) S.moveToFolder(t, ""); }],
  toggleFolder: [2, () => { const f = pick(S.folders()); if (f) S.toggleFolder(f.id); }],
  deleteFolder: [.5, () => { const f = pick(S.folders()); if (f) S.deleteFolder(f.id, false); }],
  newSpace: [.6, () => { if (S.spaces().length < 6) S.newSpace(); }],
  switchSpace: [3, () => S.switchSpace(pick(S.spaces()).id)],
  toSpace: [2, () => { const t = pick(ours()), s = pick(S.spaces()); if (t && !t.splitview) { S.moveTabToSpace(t, s.id); st.want.set(t._robot, S.tabSpace(t)); } }],
  deleteSpace: [.2, () => { const s = pick(S.spaces().slice(1)); if (s) { const gone = live().filter(t => t._robot && S.tabSpace(t) === s.id).map(t => t._robot); S.deleteSpace(s.id); for (const n of gone) { st.want.delete(n); st.closed++; } } }],
  split: [2, () => { const t = pick(ours()); if (t && !t.selected && g.selectedTab._robot) S.toggleSplit(t); }],
  splitLayout: [1, () => P.setStringPref("folio.split.layout", pick(["columns", "rows", "grid-left", "grid-right"]))],
  layout: [.7, () => setLayout(pick(LAYOUTS))],
  look: [.7, () => P.setStringPref("folio.tabs.style", pick(["quiet", "boxes"]))],
  size: [.7, () => w.resizeTo(pick([700, 1000, 1360]), pick([500, 760]))],
  reload: [1, () => { const t = pick(ours()); if (t) g.reloadTab(t); }],
};
const bag = Object.entries(A).flatMap(([k, [n]]) => Array(Math.round(n * 10)).fill(k));
const check = () => {
  const have = new Map(live().filter(t => t._robot).map(t => [t._robot, t])), p = [];
  for (const n of st.want.keys()) if (!have.has(n)) p.push("LOST tab " + n);
  for (const [n, t] of have) { if (!st.want.has(n)) p.push("GHOST tab " + n); else if (S.tabSpace(t) !== st.want.get(n)) p.push(`tab ${n} is in the wrong space`); }
  const sel = g.selectedTab; if (!sel || sel.closing || !sel.isConnected) p.push("no open tab is selected");
  else if (!S.inSpace(sel, S.currentSpaceId()) && !sel.folioPlaceholder) p.push("the open tab belongs to another space");
  const ids = new Set(S.spaces().map(s => s.id)); for (const [n, t] of have) if (!ids.has(S.tabSpace(t))) p.push(`tab ${n} is in a space that doesn't exist`);
  const fid = new Set(S.folders().map(f => f.id)); for (const [n, t] of have) if (S.tabFolder(t) && !fid.has(S.tabFolder(t))) p.push(`tab ${n} is in a folder that doesn't exist`);
  const rows = [...w.document.querySelectorAll(".folio-side-tab")].filter(r => r.isConnected).map(r => S._rowTabs?.get(r)).filter(Boolean), dup = rows.filter((t, i) => rows.indexOf(t) !== i && !t.closing);
  if (dup.length) p.push("the same tab is twice in the sidebar: " + dup.map(t => t._robot).join());
  return p;
};
Services.console.reset(); let steps = 0;
for (let i = 0; i < 4; i++) add();
while (Date.now() - t0 < LIMIT && bad.length < 8) {
  const k = pick(bag), fast = rnd() < .35; let r = "";
  if (live().length > 160) { for (const t of ours().slice(0, 40)) shut(t); }
  try { r = A[k][1](); } catch (e) { bad.push({ step: steps, action: k, problem: "threw " + String(e).slice(0, 200) + " " + String(e.stack).split("\n")[0].split("/").pop(), before: log.slice(-12) }); }
  log.push(k + (r ? ":" + r : "")); done[k] = (done[k] || 0) + 1; steps++;
  if (fast) continue;
  await sleep(60 + rnd() * 160); let p = check(); if (p.length) { await sleep(900); p = check(); } // a moment to settle first
  if (p.length) { bad.push({ step: steps, action: k, problem: p.slice(0, 4).join("; "), before: log.slice(-12) }); st.want = new Map(live().filter(t => t._robot).map(t => [t._robot, S.tabSpace(t)])); }
}
const errs = {}; for (const m of Services.console.getMessageArray()) try { const s = m.QueryInterface(Ci.nsIScriptError); if (!(s.flags & 1) && /folio/i.test(s.sourceName + s.errorMessage)) { const k = (s.errorMessage + " @ " + s.sourceName.split("/").pop() + ":" + s.lineNumber).slice(0, 260); errs[k] = (errs[k] || 0) + 1; } } catch (e) {}
await sleep(1500);
return JSON.stringify({ steps, opened: st.n, closed: st.closed, open: live().length, spaces: S.spaces().length, folders: S.folders().length, bad, errors: errs, done, tabs: live().filter(t => t._robot).map(t => [t.linkedBrowser.currentURI.spec || "", S.tabSpace(t), S.tabFolder(t)]) });
